import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {Valley} from '../src/world.ts';
import {bounds,maxCameraZoom} from '../src/space.ts';
import {channel,inlet,tide} from '../src/ridgeTerrain.ts';
import {ridgeScenery} from '../src/ridgeSettlements.ts';
import {makeShore,sailAt,shoreline} from '../src/inletShore.ts';

const valley=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const banks=shoreline(ridgeScenery(valley).patches),shore=makeShore(banks);

test('南湾 · 两岸的苔石和芦苇落在河口与山脚的交线上',()=>{
  for(const side of [-1,1]){
    const shore=banks.filter(p=>p.side===side);
    assert.ok(shore.length>=39&&shore[0].z<75&&shore.at(-1)!.z>116);
    for(const p of shore){
      const d=p.z-66,r=(p.x-channel(d))*p.side;
      assert.ok(r>2.8&&r<=inlet(d)*1.27);
      assert.ok(Math.abs(p.y-tide(d))<1e-5);
    }
  }
  const n=shore.positions.length/3;
  assert.equal(shore.colors.length,n*4);
  assert.ok(n<65536&&shore.indices.length<48000);
  assert.ok(shore.indices.every(i=>Number.isInteger(i)&&i>=0&&i<n));
  assert.ok(shore.positions.every((v,i)=>isFinite(v)&&(i%3!==2||v>maxCameraZoom-bounds.z0)));
  assert.ok(shore.colors.every(v=>isFinite(v)));
});

test('归帆邮船 · 实际船体两分钟摇摆保持吃水，不碰两岸礁石',()=>{
  // Local -Z is the bow. Use the rendering engine's YXZ rotation and
  // every vertex, including the low end of the rudder and the lanterns.
  const b=readFileSync(new URL('../../game/assets/valley-skiff.glb',import.meta.url));
  const size=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+size));
  assert.deepEqual(g.nodes,[{mesh:0,name:'PostSkiff'}]);
  const prim=g.meshes[0].primitives[0],a=g.accessors[prim.attributes.POSITION],view=g.bufferViews[a.bufferView];
  assert.ok(g.accessors[prim.indices].count/3<32000);
  assert.equal(a.componentType,5126);assert.equal(a.type,'VEC3');
  const start=size+28+(view.byteOffset??0)+(a.byteOffset??0),local=new Float32Array(3*a.count);
  for(let i=0;i<a.count;i++)for(let j=0;j<3;j++)local[3*i+j]=b.readFloatLE(start+i*(view.byteStride??12)+4*j);
  // A single east/west envelope would flatten the bend onto the hull.
  // Bound the actual bank triangles in transverse strips with a 55 cm
  // guard on both ends, also covering the foliage displacement.
  const left=new Float64Array(120).fill(-Infinity),right=new Float64Array(120).fill(Infinity);
  const band=(z:number)=>Math.floor((z-94)*10);
  for(let i=0;i<shore.indices.length;i+=3){
    const vs=shore.indices.slice(i,i+3);
    const xs=vs.map(v=>shore.positions[v*3]),zs=vs.map(v=>shore.positions[v*3+2]);
    for(let j=Math.max(0,band(Math.min(...zs)-.55));j<=Math.min(119,band(Math.max(...zs)+.55));j++){
      if(xs[0]<channel(zs[0]-66))left[j]=Math.max(Math.max(...xs)+.14,left[j]);
      else right[j]=Math.min(Math.min(...xs)-.14,right[j]);
    }
  }
  assert.ok(left.some(isFinite)&&right.some(isFinite));
  let clearance=Infinity,ratio=0,low=0,high=-Infinity;
  for(let t=0;t<=360;t++){
    const p=sailAt(t/3),r=Matrix.RotationYawPitchRoll(-p.heading,p.pitch,p.roll).m;
    let draft=Infinity,top=0;
    for(let i=0;i<local.length;i+=3){
      const u=local[i],v=local[i+1],w=local[i+2];
      const x=p.x+r[0]*u+r[4]*v+r[8]*w,y=p.y+r[1]*u+r[5]*v+r[9]*w,z=p.z+r[2]*u+r[6]*v+r[10]*w;
      if(Math.abs(z-100)>6)assert.fail('船体超出实测码头');
      const d=z-66,h=y-tide(d);
      draft=Math.min(h,draft);top=Math.max(h,top);
      clearance=Math.min(clearance,x-left[band(z)],right[band(z)]-x);
      ratio=Math.max(ratio,Math.abs(x-channel(d))/inlet(d));
    }
    low=Math.min(low,draft);high=Math.max(high,draft);
    assert.ok(top>7.3);
  }
  const report=JSON.stringify({clearance,ratio,low,high});
  assert.ok(clearance>.45&&ratio<.95&&low>-.94&&high<-.35,report);
});

