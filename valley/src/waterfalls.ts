import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import {clamp,riverX,type Point,type Valley,type WorldData} from './world.ts';
import {riverLevel} from './riverside.ts';
import {Z} from './space.ts';
import {atmosphere} from './light.ts';
import {shallows} from './valleyRiver.ts';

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
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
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
varying vec3 vShore;
void main() {
    vec3 point = position;
    if (color.x < 0.5 && color.w<1.5) {
        float ripple = sin(uv.y * 15.0 - time * 6.9 + color.w * 22.0);
        float weight = sin(clamp(uv.y, 0.0, 1.0) * 3.14159);
        point.z += weight * (ripple * 0.08 + sin(time * 2.6 + color.w * 19.0) * 0.092);
        point.x += weight * (ripple * 0.057 + sin(uv.y * 9.0 - time * 3.83 + color.w * 11.0) * 0.078);
    }
    vPosition = point;
    vUV = uv;
    vSection = color.x;
    vShore = color.yzw;
    gl_Position = worldViewProjection * vec4(point, 1.0);
}
`;

const waterFragment = `
precision highp float;
uniform vec3 eye,walker;
uniform vec4 wake;
uniform float time;
varying vec3 vPosition;
varying vec2 vUV;
varying float vSection;
varying vec3 vShore;
${noise}
${atmosphere}
${shallows}
void main() {
    vec3 color;
    float detail=1.-smoothstep(15.,43.,length(vPosition-eye));
    if (vSection < 0.5 && vShore.z>1.5) {
        vec2 uv=vec2(vPosition.x+.47*vPosition.z,vPosition.y+.19*vPosition.x);
        float grit=noise2(uv*vec2(3.1,8.1));
        float cleft=noise2(uv*vec2(1.4,3.2)+.21*grit);
        float moss=smoothstep(.6,.94,vUV.y+.51*(grit-.5)+.34*(cleft-.5));
        color=mix(vec3(.238,.286,.326),vec3(.279,.514,.279),moss);
        color*=vUV.x*(.67+.24*grit+.42*cleft);
    } else if (vSection < 0.5) {
        // Flight fraction is linear in time, quadratic in height lost.
        // Keep filament widths in metres even on the narrow side jets.
        float fall=vUV.y;
        float x=vShore.z*vShore.x;
        float run=fall*sqrt(.204*vShore.y)-time;
        float fold=noise2(vec2(x*1.39,fall*4.2));
        float drop=noise2(vec2(x*2.59+fold*.51,run*5.07));
        float stripe=x+.176*(drop-.5)+.073*sin(run*5.6+x*2.7);
        float silk=noise2(vec2(stripe*6.3,run*6.21+fold));
        float spray=noise2(vec2(stripe*14.7,run*14.6+drop*.91));
        // Flecks churn within the aerated layer more slowly than the
        // current. Keep this shorter-scale detail off distant waterfalls.
        float froth=spray;
        if(detail>.01){
            float churn=noise2(vec2(stripe*21.1+fold,fall*123.-time*9.3+spray));
            froth=mix(spray,churn,detail);
        }
        float rim=abs(vUV.x);
        float split=smoothstep(.16,.84,fall);
        float cut=.36*drop+.29*silk+.15*spray+.20*froth;
        float torn=rim+split*(.68-1.02*cut+.24*(.5-froth));
        if(torn>1.||cut<split*.241)discard;
        float highlight=smoothstep(.6,.86,silk*.72+spray*.28)*(.51+.49*detail);
        float whitewater=smoothstep(.79,1.07,fall+.26*(drop-.5)+.21*(froth-.5));
        float lip=1.-smoothstep(.024,.251,abs(fall)+.15*(drop-.5));
        vec3 veil=mix(vec3(.047,.331,.544),vec3(.284,.808,.817),fold*.65+drop*.35);
        veil+=vec3(.136,.143,.099)*(silk-.46);
        float light=.31*smoothstep(.32,.77,drop)+.31*lip+.54*highlight+
                    whitewater*(.29+.44*froth)+smoothstep(.67,1.,torn)*.186;
        light+=smoothstep(.62,.829,froth)*(.08+.29*whitewater);
        color=mix(veil,vec3(.91,.993,.986),clamp(light,0.,.96));
    } else {
        vec2 point=vPosition.xz;
        float tint=noise2(point*.86);
        float bubbles=noise2(point*5.27+vec2(time*.38,-time*.62));
        float drift=noise2(point*vec2(1.95,3.34)+tint+vec2(-time*.52,time*.28));
        float depth=max(0.,vShore.x+.047*(drift-.5));
        float grain=(noise2(point*13.71)-.5)*.41*detail;
        float lens=riverLens(point,vec2(drift,bubbles)-.5,time)*detail;
        color=riverBed(depth,tint,grain,lens);
        float foam=riverFoam(depth,drift,point.x+point.y*.51,time);
        foam+=riverWake(vPosition,walker,wake,bubbles);
        vec3 sight=normalize(eye-vPosition);
        float reflection=1.-smoothstep(.04,.73,sight.y+.28*(drift-.5));
        color=mix(color,vec3(.647,.881,.99),reflection*.37*smoothstep(.0,.185,depth));
        if (vSection < 1.5) {
            // Interference between the broad central impact and the jets.
            vec2 q=vec2(vUV.x*1.33,vUV.y);
            float flank=length(vec2(abs(q.x)-.71,q.y-.09));
            float inner=length(vec2(max(0.,abs(q.x)-.32),q.y+.03));
            float r=min(inner,flank*1.29);
            float impact=1.-smoothstep(.067,.341,r+.157*(bubbles-.5));
            float arc=sin(inner*37.-time*5.46+drift*2.36)+.68*sin(flank*48.-time*6.7+tint*1.78);
            float fringe=smoothstep(.58,1.39,arc)*smoothstep(.26,.68,bubbles);
            foam+=impact*(.49+.41*bubbles)+fringe*(1.-smoothstep(.24,.80,r))*.67;
            color=mix(color,vec3(.17,.702,.748),impact*.54);
        } else {
            // vUV.y is distance along the channel. Its bends remain fixed
            // while white streaks drift downstream into the receiving water.
            float run=vUV.y-time*.88;
            float thread=noise2(vec2(vUV.x*9.3+tint,run*1.79));
            float ripple=sin(run*8.8+thread*3.7+vUV.x*2.1);
            float glint=smoothstep(.76,.992,ripple)*smoothstep(.38,.78,thread);
            color+=vec3(.102,.107,.066)*(thread-.5);
            foam+=.49*glint+vShore.y*smoothstep(.44,.87,bubbles)*(.54+.36*ripple);
        }
        color=mix(color,vec3(.88,.996,.96),min(.96,foam));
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
    float rise = mix(4.6 * phase * (1.0 - phase), phase * 1.43, mist);
    vec3 point = position;
    point.x += color.z * phase * mix(1.0, 0.66, mist);
    point.y += rise * (0.54 + seed * 0.64);
    point.z += phase * (0.46 + seed * 1.31) * mix(1.0, 0.80, mist);
    vec3 view = normalize(eye - point + vec3(0.0, 0.0, 0.0001));
    vec3 right = normalize(vec3(view.z, 0.0, -view.x) + vec3(0.0001, 0.0, 0.0));
    vec3 up = cross(view, right);
    float size = mix((0.038 + seed * 0.057) * (1.0 - phase * 0.41), (0.64 + 0.65 * phase) * (0.84 + seed * 0.27), mist);
    point += right * uv.x * size * mix(.66, 1.52, mist) + up * uv.y * size *
        (1.+(1.-mist)*abs(phase-.5)*1.96);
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
    float alpha = (1.0 - smoothstep(mix(0.34, 0.03, vMist), 1.0, d)) * vLife * mix(0.88, 0.45, vMist);
    if(vMist>.5){
        float veil=sin(vUV.x*5.4+vSeed*23.)*sin(vUV.y*6.1+vLife*1.3);
        alpha*=.84+.16*veil;
    }
    if (alpha < 0.012) discard;
    vec3 color = mix(vec3(.921,.996,.993), vec3(.759,.928,.956), vMist);
    ${haze}
    gl_FragColor = vec4(color, alpha);
}
`;

class WaterMesh {
  private positions: number[] = [];
  private uv: number[] = [];
  private colors: number[] = [];
  private triangles: number[] = [];

  add(x: number, y: number, z: number, u: number, v: number, section: number, b = 0, c = 0, d = 1) {
    const index = this.positions.length / 3;
    this.positions.push(x, y, -z);
    this.uv.push(u, v);
    this.colors.push(section, b, c, d);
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

// The two stones are rooted in the existing headwall, above the passage.
// Their tops interrupt the current at the lip and a quarter of the way down.
function curtain(mesh: WaterMesh, world: Valley, fall: FallPlacement, pool: Pool, id:number) {
  const crest=Math.max(pool.y+1,fall.base+fall.rise),height=crest-pool.y;
  const width=fall.width,opening=clamp(width*.19,.62,1.34);
  const sign=id===1?-1:1;
  const notch=[-.14,-.19,-.12][id%3];
  const tooth={
    x:fall.x+notch*width*sign*.8, y:crest-height*.25,
    z:(fall.z+opening*.81+pool.z)*.5-.24
  };
  function ledge(x:number,y:number,z:number,r:number) {
    const levels=[[0,.78,.48,.51], [.75,1.14,0,.72], [1,.76,.21,1.17]];
    let start=0;
    for (const [j,[h,span,inset,tone]] of levels.entries()) {
      for (let i=0;i<4;i++) {
        const side=i===0||i===3?-1:1;
        const X=x+r*(side*span+.213*Math.sin(i*1.46+j*2));
        const Z=i<2?z+inset+side*.16:fall.z+4.91;
        const Y=y+r*((h-1)*2.14+.16*Math.cos(i*4+j));
        const k=mesh.add(X,Y,Z,tone+side*.086,h,0,width,height,2);
        if(!j&&!i)start=k;
      }
      if(j)for(let i=0;i<4;i++){
        const k=start+j*4+i,l=start+j*4+(i+1)%4;
        mesh.quad(k-4,l-4,k,l);
      }
    }
    for(const k of [start,start+8])mesh.quad(k,k+1,k+3,k+2);
  }
  ledge(fall.x+.33*width*sign,crest-width*.14,fall.z+opening*.34,width*.076);
  ledge(tooth.x,tooth.y+.08,tooth.z,width*.108);

  // A full core, two flanking curtains and a narrow separated thread on
  // either side. Only the two runs that meet the tooth are kicked apart.
  const jets=[
    [-.49,-.435,1,-.095,-.67,.27,0],[-.424,notch+.012,3,-.026,-.11,.09,-.063],
    [notch-.012,.219,5,.017,0,-.19,.065],[.228,.41,3,.044,-.23,.07,0],
    [.429,.5,1,.098,-.49,.31,0]
  ];
  const rows=10;
  for(const [left,right,cols,drift,offset,reach,kick] of jets) {
    for(let j=-1;j<=rows;j++)for(let i=0;i<=cols;i++) {
      const t=Math.max(0,j/rows),s=i*2/cols-1;
      const mid=(left+right)*.5,u=s*(right-left)*.5;
      const source=mid+u,phase=source*width+id*5.2;
      const strike=Math.max(0,2*t-1);
      // Start inside the mouths in springCrests.outflow, whose combined
      // half-span is 3.52 / 9 of the site's width. Fan out past the lip.
      const feed=Math.max(0,1-2*t);
      const spread=.81-.127*Math.sin(Math.PI*t)+.24*t*t+.24*strike;
      const split=kick*strike*(1.5-.95*strike);
      const x=fall.x+sign*width*((.81-.14*feed)*mid+u*spread+drift*t+split)+.078*Math.sin(phase*2.7+3*t);
      const lip=crest+offset+.14*Math.sin(phase*1.42)+.056*Math.cos(phase*3.92);
      const folds=.146*Math.sin(phase*2.4+t*3)+.082*Math.cos(phase*4.56-t*5);
      const inlet=fall.z+opening*(.83+.25*s*s)+folds+feed*width*.058;
      const z=j<0?fall.z+3.6*opening:inlet+(pool.z+reach+folds-inlet)*t;
      const y=j===rows?Math.min(pool.y-.13,world.ground(x,z)-.06):
        lip-(lip-pool.y+.13)*t*t-(j<0?.29:0);
      const k=mesh.add(x,y,z,s,j/rows,0,width,height,source);
      if(i&&j>=0)mesh.quad(k-cols-2,k-cols-1,k-1,k);
    }
  }
  return tooth;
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

function plume(scene: Scene, material: ShaderMaterial, pool: Pool, id: number, tooth:Point & {y:number}) {
  const mesh = new WaterMesh();
  for (let i = 0; i < 38; i++) {
    const seed = ((i * 71 + id * 13 + 11) % 97) / 97;
    const drift = ((i * 49 + 17) % 73) / 73 * 2 - 1;
    const mist = i < 13 ? 1 : 0;
    const strike=i%5===1;
    const x = strike?tooth.x+drift*.52:pool.x + drift * pool.rx * .68;
    const z = (strike?tooth.z:pool.z) - seed * .48;
    const y = (strike?tooth.y:pool.y) + .12 + seed * (mist ? .27 : .31);
    const a = mesh.add(x, y, z, -1, -1, seed, mist, drift * pool.rx * .24);
    mesh.add(x, y, z, 1, -1, seed, mist, drift * pool.rx * .24);
    mesh.add(x, y, z, -1, 1, seed, mist, drift * pool.rx * .24);
    mesh.add(x, y, z, 1, 1, seed, mist, drift * pool.rx * .24);
    mesh.quad(a, a + 1, a + 2, a + 3);
  }
  const spray = mesh.build(`浪花喷雾 ${id + 1}`, scene, material);
  spray.setBoundingInfo(new BoundingInfo(
    new Vector3(pool.x - pool.rx - 1.9, pool.y - .81, -tooth.z - 1.9),
    new Vector3(pool.x + pool.rx + 1.9, tooth.y + 3.5, -pool.z + 3.7)
  ));
  return spray;
}

export class FallsView {
  private readonly scene: Scene;
  readonly water: ShaderMaterial | null;
  private readonly foam: ShaderMaterial | null;
  private readonly foot = new Vector3();
  private readonly still = new Vector4();
  private readonly sites: {pool: Pool; extent: number; body: Mesh; spray: Mesh}[] = [];

  constructor(scene: Scene, world: Valley) {
    this.scene = scene;
    const data: WorldData & {falls?: readonly FallPlacement[]} = world.data;
    const falls = data.falls ?? [];
    this.water = falls.length ? new ShaderMaterial('瀑布、潭面与浅槽', scene,
      {vertexSource: waterVertex, fragmentSource: waterFragment},
      {attributes: ['position', 'uv', 'color'], uniforms: ['worldViewProjection', 'eye', 'time','dusk','walker','wake']}) : null;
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
      const tooth=curtain(mesh, world, fall, pool, i);
      basin(mesh, world, pool);
      stream(mesh, world, pool, outlet);
      const extent = outlet.reduce((reach, p) => Math.max(reach, Math.hypot(p.x - pool.x, p.z - pool.z)), pool.rx);
      this.sites.push({
        pool, extent, body: mesh.build(`瀑布水景 ${i + 1}`, scene, this.water), spray: plume(scene, this.foam, pool, i, tooth)
      });
    }
  }

  update(t: number, hero: Point & {y?:number}, low: boolean, dusk=0, wake:Vector4=this.still): void {
    const eye = this.scene.activeCamera?.globalPosition;
    if (!this.water || !this.foam || !eye) return;
    let anyWater = false;
    let anySpray = false;
    for (const {pool, extent, body, spray} of this.sites) {
      const distance = Math.hypot(hero.x - pool.x, hero.z - pool.z);
      const showWater = distance < (low ? 125 : 210) + extent;
      const showSpray = distance < (low ? 13 : 33) + pool.rx * .4;
      if (body.isEnabled() !== showWater) body.setEnabled(showWater);
      if (spray.isEnabled() !== showSpray) spray.setEnabled(showSpray);
      anyWater ||= showWater;
      anySpray ||= showSpray;
    }
    if (anyWater) {
      this.foot.set(hero.x,hero.y??0,-hero.z);
      this.water.setVector3('walker',this.foot);
      this.water.setVector4('wake',wake);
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
