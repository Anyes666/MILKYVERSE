import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {Valley,distance} from '../src/world.ts';
import {normalizeParty} from '../src/party.ts';
import {tickets} from '../src/lantern.ts';
import {partyOrder,type CharacterId} from '../src/characters.ts';
import {meadow,nightRadius} from '../src/nightRun.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
function setup(id:CharacterId='frog'){
  const journal=new MemoryJournal(),rewards:number[][]=[];
  journal.state.party=normalizeParty({unlocked:['frog',id],order:[id,'frog'],active:id});
  const g=new Adventure(new Valley(data),structuredClone(journal.state),journal);
  g.night.onReward=(points,rounds)=>rewards.push([points,rounds]);
  return {g,n:g.night,journal,rewards};
}
const dt=1/60;
test('夜航时间边界 · 按 60 步计时，最后一步进圈有效，同一整秒不多得分',()=>{
  for(const [frames,cleared,score] of [[2160,1,100],[2161,0,0],[2100,1,103],[2140,1,101]]){
    const {g,n}=setup();assert.ok(n.start());n.foes=[];
    g.hero.x=n.lamp.x+3;g.hero.z=n.lamp.z;
    for(let i=1;i<frames;i++)n.tick(dt,neutral());
    g.hero.x=n.lamp.x;n.tick(dt,neutral());
    assert.equal(n.cleared,cleared);assert.equal(n.score,score);
    if(!cleared){assert.equal(n.result,'错过归期');assert.equal(n.seconds,0);}
    else{
      assert.ok(n.flight>0);
      for(let i=0;i<144;i++)n.tick(dt,neutral());
      assert.equal(n.flight,0);assert.equal(n.left,3);
    }
  }
});
test('双窗口 · 另一页同角色自动存档不会打断当前战技，真实换人会清除旧战技',async()=>{
  const {g,n,journal}=setup('ember');
  assert.ok(g.switchCharacter('frog'));await g.settle();
  assert.ok(n.start());g.start('Slam');await g.settle();
  const other=new Adventure(new Valley(data),await journal.read(),journal);
  assert.equal(g.combat.bubbles.length,1);
  other.checkpoint(true);await other.settle();g.accept(await journal.read(),true);
  assert.equal(g.busy,'Slam');assert.equal(g.combat.bubbles.length,1);
  assert.ok(other.switchCharacter('ember'));await other.settle();g.accept(await journal.read(),true);
  assert.equal(g.character,'ember');assert.equal(g.busy,null);assert.equal(g.combat.bubbles.length,0);
});
function play(g:Adventure,until=3){
  const n=g.night;
  for(let frame=0;frame<60*140&&n.active&&n.cleared<until;frame++){
    const c=neutral(),e=n.target,p=e??n.lamp,d=distance(p,g.hero);
    const reach=e?Math.min(n.storm?3.2:Infinity,Math.max(1.3,g.profile.light.reach-.68)):1.2;
    if(d>reach){
      c.x=(p.x-g.hero.x)/d;c.z=(p.z-g.hero.z)/d;
    }
    if(n.storm&&e&&frame>0&&frame%180===0&&g.party.state.order.length>1){
      const order=g.party.state.order;
      g.switchCharacter(order[(order.indexOf(g.character)+1)%order.length]);
    }
    if(n.canRing)c.press.add('bowl');
    if(e&&!g.busy){
      if(g.party.current.energy>=g.profile.cost&&!g.party.current.burstCd&&d<4)c.press.add('burst');
      else if(g.ability<=0&&d<5)c.press.add('wave');
      else if(d<=reach)c.press.add('attack');
    }
    g.step(dt,c);
    if(n.active)assert.ok(distance(g.hero,meadow)<=nightRadius+.001);
  }
}

test('巡灯夜航 · 空地、战斗和采集判定相互隔离',()=>{
  const {g,n}=setup();
  for(let x=-11;x<=11;x++)for(let z=-11;z<=11;z++){
    if(Math.hypot(x,z)>nightRadius)continue;
    const p={x:meadow.x+x,z:meadow.z+z};
    assert.ok(!g.world.deep(p.x,p.z));
    assert.ok(!g.world.nearby(p.x,p.z).some(q=>distance(p,q)<q.c+.62));
  }
  g.hero.mode='air';assert.equal(n.start(),false);
  g.hero.mode='ground';g.inBattle=true;assert.equal(n.start(),false);
  g.inBattle=false;assert.ok(n.start());assert.equal(n.start(),false);
  const e=n.foes[0];
  assert.ok(g.combat.enemies(g.hero,25).includes(e));assert.ok(!g.foes.includes(e));
  const c=neutral();c.z=-1;c.sprint=true;c.press.add('use');
  for(let i=0;i<145;i++)g.step(dt,c);
  assert.ok(Math.abs(distance(g.hero,meadow)-nightRadius)<.001);assert.equal(g.near,undefined);
  n.cancel();assert.equal(g.inBattle,false);
});

test('巡灯夜航 · 敲碗必须命中金圈，换人接力补火，未到站不给灯签',async()=>{
  const {g,n,rewards}=setup('ember');assert.ok(n.start());
  const e=n.foes[0],c=neutral();c.press.add('bowl');
  g.step(dt,c);assert.equal(e.health,e.max);
  for(let i=0;i<900&&!n.canRing;i++)g.step(dt,neutral());
  assert.ok(n.canRing);
  const ready=n.foes.find(e=>e.mode==='tell'&&e.clock<=.68)!;
  g.step(dt,c);assert.ok(ready.health<ready.max);assert.equal(ready.mode,'exposed');
  n.light=70;assert.ok(g.switchCharacter('frog'));
  const other=n.foes.find(f=>f!==ready)!;g.harm(other,10,0);
  assert.equal(n.light,75);assert.ok(other.max-other.health>10);
  n.cancel();n.cancel();await g.settle();assert.deepEqual(rewards,[]);
});

test('巡灯夜航 · 发呆会失败，返回原地且不消耗生命，不改世界敌人或主线进度',async()=>{
  const {g,n,journal,rewards}=setup(),before=structuredClone(g.foes),h=g.hero;
  const old=[h.x,h.y,h.z,h.hp,h.yaw];
  assert.ok(n.start());for(let i=0;n.active&&i<2500;i++)g.step(dt,neutral());
  await g.settle();assert.equal(n.result,'灯火熄灭');assert.equal(n.active,false);
  assert.deepEqual([h.x,h.y,h.z,h.hp,h.yaw],old);
  assert.deepEqual(journal.state.checkpoint,{x:old[0],z:old[2]});
  assert.deepEqual(g.foes,before);assert.deepEqual(journal.state.stones,[]);assert.deepEqual(journal.state.fallen,[]);
  assert.deepEqual(rewards,[]);
});

test('巡灯夜航 · 途中返程仅结算已护送轮次，重开不重复领奖',async()=>{
  const {g,n,rewards}=setup();assert.ok(n.start());play(g,1);
  assert.equal(n.cleared,1);assert.equal(n.round,2);assert.ok(n.flight>0);
  n.cancel();n.cancel();assert.deepEqual(rewards,[[n.score,1]]);
  assert.ok(n.start());assert.equal(n.cleared,0);assert.equal(n.light,100);
  n.seconds=dt/2;g.step(dt,neutral());assert.equal(n.result,'错过归期');
  assert.equal(rewards.length,1);await g.settle();
});

test('巡灯夜航 · 真正结算存档，重载保留奖励、最高分与出发位置',async()=>{
  const journal=new MemoryJournal(),g=new Adventure(new Valley(data),structuredClone(journal.state),journal);
  const before=tickets(g.save);
  g.teleport({x:5,z:-40});assert.ok(g.night.start());play(g);
  assert.equal(g.night.resultLabel,'结算中');assert.equal(g.night.start(),false);
  await g.settle();
  assert.equal(g.night.resultLabel,'奶花灯签 ×3');
  const again=new Adventure(new Valley(data),await journal.read(),journal);
  assert.equal(tickets(again.save),before+3);assert.equal(again.save.lantern.best,g.night.score);
  assert.equal(again.save.lantern.runs,1);assert.equal(again.night.active,false);
  assert.deepEqual(again.save.checkpoint,{x:5,z:-40});
});

for(const id of partyOrder)test('巡灯夜航 · '+id+' 单人真实固定步操作通过三轮',async()=>{
  const {g,n,rewards,journal}=setup(id),original=structuredClone(g.save.checkpoint);
  assert.ok(n.start());play(g);await g.settle();
  assert.equal(n.cleared,3);assert.equal(n.result,'团圆灯到家了');
  assert.deepEqual(rewards,[[n.score,3]]);assert.ok(n.bestChain>1);
  assert.ok(n.score>500);assert.equal(g.character,id);
  assert.deepEqual(journal.state.checkpoint,original);assert.deepEqual(journal.state.fallen,[]);
  assert.deepEqual(journal.state.found,['camp']);
  assert.equal(g.combat.enemies(g.hero,1000).some(f=>f.id.startsWith('night-')),false);
});

for(const id of ['ember','frog','volt','moss','brook','gale','frost','dune','luna'] as const){
  test('逆风夜航 · '+id+' 金圈反击可破甲，战绩单独保存',async()=>{
    const j=new MemoryJournal();
    j.state.party=normalizeParty({unlocked:['frog',id],order:[id,'frog'],active:id});
    const g=new Adventure(new Valley(data),structuredClone(j.state),j);
    assert.ok(g.night.start(true));
    assert.ok(g.night.isArcher(g.night.foes[2]));
    play(g);await g.settle();
    assert.equal(g.night.cleared,3,id+' 灯火 '+g.night.light);
    const state=await j.read();
    assert.equal(state.lantern.stormBest,g.night.score);
    assert.equal(state.lantern.best,0);
    assert.deepEqual(state.lantern.letters,id==='frog'?[]:[id]);
  });
}
