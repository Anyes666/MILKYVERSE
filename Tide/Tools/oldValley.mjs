// Rebuild from the very same address resolver and carving recipes used in 1.0.
import fs from 'node:fs';
import {Valley,solidAt,waterY} from '../../valley/src/world.ts';
import {layOut,district} from '../../valley/src/field/survey.ts';
import {lanes} from '../../valley/src/field/lanes/plan.ts';
import {planWards} from '../../valley/src/field/ward/plan.ts';
import {Carving} from '../../valley/src/field/ward/carving.ts';
import {landmark} from '../../valley/src/field/ward/towers.ts';
import {scenes} from '../../valley/src/field/ward/scenes.ts';
const out = new URL('../Assets/Resources/OldValley/',import.meta.url);
fs.mkdirSync(out,{recursive:true});
const data=JSON.parse(fs.readFileSync(new URL('../../game/assets/valley.json',import.meta.url)));
import {Adventure} from '../../valley/src/simulation.ts';
import {MemoryJournal,initial} from '../../valley/src/save.ts';
const w=new Valley(data);
new Adventure(w,initial(),new MemoryJournal());
const sites=layOut(w), plan=planWards(w,sites);
w.addObstacles(plan.solids);
const original=JSON.parse(fs.readFileSync(new URL('../../verification/valley/unified-1/map/survey.json',import.meta.url)));
if(sites.length!==141||new Set(sites.map(p=>p.x+' '+p.z)).size!==119||original.details.some(p=>!sites.some(s=>s.id===p.id&&Math.hypot(p.x-s.x,p.z-s.z)<.005)))throw Error('Original addresses changed');
const file=(name,value)=>fs.writeFileSync(new URL(name,out),value);
const clean=(k,v)=>typeof v==='number'?+v.toFixed(4):v;
const all=lanes(w,sites);
// Bake an eight-bit wear mask in old rule space. No floating ribbon geometry,
// no hard joins between districts or extra colliders on sloping terrain.
const N=2048,mask=Buffer.alloc(N*N),factor=N/768;
for(const path of all)for(let i=1;i<path.length;i++){
 const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z;
 const x0=(a.x+384)*factor,z0=(a.z+160)*factor;
 const len2=dx*dx+dz*dz||1;
 const r=Math.ceil((2.8+Math.sqrt(len2))*factor);
 for(let j=Math.floor(z0)-r;j<=z0+r;j++)for(let k=Math.floor(x0)-r;k<=x0+r;k++){
   if(k<0||k>=N||j<0||j>=N)continue;
   const x=(k+.5-x0)/factor,z=(j+.5-z0)/factor;
   const t=Math.max(0,Math.min(1,(x*dx+z*dz)/len2));
   const width=(a.width+(b.width-a.width)*t)*.46;
   const d=Math.hypot(x-t*dx,z-t*dz);
   const value=Math.round(255*Math.min(1,Math.max(0,(width+.67-d)/1.44)));
   const id=j*N+k;if(value>mask[id])mask[id]=value;
 }
}
file('Footpaths.bytes',mask);
const addresses=sites.map(v=>({id:v.id,name:v.title,kind:v.category,number:v.index,x:v.x,z:v.z,y:v.y,region:district(v)}));
file('Journey.json',JSON.stringify({sites:addresses,plots:plan.plots,lanes:all.map(path=>({points:path.map(({x,z,width})=>({x,z,y:width}))}))},clean));
let bytes=0,faces=0;
for(const p of plan.plots){
 const parts=[];
 for(const near of [false,true]){
   const m=new Carving(p,near,false);
   m.foundation(w);
   if(landmark(m)===false)scenes(m);
   const n=m.pos.length/3,ix=m.ids.length;
   if(!n||!ix||n>65535)throw Error('invalid mesh '+p.id+' '+n);
   const b=Buffer.alloc(8+n*12+ix*2);
   b.writeInt32LE(n);b.writeInt32LE(ix,4);
   for(let i=0;i<n;i++)for(let j=0;j<3;j++){
      const k=i*12+8;
      b.writeInt16LE(Math.round(1000*m.pos[i*3+j]),k+j*2);
      b.writeInt8(Math.round(127*m.nor[i*3+j]),k+6+j);
      b[k+9+j]=Math.round(255*m.col[i*4+j]);
   }
   for(let i=0;i<ix;i++)b.writeUInt16LE(m.ids[i],8+n*12+2*i);
   parts.push(b);bytes+=b.length;faces+=ix/3;
 }
 file('ward'+p.index+'.bytes',Buffer.concat(parts));
}
// One metre walking atlas. Invalid cells are reserved for cliffs, obstacles and deep water.
const grid=Buffer.alloc(1024*920,255);
for(let z=-254;z<=648;z++)for(let x=-430;x<=400;x++){
  if(!w.canTraverse(x,z))continue;
  const y=w.floor(x,z,-Infinity,true);
  if(!Number.isFinite(y)||w.deep(x,z)&&y<waterY(z)-.38)continue;
  if(w.nearby(x,z).some(p=>(p.x-x)**2+(p.z-z)**2<(p.c+.31)**2&&solidAt(p,y)))continue;
  grid[(z+254)*1024+x+430]=Math.max(0,Math.min(254,Math.round(y*4+48)));
}
file('routes.bytes',grid);
console.log({faces,bytes,sites:addresses.length,wards:plan.plots.length,routes:all.length,valid:grid.filter(x=>x<255).length});


