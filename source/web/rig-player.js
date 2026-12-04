/* Sample the actions and inverse bind matrices stored in the downloadable glTF. */
const CharacterRig = (() => {
  "use strict";

  function multiply(a, b, out, offset = 0) {
    for (let column = 0; column < 4; column++) {
      const i = column * 4,
        x = b[i],
        y = b[i + 1],
        z = b[i + 2],
        w = b[i + 3];
      for (let row = 0; row < 4; row++) {
        out[offset + i + row] =
          a[row] * x + a[row + 4] * y + a[row + 8] * z + a[row + 12] * w;
      }
    }
  }

  function compose(node) {
    if (node.matrix) {
      node.local.set(node.matrix);
      return;
    }
    const [x, y, z, w] = node.rotation,
      [sx, sy, sz] = node.scale,
      m = node.local;
    m[0] = (1 - 2 * (y * y + z * z)) * sx;
    m[1] = 2 * (x * y + w * z) * sx;
    m[2] = 2 * (x * z - w * y) * sx;
    m[3] = 0;
    m[4] = 2 * (x * y - w * z) * sy;
    m[5] = (1 - 2 * (x * x + z * z)) * sy;
    m[6] = 2 * (y * z + w * x) * sy;
    m[7] = 0;
    m[8] = 2 * (x * z + w * y) * sz;
    m[9] = 2 * (y * z - w * x) * sz;
    m[10] = (1 - 2 * (x * x + y * y)) * sz;
    m[11] = 0;
    m[12] = node.translation[0];
    m[13] = node.translation[1];
    m[14] = node.translation[2];
    m[15] = 1;
  }

  function readTrack(track, time, out) {
    const { times, values, interpolation, path } = track,
      n = out.length;
    let lo = 0,
      hi = times.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= time) lo = mid;
      else hi = mid;
    }
    if (time >= times[hi]) lo = hi;
    if (time <= times[0]) hi = lo = 0;
    const span = times[hi] - times[lo],
      t = span > 0 ? (time - times[lo]) / span : 0;
    if (interpolation === "CUBICSPLINE") {
      const a = (lo * 3 + 1) * n,
        b = (hi * 3 + 1) * n,
        t2 = t * t,
        t3 = t2 * t;
      for (let j = 0; j < n; j++)
        out[j] =
          (2 * t3 - 3 * t2 + 1) * values[a + j] +
          (t3 - 2 * t2 + t) * span * values[a + n + j] +
          (-2 * t3 + 3 * t2) * values[b + j] +
          (t3 - t2) * span * values[b - n + j];
    } else {
      let a = 1 - t,
        b = t;
      if (interpolation === "STEP" || !span) {
        a = 1;
        b = 0;
      } else if (path === "rotation") {
        let dot = 0;
        for (let j = 0; j < 4; j++)
          dot += values[lo * n + j] * values[hi * n + j];
        const hemisphere = dot < 0 ? -1 : 1;
        dot = Math.min(1, Math.abs(dot));
        if (dot < 0.9995) {
          const theta = Math.acos(dot),
            denom = Math.sin(theta);
          a = Math.sin((1 - t) * theta) / denom;
          b = Math.sin(t * theta) / denom;
        }
        b *= hemisphere;
      }
      for (let j = 0; j < n; j++)
        out[j] = a * values[lo * n + j] + b * values[hi * n + j];
    }
    if (path === "rotation") {
      const norm = Math.hypot(out[0], out[1], out[2], out[3]);
      if (norm) for (let j = 0; j < 4; j++) out[j] /= norm;
    }
  }

  function transformPoint(m, offset, p) {
    const [x, y, z] = p;
    return [0, 1, 2].map(
      (r) =>
        m[offset + r] * x +
        m[offset + 4 + r] * y +
        m[offset + 8 + r] * z +
        m[offset + 12 + r],
    );
  }

  function create(gltf, accessor) {
    if (!gltf.skins?.length) return null;
    const nodes = gltf.nodes.map((n) => {
      const base = {
        translation: n.translation || [0, 0, 0],
        rotation: n.rotation || [0, 0, 0, 1],
        scale: n.scale || [1, 1, 1],
      };
      return {
        name: n.name,
        base,
        matrix: n.matrix,
        translation: new Float32Array(base.translation),
        rotation: new Float32Array(base.rotation),
        scale: new Float32Array(base.scale),
        local: new Float32Array(16),
        world: new Float32Array(16),
        parent: -1,
      };
    });
    gltf.nodes.forEach((n, i) =>
      (n.children || []).forEach((c) => {
        nodes[c].parent = i;
      }),
    );
    const order = [];
    function visit(i) {
      order.push(i);
      (gltf.nodes[i].children || []).forEach(visit);
    }
    nodes.forEach((n, i) => {
      if (n.parent === -1) visit(i);
    });
    const byName = new Map(nodes.map((n) => [n.name, n]));
    const skins = gltf.skins.map((s) => {
      const packed = accessor(s.inverseBindMatrices);
      return {
        joints: s.joints,
        inverse: s.joints.map((_, k) => packed.subarray(16 * k, 16 * k + 16)),
        palette: new Float32Array(s.joints.length * 16),
      };
    });
    const clips = new Map(
      (gltf.animations || []).map((a) => {
        const tracks = a.channels
          .filter((c) =>
            ["translation", "rotation", "scale"].includes(c.target.path),
          )
          .map((c) => {
            const s = a.samplers[c.sampler];
            return {
              node: c.target.node,
              path: c.target.path,
              times: accessor(s.input),
              values: accessor(s.output),
              interpolation: s.interpolation || "LINEAR",
            };
          });
        return [
          a.name,
          {
            tracks,
            duration: Math.max(
              0,
              ...tracks.map((s) => s.times[s.times.length - 1]),
            ),
          },
        ];
      }),
    );
    const extras = gltf.nodes.find((n) => n.extras?.boneSegments)?.extras
      .boneSegments;
    const segments = extras
      ? Object.entries(JSON.parse(extras)).flatMap(([name, ends]) => {
          const j = skins[0].joints.findIndex((i) => nodes[i].name === name);
          return j >= 0 && name !== "Root" ? [{ name, ends, j }] : [];
        })
      : [];
    let lastName,
      lastTime = NaN;
    function sample(name, time = 0) {
      if (lastName === name && lastTime === time) return;
      lastName = name;
      lastTime = time;
      for (const n of nodes) {
        n.translation.set(n.base.translation);
        n.rotation.set(n.base.rotation);
        n.scale.set(n.base.scale);
      }
      const clip = clips.get(name);
      if (clip)
        for (const track of clip.tracks)
          readTrack(track, time, nodes[track.node][track.path]);
      for (const i of order) {
        const n = nodes[i];
        compose(n);
        if (n.parent < 0) n.world.set(n.local);
        else multiply(nodes[n.parent].world, n.local, n.world);
      }
      for (const skin of skins)
        skin.joints.forEach((joint, j) =>
          multiply(nodes[joint].world, skin.inverse[j], skin.palette, 16 * j),
        );
    }
    function joint(name) {
      const w = byName.get(name)?.world;
      return w ? [w[12], w[13], w[14]] : null;
    }
    function lines() {
      const p = skins[0].palette;
      return segments.map((s) => ({
        name: s.name,
        a: transformPoint(p, 16 * s.j, s.ends[0]),
        b: transformPoint(p, 16 * s.j, s.ends[1]),
      }));
    }
    sample(null, 0);
    return { clips, skins, sample, joint, lines };
  }

  // Use both standard glTF influence sets when the mesh supplies them.
  function skinMesh(mesh, palette, positions, normals) {
    const { pos, norm, joints, weights, moreJoints, moreWeights } = mesh;
    const influenceCount = moreWeights ? 8 : 4;
    for (let i = 0, j = 0; i < pos.length; i += 3, j += 4) {
      const x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2],
        nx = norm[i],
        ny = norm[i + 1],
        nz = norm[i + 2];
      let a = 0,
        b = 0,
        c = 0,
        d = 0,
        e = 0,
        f = 0;
      for (let k = 0; k < influenceCount; k++) {
        const index = j + (k % 4);
        const w = (k < 4 ? weights : moreWeights)[index];
        if (!w) continue;
        const m = 16 * (k < 4 ? joints : moreJoints)[index];
        a +=
          w *
          (palette[m] * x +
            palette[m + 4] * y +
            palette[m + 8] * z +
            palette[m + 12]);
        b +=
          w *
          (palette[m + 1] * x +
            palette[m + 5] * y +
            palette[m + 9] * z +
            palette[m + 13]);
        c +=
          w *
          (palette[m + 2] * x +
            palette[m + 6] * y +
            palette[m + 10] * z +
            palette[m + 14]);
        d += w * (palette[m] * nx + palette[m + 4] * ny + palette[m + 8] * nz);
        e +=
          w * (palette[m + 1] * nx + palette[m + 5] * ny + palette[m + 9] * nz);
        f +=
          w *
          (palette[m + 2] * nx + palette[m + 6] * ny + palette[m + 10] * nz);
      }
      positions[i] = a;
      positions[i + 1] = b;
      positions[i + 2] = c;
      const l = Math.sqrt(d * d + e * e + f * f) || 1;
      normals[i] = d / l;
      normals[i + 1] = e / l;
      normals[i + 2] = f / l;
    }
  }
  return { create, skinMesh };
})();
