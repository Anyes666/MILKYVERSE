import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Valley} from '../src/world.ts';
import {terrainGeometry,terrainLevels,terrainFocus} from '../src/terrainTiles.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const {p,ii,col}=terrainGeometry(world);
const {tiles,indices}=terrainLevels(world,ii,col);
const ranges=()=>tiles.map(t=>({indexStart:t.start,indexCount:t.count}));
const containing=(x:number,z:number)=>tiles.findIndex(t=>x>=t.x0&&x<=t.x1&&z>=t.z0&&z<=t.z1);

// Evaluate the triangles actually selected for drawing. This deliberately
// does not reuse the physics interpolation or assume a regular grid.
function visualHeight(part:ReturnType<typeof ranges>[number],x:number,z:number){
  for(let k=part.indexStart;k<part.indexStart+part.indexCount;k+=3){
    const a=3*indices[k],b=3*indices[k+1],c=3*indices[k+2];
    const u=p[b]-p[a],v=p[c]-p[a],s=p[b+2]-p[a+2],t=p[c+2]-p[a+2];
    const dx=x-p[a],dz=-z-p[a+2],det=u*t-v*s;
    const f=(dx*t-v*dz)/det,g=(u*dz-s*dx)/det;
    if(f>=-1e-8&&g>=-1e-8&&f+g<=1+1e-8)return p[a+1]*(1-f-g)+f*p[b+1]+g*p[c+1];
  }
  throw Error('地形缺口 '+x+','+z);
}

test('低档历史偏差点、角色落点、敌人出生点与近景边缘的三角平面吻合物理高度',()=>{
  const parts=ranges(),detail=terrainFocus(tiles,parts);
  detail.setReduced(true);
  for(const at of [{x:-181,z:279},...world.data.items,...world.data.enemies]){
    detail.focus(at.x,at.z);
    for(const [dx,dz] of [[0,0],[32,0],[0,31.99],[-21.2,-21.2]]){
      const x=at.x+dx,z=at.z+dz,i=containing(x,z);
      if(i<0)continue;
      assert.equal(parts[i].indexStart,tiles[i].start);
      assert.ok(Math.abs(visualHeight(parts[i],x,z)-world.ground(x,z))<1e-7,'高度偏差 '+x+','+z);
    }
  }
});

test('远近交界不留断边，边界顶点与高档网格相同',()=>{
  const parts=ranges(),detail=terrainFocus(tiles,parts);
  detail.setReduced(true);detail.focus(-151,103);
  const edges=new Map<number,number>(),{nx,nz}=world.data.grid;
  const base=nx*nz;
  const add=(a:number,b:number)=>{
    const key=Math.min(a,b)*base+Math.max(a,b);
    edges.set(key,(edges.get(key)??0)+1);
  };
  for(const part of parts)for(let i=part.indexStart;i<part.indexStart+part.indexCount;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    add(a,b);add(b,c);add(c,a);
  }
  let outer=0;
  for(const [key,n] of edges){
    if(n===2)continue;
    assert.equal(n,1);
    const a=Math.floor(key/base),b=key%base;
    const horizontal=(b<nx||a>=nx*(nz-1))&&b-a===1;
    const vertical=(a%nx===0||a%nx===nx-1)&&b-a===nx;
    assert.ok(horizontal||vertical,'内部断边 '+a+' '+b);
    outer++;
  }
  assert.equal(outer,2*(nx+nz-2));
});

test('远处保留简化，跨阈值往返不抖动，换画质后恢复总三角形数',()=>{
  const parts=ranges(),detail=terrainFocus(tiles,parts);
  const i=tiles.findIndex(t=>t.farStart!==t.start),t=tiles[i];
  const move=(d:number)=>detail.focus(t.x1+d,t.z0+1);
  assert.equal(detail.triangles(),ii.length/3);
  detail.setReduced(true);move(41);assert.equal(parts[i].indexStart,t.farStart);
  move(33);assert.equal(parts[i].indexStart,t.farStart);
  move(32);assert.equal(parts[i].indexStart,t.start);
  move(39);assert.equal(parts[i].indexStart,t.start);
  assert.equal(detail.triangles(),parts.reduce((n,p)=>n+p.indexCount,0)/3);
  assert.ok(detail.triangles()<ii.length/3);
  detail.setReduced(false);assert.deepEqual(parts,ranges());
  assert.equal(detail.triangles(),ii.length/3);
  detail.setReduced(true);move(41);assert.equal(parts[i].indexStart,t.farStart);
});
