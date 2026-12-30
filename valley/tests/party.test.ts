import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import 'fake-indexeddb/auto';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {initial,MemoryJournal,LocalJournal,applyChange} from '../src/save.ts';
import {normalizeParty,skillLevel} from '../src/party.ts';
import {Valley,distance} from '../src/world.ts';
import {partyOrder,founders,characters,clipName,isStar,type CharacterId} from '../src/characters.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
function arena(id:CharacterId='frog'){
  const j=new MemoryJournal();j.state.party=normalizeParty({unlocked:[...partyOrder],order:[id,...founders.filter(other=>other!==id)].slice(0,4),active:id});
  const g=new Adventure(world,structuredClone(j.state),j);g.hero.yaw=0;
  const target=(index:number,x:number,z:number)=>{
    const e=g.foes[index];Object.assign(e,{x,z,y:world.ground(x,z),origin:{x,z},health:400,max:400,mode:'recover',clock:30});
    return e;
  };
  return {g,j,target};
}
function run(g:Adventure,frames:number,first?:Key){
  for(let i=0;i<frames;i++){const c=neutral();if(i===0&&first)c.press.add(first);g.step(1/60,c);}
}

for(const id of partyOrder){
  test(characters[id].name+'三段普攻逐帧命中、蓄力耗体、能量独立及实际动作资源',()=>{
    const clips=new Set<string>();
    const raw=readFileSync(new URL('../../game/assets/party-'+id+'.glb',import.meta.url));
    const gltf=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)).toString());
    for(const clip of ['Idle','Run','Hurt','Slam','Burst','JabL','JabR','Bash'])assert.ok(gltf.animations.find((a:{name:string})=>a.name===clipName(id,clip)));
    for(const [i,slot] of (['light','follow','finish'] as const).entries()){
      const {g,target}=arena(id),e=target(0,3,id==='aban'?-36:-42.85);g.combo=i;g.comboUntil=2;
      const strike=characters[id][slot];clips.add(strike.clip);run(g,Math.ceil(strike.hit*60/24)-1,'attack');
      assert.equal(e.health,400);run(g,1);assert.equal(400-e.health,Math.round(strike.damage*characters[id].attackPower/100));
      assert.equal(g.party.current.energy,7);assert.ok(partyOrder.filter(p=>p!==id).every(p=>g.party.state.members[p].energy===0));
    }
    assert.equal(clips.size,3);
    const {g,target}=arena(id),e=target(0,3,-42.7);const stamina=g.hero.stamina;
    run(g,21,'charged');assert.ok(e.health<400-characters[id].finish.damage);assert.ok(g.hero.stamina<stamina);
  });
}
test('即时换人、全队冷却、敌人蓄力与碰撞锚点保留，换人不给无敌',()=>{
  const {g,target}=arena(),e=target(0,3,-42.9);const anchor=g.hero;const pos={x:anchor.x,z:anchor.z};
  run(g,1,'wave');const cd=g.ability;assert.ok(g.busy);e.mode='tell';e.attack='quake';e.clock=.4;
  g.hero.hp=64;assert.ok(g.switchCharacter('mouse'));assert.equal(g.hero,anchor);assert.equal(distance(pos,g.hero),0);
  assert.equal(e.mode,'tell');assert.equal(g.hero.hp,characters.mouse.hp);assert.equal(g.invincible,0);
  assert.equal(g.switchCharacter('egg'),false);run(g,38);assert.ok(g.hero.hp<characters.mouse.hp);
  assert.ok(g.switchCharacter('frog'));assert.equal(g.hero.hp,64);assert.ok(g.ability<cd&&g.ability>0);
  assert.ok(e.wetUntil>g.now);assert.ok(g.party.current.energy>0);
});
test('奶鼠冲刺穿过目标且只打一次，沿途受地形阻挡',()=>{
  const {g,target}=arena('mouse'),e=target(0,3,-42);const start=g.hero.z;
  run(g,65,'wave');assert.ok(g.hero.z>start+3);assert.equal(e.max-e.health,Math.round(28*1.08));
  const wall=world.data.platforms.find(p=>p.id==='wall')!;g.teleport({x:wall.x,z:wall.z-wall.r-1.3});g.hero.yaw=0;g.ability=0;
  run(g,65,'wave');assert.ok(distance(wall,g.hero)>=wall.r+.27);
});
test('蛋壳随换人吸收伤害，范围以外的后台成员生命保持',()=>{
  const {g,target}=arena('egg');target(0,3,-42.2);run(g,1,'wave');assert.ok(g.shellGuard>6);
  assert.ok(g.switchCharacter('mouse'));const before=g.hero.hp;g.hitPlayer(18);
  assert.equal(g.hero.hp,before);assert.ok(g.combat.shieldHp<42&&g.combat.shieldHp>0);
  g.hitPlayer(80);assert.ok(g.hero.hp<before);assert.equal(g.combat.shieldHp,0);
  assert.equal(g.party.state.members.egg.hp,characters.egg.hp);
});
test('潮湿与风压在命中时向附近目标扩散，不能重复触发',()=>{
  const {g,target}=arena(),e=target(0,3,-41.7),other=target(1,5.3,-41.7);
  run(g,12,'wave');assert.ok(e.wetUntil>g.now);assert.ok(g.switchCharacter('mouse'));run(g,32,'wave');
  assert.ok(other.health<other.max&&other.wetUntil>g.now);
  assert.equal(g.combat.log.filter(l=>l.reaction==='扩散回响').length,1);
});
for(const first of ['frog','aban'] as const){
  test('折光共鸣可由'+characters[first].name+'起手，折射到实际第二目标并消耗标记',()=>{
    const {g,target}=arena(first),e=target(0,3,-40),next=target(1,5,-39.5);
    run(g,18,'wave');assert.ok(first==='frog'?e.wetUntil>0:e.markUntil>0);
    assert.ok(g.switchCharacter(first==='frog'?'aban':'frog'));run(g,19,'wave');
    assert.ok(next.health<next.max);assert.equal(g.combat.log.filter(r=>r.reaction==='折光共鸣').length,1);
    assert.equal(e.markUntil,0);assert.equal(e.wetUntil,0);
  });
}
test('震荡共鸣打断首领，破防期间真实扣血，护盾一次消耗',()=>{
  const {g}=arena('egg');g.save.stones=['crag','grove','wind'];const boss=g.foes.find(e=>e.kind==='boss')!;
  g.teleport({x:boss.x+.8,z:boss.z});boss.mode='tell';boss.attack='charge';boss.clock=2;
  run(g,1,'wave');assert.ok(g.switchCharacter('frog'));g.party.current.energy=g.profile.cost;
  run(g,1,'burst');assert.equal(boss.mode,'exposed');assert.ok(boss.health<=boss.max-85);
  assert.equal(g.shellGuard,0);assert.equal(g.party.current.energy,0);assert.equal(g.combat.log.at(-1)?.reaction,'震荡共鸣');
});
for(const id of partyOrder){
  test(characters[id].burst+'独立能量与爆发冷却，效果可以结算',()=>{
    const {g,target}=arena(id),e=target(0,3,-42.4),other=target(1,4,-42.5);
    run(g,1,'burst');assert.equal(e.health,e.max);assert.equal(g.party.current.burstCd,0);
    g.party.current.energy=g.profile.cost;
    run(g,isStar(id)?Math.ceil(g.profile.ultimate.hit*60/24):1,'burst');
    assert.equal(g.party.current.energy,0);assert.ok(g.party.current.burstCd>0);
    const hpAfterFirst=e.health+other.health;
    if(id==='mouse'||id==='aban'){assert.ok(g.switchCharacter('frog'));run(g,135);assert.ok(e.health+other.health<hpAfterFirst);}
    else run(g,54);
    assert.ok(e.health<e.max);if(id==='frog')assert.ok(e.clock>=.8);if(id==='egg')assert.ok(g.hero.z>-40);
    assert.ok(g.party.state.members[id].burstCd>0);
  });
}
test('死亡自动接替、拒绝切回倒下角色，全灭回营且清除敌方攻击与持续效果',async()=>{
  const {g}=arena();g.teleport({x:7,z:-39});const held=g.hero;
  for(const [i,id] of founders.entries()){
    assert.equal(g.character,id);g.invincible=0;g.hitPlayer(9999);
    if(i<3){assert.equal(g.party.state.members[id].hp,0);assert.equal(g.switchCharacter(id),false);}
  }
  await g.settle();assert.equal(g.hero,held);assert.deepEqual(g.save.checkpoint,{x:3,z:-44});assert.equal(g.character,'frog');
  assert.equal(g.combat.fields.length,0);assert.equal(g.seeds.length,0);assert.ok(g.signals.some(s=>s.type==='defeat'));
  for(const id of partyOrder)assert.equal(g.party.state.members[id].hp,characters[id].hp);
});
test('编队顺序、候补、独立生命能量、技能成长与冷却可重新读回',async()=>{
  const {g,j}=arena('aban');g.hero.hp=44;g.party.current.energy=32;g.party.current.mastery=6;g.ability=3;
  assert.equal(skillLevel(g.party.current),2);assert.ok(g.configure(['egg','aban','frog']));
  g.inBattle=true;assert.equal(g.configure(['frog']),false);assert.equal(g.switchCharacter('mouse'),false);
  g.checkpoint(true);await g.settle();const again=new Adventure(world,await j.read(),j);
  assert.deepEqual(again.party.state.order,['egg','aban','frog']);assert.equal(again.character,'aban');assert.equal(again.hero.hp,44);
  assert.equal(again.party.current.energy,32);assert.equal(again.ability,3);assert.equal(skillLevel(again.party.current),2);
});
test('损坏、未解锁、重复成员与旧版通关档迁移，跨页面旧写入被拒绝',async()=>{
  const bad=normalizeParty({active:'aban',unlocked:['frog','mouse'],order:['aban','mouse','mouse','ghost'] as CharacterId[]});
  assert.deepEqual(bad.order,['mouse']);assert.equal(bad.active,'mouse');
  const legacy=initial();Reflect.deleteProperty(legacy,'party');legacy.won=true;
  assert.deepEqual(applyChange(legacy,{type:'checkpoint',x:3,z:-44,elapsed:0,combat:0}).state.party.unlocked,[...founders]);
  const a=await LocalJournal.open('party-stale'),b=await LocalJournal.open('party-stale');
  try{const first=(await a.read()).party,stale=structuredClone(first);first.members.frog.hp=31;
    assert.ok((await a.change({type:'party',expected:0,party:first})).ok);
    assert.equal((await b.change({type:'party',expected:0,party:stale})).ok,false);assert.equal((await b.read()).party.members.frog.hp,31);
  }finally{a.close();b.close();}
});
test('新档只有奶蛙，招募按剧情与地图条件推进，三石齐仍需先招齐伙伴',async()=>{
  const j=new MemoryJournal(),g=new Adventure(world,await j.read(),j);
  assert.deepEqual(g.party.state.order,['frog']);assert.equal(g.switchCharacter('mouse'),false);
  for(const id of ['mouse','egg','aban'] as const){
    g.near=world.places.get(id);g.interact();assert.ok(!g.party.state.unlocked.includes(id));
    if(id==='mouse')g.save.opened.push('chest0');else g.save.stones.push(id==='egg'?'crag':'grove');
    g.interact();await g.settle();assert.ok(g.party.state.unlocked.includes(id));
  }
  assert.deepEqual(g.party.state.order,[...founders]);assert.equal(g.signals.filter(s=>s.type==='join').length,3);
  const closed=initial();closed.stones=['crag','grove','wind'];assert.equal(applyChange(closed,{type:'win'}).ok,false);
});
test('钟庭斜坡短暂高差或冲过边缘不会让首领瞬间回满，持续撤离才重置',()=>{
  const {g}=arena();g.save.stones=['crag','grove','wind'];const b=g.foes.find(e=>e.kind==='boss')!;
  b.health=420;b.mode='pursue';g.teleport({x:b.x,z:b.z-4.8});g.enemies(1/60);
  assert.equal(b.health,420);assert.equal(g.inBattle,true);
  g.teleport({x:b.origin.x+21,z:b.origin.z});for(let i=0;i<150;i++)g.enemies(1/60);assert.equal(b.health,420);
  for(let i=0;i<100;i++)g.enemies(1/60);assert.equal(b.health,b.max);
});
test('途中换人后冲刺残影继续前进，命中后仍归释放者，前台留在换人位置',()=>{
  const {g,target}=arena('mouse'),e=target(0,3,-40.4);run(g,1,'wave');assert.ok(g.switchCharacter('frog'));
  const z=g.hero.z;run(g,50);assert.equal(g.hero.z,z);assert.ok(e.health<e.max);
  assert.ok(g.signals.some(s=>s.type==='hit'&&s.source==='mouse'));assert.equal(g.combat.remnants.length,0);
});

test('上一笔地面存档尚在写入时，强制保存仍能写入最新的位置和出场伙伴',async()=>{
  const {g,j}=arena();
  g.checkpoint(true);
  assert.ok(g.pending.has('time'));
  g.hero.x+=1;
  assert.ok(g.switchCharacter('mouse'));
  g.checkpoint(true);
  await g.settle();
  const restored=await j.read();
  assert.deepEqual(restored.checkpoint,{x:g.hero.x,z:g.hero.z});
  assert.equal(restored.party.active,'mouse');
});
