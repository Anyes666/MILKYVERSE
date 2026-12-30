import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Frustum} from '@babylonjs/core/Maths/math.frustum.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Valley,ZONES} from '../src/world.ts';
import {bounds,maxCameraZoom} from '../src/space.ts';
import {riverSurface} from '../src/riverside.ts';
import {ridgeScenery} from '../src/ridgeSettlements.ts';
import {ValleyRidges} from '../src/valleyRidges.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const before=JSON.stringify(world.data);
const {patches,props}=ridgeScenery(world);
const {x0,x1,z0,z1}=bounds;
const qualities=['high','medium','low'] as const;
const g=world.data.grid,right=g.x+g.step*(g.nx-1),north=g.z+g.step*(g.nz-1);

test('山口的树、矮丛和石头都落在三档地形共用的采样点',()=>{
  assert.equal(props.length,580);
  assert.deepEqual(['Tree','Rock','Shrub'].map(s=>props.filter(p=>p.k.startsWith(s)).length),[155,170,255]);
  const key=(x:number,z:number)=>Math.round(x*1e4)+','+Math.round(z*1e4);
  for(const q of qualities){
    const anchors=new Map<string,number>();
    for(const {positions,ink,indices} of patches)for(const i of indices[q]){
      if(ink[4*i+3]>=.5)continue;
      anchors.set(key(positions[3*i],-positions[3*i+2]),positions[3*i+1]);
    }
    for(const p of props){
      assert.equal(p.c,0);
      const reach=Math.hypot(Math.max(0,x0-p.x,p.x-x1),Math.max(0,z0-p.z,p.z-z1));
      assert.ok(reach>=maxCameraZoom+2.2);
      const anchor=anchors.get(key(p.x,p.z));
      assert.ok(anchor!==undefined&&anchor-p.y>.08&&anchor-p.y<.455,q+' '+JSON.stringify(p));
    }
  }
  assert.equal(JSON.stringify(world.data),before);
});

test('远山与河湾逐点衔接原地形，山体、树木和聚落留在通行范围外',()=>{
  assert.equal(JSON.stringify(world.data),before);
  const lip=new Set<number>(),skirt=new Set<number>();
  for(const {positions:p,ink,normals,indices} of patches){
    const n=p.length/3;
    assert.ok(n>0&&n<65536&&Number.isInteger(n));
    assert.equal(ink.length,n*4);
    assert.equal(normals.length,p.length);
    assert.ok(p.every(Number.isFinite)&&ink.every(Number.isFinite)&&normals.every(Number.isFinite));
    // One separating plane per whole batch also excludes triangles spanning
    // a corner between two individually legal vertices.
    const xs=p.filter((_,i)=>i%3===0),zs=p.filter((_,i)=>i%3===2);
    assert.ok(Math.max(...xs)<=g.x||Math.min(...xs)>=right||
      Math.max(...zs)<=-north||Math.min(...zs)>=-g.z);
    for(const q of qualities){
      assert.equal(indices[q].length%3,0);
      assert.ok(indices[q].every(i=>Number.isInteger(i)&&i>=0&&i<n));
    }
    for(let i=0;i<n;i++){
      const x=p[i*3],y=p[i*3+1],z=-p[i*3+2],kind=ink[i*4+3];
      const d=Math.hypot(Math.max(0,x0-x,x-x1),Math.max(0,z0-z,z-z1));
      assert.ok(x<=g.x||x>=right||z<=g.z||z>=north);
      if(kind!==0&&kind!==2)assert.ok(d>maxCameraZoom);
      if(kind!==0)continue;
      if(d<=maxCameraZoom)assert.ok(y<=world.ground(x,z)+.00001);
      if(x!==g.x&&x!==right&&z!==g.z&&z!==north)continue;
      const k=(x-g.x)/g.step+(z-g.z)*g.nx/g.step,h=g.heights[k]/100;
      if(Math.abs(y-h)<.00001)lip.add(k);
      if(y<h-10)skirt.add(k);
    }
  }
  assert.equal(lip.size,2*(g.nx+g.nz-2));
  assert.deepEqual(lip,skirt);
  const river=riverSurface(world).points,estuary=patches.find(p=>p.ink[3]===2)!;
  const edge=river.findIndex((v,i)=>i%3===2&&v!==river[2])-2;
  assert.ok(edge>0);
  assert.deepEqual(estuary.positions.slice(0,edge),river.slice(0,edge));
  const water=riverSurface(world).colors;
  for(let i=0;i<edge/3;i++){
    assert.deepEqual(estuary.ink.slice(i*4,i*4+3),water.slice(i*4,i*4+3));
    assert.equal(estuary.ink[i*4+3],2);
  }
});

test('各画质的地形环只在裙边底部和最远一圈留有单面边',()=>{
  // Weld identical sector boundaries for this check, including all corners.
  const vertices=new Map<string,number>(),allowed:boolean[]=[];
  const terrain=patches.filter(p=>p.ink[3]===0).map(({positions:p,ink,indices})=>{
    const ids:number[]=[];
    for(let i=0;i<p.length/3&&ink[i*4+3]===0;i++){
      const x=p[3*i],y=p[3*i+1],z=-p[3*i+2],key=[x,y,z].join(',');
      if(!vertices.has(key)){
        vertices.set(key,vertices.size);
        allowed.push(Math.hypot(x+3,z-195)>738||
          ((x===g.x||x===right||z===g.z||z===north)&&y<world.ground(x,z)-10));
      }
      ids.push(vertices.get(key)!);
    }
    return {ids,indices};
  });
  for(const q of qualities){
    const edges=new Map<number,number>(),size=vertices.size;
    for(const {ids,indices} of terrain){
      const list=indices[q];
      for(let i=0;i<list.length;i+=3){
        if(list[i]>=ids.length)break;
        for(let j=0;j<3;j++){
          const a=ids[list[i+j]],b=ids[list[i+(j+1)%3]];
          const k=Math.min(a,b)*size+Math.max(a,b);
          edges.set(k,(edges.get(k)??0)+1);
        }
      }
    }
    assert.ok(edges.size>40000);
    for(const [k,n] of edges)if(n!==2)
      assert.ok(n===1&&allowed[Math.floor(k/size)]&&allowed[k%size],q+' seam '+k);
  }
});

test('跨谷对角线超出远裁剪面时，外裙仍覆盖地平线下沿',()=>{
  const rim:{x:number,z:number,bottom:number}[]=[];
  for(const {positions:p,ink} of patches)for(let i=0;i<p.length/3;i++){
    if(ink[4*i+3]!==0||p[3*i+1]>-10)continue;
    rim.push({x:p[3*i],z:-p[3*i+2],bottom:p[3*i+1]});
  }
  const eyes=[...ZONES,...world.data.platforms];
  const boundary:{x:number,z:number}[]=[];
  for(let x=x0;x<=x1;x+=g.step)for(const z of [z0,z1])boundary.push({x,z});
  for(let z=z0;z<=z1;z+=g.step)for(const x of [x0,x1])boundary.push({x,z});
  let rays=0,clearance=Infinity;
  for(const a of [...eyes,...boundary]){
    // Bound both the horizontal and the vertical camera offsets from above.
    // 637 m leaves 13 m for height differences and mesh interpolation.
    const y=world.floor(a.x,a.z,Infinity,true)+maxCameraZoom+6;
    for(const b of rim){
      const dx=b.x-a.x,dz=b.z-a.z,span=Math.sqrt(dx*dx+dz*dz),d=span+maxCameraZoom;
      if(d<=637)continue;
      const u=(d-637)/span,h=world.ground(b.x-u*dx,b.z-u*dz);
      clearance=Math.min(clearance,y+(h-y)*d/637-b.bottom);
      rays++;
    }
  }
  assert.ok(rays>18000&&clearance>5,JSON.stringify({rays,clearance}));
});

test('五区、四角、地图中心及高台环视时远景预算与画质切换',()=>{
  const engine=new NullEngine({renderWidth:1920,renderHeight:1080});
  const scene=new Scene(engine);scene.useRightHandedSystem=true;
  try{
    const camera=new FreeCamera('高处环视',new Vector3(0,3,40),scene);
    camera.fov=.85;camera.minZ=.09;camera.maxZ=650;
    const backdrop=new ValleyRidges(scene,world);
    const spots=[...ZONES,...[x0,x1].flatMap(x=>[z0,z1].map(z=>({x,z}))),{x:-3,z:195},...world.data.platforms];
    const coast=scene.getMeshByName('南湾 · 行舟石滩')!;
    assert.ok(coast&&!coast.isPickable);
    const meshes=scene.meshes.filter(m=>m!==coast);
    assert.equal(meshes.length,patches.length);
    assert.ok(meshes.length<=26&&meshes.every(m=>!m.isPickable));
    for(const q of qualities){
      let peak=0,min=Infinity,withShore=0;
      for(const {x,z} of spots)for(let j=0;j<36;j++){
        const a=j*Math.PI/18;
        camera.position.set(x,world.floor(x,z,Infinity,true)+8,-z);
        camera.setTarget(camera.position.add(new Vector3(Math.sin(a),.033,-Math.cos(a))));
        backdrop.update(camera.position,j,j/35,q);
        const planes=Frustum.GetPlanes(camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true)));
        let triangles=0;
        for(const m of meshes)if(m.isInFrustum(planes))triangles+=m.subMeshes[0].indexCount/3;
        peak=Math.max(peak,triangles);min=Math.min(min,triangles);
        if(coast.isEnabled()&&coast.isInFrustum(planes))withShore=Math.max(withShore,triangles+coast.subMeshes[0].indexCount/3);
      }
      assert.ok(withShore>0&&withShore<={high:120000,medium:76000,low:46000}[q],q+' inlet '+withShore);
      assert.ok(min>0&&peak<={high:120000,medium:76000,low:46000}[q],q+' '+peak);
    }
    backdrop.update(camera.position,1,0,'high');
    assert.equal(scene.meshes.length,meshes.length+1);
    const after=scene.meshes.filter(m=>m!==coast);
    for(let i=0;i<meshes.length;i++){
      assert.equal(after[i],meshes[i]);
      assert.equal(meshes[i].subMeshes[0].indexCount,patches[i].indices.high.length);
      assert.equal(meshes[i].subMeshes[0].indexStart,0);
    }
  }finally{
    scene.dispose();engine.dispose();
  }
});
