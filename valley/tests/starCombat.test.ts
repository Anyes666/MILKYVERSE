import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import 'fake-indexeddb/auto';
import {characters,partyOrder,starOrder,type CharacterId} from '../src/characters.ts';
import {normalizeParty} from '../src/party.ts';
import {LocalJournal,MemoryJournal,maxStamina} from '../src/save.ts';
import {journalName} from '../src/journeySlot.ts';
import {lanternAnswers} from '../src/lanternCombat.ts';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {Valley} from '../src/world.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
function arena(active:CharacterId,...others:CharacterId[]){
  const journal=new MemoryJournal();
  journal.state.party=normalizeParty({unlocked:[...partyOrder],order:[active,...others],active});
  const g=new Adventure(world,structuredClone(journal.state),journal);
  g.hero.yaw=0;
  for(const f of g.foes)f.mode='down';
  const foe=(i:number,dx:number,dz:number)=>{
    const x=g.hero.x+dx,z=g.hero.z+dz;
    return Object.assign(g.foes[i],{x,z,y:world.ground(x,z),origin:{x,z},mode:'recover' as const,health:800,max:800,clock:30});
  };
  const cues=(label:string)=>g.signals.filter(s=>s.type==='star'&&s.label===label);
  return {g,journal,foe,e:foe(0,0,2),cues};
}
function step(g:Adventure,n:number,key?:Key){
  for(let i=0;i<n;i++){
    const input=neutral();if(!i&&key)input.press.add(key);
    g.step(1/60,input);
  }
}
for(const id of starOrder){
  const p=characters[id];
  test(p.name+'三段、重击、战技和爆发按动作接触帧结算',()=>{
    for(const [i,slot] of (['light','follow','finish','charged','skill','burst'] as const).entries()){
      const {g,e,cues}=arena(id,'frog');
      const m=g.party.current;
      g.combo=i%3;g.comboUntil=2;
      const hit=slot==='skill'?p.cast.hit/24:slot==='burst'?p.ultimate.hit/24:slot==='charged'?.34:p[slot].hit/24;
      if(slot==='burst')m.energy=p.cost;
      step(g,Math.ceil(hit*60)-1,slot==='skill'?'wave':slot==='charged'||slot==='burst'?slot:'attack');
      assert.equal(e.health,e.max,slot);assert.equal(cues(slot).length,0);
      assert.equal(m.energy,slot==='burst'?p.cost:0);
      step(g,1);assert.ok(e.health<e.max,slot);assert.equal(cues(slot).length,1);
      assert.equal(cues(slot)[0].source,id);
      assert.equal(m.energy,slot==='burst'?0:slot==='charged'?10:slot==='skill'?16:7);
      assert.equal(m.mastery,slot==='skill'?1:0);assert.equal(g.party.state.members.frog.energy,0);
      if(slot==='burst')assert.equal(m.burstCd,p.burstCooldown);
      if(slot==='skill')assert.equal(m.skillCd,p.cooldown);
    }
  });
  test(p.name+'前摇换人取消施放，空放不练习，命中可接棒',()=>{
    for(const key of ['wave','burst'] as const){
      const {g,e}=arena(id,'frog'),m=g.party.current;
      m.energy=p.cost;step(g,2,key);assert.ok(g.switchCharacter('frog'));step(g,60);
      assert.equal(e.health,e.max);assert.equal(m.energy,p.cost);
      assert.equal(m.skillCd,0);assert.equal(m.burstCd,0);
      assert.equal(g.combat.lantern.pending,null);
    }
    const {g,e}=arena(id,'frog');
    e.mode='down';g.combat.skill();assert.equal(g.party.current.mastery,0);
    assert.equal(g.combat.lantern.ready,null);
    e.mode='recover';g.combat.skill();assert.equal(g.combat.lantern.ready,id);
    assert.ok(g.switchCharacter('frog'));assert.equal(g.combat.lantern.pending,'春潮');
    if(id==='mio'){
      g.combat.normal('light',false);assert.equal(g.combat.lantern.pending,'春潮');
      g.hero.z=e.z-1.8;
    }
    g.combat.normal('light',false);assert.equal(g.combat.lantern.pending,null);
  });
  test(p.burst+'换人后跟随新位置，保留施放者归属和实际节拍',()=>{
    const {g,e,foe}=arena(id,'frog');
    const far=foe(1,9,1.5);
    const [count,period]={
      sunny:[4,60],eve:[4,60],verna:[3,24],peach:[3,60],aster:[5,39],
      shiori:[3,42],mio:[3,48],milu:[4,60],serenna:[4,54]
    }[id];
    g.combat.burst();assert.ok(e.health<e.max);assert.equal(far.health,far.max);
    const hp=e.health;
    assert.ok(g.switchCharacter('frog'));g.hero.x+=9;
    for(let i=1;i<count;i++){
      const old=far.health;step(g,period-1);assert.equal(far.health,old);
      step(g,1);assert.ok(far.health<old);
    }
    assert.equal(e.health,hp);assert.equal(g.combat.star.zones.length,0);
    assert.equal(g.signals.filter(s=>s.type==='hit'&&s.source===id).length,count);
  });
  test(p.name+'夜航不伤场外目标，提前返程撤销余波与接力',()=>{
    const {g,e}=arena(id,'frog');assert.ok(g.night.start());
    const moth=g.night.foes[0],h=g.hero;h.yaw=0;
    Object.assign(moth,{x:h.x,y:h.y,z:h.z+2,health:800,max:800});
    Object.assign(e,{x:h.x,y:h.y,z:h.z+1.5});
    g.combat.skill();assert.ok(moth.health<800);
    const hp=moth.health;g.combat.burst();assert.ok(moth.health<hp);assert.equal(e.health,e.max);
    g.night.cancel();assert.equal(g.combat.star.swords,0);assert.equal(g.combat.star.zones.length,0);
    assert.equal(g.combat.lantern.ready,null);
    Object.assign(e,{x:h.x,y:h.y,z:h.z+2});step(g,200);assert.equal(e.health,e.max);
  });
}

test('跳跳雨跨角色每十二步弹向一名新敌人，最多两跳，熟练度只增一次',()=>{
  const {g,e,foe,cues}=arena('sunny','eve'),b=foe(1,2,2),c=foe(2,4,2),d=foe(3,6,2);
  g.combat.skill();assert.ok(e.wetUntil>0);assert.ok(g.switchCharacter('eve'));
  for(const t of [b,c]){
    step(g,11);assert.equal(t.health,t.max);step(g,1);assert.ok(t.health<t.max);assert.ok(t.wetUntil>g.now);
  }
  step(g,30);assert.equal(d.health,d.max);
  assert.deepEqual(cues('bounce').map(s=>s.target),[b.id,c.id]);
  assert.equal(g.party.state.members.sunny.mastery,1);assert.equal(g.party.state.members.sunny.energy,16);
  assert.equal(g.party.current.energy,0);
});
test('晴虹只在阵雨命中时回复一次体力，体力不溢出',()=>{
  const {g,e,foe}=arena('sunny'),other=foe(1,1,2);
  g.hero.stamina=20;g.combat.burst();assert.equal(g.hero.stamina,25);
  e.mode=other.mode='down';g.now=1;g.combat.tick(1/60);assert.equal(g.hero.stamina,25);
  e.mode='recover';g.hero.stamina=maxStamina(g.save)-1;g.now=2;g.combat.tick(1/60);
  assert.equal(g.hero.stamina,maxStamina(g.save));
});
test('星印折光顺序不限，给前台回血，群体折光同一拍只治一次',()=>{
  for(const active of ['eve','sunny'] as const){
    const other=active==='eve'?'sunny':'eve';
    const {g,e,foe,cues}=arena(active,other,'egg'),b=foe(1,1.5,2),m=g.party.state.members;
    m.egg.hp=0;m[active].hp=42;m[other].hp=47;
    g.combat.burst();assert.equal(g.combat.star.hasFlower(e),active==='eve');
    assert.ok(g.switchCharacter(other));g.combat.burst();
    assert.equal(g.combat.log.filter(r=>r.reaction==='折光共鸣').length,2);
    assert.equal(cues('heal').length,1);assert.equal(g.hero.hp,56);assert.equal(m[active].hp,42);
    assert.equal(m.egg.hp,0);assert.equal(g.combat.star.hasFlower(e),false);assert.equal(b.markUntil,0);
  }
});
test('阿斑重写星印后照常折光，不继承星印治疗',()=>{
  const {g,e}=arena('eve','aban','frog');
  g.hero.hp=44;g.combat.normal('finish',false);assert.ok(g.combat.star.hasFlower(e));
  g.combat.element('prism',e,'aban');assert.ok(!g.combat.star.hasFlower(e));
  g.combat.element('water',e,'frog');assert.equal(g.combat.log.at(-1)?.reaction,'折光共鸣');
  assert.equal(g.hero.hp,44);
});
test('换到后台保留星印治疗，移出队伍后重新加入不能恢复旧印治疗',()=>{
  const {g,e}=arena('eve','frog');
  g.combat.skill();assert.ok(g.switchCharacter('frog'));
  assert.equal(g.combat.star.hasFlower(e),true);
  assert.ok(g.configure(['frog']));g.combat.tick(1/60);
  assert.ok(g.configure(['frog','eve']));assert.equal(g.combat.star.hasFlower(e),false);
  g.hero.hp=35;g.combat.element('water',e,'frog');
  assert.equal(g.combat.log.at(-1)?.reaction,'折光共鸣');assert.equal(g.hero.hp,35);
});
test('影剑只追有效普攻，群攻只花一剑，潮湿增伤，退场六秒后过期',()=>{
  const {g,e,foe,cues}=arena('verna','frog'),side=foe(1,1.35,1.5);
  g.combat.skill();assert.equal(g.combat.star.swords,3);assert.ok(g.switchCharacter('frog'));
  g.combat.hit('frog',e,30,0,true);assert.equal(g.combat.star.swords,3);
  g.combat.normal('light',false);assert.equal(g.combat.star.swords,2);
  assert.equal(cues('echo').length,1);assert.ok(side.health<side.max);
  const last=()=>g.signals.filter(s=>s.type==='hit'&&s.source==='verna').at(-1)!;
  const dry=last().value;e.wetUntil=8;side.wetUntil=8;
  g.now=.45;g.combat.normal('follow',false);assert.ok(last().value>dry);
  assert.equal(g.combat.star.swords,1);g.now=6;g.combat.normal('finish',false);
  assert.equal(g.combat.star.swords,0);assert.equal(cues('echo').length,2);
});
test('丝结缚住范围内小怪，换人后护盾继续反伤，破盾一击仍能反弹',()=>{
  const {g,e,foe,cues}=arena('peach','frog');
  e.mode='tell';e.clock=.15;
  const far=foe(1,5,2);
  g.combat.skill();assert.equal(g.combat.star.bound(e),true);
  assert.equal(e.clock,1.6);assert.equal(g.combat.star.bound(far),false);
  assert.equal(g.combat.shieldHp,25);assert.ok(g.switchCharacter('frog'));
  const hp=e.health;assert.equal(g.combat.absorb(10),0);assert.ok(e.health<hp);
  assert.equal(g.combat.absorb(20),5);assert.equal(cues('thorn').length,2);
  assert.equal(g.combat.star.woven,false);assert.equal(g.combat.absorb(5),5);
  assert.equal(far.health,far.max);assert.equal(cues('thorn').length,2);
  g.now=1.6;assert.equal(g.combat.star.bound(e),false);
});
test('花网只在命中时补盾，既有厚盾不会变薄，蛋壳新盾不继承反伤',()=>{
  const {g,e}=arena('peach','egg');
  g.combat.shieldHp=48;g.combat.shieldTime=7;g.combat.skill();
  assert.equal(g.combat.shieldHp,48);assert.equal(g.combat.shieldTime,7);
  g.combat.absorb(22);g.combat.burst();assert.equal(g.combat.shieldHp,34);
  e.mode='down';step(g,60);assert.equal(g.combat.shieldHp,34);
  assert.ok(g.switchCharacter('egg'));g.combat.skill();assert.equal(g.combat.star.woven,false);
});
test('织盾击倒正在出手的灯蛾或野兽后，敌人不得进入收招状态复活',()=>{
  for(const night of [true,false]){
    const {g,e}=arena('peach');
    if(night)assert.ok(g.night.start());
    const enemy=night?g.night.foes[0]:e,h=g.hero;
    g.combat.skill();
    Object.assign(enemy,{x:h.x,z:h.z+1.5,y:h.y,clock:0,mode:'tell',attack:'swipe',health:1});
    const hp=h.hp,light=g.night.light;
    step(g,1);
    assert.equal(h.hp,hp);assert.equal(g.night.light,light);
    assert.equal(enemy.health,0);assert.equal(enemy.mode,'down');
    step(g,1);assert.equal(enemy.mode,'down');
  }
});
test('小满退场后仍优先扑向猎物，标记失效时改追近敌，三拍后结束',()=>{
  const {g,e,foe,cues}=arena('aster','frog');
  g.combat.skill();assert.ok(g.combat.star.hunted(e));assert.ok(g.switchCharacter('frog'));
  const closer=foe(1,0,-1.5),splash=foe(2,1.4,2),hp=e.health;
  step(g,59);assert.equal(cues('pounce').length,0);step(g,1);
  assert.equal(cues('pounce')[0].target,e.id);assert.equal(closer.health,closer.max);
  assert.ok(splash.health<splash.max);assert.ok(splash.max-splash.health<hp-e.health);
  e.mode='down';step(g,60);assert.ok(g.combat.star.hunted(closer));
  step(g,120);assert.equal(g.combat.star.hunted(closer),false);assert.equal(cues('pounce').length,3);
  assert.equal(g.party.state.members.aster.mastery,1);assert.equal(g.party.current.energy,0);
});
test('星技退队或倒下后终止，清场不保留弹跳与星印治疗',()=>{
  for(const reason of ['leave','fallen','clear']){
    const {g,foe}=arena('sunny','frog'),next=foe(1,5.5,2);
    g.combat.skill();g.combat.burst();assert.ok(g.switchCharacter('frog'));
    if(reason==='leave')assert.ok(g.configure(['frog']));
    if(reason==='fallen')g.party.state.members.sunny.hp=0;
    if(reason==='clear')g.combat.clear();
    step(g,70);assert.equal(next.health,next.max);assert.equal(g.combat.star.zones.length,0);
  }
  const {g,e}=arena('eve','frog');
  g.hero.hp=40;g.combat.skill();g.combat.clear();g.combat.element('water',e,'frog');
  assert.equal(g.hero.hp,40);
});
test('双窗同角色保存不打断星阵，另一窗换人后清除未结算追击',async()=>{
  const {g,journal}=arena('verna','frog');
  g.combat.skill();g.combat.burst();await g.settle();
  const other=new Adventure(world,await journal.read(),journal);
  other.checkpoint(true);await other.settle();g.accept(await journal.read(),true);
  assert.equal(g.combat.star.zones.length,1);assert.equal(g.combat.star.swords,3);
  assert.ok(other.switchCharacter('frog'));await other.settle();g.accept(await journal.read(),true);
  assert.equal(g.character,'frog');assert.equal(g.combat.star.zones.length,0);assert.equal(g.combat.star.swords,0);
});
test('双窗同角色同时起手，另一窗先结算时不能重复施放或扣成负能量',async()=>{
  for(const key of ['wave','burst'] as const){
    const {g,journal,e,cues}=arena('sunny','frog');
    g.party.current.energy=g.profile.cost;g.saveParty();await g.settle();
    const other=new Adventure(world,await journal.read(),journal);
    const hit=Math.ceil((key==='wave'?g.profile.cast:g.profile.ultimate).hit*60/24);
    step(g,1,key);step(other,hit,key);await other.settle();
    g.accept(await journal.read(),true);
    assert.ok(key==='wave'?g.ability>0:g.party.current.burstCd>0);
    step(g,hit-1);
    assert.equal(g.party.current.energy,key==='wave'?g.profile.cost:0);
    assert.equal(cues(key==='wave'?'skill':'burst').length,0);assert.equal(e.health,e.max);
    assert.equal(g.combat.star.zones.length,0);
  }
});
test('九人的战技在接触帧均可敲响世界风铃，空放不会靠机关练习',async()=>{
  const chime=world.data.items.find(p=>p.kind==='chime')!;
  for(const id of starOrder){
    const {g,e}=arena(id);e.mode='down';g.teleport(chime);
    step(g,Math.ceil(g.profile.cast.hit*60/24)-1,'wave');await g.settle();
    assert.ok(!g.save.chimes.includes(chime.id));
    step(g,1);await g.settle();assert.ok(g.save.chimes.includes(chime.id));
    assert.equal(g.party.current.mastery,0);
  }
});
test('九位星伴的七十二种换人组合都能接棒，每次只消耗一次',()=>{
  for(const from of starOrder)for(const to of starOrder){
    if(from===to)continue;
    const {g,e}=arena(from,to);
    g.combat.skill();assert.ok(g.switchCharacter(to));
    assert.equal(g.combat.lantern.pending,lanternAnswers[to]);
    g.hero.z=e.z-1.8;g.combat.normal('light',false);g.combat.normal('follow',false);
    assert.equal(g.combat.lantern.pending,null);
    assert.equal(g.combat.log.filter(r=>r.reaction===lanternAnswers[to]).length,1,from+' → '+to);
  }
});
test('回信让接班人亲拆，原主和后台不能代拆，橙墨溅射只回一次能量',()=>{
  const {g,e,foe,cues}=arena('shiori','frog','aster');
  const side=foe(1,2,2),far=foe(2,5,2);
  g.combat.skill();assert.ok(g.combat.star.sealed(e));
  g.combat.normal('light',false);assert.equal(cues('ink').length,0);
  assert.ok(g.switchCharacter('frog'));g.combat.hit('aster',e,18);
  assert.equal(cues('ink').length,0);assert.equal(g.hero.hp,g.profile.hp);
  g.combat.normal('light',false);
  assert.equal(g.party.current.energy,16);assert.equal(g.party.state.members.shiori.energy,23);
  assert.equal(g.combat.star.sealed(e),false);assert.equal(cues('ink')[0].target,e.id);
  assert.ok(side.health<side.max);assert.equal(far.health,far.max);
  g.combat.normal('follow',false);assert.equal(cues('ink').length,1);
});
test('回信时限、退队、死亡和清场能撤销拆信，接班人致命一击照常拆信',()=>{
  for(const reason of ['time','leave','death','clear','kill']){
    const {g,e,cues}=arena('shiori','mio');
    g.combat.skill();assert.ok(g.switchCharacter('mio'));
    if(reason==='time')g.now=7;
    if(reason==='leave')assert.ok(g.configure(['mio']));
    if(reason==='death')g.party.state.members.shiori.hp=0;
    if(reason==='clear')g.combat.clear();
    if(reason==='kill')e.health=1;
    g.combat.skill();
    assert.equal(cues('ink').length,reason==='kill'?1:0);
    assert.equal(g.party.current.energy,reason==='kill'?25:16);
  }
});
test('澪的战技只击退正前方，一次命中多个目标仅缩短一次在队存活伙伴的战技冷却',()=>{
  const {g,e,foe}=arena('mio','sunny','shiori','milu');
  const front=foe(1,1.2,2.7),behind=foe(2,0,-3),z=e.z,m=g.party.state.members;
  m.mio.skillCd=8;m.sunny.skillCd=4;m.shiori.skillCd=1;m.milu.hp=0;m.milu.skillCd=5;m.frog.skillCd=5;
  m.sunny.burstCd=9;g.combat.skill();
  assert.ok(e.z>z);assert.ok(front.health<front.max);assert.equal(behind.health,behind.max);
  assert.deepEqual([m.mio.skillCd,m.sunny.skillCd,m.shiori.skillCd,m.milu.skillCd,m.frog.skillCd],[8,2,0,5,5]);
  assert.equal(m.sunny.burstCd,9);
  e.mode=front.mode='down';g.combat.skill();assert.equal(m.sunny.skillCd,2);
});
test('星轨以每拍朝向判定矩形，越过半宽或尾端的敌人免伤',()=>{
  const {g,e,foe,cues}=arena('mio','frog');
  const edge=foe(1,2.2,8.9),outside=foe(2,2.21,5),behind=foe(3,0,-3),beyond=foe(4,0,9.1);
  g.combat.burst();assert.ok(e.health<e.max);assert.ok(edge.health<edge.max);
  for(const t of [outside,behind,beyond])assert.equal(t.health,t.max);
  g.hero.yaw=Math.PI;g.now=.8;g.combat.tick(1/60);
  assert.ok(behind.health<behind.max);assert.equal(cues('train')[1].yaw,Math.PI);
});
test('胆小鬼的奇迹分别随敌人数和伙伴伤势增加，星灯只治疗在队存活成员',()=>{
  const guard=(nearby:number,hp:number,self=characters.milu.hp)=>{
    const {g,foe}=arena('milu','sunny');g.party.state.members.sunny.hp=hp;
    g.hero.hp=self;
    for(let i=1;i<nearby;i++)foe(i,i,2);
    g.combat.skill();assert.ok(g.combat.star.lit);return g.combat.shieldHp;
  };
  assert.ok(guard(3,80)>guard(1,80));assert.ok(guard(1,20)>guard(1,80));
  assert.ok(guard(1,20,30)>guard(1,20));assert.equal(guard(3,80),guard(4,80));
  const {g}=arena('milu','sunny','egg','serenna'),m=g.party.state.members;
  m.egg.hp=0;m.sunny.hp=18;m.serenna.hp=120;m.frog.hp=19;m.milu.hp=50;
  g.combat.skill();assert.ok(m.milu.hp>50);assert.equal(m.sunny.hp,18);
  g.combat.burst();assert.ok(m.sunny.hp>18);assert.equal(m.serenna.hp,characters.serenna.hp);
  assert.equal(m.egg.hp,0);assert.equal(m.frog.hp,19);
  assert.ok(g.combat.star.miracle<=1);g.combat.absorb(100);assert.equal(g.combat.star.lit,false);
});
test('冰封与水先后顺序等价，重复沾水不叠加，击退不提前解冻，首领免控',()=>{
  for(const first of [true,false]){
    const {g,e}=arena('serenna','sunny','mio');
    e.mode='tell';e.clock=.2;
    if(first)g.combat.element('water',e,'sunny');
    g.combat.skill();assert.ok(g.combat.star.frozen(e));assert.equal(e.clock,first?2.8:1.4);
    g.now=.6;g.combat.element('water',e,'sunny');g.combat.element('water',e,'sunny');
    g.combat.hit('mio',e,12,1.2);
    assert.ok(Math.abs(e.clock-2.2)<1e-6);
    g.now=2.8;assert.ok(!g.combat.star.frozen(e));
  }
  const {g,e}=arena('serenna');
  Object.assign(e,{kind:'boss',mode:'tell',attack:'swipe',clock:.4});
  g.save.stones=['crag','grove','wind'];g.combat.skill();assert.ok(!g.combat.star.frozen(e));
});
test('霜翼随换人保留六秒，先减伤再扣盾，清场中止',()=>{
  const {g}=arena('serenna','frog');
  g.combat.burst();assert.ok(g.switchCharacter('frog'));assert.ok(g.combat.star.wings);
  g.combat.shieldTime=4;g.combat.shieldHp=4;assert.equal(g.combat.absorb(10),2);
  g.now=6;assert.equal(g.combat.absorb(10),10);g.combat.clear();assert.ok(!g.combat.star.wings);
});
test('培养倍率取实际伤害来源，等级封顶二十，熟练度独立生效，受击不加成',()=>{
  for(const [rank,bonus] of [[0,1],[10,1.15],[20,1.3],[30,1.3],[-1,1],[NaN,1]]){
    const {g,e}=arena('frog','shiori');
    Object.assign(g.save,{voyage:{training:{shiori:{rank}}}});
    g.party.state.members.shiori.mastery=10;
    g.combat.hit('shiori',e,100);assert.equal(e.max-e.health,Math.round(107*bonus));
    const hp=e.health;g.combat.hit('shiori',e,100,0,true);assert.equal(hp-e.health,Math.round(107*bonus*1.18));
    const before=g.hero.hp;g.hitPlayer(11);assert.equal(before-g.hero.hp,10);
  }
});
test('隔离测试数据库的追雨结算只给当前测试槽发奖，试玩队伍不写入存档',async()=>{
  // fake-indexeddb replaces browser storage in the test process.
  const names=['trial=play&slot=stars&journey=3','trial=play&slot=other','journey=3'].map(q=>journalName(new URLSearchParams(q)));
  assert.equal(new Set(names).size,3);assert.ok(names[0].includes('.qa.'));
  const [qa,other,player]=await Promise.all(names.map(name=>LocalJournal.open('test.'+name)));
  try{
    const before=await player.read(),base=await qa.read();
    const g=new Adventure(world,base,qa);
    assert.ok(await g.stars.begin('milu'));g.hero.hp=20;g.combat.skill();g.combat.burst();
    g.checkpoint(true);await g.settle();assert.deepEqual(await qa.read(),base);
    const n=g.rainStage;
    for(let i=0;i<120&&n.active;i++){
      for(const t of n.foes)n.damage(t,500,n.id);
      if(!n.dawn)g.teleport(n.mirror);
      n.tick(1/60,neutral());
    }
    await g.settle();const after=await qa.read();
    assert.equal(after.stars.clears.milu,1);assert.equal(after.stars.prizes,5);
    assert.deepEqual(after.party,base.party);assert.deepEqual(after.fallen,base.fallen);
    assert.deepEqual(await player.read(),before);assert.deepEqual(await other.read(),before);
  }finally{qa.close();other.close();player.close();}
});
