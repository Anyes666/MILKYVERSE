/* The model, its buffers and all rendering code are embedded in the finished page. */
const CharacterRenderer = (() => {
  "use strict";
  const VERTEX = `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec3 color;
    #ifdef JOINT_COUNT
    attribute vec4 joints;
    attribute vec4 weights;
    #ifdef EXTRA_WEIGHTS
    attribute vec4 moreJoints;
    attribute vec4 moreWeights;
    #endif
    uniform mat4 palette[JOINT_COUNT];
    uniform bool useSkin;
    #endif
    uniform mat3 basis;
    uniform vec2 scale;
    uniform float offsetY;
    varying vec3 vNormal;
    varying vec3 vColor;
    void main() {
      vec3 p=position, n=normal;
      #ifdef JOINT_COUNT
      if (useSkin) {
        mat4 m=weights.x*palette[int(joints.x)]+weights.y*palette[int(joints.y)]+weights.z*palette[int(joints.z)]+weights.w*palette[int(joints.w)];
        #ifdef EXTRA_WEIGHTS
        m+=moreWeights.x*palette[int(moreJoints.x)]+moreWeights.y*palette[int(moreJoints.y)]+moreWeights.z*palette[int(moreJoints.z)]+moreWeights.w*palette[int(moreJoints.w)];
        #endif
        p=(m*vec4(position,1.)).xyz; n=normalize(mat3(m)*normal);
      }
      #endif
      vec3 view = basis * (p - vec3(0.0, 1.41, 0.0));
      gl_Position = vec4(view.x*scale.x, view.y*scale.y+offsetY, -view.z/6.0, 1.0);
      vNormal = basis * n;
      vColor = color;
    }`;
  const FRAGMENT = `
    precision highp float;
    varying vec3 vNormal;
    varying vec3 vColor;
    uniform float surface;
    void main() {
      vec3 n=normalize(vNormal);
      vec3 keyDir=normalize(vec3(-.48,.76,.58));
      vec3 fillDir=normalize(vec3(.67,.27,.63));
      vec3 halfDir=normalize(keyDir+vec3(0.,0.,1.));
      float key=max(dot(n,keyDir),0.);
      float fill=max(dot(n,fillDir),0.);
      float hemi=clamp(n.y*.5+.5,0.,1.);
      float light=.48+.19*hemi+.41*key+.17*fill;
      float rim=pow(max(1.-max(n.z,0.),0.),3.)*(.025+.045*hemi);
      float h=max(dot(n,halfDir),0.);
      float gloss=surface<.5 ? .047*pow(h,8.)+.018*pow(key,10.) : surface<1.5 ? .034*pow(h,13.) : surface<2.5 ? .011*pow(h,32.) : .001*pow(h,14.);
      vec3 linear=vColor*(light+rim)+gloss*vec3(1.,.96,.8);
      vec3 s=mix(12.92*linear,1.055*pow(max(linear,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),linear));
      float dither=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
      gl_FragColor=vec4(s+dither/255.,1.);
    }`;

  function readModel(buffer) {
    const header = new DataView(buffer);
    if (
      header.getUint32(0, true) !== 0x46546c67 ||
      header.getUint32(4, true) !== 2
    )
      throw new Error("模型文件格式有误");
    const length = header.getUint32(12, true);
    const gltf = JSON.parse(
      new TextDecoder().decode(new Uint8Array(buffer, 20, length)),
    );
    const base = 20 + length + 8;
    function accessor(index) {
      const a = gltf.accessors[index],
        v = gltf.bufferViews[a.bufferView];
      const size = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
      const T = {
        5126: Float32Array,
        5123: Uint16Array,
        5125: Uint32Array,
        5121: Uint8Array,
      }[a.componentType];
      if (!T || (v.byteStride && v.byteStride !== size * T.BYTES_PER_ELEMENT))
        throw new Error("模型顶点格式有误");
      const values = new T(
        buffer,
        base + (v.byteOffset || 0) + (a.byteOffset || 0),
        a.count * size,
      );
      if (a.normalized && a.componentType !== 5126) {
        const max = 2 ** (8 * T.BYTES_PER_ELEMENT) - 1;
        return Float32Array.from(values, (v) => v / max);
      }
      return values;
    }
    const model = gltf.meshes.flatMap((mesh, meshIndex) =>
      mesh.primitives.map((p) => {
        const mat = gltf.materials[p.material].name;
        const surface = mat.includes("yellow")
          ? 0
          : mat.includes("olive")
            ? 1
            : mat.includes("charcoal")
              ? 2
              : 3;
        return {
          pos: accessor(p.attributes.POSITION),
          norm: accessor(p.attributes.NORMAL),
          col: accessor(p.attributes.COLOR_0),
          indices: accessor(p.indices),
          skin: gltf.nodes.find((n) => n.mesh === meshIndex)?.skin ?? -1,
          joints:
            p.attributes.JOINTS_0 === undefined
              ? null
              : Float32Array.from(accessor(p.attributes.JOINTS_0)),
          weights:
            p.attributes.WEIGHTS_0 === undefined
              ? null
              : accessor(p.attributes.WEIGHTS_0),
          moreJoints: p.attributes.JOINTS_1 === undefined
            ? null : Float32Array.from(accessor(p.attributes.JOINTS_1)),
          moreWeights: p.attributes.WEIGHTS_1 === undefined
            ? null : accessor(p.attributes.WEIGHTS_1),
          surface,
        };
      }),
    );
    model.rig = CharacterRig.create(gltf, accessor);
    return model;
  }

  function getBasis(yaw, pitch) {
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    // Column-major matrix, with its rows pointing screen-right, up and towards the viewer.
    return new Float32Array([
      cy,
      -sy * sp,
      sy * cp,
      0,
      cp,
      sp,
      -sy,
      -cy * sp,
      cy * cp,
    ]);
  }

  function hardware(canvas, model, gl) {
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    }
    const program = gl.createProgram();
    const jointCount = model.rig
      ? Math.max(...model.rig.skins.map((s) => s.joints.length))
      : 0;
    const extraWeights = model.some((m) => m.moreWeights);
    const jointAttributes = ["joints", "weights"];
    if (extraWeights) jointAttributes.push("moreJoints", "moreWeights");
    const shader = (jointCount ? `#define JOINT_COUNT ${jointCount}\n` : "") +
      (extraWeights ? "#define EXTRA_WEIGHTS\n" : "") + VERTEX;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, shader));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program));
    const loc = {};
    for (const name of ["position", "normal", "color"])
      loc[name] = gl.getAttribLocation(program, name);
    for (const name of ["basis", "scale", "offsetY", "surface"])
      loc[name] = gl.getUniformLocation(program, name);
    if (jointCount) {
      for (const name of jointAttributes)
        loc[name] = gl.getAttribLocation(program, name);
      loc.palette = gl.getUniformLocation(program, "palette[0]");
      loc.useSkin = gl.getUniformLocation(program, "useSkin");
    }
    function upload(type, values) {
      const buffer = gl.createBuffer();
      gl.bindBuffer(type, buffer);
      gl.bufferData(type, values, gl.STATIC_DRAW);
      return buffer;
    }
    const meshes = model.map((m) => ({
      attributes: [
        upload(gl.ARRAY_BUFFER, m.pos),
        upload(gl.ARRAY_BUFFER, m.norm),
        upload(gl.ARRAY_BUFFER, m.col),
      ],
      elements: upload(gl.ELEMENT_ARRAY_BUFFER, m.indices),
      length: m.indices.length,
      skin: m.skin,
      jointBuffers: m.joints
        ? [
            upload(gl.ARRAY_BUFFER, m.joints),
            upload(gl.ARRAY_BUFFER, m.weights),
            ...(m.moreWeights ? [
              upload(gl.ARRAY_BUFFER, m.moreJoints),
              upload(gl.ARRAY_BUFFER, m.moreWeights),
            ] : []),
          ]
        : null,
      surface: m.surface,
    }));
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.frontFace(gl.CCW);
    gl.useProgram(program);
    return {
      canvas,
      render(frame) {
        const dpr = Math.min(
          window.devicePixelRatio || 1,
          2,
          2300 / Math.max(frame.width, frame.height),
        );
        const w = Math.max(1, Math.round(frame.width * dpr)),
          h = Math.max(1, Math.round(frame.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix3fv(loc.basis, false, frame.basis);
        gl.uniform2f(
          loc.scale,
          (2 * frame.unit) / frame.width,
          (2 * frame.unit) / frame.height,
        );
        gl.uniform1f(loc.offsetY, 1 - (2 * frame.centerY) / frame.height);
        let uploadedSkin = -1;
        for (const m of meshes) {
          [loc.position, loc.normal, loc.color].forEach((location, i) => {
            gl.bindBuffer(gl.ARRAY_BUFFER, m.attributes[i]);
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
          });
          if (jointCount) {
            gl.uniform1i(loc.useSkin, m.skin >= 0 ? 1 : 0);
            for (const [i, name] of jointAttributes.entries()) {
              const attr = loc[name];
              if (!m.jointBuffers?.[i]) {
                gl.disableVertexAttribArray(attr);
                gl.vertexAttrib4f(attr, 0, 0, 0, 0);
                continue;
              }
              gl.bindBuffer(gl.ARRAY_BUFFER, m.jointBuffers[i]);
              gl.enableVertexAttribArray(attr);
              gl.vertexAttribPointer(attr, 4, gl.FLOAT, false, 0, 0);
            }
            if (m.skin >= 0 && uploadedSkin !== m.skin) {
              gl.uniformMatrix4fv(
                loc.palette,
                false,
                model.rig.skins[m.skin].palette,
              );
              uploadedSkin = m.skin;
            }
          }
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.elements);
          gl.uniform1f(loc.surface, m.surface);
          gl.drawElements(gl.TRIANGLES, m.length, gl.UNSIGNED_SHORT, 0);
        }
      },
    };
  }

  const normalize = (v) => {
    const length = Math.hypot(...v);
    return v.map((x) => x / length);
  };
  const keyDir = normalize([-0.48, 0.76, 0.58]),
    fillDir = normalize([0.67, 0.27, 0.63]);
  const halfDir = normalize([keyDir[0], keyDir[1], keyDir[2] + 1]);
  const lut = Uint8Array.from({ length: 4097 }, (_, i) => {
    const s = i / 4096;
    return Math.round(
      255 * (s <= 0.0031308 ? 12.92 * s : 1.055 * s ** (1 / 2.4) - 0.055),
    );
  });
  function byte(linear) {
    return lut[Math.min(4096, Math.max(0, Math.round(linear * 4096)))];
  }

  function software(canvas, model) {
    // Same mesh and a depth buffer on browsers where accelerated WebGL is unavailable.
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) throw new Error("当前浏览器无法创建绘图画布");
    const meshes = model.map((m) => ({
      ...m,
      screen: new Float32Array(m.pos.length),
      shaded: new Uint8Array(m.pos.length),
      posed: m.joints ? new Float32Array(m.pos.length) : null,
      posedNormals: m.joints ? new Float32Array(m.pos.length) : null,
    }));
    let pixels, depth;
    return {
      canvas,
      render(frame) {
        const density = Math.min(
          window.devicePixelRatio || 1,
          1.35,
          Math.sqrt(410000 / (frame.width * frame.height)),
        );
        const w = Math.max(1, Math.round(frame.width * density)),
          h = Math.max(1, Math.round(frame.height * density));
        if (!pixels || canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          pixels = ctx.createImageData(w, h);
          depth = new Float32Array(w * h);
        }
        pixels.data.fill(0);
        depth.fill(-Infinity);
        const basis = frame.basis,
          sx = (frame.unit * w) / frame.width,
          sy = (frame.unit * h) / frame.height,
          center = (frame.centerY * h) / frame.height;
        for (const m of meshes) {
          if (m.posed)
            CharacterRig.skinMesh(
              m,
              model.rig.skins[m.skin].palette,
              m.posed,
              m.posedNormals,
            );
          const pos = m.posed || m.pos,
            norm = m.posedNormals || m.norm;
          const { col, indices, screen, shaded, surface } = m;
          for (let i = 0; i < pos.length; i += 3) {
            const x = pos[i],
              y = pos[i + 1] - 1.41,
              z = pos[i + 2];
            screen[i] =
              w / 2 + (basis[0] * x + basis[3] * y + basis[6] * z) * sx;
            screen[i + 1] =
              center - (basis[1] * x + basis[4] * y + basis[7] * z) * sy;
            screen[i + 2] = basis[2] * x + basis[5] * y + basis[8] * z;
            const a = norm[i],
              b = norm[i + 1],
              c = norm[i + 2];
            const nx = basis[0] * a + basis[3] * b + basis[6] * c,
              ny = basis[1] * a + basis[4] * b + basis[7] * c,
              nz = basis[2] * a + basis[5] * b + basis[8] * c;
            const key = Math.max(
              0,
              nx * keyDir[0] + ny * keyDir[1] + nz * keyDir[2],
            );
            const fill = Math.max(
              0,
              nx * fillDir[0] + ny * fillDir[1] + nz * fillDir[2],
            );
            const hd = Math.max(
                0,
                nx * halfDir[0] + ny * halfDir[1] + nz * halfDir[2],
              ),
              hemi = ny * 0.5 + 0.5;
            const light =
              0.48 +
              0.19 * hemi +
              0.41 * key +
              0.17 * fill +
              (1 - Math.max(nz, 0)) ** 3 * (0.025 + 0.045 * hemi);
            const spec =
              surface === 0
                ? 0.047 * hd ** 8 + 0.018 * key ** 10
                : surface === 1
                  ? 0.034 * hd ** 13
                  : surface === 2
                    ? 0.011 * hd ** 32
                    : 0.001 * hd ** 14;
            shaded[i] = byte(col[i] * light + spec);
            shaded[i + 1] = byte(col[i + 1] * light + 0.96 * spec);
            shaded[i + 2] = byte(col[i + 2] * light + 0.8 * spec);
          }
          for (let j = 0; j < indices.length; j += 3) {
            const ia = indices[j] * 3,
              ib = indices[j + 1] * 3,
              ic = indices[j + 2] * 3;
            const ax = screen[ia],
              ay = screen[ia + 1],
              bx = screen[ib],
              by = screen[ib + 1],
              cx = screen[ic],
              cy = screen[ic + 1];
            const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
            if (d >= -0.000001) continue;
            const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
              x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
            const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
              y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
            const da = (by - cy) / d,
              db = (cy - ay) / d;
            for (let y = y0; y <= y1; y++) {
              let a =
                ((by - cy) * (x0 + 0.5 - cx) + (cx - bx) * (y + 0.5 - cy)) / d;
              let b =
                ((cy - ay) * (x0 + 0.5 - cx) + (ax - cx) * (y + 0.5 - cy)) / d;
              for (let x = x0; x <= x1; x++, a += da, b += db) {
                const c = 1 - a - b;
                if (a < 0 || b < 0 || c < 0) continue;
                const z =
                    a * screen[ia + 2] +
                    b * screen[ib + 2] +
                    c * screen[ic + 2],
                  pixel = y * w + x;
                if (z <= depth[pixel]) continue;
                depth[pixel] = z;
                const p = pixel * 4;
                for (let channel = 0; channel < 3; channel++)
                  pixels.data[p + channel] =
                    a * shaded[ia + channel] +
                    b * shaded[ib + channel] +
                    c * shaded[ic + channel];
                pixels.data[p + 3] = 255;
              }
            }
          }
        }
        ctx.putImageData(pixels, 0, 0);
      },
    };
  }

  function create(canvas, model, forceSoftware = false) {
    if (!forceSoftware) {
      try {
        const gl = canvas.getContext("webgl", {
          alpha: true,
          antialias: true,
          depth: true,
          premultipliedAlpha: false,
          powerPreference: "low-power",
        });
        if (gl) return hardware(canvas, model, gl);
      } catch (error) {
        console.warn("切换到软件三维渲染", error);
      }
    }
    // If the first canvas already owns a WebGL context, Canvas 2D requires a fresh element.
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    return software(fresh, model);
  }
  return { readModel, create, getBasis };
})();
