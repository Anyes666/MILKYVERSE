import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {partyOrder} from '../src/characters.ts';
import {WalkNotes,paths} from '../src/walkNotes.ts';
import {WalkPath,standBeside} from '../src/walkPath.ts';
import {Valley,distance,riverX} from '../src/world.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const spot=(x:number,z:number,yaw=0)=>({x,z,y:world.floor(x,z,1e3,true),yaw});
test('每位家人的地点、两种回应和结尾均有内容，地点与构建地图一致',()=>{
  const titles=new Set<string>(),replies=new Set<string>(),sites=new Set<string>();
  for(const id of partyOrder){
    const q=paths[id],p=world.places.get(q.site);
    assert.ok(p&&!world.deep(p.x,p.z));titles.add(q.title);sites.add(q.site);
    for(const [a,b] of q.replies){assert.ok(a.length>1&&b.length>8);replies.add(b);}
  }
  assert.deepEqual([titles.size,sites.size,replies.size],[partyOrder.length,partyOrder.length,partyOrder.length*2]);
});
for(const [name,x,z,u,v] of [
  ['桥面',-12.6,233,7,233],['浅滩',-20,-32,-4,-32],['风坡',127,282,127,306],
  ['营地',3,-44,3,-25],['雪台',5,421,5,441],['苔林',-180,221,-189,244]
] as const)test(name+' · 结伴行走时每一步都可落脚，窄路收为一列，停车不抖动',()=>{
  const trail=new WalkPath(world),len=Math.hypot(u-x,v-z),yaw=Math.atan2(u-x,v-z);
  let last:{x:number;z:number}|undefined;
  for(let i=0;i<=Math.round(len*10)+140;i++){
    const t=Math.min(i*.1/len,1),h=spot(x+(u-x)*t,z+(v-z)*t,yaw);
    const p=trail.walk(h,1/60,true,true,[]);
    assert.ok(p,String(i));
    const floor=standBeside(world,p.x,p.z,p.y,true,true,[]);
    assert.ok(floor!==undefined&&Math.abs(p.y-floor)<.12);
    const separation=distance(h,p);
    assert.ok(separation>1.02&&separation<3.6,String(i));
    if(last){
      assert.ok(distance(p,last)<.165,String(i));
      if(i>len*10+118)assert.ok(distance(p,last)<.002);
    }
    if(name==='桥面'&&Math.abs(world.data.bridge.x-p.x)<3)assert.ok(Math.abs(p.z-world.data.bridge.z)<.95);
    last={...p};
  }
});
test('远距离传送丢弃旧路径，路上不穿过行人、深水、地图边界',()=>{
  const trail=new WalkPath(world),a=spot(127,284),b=spot(5,437);
  const first=trail.walk(a,.02,true,true,[])!;assert.ok(first);
  assert.equal(standBeside(world,first.x,first.z,first.y,true,true,[first]),undefined);
  const p=trail.walk(b,.02,true,true,[])!;assert.ok(p&&distance(b,p)<2.7);
  assert.equal(standBeside(world,riverX(104),104,0,false,true,[]),undefined);
  assert.equal(standBeside(world,1e4,104,0,false,true,[]),undefined);
  trail.reset();assert.equal(trail.point,undefined);
});
test('小记按旅程隔离。掉线留在本页，未邀请、未到达、尚未结识的故事不会被写入',()=>{
  const data=new Map<string,string>();
  const storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,s:string)=>{data.set(key,s);}};
  const a=new WalkNotes(),b=new WalkNotes();
  a.connect(storage,'a',['frog','ember']);a.invite('luna');assert.equal(a.partner,undefined);
  a.invite('ember');a.reply('ember',1);assert.equal(a.pages.ember,undefined);
  assert.equal(a.arrive('luna'),false);assert.ok(a.arrive('ember'));assert.equal(a.waiting,'ember');
  assert.equal(a.arrive('ember'),false);
  b.connect(storage,'b',['frog','ember']);assert.equal(b.partner,undefined);assert.equal(b.completed,0);
  b.connect(storage,'a',['frog','ember']);assert.equal(b.waiting,'ember');b.reply('ember',2);
  assert.equal(b.completed,1);b.invite(undefined);
  a.connect(storage,'a',['frog','ember']);assert.equal(a.partner,undefined);assert.equal(a.pages.ember,2);
  const key='echo-valley.walk.v1.a';data.set(key,JSON.stringify({pages:{ember:2,luna:1},with:'luna'}));
  a.connect(storage,'a',['frog','ember']);a.invite('frog');assert.equal(a.pages.luna,undefined);
  b.connect({getItem:()=>'{',setItem(){throw Error('full');}},'a',partyOrder);
  b.invite('brook');b.arrive('brook');b.reply('brook',1);assert.equal(b.temporary,true);assert.equal(b.pages.brook,1);
  b.connect(undefined,'b',partyOrder);assert.equal(b.temporary,true);assert.deepEqual(b.pages,{});
});

test('两个窗口交替落笔，改约家人会保留另一页的答案，重试会补写未保存的页',()=>{
  let raw:string|null=null,fail=false;
  const storage={getItem:()=>raw,setItem:(_k:string,s:string)=>{if(fail)throw Error('full');raw=s;}};
  const a=new WalkNotes(),b=new WalkNotes(),c=new WalkNotes();
  a.connect(storage,'a',partyOrder);a.invite('ember');assert.ok(a.arrive('ember'));
  b.connect(storage,'a',partyOrder);b.reply('ember',2);
  a.invite('luna');assert.equal(a.pages.ember,2);b.reply('ember',1);
  c.connect(storage,'a',partyOrder);assert.equal(c.pages.ember,1);assert.equal(c.partner,'luna');
  fail=true;assert.ok(c.arrive('luna'));c.reply('luna',2);assert.equal(c.temporary,true);
  fail=false;b.reply('ember',2);c.invite('frog');
  a.connect(storage,'a',partyOrder);assert.equal(a.pages.ember,2);
  assert.equal(a.pages.luna,2);assert.equal(a.partner,'frog');assert.equal(c.temporary,false);
});
