import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {clamp,riverX,type Point,type Valley,type WorldData} from './world.ts';
import {riverLevel} from './riverside.ts';
import {Z} from './space.ts';
import {atmosphere} from './light.ts';

interface Pool extends Point {
  y: number;
  rx: number;
  rz: number;
}

interface WaterPoint extends Point {
  y: number;
  halfWidth: number;
}

export interface FallPlacement extends Point {
  base: number;
  rise: number;
  width: number;
  pool?: Pool;
  outlet?: readonly WaterPoint[];
}

const noise = `
float random2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise2(vec2 p) {
    vec2 cell = floor(p);
    vec2 t = fract(p);
    t = t * t * (3.0 - 2.0 * t);
    return mix(mix(random2(cell), random2(cell + vec2(1.0, 0.0)), t.x),
               mix(random2(cell + vec2(0.0, 1.0)), random2(cell + 1.0), t.x), t.y);
}
`;

const haze = 'color = air(twilight(color,.71),vPosition-eye);';

const waterVertex = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 worldViewProjection;
uniform float time;
varying vec3 vPosition;
varying vec2 vUV;
varying float vSection;
varying vec2 vShore;
void main() {
    vec3 point = position;
    if (color.x < 0.5) {
        float ripple = sin(uv.y * 15.0 - time * 4.7 + uv.x * 9.0);
        float weight = sin(clamp(uv.y, 0.0, 1.0) * 3.14159);
        point.z += weight * (ripple * 0.05 + sin(time * 2.6 + uv.x * 19.0) * 0.065);
    }
    vPosition = point;
    vUV = uv;
    vSection = color.x;
    vShore = color.yz;
    gl_Position = worldViewProjection * vec4(point, 1.0);
}
`;

const waterFragment = `
precision highp float;
uniform vec3 eye;
uniform float time;
varying vec3 vPosition;
varying vec2 vUV;
varying float vSection;
varying vec2 vShore;
${noise}
${atmosphere}
void main() {
    vec3 color;
    if (vSection < 0.5) {
        float speed = mix(1.4, 2.9, vUV.y);
        float streak = noise2(vec2(vUV.x * 31.0, vUV.y * 6.0 - time * speed));
        float seam = noise2(vec2(vUV.x * 7.0, vUV.y * 3.0 - time * 0.57));
        float strands = smoothstep(0.38, 0.82, streak * 0.72 + seam * 0.28);
        float edge = smoothstep(0.63, 1.0, abs(vUV.x * 2.0 - 1.0));
        float lip = 1.0 - smoothstep(0.08, 0.33, vUV.y);
        float whitewater = smoothstep(0.57, 1.0, vUV.y);
        color = mix(vec3(0.10, 0.54, 0.65), vec3(0.50, 0.83, 0.88), seam);
        color = mix(color, vec3(0.91, 0.99, 0.94), clamp(strands * 0.64 + lip * 0.23 + whitewater * 0.45, 0.0, 0.92));
        color *= 1.0 - edge * (0.13 + seam * 0.16);
    } else {
        vec2 point = vPosition.xz;
        float tint = noise2(point * vec2(0.77, 0.52) + vec2(0.0, time * 0.24));
        color = mix(vec3(0.095, 0.51, 0.63), vec3(0.36, 0.79, 0.74), tint);
        if (vSection < 1.5) {
            float r = length(vUV);
            float wave = sin(r * 42.0 - time * 5.9 + tint * 4.4);
            float glint = smoothstep(0.65, 0.98, wave) * (1.0 - smoothstep(0.45, 1.05, r));
            float impact = 1.0 - smoothstep(0.12, 0.54, r);
            float lumps = noise2(point * 3.7 + vec2(time * 0.24, -time * 0.33));
            float foam = smoothstep(0.36, 0.74, impact * 0.62 + lumps * 0.38);
            color = mix(color, vec3(0.85, 0.99, 0.94), clamp(foam * 0.88 + glint * 0.35, 0.0, 0.96));
            color = mix(color, vec3(0.34, 0.76, 0.68), smoothstep(0.68, 1.06, r) * 0.71);
        } else {
            float fill = noise2(vec2(vUV.x * 4.4, vUV.y * 1.9 - time * 1.24));
            float wave = sin(vUV.y * 12.0 - time * 4.7 + fill * 8.0);
            float glint = smoothstep(0.89, 0.995, wave) * smoothstep(0.44, 0.8, fill);
            color = mix(color, vec3(0.84, 0.99, 0.91), glint * 0.67);
            // Broken foam at the tongue, no drawn outline along the entire channel.
            float tongue = vShore.y * smoothstep(.28,.82,fill) * (.65+.35*wave);
            color = mix(color,vec3(.84,.98,.93),tongue);
        }
        float depth = vShore.x + (tint-.5)*.048;
        float shallow = 1.-smoothstep(.012,.20,depth);
        color = mix(color,vec3(.40,.79,.66),shallow*.70);
        color = mix(color,vec3(.62,.68,.50),1.-smoothstep(-.01,.065,depth));
        float lip = 1.-smoothstep(.004,.023,abs(depth-.061-.019*sin(point.x*3.+point.y*4.+time*2.)));
        color = mix(color,vec3(.81,.98,.86),lip*smoothstep(.27,.73,tint)*.68);
    }
    ${haze}
    gl_FragColor = vec4(color, 1.0);
}
`;

const sprayVertex = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 worldViewProjection;
uniform vec3 eye;
uniform float time;
varying vec3 vPosition;
varying vec2 vUV;
varying float vMist;
varying float vLife;
varying float vSeed;
void main() {
    float seed = color.x;
    float mist = color.y;
    float phase = fract(time * mix(0.81 + seed * 0.31, 0.50 + seed * 0.18, mist) + seed * 12.19);
    float rise = mix(4.4 * phase * (1.0 - phase), phase * 1.44, mist);
    vec3 point = position;
    point.x += color.z * phase * mix(1.0, 0.66, mist);
    point.y += rise * (0.64 + seed * 0.58);
    point.z += phase * (0.46 + seed * 1.31) * mix(1.0, 0.80, mist);
    vec3 view = normalize(eye - point + vec3(0.0, 0.0, 0.0001));
    vec3 right = normalize(vec3(view.z, 0.0, -view.x) + vec3(0.0001, 0.0, 0.0));
    vec3 up = cross(view, right);
    float size = mix((0.055 + seed * 0.085) * (1.0 - phase * 0.36), (0.29 + 0.56 * phase) * (0.78 + seed * 0.41), mist);
    point += right * uv.x * size * mix(1.0, 1.5, mist) + up * uv.y * size;
    vPosition = point;
    vUV = uv;
    vMist = mist;
    vLife = smoothstep(0.0, 0.16, phase) * (1.0 - smoothstep(0.59, 1.0, phase));
    vSeed = seed;
    gl_Position = worldViewProjection * vec4(point, 1.0);
}
`;

const sprayFragment = `
precision highp float;
uniform vec3 eye;
uniform float lowDetail;
${atmosphere}
varying vec3 vPosition;
varying vec2 vUV;
varying float vMist;
varying float vLife;
varying float vSeed;
void main() {
    if (lowDetail > 0.5 && vSeed > 0.56) discard;
    float d = dot(vUV, vUV);
    float alpha = (1.0 - smoothstep(mix(0.34, 0.03, vMist), 1.0, d)) * vLife * mix(0.76, 0.22, vMist);
    if (alpha < 0.012) discard;
    vec3 color = mix(vec3(0.87, 0.96, 0.87), vec3(0.63, 0.81, 0.76), vMist);
    ${haze}
    gl_FragColor = vec4(color, alpha);
}
`;

class WaterMesh {
  private positions: number[] = [];
  private uv: number[] = [];
  private colors: number[] = [];
  private triangles: number[] = [];

  add(x: number, y: number, z: number, u: number, v: number, section: number, b = 0, c = 0) {
    const index = this.positions.length / 3;
    this.positions.push(x, y, -z);
    this.uv.push(u, v);
    this.colors.push(section, b, c, 1);
    return index;
  }

  tri(a: number, b: number, c: number) { this.triangles.push(a, b, c); }

  quad(a: number, b: number, c: number, d: number) {
    this.tri(a, b, d);
    this.tri(a, d, c);
  }

  build(name: string, scene: Scene, material: ShaderMaterial) {
    const mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.indices = this.triangles;
    data.uvs = this.uv;
    data.colors = this.colors;
    data.applyToMesh(mesh);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    mesh.setEnabled(false);
    return mesh;
  }
}

function curtain(mesh: WaterMesh, world: Valley, fall: FallPlacement, pool: Pool) {
  const crest = Math.max(pool.y + 1, fall.base + fall.rise);
  const opening = Math.max(.62, Math.min(1.34, fall.width * .19));
  const approach = [
    {u: 0, z: fall.z + opening * 2.9, y: crest + .04, width: .57},
    {u: .075, z: fall.z + opening * 1.52, y: crest + .02, width: .70},
    {u: .13, z: fall.z + opening * .74, y: crest - .23, width: .79},
    {u: .20, z: fall.z + opening * .48, y: crest - .72, width: .83}
  ];
  const dropEnd = pool.y + .25;
  for (let step = 1; step <= 7; step++) {
    const t = step / 7;
    approach.push({
      u: .20 + t * .80,
      z: (fall.z + opening * .48) * (1 - t ** 1.5) + pool.z * t ** 1.5,
      y: (crest - .72) * (1 - t) + dropEnd * t,
      width: .83 - .085 * Math.sin(t * Math.PI) + .16 * t ** 3
    });
  }
  approach.push({u: 1, z: pool.z - .37, y: pool.y - .065, width: 1.06});
  let previous = -1;
  const across = 14;
  for (const row of approach) {
    let first = -1;
    for (let i = 0; i <= across; i++) {
      const u = i / across;
      const side = u * 2 - 1;
      const x = fall.x + side * fall.width * .5 * row.width + Math.sin(row.u * 4.0) * fall.width * .031;
      const folds = Math.sin(u * 24 + row.u * 4) * .085;
      const z = row.z + Math.abs(side) ** 1.7 * .56 + folds;
      const y = row === approach.at(-1) ? Math.min(row.y,world.ground(x,z)-.06)
        : row.y + .11 * side * Math.sin(row.u * Math.PI);
      const index = mesh.add(x, y, z, u, row.u, 0);
      if (!i) first = index;
      if (i && previous >= 0) mesh.quad(previous + i - 1, previous + i, index - 1, index);
    }
    previous = first;
  }
}

function basin(mesh: WaterMesh, world: Valley, pool: Pool) {
  const center = mesh.add(pool.x, pool.y, pool.z, 0, 0, 1, pool.y-world.ground(pool.x,pool.z));
  const slices = 38;
  let previous = -1;
  for (const radius of [.27, .52, .73, .91, 1.15]) {
    let first = -1;
    for (let i = 0; i < slices; i++) {
      const a = i * Math.PI * 2 / slices;
      const edge = 1 + .064 * Math.sin(a * 3 + .8) + .035 * Math.sin(a * 7);
      const u = Math.cos(a) * radius * edge;
      const v = Math.sin(a) * radius * edge;
      const x = pool.x + u * pool.rx;
      const z = pool.z + v * pool.rz;
      const floor = world.ground(x,z);
      const y = radius > 1 ? Math.min(pool.y-.08, floor-.13)
        : radius > .85 ? Math.min(pool.y, floor+.11)
        : radius > .68 ? Math.min(pool.y, floor+.35) : pool.y;
      const index = mesh.add(x, y, z, u, v, 1, y-floor);
      if (!i) first = index;
    }
    for (let i = 0; i < slices; i++) {
      const next = (i + 1) % slices;
      if (previous < 0) mesh.tri(center, first + i, first + next);
      else mesh.quad(previous + i, previous + next, first + i, first + next);
    }
    previous = first;
  }
}

function stream(mesh: WaterMesh, world: Valley, pool: Pool, waypoints: readonly WaterPoint[]) {
  const rows: (WaterPoint & {along: number})[] = [];
  let along = 0;
  for (let j = 1; j < waypoints.length; j++) {
    const a = waypoints[j - 1];
    const b = waypoints[j];
    const span = Math.hypot(b.x - a.x, b.z - a.z);
    if (span < .001) continue;
    const steps = Math.ceil(span / .66);
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (Math.hypot((x - pool.x) / pool.rx, (z - pool.z) / pool.rz) < .61) continue;
      rows.push({
        x, z, along: along + span * t,
        y: a.y + (b.y - a.y) * t,
        halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * t
      });
    }
    along += span;
  }
  if (!rows.length) return;
  const end = waypoints[waypoints.length - 1];
  rows.push({...end, along});
  const meetsRiver = Math.abs(end.x-riverX(end.z))<3;
  const ford = Z(32);
  const sides = [-1.28,-.88,-.54,0,.54,.88,1.28];
  const fade = (value:number) => {
    const t=clamp(value,0,1);
    return t*t*(3-2*t);
  };
  let previous = -1;
  for (let i = 0; i < rows.length; i++) {
    const p = rows[i];
    const ahead = rows[Math.min(i + 1, rows.length - 1)];
    const behind = rows[Math.max(i - 1, 0)];
    const dx = ahead.x - behind.x;
    const dz = ahead.z - behind.z;
    const length = Math.hypot(dx, dz);
    if (length < .001) continue;
    const width = p.halfWidth * (1 + .095 * Math.sin(p.along * 1.43));
    const remaining = along-p.along;
    let first = -1;
    for (const [j, side] of sides.entries()) {
      const x=p.x-dz/length*width*side,z=p.z+dx/length*width*side;
      const bed=world.ground(x,z);
      // Hide the boundary inside either the bank or the receiving water.
      // A rounded, submerged tip prevents a crosswise seam on the main river.
      const floor=meetsRiver?Math.max(bed,riverLevel(x,z,bed)):bed;
      const entry=fade(1-remaining/(meetsRiver?4.65:.48));
      const edge=Math.abs(side);
      const y=p.y+.011-.046*edge*edge-entry*(meetsRiver?.175:.16);
      const bank=edge>1?-.14:edge>.75?.094:.18;
      // The northern ford stones are flush with their ground samples.
      // Let the side stream run beneath them before it resurfaces downstream.
      const underStones=fade((1.23-Math.abs(z-ford))/.62);
      const height=i?Math.min(y,floor+bank,floor+.20-.28*underStones):bed-.05;
      const index = mesh.add(x,height,z,(side+1)*.5,p.along,2,height-bed,
        meetsRiver?fade(1-remaining/5.5):0);
      if (!j) first = index;
      if (j && previous >= 0) mesh.quad(previous + j - 1, previous + j, index - 1, index);
    }
    previous = first;
  }
}

function plume(scene: Scene, material: ShaderMaterial, pool: Pool, id: number) {
  const mesh = new WaterMesh();
  for (let i = 0; i < 38; i++) {
    const seed = ((i * 71 + id * 13 + 11) % 97) / 97;
    const drift = ((i * 49 + 17) % 73) / 73 * 2 - 1;
    const mist = i < 10 ? 1 : 0;
    const x = pool.x + drift * pool.rx * .57;
    const z = pool.z - seed * .48;
    const y = pool.y + .12 + seed * (mist ? .27 : .31);
    const a = mesh.add(x, y, z, -1, -1, seed, mist, drift * pool.rx * .24);
    mesh.add(x, y, z, 1, -1, seed, mist, drift * pool.rx * .24);
    mesh.add(x, y, z, -1, 1, seed, mist, drift * pool.rx * .24);
    mesh.add(x, y, z, 1, 1, seed, mist, drift * pool.rx * .24);
    mesh.quad(a, a + 1, a + 2, a + 3);
  }
  const spray = mesh.build(`浪花喷雾 ${id + 1}`, scene, material);
  spray.setBoundingInfo(new BoundingInfo(
    new Vector3(pool.x - pool.rx - 1.4, pool.y - .15, -pool.z - 1.2),
    new Vector3(pool.x + pool.rx + 1.4, pool.y + 3.3, -pool.z + 3.4)
  ));
  return spray;
}

export class FallsView {
  private readonly scene: Scene;
  private readonly water: ShaderMaterial | null;
  private readonly foam: ShaderMaterial | null;
  private readonly sites: {pool: Pool; extent: number; body: Mesh; spray: Mesh}[] = [];

  constructor(scene: Scene, world: Valley) {
    this.scene = scene;
    const data: WorldData & {falls?: readonly FallPlacement[]} = world.data;
    const falls = data.falls ?? [];
    this.water = falls.length ? new ShaderMaterial('瀑布、潭面与浅槽', scene,
      {vertexSource: waterVertex, fragmentSource: waterFragment},
      {attributes: ['position', 'uv', 'color'], uniforms: ['worldViewProjection', 'eye', 'time','dusk']}) : null;
    this.foam = falls.length ? new ShaderMaterial('瀑下泡沫与雾珠', scene,
      {vertexSource: sprayVertex, fragmentSource: sprayFragment},
      {attributes: ['position', 'uv', 'color'], uniforms: ['worldViewProjection', 'eye', 'time', 'lowDetail','dusk'], needAlphaBlending: true}) : null;
    if (!this.water || !this.foam) return;
    this.water.backFaceCulling = false;
    this.foam.backFaceCulling = false;
    this.foam.disableDepthWrite = true;
    for (const [i, fall] of falls.entries()) {
      const pool = fall.pool ?? {
        x: fall.x, z: fall.z - 2.4,
        y: Math.max(fall.base, world.ground(fall.x, fall.z - 2.4) + .18),
        rx: fall.width * .65, rz: fall.width * .45
      };
      const outlet = fall.outlet ?? [];
      const mesh = new WaterMesh();
      curtain(mesh, world, fall, pool);
      basin(mesh, world, pool);
      stream(mesh, world, pool, outlet);
      const extent = outlet.reduce((reach, p) => Math.max(reach, Math.hypot(p.x - pool.x, p.z - pool.z)), pool.rx);
      this.sites.push({
        pool, extent, body: mesh.build(`瀑布水景 ${i + 1}`, scene, this.water), spray: plume(scene, this.foam, pool, i)
      });
    }
  }

  update(t: number, hero: Point, low: boolean, dusk=0): void {
    const eye = this.scene.activeCamera?.globalPosition;
    if (!this.water || !this.foam || !eye) return;
    let anyWater = false;
    let anySpray = false;
    for (const {pool, extent, body, spray} of this.sites) {
      const distance = Math.hypot(hero.x - pool.x, hero.z - pool.z);
      const showWater = distance < (low ? 74 : 141) + extent;
      const showSpray = distance < (low ? 13 : 33) + pool.rx * .4;
      if (body.isEnabled() !== showWater) body.setEnabled(showWater);
      if (spray.isEnabled() !== showSpray) spray.setEnabled(showSpray);
      anyWater ||= showWater;
      anySpray ||= showSpray;
    }
    if (anyWater) {
      this.water.setFloat('dusk',dusk);
      this.water.setFloat('time', t);
      this.water.setVector3('eye', eye);
    }
    if (anySpray) {
      this.foam.setFloat('dusk',dusk);
      this.foam.setFloat('time', t);
      this.foam.setFloat('lowDetail', low ? 1 : 0);
      this.foam.setVector3('eye', eye);
    }
  }
}
