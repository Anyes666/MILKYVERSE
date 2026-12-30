// Lock the small stands of trees across the original meadow boundary. The
// output is geometry data shared by the renderer, collisions and atlas.
// Run after survey.mjs/wards.mjs, then re-press the sheets. No random runtime
// placement near a doorway. The same seed and survey give the same grove.
import {readFileSync,writeFileSync} from 'node:fs';
import {Valley} from '../../src/world.ts';
import {ridgeScenery} from '../../src/ridgeSettlements.ts';
import {channel,inlet} from '../../src/ridgeTerrain.ts';
const j=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const data=j('../../../game/assets/valley.json'),w=new Valley(data);
const plan=j('../../node_modules/.atlas/regions.json'),ridges=ridgeScenery(w);
const {abs,sin,cos,hypot,sqrt,min,max}=Math;
const round=t=>Math.round(t*100)/100;
let seed=21944;
const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const placed=[],available=[];
const distance=(x,z,p)=>hypot(x-p.x,z-p.z);
const actors=[...plan.sites,...data.items];
const walls=plan.prints.flatMap(p=>p.outline.map(([x,z])=>({x,z})));
const homes=[...ridges.props,...ridges.trees,...ridges.buildings,...data.props.filter(p=>p.c>0)];
const road=plan.paths.flat().concat(...data.paths.map(q=>q.map(([x,z])=>({x,z}))));
const rest=t=>t<0?-1:t>1?1:t;
function reserve(x,z){
  const y=w.ground(x,z);
  if(!w.canTraverse(x,z)||!Number.isFinite(y)||y<-.4||w.deep(x,z))return;
  if(z< -66&&abs(x-channel(-66-z))<inlet(-66-z)+9)return;
  if(x>7&&x<141&&z<-60||x>-31&&x<30&&z>421||x>200&&z>208&&z<262)return;
  if(actors.some(s=>abs(x-s.x)<17&&distance(x,z,s)<14))return;
  if(walls.some(s=>abs(x-s.x)<12&&distance(x,z,s)<8))return;
  if(road.some(s=>abs(x-s.x)<6&&distance(x,z,s)<5.6))return;
  const rise=max(abs(w.ground(x+.7,z)-y),abs(w.ground(x-.7,z)-y),abs(w.ground(x,z+.7)-y),abs(w.ground(x,z-.7)-y));
  if(rise>.52)return;
  if(homes.some(s=>abs(x-s.x)<12&&distance(x,z,s)<(s.k.startsWith('Tree')?3.6:s.k.startsWith('Rock')?1.8:2.2)+s.c))return;
  const mask=rest(.32+.46*sin(.057*x-.061*z)+.25*cos(.143*x+.123*z)+.24*sin(.211*z+.091*x));
  if(mask<.01)return;
  return {x,z,y,rise,mask};
}
for(let i=0;i<9800;i++){
  const card=Math.floor(r()*4),u=r(),d=2.7+r()**1.23*22;
  const x=round(card<2?(card===0?-238-d:232+d):-255+499*u);
  const z=round(card<2?-75+540*u:card===2?-66-d:456+d);
  const p=reserve(x,z);
  if(p)available.push({...p,priority:p.mask+r()*.82});
}
available.sort((a,b)=>b.priority-a.priority);
const count=[0,0];
for(const kind of [0,1]){
 for(const p of available){
  const {x,y,z,rise,mask}=p;
  if(kind===0&&mask<.29)continue;
  const size=round(kind===0?.62+.49*r()+.21*mask:1+r()*1.17);
  if(placed.some(q=>abs(q[0]-x)<10&&hypot(q[0]-x,q[1]-z)<(kind===0?4.8*size+q[4]*1.03:q[3]<6?1.9:1.82*size)))continue;
  if(kind===1&&mask<.23&&r()<.55)continue;
  const trees=z>340?[2,4,5,2]:x>160?[2,3,5,1]:x<-190?[0,2,5,0]:[0,3,1,1];
  const species=kind===0?trees[Math.floor(r()*4)]:(r()<.66?7:9);
  const sink=kind===0?.17+min(.2,rise*.63):.08;
  placed.push([x,z,round(y-sink),species,size,round(r()*6.28)]);
  count[kind]++;
 }
}
writeFileSync(new URL('../../src/frontier/treebelt.json',import.meta.url),JSON.stringify(placed)+'\n');
console.log('Trees and low shrubs',count);
