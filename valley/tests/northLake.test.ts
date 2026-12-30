import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Valley} from '../src/world.ts';
import {lakeY} from '../src/ridgeTerrain.ts';
import {ridgeScenery} from '../src/ridgeSettlements.ts';
import {ValleyRidges} from '../src/valleyRidges.ts';
import {lakeLandscape} from '../src/northLakeLand.ts';
import {reflectRange,width,height} from '../src/northLakeMirror.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const {patches,props}=ridgeScenery(world);
const landscape=lakeLandscape(patches);
const {lake,bluff,falls}=landscape;
const qualities=['high','medium','low'] as const;

test('玄月湖每档水线沿本档山体闭合，扇区接缝不露水边',()=>{
  const heights=new Map<string,number>();
  const key=(p:number[],i:number)=>p[i*3]+','+p[i*3+2];
  for(const {positions:p,ink} of patches){
    for(let i=0;i<p.length/3&&ink[i*4+3]===0;i++){
      if(p[i*3+2]<-479)heights.set(key(p,i),p[i*3+1]);
    }
  }
  const p=lake.positions;
  let deep=0;
  for(let i=0;i<p.length/3;i++){
    assert.equal(p[i*3+1],lakeY);
    assert.ok(Math.abs(lakeY-lake.ink[i*4]-heights.get(key(p,i))!)<1e-5);
    if(lake.ink[i*4]>6)deep++;
  }
  assert.ok(deep>135);
  for(const q of qualities){
    const edges=new Map<string,number>(),f=lake.indices[q];
    for(let k=0;k<f.length;k+=3)for(let j=0;j<3;j++){
      const a=f[k+j],b=f[k+(j+1)%3];
      const edge=[key(p,a),key(p,b)].sort().join('/');
      if(edges.has(edge))edges.delete(edge);
      else edges.set(edge,Math.max(lake.ink[a*4],lake.ink[b*4]));
    }
    assert.ok(edges.size>20);
    for(const [edge,d] of edges)assert.ok(d<=0,q+' '+edge+' depth '+d);
  }
});

test('玄月湖岸的杉树均落在本档山地或石台上，树根高于水面',()=>{
  const p=bluff.positions;
  const key=(x:number,z:number)=>x.toFixed(4)+','+z.toFixed(4);
  for(const q of qualities){
    const support=new Map<string,number>();
    for(const patch of [...patches,bluff]){
      const v=patch.positions;
      for(const i of patch.indices[q]){
        if(patch.ink[i*4+3]!==0||v[i*3+2]>-479)continue;
        const k=key(v[3*i],v[3*i+2]);
        support.set(k,Math.max(support.get(k)??-Infinity,v[3*i+1]));
      }
    }
    const used=new Set(bluff.indices[q]);
    let roots=0;
    for(let i=0;i<p.length/3;i++){
      // Each trunk has a four-cornered base and a single tip.
      if(!used.has(i)||bluff.ink[i*4+3]!==2)continue;
      const k=key((p[i*3]+p[i*3+6])/2,(p[i*3+2]+p[i*3+8])/2);
      assert.ok(p[i*3+1]>lakeY&&support.get(k)!>p[i*3+1],q+' '+k);
      i+=4;roots++;
    }
    assert.ok(roots>35);
  }
});

test('玄月湖倒影在初始化时从实际山体和落水面生成，水幕向南接入湖中',()=>{
  const pic=reflectRange(patches,bluff,falls);
  assert.equal(pic.byteLength,4*width*height);
  assert.ok(pic.byteLength<=524288);
  let coverage=0,white=0;
  for(let i=0;i<pic.length;i+=4){
    if(pic[i+3])coverage++;
    if(pic[i]>151&&pic[i+1]>236&&pic[i+2]>244)white++;
  }
  assert.ok(coverage>width*height*.14&&coverage<width*height*.87&&white>125);
  const lips=new Map<number,number>(),ends=new Map<number,number>();
  for(let i=0;i<falls.positions.length/3;i++){
    const t=falls.ink[i*4+1],id=falls.ink[i*4+3];
    if(t===0)lips.set(id,-falls.positions[3*i+2]);
    if(t===1)ends.set(id,-falls.positions[3*i+2]);
  }
  assert.ok(lips.size>=4);
  for(const [id,z] of lips)assert.ok(z-ends.get(id)!>7);
  assert.ok(falls.positions.some((y,i)=>i%3===1&&y<lakeY));
});

test('玄月湖四批绘制按档切换，留在通行区之外且不新增渲染目标',()=>{
  assert.equal(props.length,580);
  for(const mesh of Object.values(landscape)){
    const n=mesh.positions.length/3;
    assert.ok(n>0&&n<65536&&mesh.ink.length===n*4);
    assert.ok(mesh.positions.every((v,i)=>Number.isFinite(v)&&(i%3!==2||v<=-479)));
    assert.ok(mesh.ink.every(Number.isFinite));
    for(const q of qualities)assert.ok(mesh.indices[q].every(i=>i>=0&&i<n&&Number.isInteger(i)));
  }
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const ridges=new ValleyRidges(scene,world,undefined,true);
    const added=scene.meshes.filter(m=>m.name.startsWith('玄月湖'));
    assert.equal(added.length,4);
    assert.equal(scene.customRenderTargets.length,0);
    for(const q of [...qualities,'high'] as const){
      ridges.update(new Vector3(5,41,-435),2,.7,q);
      assert.ok(added.every(m=>m.isEnabled()&&!m.isPickable));
      const tris=added.reduce((n,m)=>n+m.subMeshes[0].indexCount/3,0);
      assert.equal(tris,Object.values(landscape).reduce((n,m)=>n+m.indices[q].length/3,0));
      assert.ok(tris>0&&tris<={high:70000,medium:51000,low:30000}[q]);
    }
    ridges.update(new Vector3(5,10,40),3,1,'high');
    assert.ok(added.every(m=>!m.isEnabled()));
  }finally{scene.dispose();engine.dispose();}
});
