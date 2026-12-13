import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Valley,riverX,waterY} from '../src/world.ts';
import {Z} from '../src/space.ts';
import {passage} from '../src/regatta.ts';
import {paintSand,riverGarden,riverSurface} from '../src/riverside.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const garden=riverGarden(world);
const courses=[passage(0),passage(1)];

test('溪面在主航道保持规则水位，过渡带的两个外缘都落到实地以下',()=>{
  const {points:p,colors,indices}=riverSurface(world);
  const stride=p.findIndex((v,i)=>i%3===2&&v!==p[2])-2;
  assert.ok(stride>0&&p.length%stride===0);
  assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&3*i<p.length));
  for(let row=0;row<p.length;row+=stride){
    const z=-p[row+2],center=riverX(z);
    let left=0,right=0;
    for(let k=row;k<row+stride;k+=3){
      if(k>row)assert.ok(p[k]>p[k-3]);
      const d=p[k]-center;
      if(Math.abs(d)<3.95){
        assert.ok(Math.abs(p[k+1]-waterY(z))<1e-6);
        left=Math.min(left,d);right=Math.max(right,d);
      }
      assert.ok(Math.abs(p[k+1]-world.ground(p[k],z)-colors[4*k/3])<1e-6);
    }
    assert.ok(left<=-3.8&&right>=3.8);
    if(!row)continue;
    for(const i of [row,row+stride-3])for(let j=0;j<=10;j++){
      const at=(offset:number)=>p[i+offset]*(j/10)+p[i+offset-stride]*(1-j/10);
      assert.ok(at(1)<world.ground(at(0),-at(2)),'岸边不能悬空 '+z);
    }
  }
});

test('两向航线的花灯、漩涡、渡口、桥、过溪踏石与钓位都有净空',()=>{
  const lamps=courses.flatMap(c=>c.lamps),eddies=courses.flatMap(c=>c.eddies);
  const gates=[Z(-32),Z(32),world.data.bridge.z];
  const sites=[...world.data.items.filter(p=>p.kind==='dock'||p.id==='chest0'),
    {x:-4.25,z:-36.8},{x:-3,z:104.8},{x:1.4,z:238}];
  for(const {points:p,colors} of garden.batches){
    for(let k=0;k<p.length;k+=3){
      const x=p[k],z=-p[k+2],sway=Math.abs(colors[4*k/3+3]+1)*.057;
      assert.ok(Math.abs(x-riverX(z))-sway>3.65);
      for(const gate of gates)assert.ok(Math.abs(z-gate)>2.2);
      for(const q of lamps)assert.ok(Math.hypot(x-q.x,z-q.z)-sway>1.3);
      for(const q of eddies)assert.ok(Math.hypot(x-q.x,z-q.z)-sway>1.65);
      for(const q of sites)assert.ok(Math.hypot(x-q.x,z-q.z)-sway>1.8);
    }
  }
});

test('溪岸重建可复现，各段支持 16 位索引且不修改地形或碰撞',()=>{
  const previous=JSON.stringify(world.data),again=riverGarden(world);
  assert.deepEqual(garden,again);
  assert.equal(JSON.stringify(world.data),previous);
  for(const {points,indices,colors} of garden.batches){
    const n=points.length/3;
    assert.ok(n>0&&n<65536);
    assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&i<n));
    assert.ok(points.every(Number.isFinite)&&colors.every(Number.isFinite));
    assert.equal(colors.length,4*n);
  }
});

test('湿沙延伸到三处潭边，保留道路、岸坡和灯光通道',()=>{
  const g=world.data.grid;
  const col=Array.from({length:4*g.nx*g.nz},(_,i)=>[.15,.35,.75,1][i%4]);
  const original=col.slice();
  paintSand(world,col);
  const index=(x:number,z:number)=>Math.round((x-g.x)/g.step)+g.nx*Math.round((z-g.z)/g.step);
  for(const fall of world.data.falls){
    for(const {x,z} of [fall.pool,...fall.outlet])assert.ok(col[4*index(x,z)+3]<.5);
  }
  for(let i=0;i<col.length;i++){
    if(i%4!==3)assert.equal(col[i],original[i]);
    else assert.ok(col[i]>=-1&&col[i]<=1);
  }
  assert.equal(col[4*index(5,403)+3],1);
});
