import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {cliffGroups,isCliffPillar} from '../src/cliffGeometry.ts';
import {Valley,type WorldData} from '../src/world.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const valley=new Valley(data);
// Omit surrounding rocks and loose chips to inspect the actual shell.
const pillars=data.props.filter(isCliffPillar).map(p=>({
  p,...cliffGroups({...data,props:[p]},()=>-100)[0]
}));

test('三座平台的可站立边缘均有同高岩面，攀爬正面留出抓点',()=>{
  for(const q of data.platforms){
    const {stone,plants}=pillars.find(({p})=>Math.hypot(p.x-q.x,p.z-q.z)<.01)!;
    const xyz=stone.positions;
    const rim:number[][]=[];
    for(let i=0;i<stone.indices.length;i+=3){
      const ids=stone.indices.slice(i,i+3).map(v=>3*v);
      if(!ids.every(v=>Math.abs(xyz[v+1]-q.top)<1e-6))continue;
      rim.push(ids);
    }
    assert.ok(rim.length>0,q.id);
    for(let j=0;j<360;j++){
      const a=j*Math.PI/180;
      const x=q.x+Math.cos(a)*(q.r+.1399),z=q.z+Math.sin(a)*(q.r+.1399);
      assert.equal(valley.floor(x,z,q.top,false),q.top);
      const covered=rim.some(ids=>ids.every((v,k)=>{
        const w=ids[(k+1)%3];
        return (xyz[w]-xyz[v])*(z+xyz[v+2])+(xyz[w+2]-xyz[v+2])*(x-xyz[v])>=-1e-8;
      }));
      assert.ok(covered,q.id+' '+j+'°');
    }
    if(!q.climb)continue;
    const g=plants.positions;
    for(let j=0;j<g.length;j+=3){
      if(-g[j+2]<q.z-1&&g[j+1]<q.top-.5)assert.ok(Math.abs(g[j]-q.x)>1.45,q.id);
    }
  }
});

test('高崖的层间没有折回或退化的面',()=>{
  for(const {p,stone} of pillars){
    const xyz=stone.positions;
    for(let i=0;i<stone.indices.length;i+=3){
      const [a,b,c]=stone.indices.slice(i,i+3).map(v=>3*v);
      const u=[0,1,2].map(j=>xyz[b+j]-xyz[a+j]);
      const v=[0,1,2].map(j=>xyz[c+j]-xyz[a+j]);
      const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
      const area=Math.hypot(nx,ny,nz);
      assert.ok(area>1e-8);
      if([a,b,c].some(j=>Math.hypot(xyz[j]-p.x,xyz[j+2]+p.z)<.01))continue;
      // The uneven crown can lean just past horizontal. An inverted bed
      // instead points back into the column over its entire circumference.
      const outward=nx*(xyz[a]-p.x)+nz*(xyz[a+2]+p.z);
      assert.ok(outward>-.05*area*p.s[0],JSON.stringify({x:p.x,y:p.y,face:i/3}));
    }
  }
});
