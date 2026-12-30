import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {Vector3,Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {Plane} from '@babylonjs/core/Maths/math.plane.js';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Valley,riverX,waterY} from '../src/world.ts';
import {paintSand} from '../src/riverside.ts';
import {terrainGeometry} from '../src/terrainTiles.ts';

const hook=registerHooks({resolve(id,context,next){
 return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,context);
}});
const {tangentMirror,mirrorReach,RiverGlass,reflectFrustum}=await import('../src/riverGlass.ts');
const {slopeTiles,slopeTuft,slopeDistance,swardCapacity,swardWidth}=await import('../src/grassSlope.ts');
hook.deregister();
const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const {col}=terrainGeometry(world);
paintSand(world,col);

test('镜外树冠位于反射可见面，点与镜像平面的有符号距离一致',()=>{
 const out:Plane[]=[];
 for(let z=-65;z<=238;z+=3){
   const plane=tangentMirror(z),mirror=Matrix.Reflection(plane);
   const planes=[new Plane(.5,-1,.3,3).normalize(),new Plane(.4,1,-.5,9).normalize()];
   assert.equal(reflectFrustum(planes,plane,out),out);
   for(let j=0;j<2;j++)for(let y=0;y<28;y+=1.3){
     const p=new Vector3(14.9,y,-z+19.56);
     const rd=planes[j].dotCoordinate(Vector3.TransformCoordinates(p,mirror));
     assert.ok(Math.abs(rd-out[j].dotCoordinate(p))<.00014);
   }
 }
 const r=reflectFrustum([new Plane(0,-1,0,3)],new Plane(0,-1,0,0),out);
 assert.equal(r.length,1);
 assert.ok(r[0].dotCoordinate(new Vector3(0,8,-3))>0);
});
test('水镜平面贴合溪流中心线，反射两次回原点',()=>{
 for(let z=-64;z<=244;z+=2){
   const x=riverX(z),y=waterY(z),plane=tangentMirror(z);
   const bed=new Vector3(x,y,-z),source=bed.add(new Vector3(1.4,2.15,.6));
   assert.ok(Math.abs(plane.signedDistanceTo(bed))<1e-5);
   const m=Matrix.Reflection(plane),mirror=Vector3.TransformCoordinates(source,m);
   assert.ok(mirror.y<y-2.06);
   assert.ok(Vector3.Distance(source,Vector3.TransformCoordinates(mirror,m))<1e-4);
 }
});
test('高档水镜只在河岸和可见方向绘制，视野转开和来回切档不会积累纹理',()=>{
 const eye=new Vector3(riverX(2)+6,2.7,-2),away=new Vector3(177,11,-229);
 const reject=[new Plane(1,0,0,-3)];
 assert.equal(mirrorReach(eye,[],world),1);
 assert.equal(mirrorReach(eye,reject,world),0);
 assert.equal(mirrorReach(away,[],world),0);
 assert.equal(mirrorReach(eye,[],{ground:(x,z)=>x>eye.x-2&&x<eye.x-.05?9:world.ground(x,z)}),0);
 const engine=new NullEngine();
 try{
   const scene=new Scene(engine),water=new ShaderMaterial('water',scene,{vertexSource:'',fragmentSource:''},{});
   const mirror=new RiverGlass(scene,world,water,[]),initial=scene.textures.length;
   for(let i=0;i<4;i++){
     mirror.quality('high');mirror.prepare(eye,[]);mirror.submit(eye);mirror.prepare(eye,[]);mirror.submit(eye);
     assert.equal(scene.customRenderTargets.length,1);
     assert.equal(scene.textures.length,initial+1);
     mirror.prepare(away,[]);mirror.submit(away);assert.equal(scene.customRenderTargets.length,0);
     mirror.prepare(eye,[]);mirror.submit(eye);mirror.quality(i%2?'medium':'low');
     assert.equal(scene.customRenderTargets.length,0);
     assert.equal(scene.textures.length,initial);
   }
 }finally{engine.dispose();}
});
test('新增草层在六片山坡、河滩和钟庭逐点核对根部与坡面，中档子集稳定',()=>{
 const tile=slopeTiles(world,col),fan=slopeTuft();
 assert.equal(fan.pos.length,6*5*3);assert.equal(fan.indices.length,6*3*3);
 let n=0,buried=0,total=0;
 for(const [x,z] of [[12,-44],[-7,3],[-185,238],[5,419],[178,227],[127,284]]){
   const origin=tile(Math.round(x/4),Math.round(z/4));
   let area=0,medium=0;
   for(let j=-swardWidth/2;j<swardWidth/2;j++)for(let i=-swardWidth/2;i<swardWidth/2;i++){
     const data=tile(Math.round(x/4)+i,Math.round(z/4)+j);
     const m=data.matrix;
     assert.ok(m.every(Number.isFinite)&&data.half<=m.length/16&&m.length%16===0);
     area+=m.length/16;if(slopeDistance(i,j)<=14.6)medium+=data.half;
     for(let a=0;a<m.length;a+=16){
       const x0=m[a+12],y0=m[a+13],z0=-m[a+14];
       const depth=world.ground(x0,z0)-y0;
       assert.ok(depth>=-.0001&&depth<=.35*m[a+5]+.0001);
       assert.ok(!world.deep(x0,z0));
       assert.ok(Math.hypot(x0-5,z0-419)>15.35);
       n++;
       for(let b=0;b<30;b++)if(b%5<2){
         const [u,v,w]=[fan.pos[3*b],fan.pos[3*b+1],fan.pos[3*b+2]];
         const root=world.ground(x0+m[a]*u+m[a+8]*w,z0-m[a+2]*u-m[a+10]*w);
         const air=y0+v*m[a+5]+m[a+1]*u+m[a+9]*w-root;
         assert.ok(air<.0001,'floating foot '+[x0,z0,air]);
         if(air<=0)buried++;total++;
       }
     }
   }
   assert.ok(area<=swardCapacity&&medium>0&&medium<area*.58);
   assert.equal(tile(Math.round(x/4),Math.round(z/4)),origin);
 }
 assert.ok(n>40000&&buried/total>.999);
 const old=tile(-1,0);tile(-1+swardWidth,0);
 const replacement=tile(-1,0);assert.notEqual(old,replacement);assert.deepEqual(old,replacement);
});
