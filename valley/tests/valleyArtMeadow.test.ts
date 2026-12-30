import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Valley} from '../src/world.ts';
import {terrainGeometry} from '../src/terrainTiles.ts';
import {paintSand} from '../src/riverside.ts';

const hook=registerHooks({resolve(id,context,next){
 return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,context);
}});
const {nearMeadow}=await import('../src/valleyArtMeadow.ts');
const {bladeIndices,meadowTiles,tileVertices}=await import('../src/meadowBlades.ts');
const {courtPaint}=await import('../src/valleyGround.ts');
hook.deregister();
const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const {col}=terrainGeometry(w);
paintSand(w,col);

test('草叶两边逐点贴坡，叶片弯曲、渐亮，根静止而叶尖随风',()=>{
 const tile=meadowTiles(w,col,10),indices=bladeIndices(tileVertices);
 const shots=[[3,-44],[12,-44],[-189,216],[176,225],[184.2,242.6],[61,155]];
 let shortest=1,tallest=0,curved=0,total=0;
 for(const [x,z] of shots){
   let triangles=0;
   for(let i=-5;i<5;i++)for(let j=-5;j<5;j++){
     const {positions:p,colors:c}=tile(Math.round(x/4)+i,Math.round(z/4)+j);
     const count=p.length/3;
     assert.ok(count<=tileVertices&&count%7===0&&c.length===count*4);
     triangles+=count/7*5;
     for(let a=0;a<count;a+=7){
       for(let v=a;v<a+7;v++){
         const k=3*v,b=4*v,y=p[k+1]-w.ground(p[k],-p[k+2]);
         if(v<a+2){
           assert.ok(Math.abs(y+.012)<.0001);
           assert.equal(c[b+3],-3);
         }
         for(let n=0;n<3;n++)assert.ok(c[b+n]>=0&&c[b+n]<=1);
       }
       const b=a*4;
       assert.ok(c[b+3]>c[b+11]&&c[b+11]>c[b+19]&&c[b+19]>c[b+27]&&c[b+27]>=-4);
       assert.ok(c[b+1]<c[b+9]&&c[b+9]<c[b+17]&&c[b+17]<c[b+25]);
       const k=a*3,tip=p[k+19]-w.ground(p[k+18],-p[k+20]);
       assert.ok(tip>.017&&tip<.347);
       shortest=Math.min(shortest,tip);tallest=Math.max(tallest,tip);
       const dx=p[k+18]-(p[k]+p[k+3])/2,dz=p[k+20]-(p[k+2]+p[k+5])/2;
       const mx=(p[k+6]+p[k+9]-p[k]-p[k+3])/2,mz=(p[k+8]+p[k+11]-p[k+2]-p[k+5])/2;
       if(Math.hypot(dx*.46-mx,dz*.46-mz)>.012)curved++;
       total++;
     }
     for(let n=0;n<count/7*15;n+=3){
       const a=3*indices[n],b=3*indices[n+1],d=3*indices[n+2];
       const u=p[b]-p[a],v=p[b+1]-p[a+1],s=p[b+2]-p[a+2];
       const r=p[d]-p[a],t=p[d+1]-p[a+1],h=p[d+2]-p[a+2];
       assert.ok(Math.hypot(v*h-s*t,s*r-u*h,u*t-v*r)>1e-8);
     }
   }
   assert.ok(triangles>=16000&&triangles<=40000,x+','+z+' '+triangles);
 }
 assert.ok(shortest<.07&&tallest>.29&&curved>.86*total);
});

test('石板、山台、建筑、水线及道路中心无草，斜坡按两轴判定',()=>{
 const tile=meadowTiles(w,col,10);
 const points=[courtPaint,...w.data.platforms,...w.data.village.filter(p=>p.k.endsWith('House')),
   ...w.data.falls.map(p=>p.pool),w.data.bridge,{x:-6.2,z:-14.2},{x:3,z:-44}];
 const tracks=w.data.paths.flatMap(path=>path.slice(1).map(([x,z],i)=>{
   const dx=path[i][0]-x,dz=path[i][1]-z;
   return {x,z,dx,dz,inv:1/Math.max(.001,dx*dx+dz*dz)};
 }));
 let nearCourt=0;
 for(const point of points){
   for(let i=-5;i<5;i++)for(let j=-5;j<5;j++){
     const {positions:p}=tile(Math.round(point.x/4)+i,Math.round(point.z/4)+j);
     for(let n=0;n<p.length;n+=3){
       const x=p[n],z=-p[n+2],radius=Math.hypot(x-courtPaint.x,z-courtPaint.z);
       assert.ok(radius>14.7);
       if(radius<18)nearCourt++;
       for(const o of w.data.platforms)assert.ok((x-o.x)**2+(z-o.z)**2>o.r**2);
       for(const {pool:o} of w.data.falls)assert.ok(((x-o.x)/o.rx)**2+((z-o.z)/o.rz)**2>1);
       if(n%21!==0)continue;
       assert.ok(!w.deep(x,z));
       for(const o of w.nearby(x,z))assert.ok((x-o.x)**2+(z-o.z)**2>o.c**2);
       for(const t of tracks){
         const dx=x-t.x,dz=z-t.z,f=Math.max(0,Math.min(1,(dx*t.dx+dz*t.dz)*t.inv));
         assert.ok((dx-t.dx*f)**2+(dz-t.dz*f)**2>1.85**2);
       }
     }
   }
 }
 assert.ok(nearCourt>0);
 const grid={x:0,z:0,nx:2,nz:2,step:8,heights:[0,350,350,700]};
 const slope=new Valley({...w.data,grid,props:[],village:[],items:[],platforms:[]});
 const dry=Array.from({length:16},(_,i)=>i%4===3?1:0);
 assert.equal(meadowTiles(slope,dry,10)(0,0).positions.length,0);
 grid.heights.fill(0);
 assert.ok(meadowTiles(slope,dry,10)(0,0).positions.length>0);
 assert.equal(meadowTiles(slope,Array(16).fill(0),10)(0,0).positions.length,0);
});

test('低档关闭，静止和边界轻微抖动不上传，换块只重算新行，远行返回原样',()=>{
 const tiles=meadowTiles(w,col,10),shared=tiles(-1,-1);
 for(let i=-5;i<5;i++)for(let j=-5;j<5;j++)tiles(i+1,j);
 assert.equal(tiles(-1,-1),shared);
 tiles(9,9);
 assert.notEqual(tiles(-1,-1),shared);
 assert.deepEqual(tiles(-1,-1),shared);
 const engine=new NullEngine();
 try{
   const scene=new Scene(engine),mat=new ShaderMaterial('test',scene,{vertexSource:'',fragmentSource:''},{});
   const meadow=nearMeadow(w,col,mat),mesh=scene.meshes[0];
   let uploads=0;
   const update=mesh.updateVerticesData.bind(mesh);
   mesh.updateVerticesData=(...args)=>{uploads++;return update(...args);};
   meadow.setReduced(true);meadow.focus(12,-44);
   assert.ok(!mesh.isEnabled());assert.equal(uploads,0);
   meadow.setReduced(false);meadow.focus(12,-44);
   assert.ok(mesh.isEnabled());assert.equal(uploads,2);
   const count=mesh.subMeshes[0].indexCount;
   assert.ok(count>0&&count<=120000);
   const snapshot=()=>mesh.getVerticesData('position')!.slice(0,count/15*21);
   const first=snapshot();
   for(const x of [12,13.95,14.05,13.92])meadow.focus(x,-44);
   assert.equal(uploads,2);
   meadow.focus(14.5,-44);assert.equal(uploads,4);
   meadow.focus(14,-44);assert.equal(uploads,4);
   meadow.focus(-189,216);meadow.focus(12,-44);
   assert.equal(mesh.subMeshes[0].indexCount,count);
   assert.deepEqual(snapshot(),first);
 }finally{engine.dispose();}
});
