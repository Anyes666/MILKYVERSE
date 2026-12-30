import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {stoneGarden} from '../src/stoneGarden.ts';

test('六种山石与原图鉴、远景的位置和尺寸一致，实例共用网格且不增加三角形预算',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
   scene.useRightHandedSystem=true;
   const glb=readFileSync(new URL('../../game/assets/valley-kit.glb',import.meta.url));
   const kit=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
   const original=(name:string)=>{
     const node=kit.nodes.find((n:{name:string})=>n.name===name);
     const part=kit.meshes[node.mesh].primitives[0];
     return {box:kit.accessors[part.attributes.POSITION],indices:kit.accessors[part.indices].count};
   };
   const meshes=stoneGarden(scene);
   assert.deepEqual(meshes.map(m=>m.name),['Rock0','Rock1','Rock2','Rock3','Rock4','Rock5']);
   for(const [i,m] of meshes.entries()){
     assert.ok(!m.isEnabled()&&!m.parent);
     assert.equal(m.clone('图鉴 '+m.name).geometry,m.geometry);
     const near=original(m.name),far=original('RockLite'+i);
     assert.ok(m.getTotalVertices()<=near.box.count&&m.getTotalIndices()<=near.indices);
     const {minimum,maximum}=m.getBoundingInfo().boundingBox;
     assert.ok(minimum.y<0&&maximum.y>0);
     const actual=[...minimum.asArray(),...maximum.asArray()];
     for(const {box} of [near,far]){
       const expected=[...box.min,...box.max];
       assert.ok(actual.every((v,k)=>Math.abs(v-expected[k])<.015),m.name);
     }
   }
 }finally{scene.dispose();engine.dispose();}
});

test('山石和碎屑全部闭合，三角形、右手系法线及显示色有效，重复生成一致',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
   scene.useRightHandedSystem=true;
   const second=stoneGarden(scene);
   for(const [i,m] of stoneGarden(scene).entries()){
     const p=m.getVerticesData('position')!,n=m.getVerticesData('normal')!;
     const c=m.getVerticesData('color')!,tri=m.getIndices()!;
     assert.equal(n.length,p.length);
     assert.equal(c.length,p.length/3*4);
     assert.ok(tri instanceof Uint16Array);
     assert.deepEqual(tri,second[i].getIndices());
     for(const key of ['position','color','normal'])assert.deepEqual(m.getVerticesData(key),second[i].getVerticesData(key));
     let green=0;
     for(let k=0;k<p.length/3;k++){
       const a=3*k,b=4*k;
       assert.ok(Math.abs(Math.hypot(n[a],n[a+1],n[a+2])-1)<1e-5);
       assert.equal(c[b+3],1);
       for(let j=0;j<3;j++)assert.ok(c[b+j]>=0&&c[b+j]<=1);
       if(c[b+1]-c[b+2]>.135&&c[b+1]-c[b]>.075)green++;
     }
     assert.equal(green>25,i!==2&&i!==5);
     const edges=new Set<number>(),count=p.length/3;
     let volume=0;
     for(let k=0;k<tri.length;k+=3){
       const a=3*tri[k],b=3*tri[k+1],d=3*tri[k+2];
       const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
       const u=p[d]-p[a],v=p[d+1]-p[a+1],w=p[d+2]-p[a+2];
       const l=y*w-z*v,h=z*u-x*w,q=x*v-y*u;
       assert.ok(Math.hypot(l,h,q)>1e-7);
       assert.ok(l*(n[a]+n[b]+n[d])+h*(n[a+1]+n[b+1]+n[d+1])+q*(n[a+2]+n[b+2]+n[d+2])>0);
       volume+=p[a]*l+p[a+1]*h+p[a+2]*q;
       for(let j=0;j<3;j++){
         const from=tri[k+j],to=tri[k+(j+1)%3],edge=from*count+to;
         assert.ok(from<count&&!edges.has(edge));
         edges.add(edge);
       }
     }
     assert.ok(volume>0);
     for(const edge of edges)assert.ok(edges.has((edge%count)*count+Math.floor(edge/count)));
   }
 }finally{scene.dispose();engine.dispose();}
});
