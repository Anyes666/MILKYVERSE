import test from 'node:test';
import assert from 'node:assert/strict';
import {footing,pier,windRose} from '../src/breeze/pier.ts';
import {Breeze} from '../src/breeze/menu.ts';
import {story} from '../src/breeze/route.ts';
import type {Place,Valley} from '../src/world.ts';
import type {Interface} from '../src/ui.ts';

const site:Place={id:'breeze-1',kind:'breeze',title:'暖汤埠',x:31,y:8,z:-25};
const ground=(x:number,z:number)=>site.y+(x-site.x)*.16;
const world={frontierProps:()=>[],data:{props:[],village:[],platforms:[]},ground} as unknown as Valley;

test('栈桥沿等高线布置，规则北向转换为 Babylon 负 Z，整条跑道离地',()=>{
  const a=footing(site,world);
  assert.equal(a.x,site.x);assert.equal(a.z,-site.z);
  assert.ok(Math.abs(Math.cos(a.yaw))<.001);
  for(const x of [-6.9,-3,0,3,6.9])for(const z of [-1.16,0,1.16]){
    const h=ground(site.x+x*Math.cos(a.yaw)+z*Math.sin(a.yaw),site.z+x*Math.sin(a.yaw)-z*Math.cos(a.yaw));
    assert.ok(h<a.y);assert.ok(Math.abs(h-a.height(x,z))<1e-6);
  }
});

test('同一站点的近景避开会挡住两人对白的树',()=>{
  const rim:Valley['data']['props']=[];
  const terrain={frontierProps:()=>rim,ground:()=>8,data:{props:[],village:[],platforms:[]}} as unknown as Valley;
  assert.equal(footing(site,terrain).yaw,0);
  rim.push({x:site.x,y:site.y,z:site.z-3,k:'Tree',s:1,a:0,c:.51,q:0,tag:''});
  const a=footing(site,terrain);
  assert.ok(3*Math.cos(a.yaw)<0);
});

test('九种绸色、两扇风窗都是有效的局部网格',()=>{
  const a=footing(site,world);
  const palettes=new Set<string>();
  for(const m of [...Array.from({length:9},(_,k)=>pier(k+1,a)),windRose(true),windRose(false)]){
    assert.equal(m.defects,0);assert.ok(m.indices.length>0);
    assert.ok(m.positions.every(Number.isFinite));assert.ok(m.normals.every(Number.isFinite));
    assert.ok(m.indices.every(i=>Number.isInteger(i)&&i>=0&&3*i<m.positions.length));
    assert.equal(m.normals.length,m.positions.length);
    palettes.add([...new Set(m.colors)].join(','));
  }
  assert.equal(palettes.size,11);
});

test('书签、相约只设置寻路，现场状态在离开后解除',()=>{
  const ids:string[]=[];
  const book=new Breeze({field:{track:(id:string)=>ids.push(id)}} as unknown as Interface);
  book.returnTo(8);book.open('walking');book.returnTo(30);
  assert.equal(book.preferred,8);
  book.invite(story(1).pair[0]);assert.deepEqual(ids,['breeze-8','breeze-1']);
  let backs=0;
  const detach=book.attach(4,{status:{n:4},frame:()=>undefined,back:()=>backs++,dispose:()=>{}});
  book.open('');book.returnTo(6);book.back();
  assert.equal(backs,1);assert.equal(book.preferred,4);assert.equal(ids.length,2);assert.deepEqual(book.status,{n:4});
  detach();book.back();assert.equal(backs,1);assert.equal(book.status,undefined);
});
