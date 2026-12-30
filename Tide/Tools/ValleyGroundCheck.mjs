// Offline invariant checks against both the packed render/collision geometry
// and the independent height-query file. No editor, runtime or saved game.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {Valley} from '../../valley/src/world.ts';
import {Surface} from '../../valley/src/frontier/surface.ts';
const asset=new URL('../Assets/Resources/ValleyGround/',import.meta.url);
const world=new Valley(JSON.parse(fs.readFileSync(new URL('../../game/assets/valley.json',import.meta.url))));
const grid=world.data.grid;
let buf=fs.readFileSync(new URL('Relief.bytes',asset)),off=0;
const int=()=>buf.readInt32LE((off+=4)-4),scalar=()=>buf.readFloatLE((off+=4)-4),word=()=>buf.readUInt16LE((off+=2)-2);
const mesh=new Surface(),height=new Surface();
const totals=Array(7).fill(0),counts=Array(7).fill(0);
let invalid=0,underpass=0;
assert.equal(int(),0x56473131);
const count=int();
function surface(target,kind,n,m,pad){
  const pos=[],indices=[];
  for(let j=0;j<n;j++){
    const x=scalar(),y=scalar(),z=scalar();
    assert(Number.isFinite(x+y+z));
    pos.push(x,y,-z);
    if(pad&&kind<=1&&buf[off+1]<=128)invalid++;
    off+=pad;
  }
  for(let j=0;j<m;j++){
    const v=word();
    assert(v<n);indices.push(v);
  }
  if(kind<=2||kind===6)target.add(pos,indices);
  if(kind===5)for(let k=0;k<n*3;k+=3)if(pos[k]>=390&&Math.abs(pos[k+2]+268)<6)underpass++;
}
for(let i=0;i<count;i++){
  const k=int(),n=int(),m=int();
  assert(n<65536&&m%3===0&&k>=0&&k<=6);
  totals[k]+=m/3;counts[k]++;
  surface(mesh,k,n,m,8);
}
let buildings=int();
for(let i=0;i<buildings*5;i++)assert(Number.isFinite(scalar()));
for(const t of ['x','y','z'])assert(Math.abs(world.data.bridge[t]-scalar())<.0001);
const ford=int();
assert.equal(ford,14);
for(const stone of world.data.village.filter(p=>p.k==='FordStone'))
  for(const t of ['x','y','z'])assert(Math.abs(stone[t]-scalar())<.0001);
assert.equal(off,buf.length);
buf=fs.readFileSync(new URL('Heights.bytes',asset));off=0;
for(const h of grid.heights)assert.equal(h,buf.readInt16LE((off+=2)-2));
const sampleCount=int();
for(let i=0;i<sampleCount;i++)surface(height,1,int(),int(),0);
assert.equal(off,buf.length);
let seed=11209,checked=0,worst=0,outside=0,mismatch=0;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let i=0;i<24000;i++){
  const x=-430+random()*854,z=-254+random()*902;
  if(!world.canTraverse(x,z))continue;
  const ref=world.ground(x,z),actual=mesh.height(x,z,true);
  const core=x>=-238&&x<=232&&z>=-66&&z<=456;
  const stored=core?world.gridGround(x,z):height.height(x,z,true);
  assert(Number.isFinite(actual+stored));
  if(Math.abs(actual-stored)>.0001)mismatch++;
  if(x>372&&Math.abs(z-268)<110)continue;
  checked++;if(!core)outside++;
  worst=Math.max(worst,Math.abs(ref-actual));
}
for(const z of [262,268,274]){
  const approach=[384,388,390,391,392,393,394,395,396,398,400,402,406,410,420,430].map(x=>[x,mesh.height(x,z,true).toFixed(2)]);
  console.log(z,approach.map(([x,y])=>x+'='+y).join(' '));
}
console.log({totals,counts,checked,outside,worst,mismatch,invalid,underpass,buildings,ford});
assert.equal(underpass,0);assert.equal(mismatch,0);assert.equal(invalid,0);assert(worst<.001);
const pass=[[391,268,mesh.height(391,268,true)],[399,268,27.3],[412,268,28],[424,260,29],[431,242,30],[436,228,30],[447,217,29]];
for(let i=1;i<pass.length;i++){
  const [x,z,y]=pass[i-1],[u,v,h]=pass[i],dx=u-x,dz=v-z,l=Math.hypot(dx,dz);
  let overlap=-Infinity;
  for(let s=0;s<=40;s++)for(const d of [-2,0,2]){
    const a=x+dx*s/40+dz*d/l,b=z+dz*s/40-dx*d/l;
    overlap=Math.max(overlap,mesh.height(a,b,true)-(y+(h-y)*s/40));
  }
  console.log('Approach',x,u,'maximum ground over deck',overlap.toFixed(3));
  assert(Number.isFinite(overlap)&&overlap<.002);
}
// Ground-snap envelope: a full dash at 60 Hz advances 0.165 m. Check
// both directions by limiting every change in height to the smaller leg.
const deck=world.data.bridge,stones=world.data.village.filter(p=>p.k==='FordStone');
for(const z of [deck.z,-32,248]){
  const center=z===deck.z?deck.x:stones.find(p=>p.z===z).x;
  let step=0;
  for(const dz of [-.83,0,.83]){
    let previous;
    for(let x=center-10;x<=center+10;x+=.165){
      let y=mesh.height(x,z+dz,true);
      if(z===deck.z&&Math.abs(x-center)<=7.61)y=Math.max(y,deck.y);
      for(const s of stones)if(Math.abs(x-s.x)<=.785&&Math.abs(z+dz-s.z)<=1.23)y=Math.max(y,s.y);
      if(previous!==undefined)step=Math.max(step,Math.abs(y-previous));
      previous=y;
    }
  }
  console.log('Crossing z='+z,'max vertical step',step.toFixed(3));
  assert(step<=.38);
}
