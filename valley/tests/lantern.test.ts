import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import 'fake-indexeddb/auto';
import {initial,applyChange,MemoryJournal,LocalJournal} from '../src/save.ts';
import {chapters,pool,drawCandidate,tickets,ready} from '../src/lantern.ts';
import {Adventure} from '../src/simulation.ts';
import {Valley} from '../src/world.ts';
import {founders,lanternOrder,partyOrder} from '../src/characters.ts';
import {normalizeParty} from '../src/party.ts';

const map=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const start=(j=new MemoryJournal())=>new Adventure(new Valley(map),structuredClone(j.state),j);
test('旧档缺材料被拒后也能开星灯会，不修改原对象',()=>{
  const s=initial();Reflect.deleteProperty(s,'lantern');
  for(const id of lanternOrder)Reflect.deleteProperty(s.party.members,id);
  const result=applyChange(s,{type:'bridge'});
  assert.equal(result.ok,false);assert.equal(tickets(result.state),3);
  assert.ok(result.state.party.members.luna.hp>0);assert.ok(!Object.hasOwn(s,'lantern'));
});
test('四幕有剧情门槛，木匣、石头、读信各奖励一次，满员招募进候补',async()=>{
  const j=new MemoryJournal();j.state.party=normalizeParty({unlocked:[...founders],order:[...founders]});
  assert.deepEqual(j.state.party.order,[...founders]);
  const g=start(j);
  for(const [i,{id}] of chapters.entries()){
    if(i>0){
      assert.equal(ready(g.save,id),false);
      assert.equal(await g.joinFamily({id}),null);
      if(i===1)j.state.opened.push('chest0');else j.state.stones.push(i===2?'grove':'crag');
      g.accept(await j.read());
    }
    assert.equal(await g.joinFamily({id}),id);
    assert.equal(await g.joinFamily({id}),null);
    assert.deepEqual(g.party.state.order,[...founders]);
    assert.equal(tickets(g.save),4+2*i);
  }
});
test('抽卡区间和边界、余额不足、集齐与旧版本重发均安全',()=>{
  let s=initial();
  pool.forEach((id,i)=>{assert.equal(drawCandidate(s,i/4),id);assert.equal(drawCandidate(s,(i+.99)/4),id);});
  for(const roll of [NaN,-.01,1,Infinity])assert.equal(drawCandidate(s,roll),null);
  const pick=(roll:number)=>applyChange(s,{type:'lanternDraw',roll,expected:s.party.revision});
  s=pick(.999).state;assert.equal(tickets(s),0);assert.equal(pick(0).ok,false);
  s.opened=Array.from({length:12},(_,i)=>'chest'+i);
  assert.equal(applyChange(s,{type:'lanternDraw',roll:0,expected:0}).ok,false);
  for(let i=0;i<3;i++)s=pick(.999).state;
  assert.deepEqual(s.lantern.draws,[...pool].reverse());
  assert.deepEqual(s.party.unlocked,['frog',...pool]);
  assert.deepEqual(s.party.order,['frog','luna','dune','frost']);
  assert.deepEqual(normalizeParty(s.party),s.party);
  assert.equal(tickets(s),3);assert.equal(pick(0).ok,false);
});
test('同版本的两次邀约只有一次成功，重载结果不重扣',async()=>{
  const db=await LocalJournal.open('lantern-test-'+crypto.randomUUID());
  try{
    const pick=()=>db.change({type:'lanternDraw',roll:.13,expected:0});
    const results=await Promise.all([pick(),pick()]);
    assert.equal(results.filter(o=>o.ok).length,1);
    const s=await db.read();assert.equal(tickets(s),0);assert.deepEqual(s.lantern.draws,['volt']);
  }finally{db.close();}
});
test('伙伴资源不可用时不扣签，加入保留实时冷却；失败编队不覆盖存档',async()=>{
  const g=start();g.ability=1.5;
  g.ensureActors=async()=>{throw Error('model failed')};
  assert.equal(await g.joinFamily({roll:0}),null);assert.equal(tickets(g.save),3);
  g.ensureActors=async()=>{};
  assert.equal(await g.joinFamily({id:'ember'}),'ember');assert.equal(g.ability,1.5);
  g.ability=1;assert.equal(await g.joinFamily({roll:0}),'volt');assert.equal(g.ability,1);
  assert.equal(await g.joinFamily({order:['luna'],active:'luna'}),null);
  assert.equal(await g.joinFamily({order:['volt','ember'],active:'ember'}),'ember');
  assert.deepEqual((await g.journal.read()).party.order,['volt','ember']);
});
test('原四人是独立剧情条件，十二人档可全新编队，其他三人不能冒名开钟',()=>{
  for(const complete of [true,false]){
    const s=initial();s.stones=['crag','grove','wind'];
    s.party=normalizeParty({unlocked:complete?[...partyOrder]:['frog','luna','volt','ember'],order:['luna','volt','ember']});
    assert.equal(applyChange(s,{type:'win'}).ok,complete);
    assert.equal(new Adventure(new Valley(map),s,new MemoryJournal()).bossReady,complete);
  }
});
test('家信仅随完整护送寄出，区分两档成绩，只收已拥有且出手的伙伴',()=>{
  let s=initial();s.party=normalizeParty({unlocked:['frog','ember','volt']});
  const pass=(rounds:number,score:number,storm:boolean)=>applyChange(s,{type:'nightReward',rounds,score,storm,crew:['ember','frog','luna']});
  assert.ok(!pass(4,99,true).ok);assert.ok(!pass(1,-5,false).ok);
  s=pass(2,200,false).state;assert.deepEqual(s.lantern.letters,[]);
  s=pass(3,300,true).state;s=pass(3,100,true).state;
  assert.deepEqual(s.lantern.letters,['ember']);assert.equal(s.lantern.stormBest,300);
  assert.equal(s.lantern.best,200);assert.equal(tickets(s),9);
});
