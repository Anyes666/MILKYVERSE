import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Valley,ZONES} from '../src/world.ts';
import {habitatModels} from '../src/habitatModels.ts';
import {HabitatLayout,habitatRange,refreshStep} from '../src/habitatLayout.ts';

const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const models=habitatModels(),locations=[...ZONES,...w.data.items];

test('山花、穗、蕨、石片、苔与菌菇的网格有厚度，索引有效且无退化三角形',()=>{
 for(const [kind,model] of Object.entries(models)){
   const {positions:p,indices,colors,detail}=model;
   const n=p.length/3;
   assert.equal(colors.length,4*n,kind);assert.equal(detail.length,3*n,kind);
   assert.ok([...p,...colors,...detail].every(Number.isFinite),kind);
   assert.ok(indices.length>0&&indices.length%3===0&&indices.every(i=>i>=0&&i<n),kind);
   for(let axis=0;axis<3;axis++){
     const coords=p.filter((_,i)=>i%3===axis);
     assert.ok(Math.max(...coords)-Math.min(...coords)>.08,kind);
   }
   for(let k=0;k<indices.length;k+=3){
     const a=3*indices[k],b=3*indices[k+1],c=3*indices[k+2];
     const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
     const u=p[c]-p[a],v=p[c+1]-p[a+1],s=p[c+2]-p[a+2];
     assert.ok(Math.hypot(y*s-z*v,z*u-x*s,x*v-y*u)>1e-8,kind+' '+k);
   }
 }
});

test('跨块、切画质与远行后返回保留原位，移动刷新时可见半径内有完整预留',()=>{
 const layout=new HabitatLayout(w),x=3,z=-44;
 const first=[...layout.near(x,z,'high')];
 const shared=first.filter(p=>(p.x-x)**2+(p.z-z)**2<=habitatRange.high**2);
 for(const dx of [-refreshStep,refreshStep]){
   const n=new Set(layout.near(x+dx,z,'high'));
   assert.ok(shared.every(p=>n.has(p)));
 }
 for(const q of ['medium','low'] as const){
   const n=layout.near(x,z,q);
   assert.ok(n.length>0&&n.length<first.length&&n.every(p=>first.includes(p)));
 }
 for(const at of locations)layout.near(at.x,at.z,'high');
 assert.deepEqual(layout.near(x,z,'high'),first);
 assert.deepEqual(new HabitatLayout(w).near(x,z,'high'),first);
});

test('地面根点避开小径中心、互动点、路牌和钟庭鼓印，区域保留特色',()=>{
 const layout=new HabitatLayout(w);
 const avoid=[...w.data.items,...w.data.props.filter(p=>p.k==='Pennant'||p.k==='Sign')];
 const boss=w.data.enemies.find(p=>p.kind==='boss')!;
 const tracks=w.data.paths.flatMap(path=>path.slice(1).map(([x,z],i)=>{
   const dx=path[i][0]-x,dz=path[i][1]-z;
   return {x,z,dx,dz,inv:1/(dx*dx+dz*dz)};
 }));
 for(const at of [...ZONES,...avoid.filter(p=>'k' in p)]){
   const plants=layout.near(at.x,at.z,'high');
   if('name' in at){
     const kinds=new Set(plants.map(s=>s.kind));
     if(at.id==='wind')assert.ok(kinds.has('plume'));
     if(at.id==='bell')assert.ok(kinds.has('petal'));
     if(at.id==='grove')assert.ok(kinds.has('moss')&&kinds.has('fern')&&kinds.has('cap'));
     if(at.id==='camp')assert.ok(kinds.has('rose')&&kinds.has('slate')&&kinds.has('pebble'));
   }
   for(const p of plants){
     assert.equal(p.y,w.ground(p.x,p.z));
     assert.ok((p.x-boss.x)**2+(p.z-boss.z)**2>=7.65**2);
     for(const o of avoid)assert.ok((p.x-o.x)**2+(p.z-o.z)**2>=.8**2);
     for(const t of tracks){
       const u=p.x-t.x,v=p.z-t.z,f=Math.max(0,Math.min(1,(u*t.dx+v*t.dz)*t.inv));
       assert.ok((u-t.dx*f)**2+(v-t.dz*f)**2>=1.03**2);
     }
   }
 }
});

test('全体互动地标与五区分档绘制预算含每株两面接触影，不超出实例缓冲',()=>{
 const layout=new HabitatLayout(w);
 for(const q of ['low','medium','high'] as const){
   for(const at of locations){
     const plants=layout.near(at.x,at.z,q);
     const counts=new Map<string,number>();
     let sum=0;
     for(const p of plants){
       sum+=models[p.kind].indices.length/3+2;
       counts.set(p.kind,(counts.get(p.kind)??0)+1);
     }
     assert.ok(plants.length<=1024&&Math.max(...counts.values())<=512);
     assert.ok(sum<={low:20000,medium:48000,high:96000}[q],at.id+' '+q+' '+sum);
   }
 }
});
