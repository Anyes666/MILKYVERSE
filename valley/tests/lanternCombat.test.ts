import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Valley,distance} from '../src/world.ts';
import {characters,lanternOrder,partyOrder,type CharacterId} from '../src/characters.ts';
import {lanternAnswers} from '../src/lanternCombat.ts';
import {normalizeParty} from '../src/party.ts';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {SpellVisuals} from '../src/spellVisuals.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
function arena(active:CharacterId,...others:CharacterId[]){
  const j=new MemoryJournal();
  j.state.party=normalizeParty({unlocked:[...partyOrder],order:[active,...others],active});
  const g=new Adventure(world,structuredClone(j.state),j);
  g.hero.yaw=0;
  const foe=(index:number,dx:number,dz:number)=>{
    const x=g.hero.x+dx,z=g.hero.z+dz;
    return Object.assign(g.foes[index],{x,z,y:world.ground(x,z),origin:{x,z},mode:'recover' as const,
      health:600,max:600,clock:30});
  };
  return {g,e:foe(0,0,1.9),foe};
}
function step(g:Adventure,n:number,key?:Key){
  for(let i=0;i<n;i++){
    const c=neutral();if(i===0&&key)c.press.add(key);g.step(1/60,c);
  }
}

for(const id of lanternOrder){
  const profile=characters[id];
  test(profile.name+'三段接触帧和直接伤害吻合，首击只给本人充能',()=>{
    for(const [i,slot] of (['light','follow','finish'] as const).entries()){
      const {g,e}=arena(id,'frog'),s=profile[slot];
      g.combo=i;g.comboUntil=2;
      step(g,Math.ceil(s.hit*60/24)-1,'attack');assert.equal(e.health,e.max);
      step(g,1);assert.equal(e.max-e.health,Math.round(s.damage*profile.attackPower/100));
      assert.equal(g.party.current.energy,7);assert.equal(g.party.state.members.frog.energy,0);
    }
  });
  test(profile.skill+'有效命中练习一次，'+profile.burst+'退场后余波仍由本人结算',()=>{
    const {g,e}=arena(id,'frog');
    step(g,1,'wave');
    assert.equal(g.party.current.mastery,1);assert.equal(g.party.current.energy,16);
    assert.ok(e.health<e.max);assert.equal(g.combat.lantern.ready,id);
    step(g,48);g.party.current.energy=profile.cost;step(g,1,'burst');
    const hp=e.health;assert.equal(g.party.current.energy,0);assert.ok(g.party.current.burstCd>0);
    assert.ok(g.switchCharacter('frog'));g.signals.length=0;step(g,240);
    assert.ok(e.health<hp);assert.ok(g.signals.some(s=>s.type==='hit'&&s.source===id));
    assert.equal(g.combat.lantern.zones.length,0);
    assert.equal(g.party.current.energy,id==='luna'?16:0);
    assert.ok(g.party.state.members[id].burstCd>0);
  });
}
test('灯花溅射、羽箭穿行与雪扇的三种命中区域互不混用',()=>{
  for(const id of ['ember','gale','frost'] as const){
    const {g,foe}=arena(id),side=foe(1,1.5,2.2),far=foe(2,0,5.8),behind=foe(3,0,-2);
    g.combat.normal('finish',false);
    assert.equal(side.health<side.max,id!=='gale');
    assert.equal(far.health<far.max,id!=='ember');
    assert.equal(behind.health,behind.max);
  }
});
test('回头浪收拢并挂水，逐羽与阿斑沿用水风和折光共鸣',()=>{
  for(const to of ['gale','aban'] as const){
    const {g,foe}=arena('brook',to),e=foe(0,0,5.6),d=distance(g.hero,e);
    g.combat.skill();assert.ok(distance(g.hero,e)<d);assert.ok(e.wetUntil>g.now);
    assert.ok(g.switchCharacter(to));g.combat.skill();
    assert.equal(g.combat.log.at(-1)?.reaction,to==='gale'?'扩散回响':'折光共鸣');
    assert.equal(e.wetUntil,0);
  }
});
test('冰结多控制湿目标，鸣弦末击可借水再跳一人',()=>{
  for(const wet of [false,true]){
    // Keep the final target beyond the swap splash but within a chain jump.
    const {g,e,foe}=arena('frost','volt'),last=foe(2,4.5,3);
    foe(1,1,2);e.mode='tell';e.clock=.2;
    if(wet)e.wetUntil=5;
    g.combat.skill();assert.equal(e.clock,wet?2.4:1.35);
    assert.ok(g.switchCharacter('volt'));
    const hp=last.health;g.combat.normal('finish',false);
    assert.equal(last.health<hp,wet);
  }
});
test('花田只治疗圈内前台，战技优先救助最缺血的存活者，不能复活',()=>{
  const {g}=arena('moss','frog','egg'),m=g.party.state.members;
  m.egg.hp=0;m.frog.hp=40;m.moss.hp=94;
  g.combat.skill();assert.equal(m.frog.hp,55);assert.equal(m.moss.hp,94);assert.equal(m.egg.hp,0);
  g.combat.burst();assert.equal(m.moss.hp,99);
  g.hero.x+=7;step(g,70);assert.equal(m.moss.hp,99);
});
test('空放战技不奖励熟练度，切人不会凭空产生接力',()=>{
  for(const id of lanternOrder){
    const {g,e}=arena(id,'frog');e.mode='down';g.combat.skill();
    assert.equal(g.party.current.mastery,0);assert.equal(g.combat.lantern.ready,null);
    g.switchCharacter('frog');assert.equal(g.combat.lantern.pending,null);
  }
});
test('反应先于直接伤害击倒目标时仍能练习一次',()=>{
  for(const id of ['gale','brook','luna'] as const){
    const {g,e}=arena(id,'frog');
    e.health=1;
    if(id==='brook')e.markUntil=5;else e.wetUntil=5;
    g.combat.skill();
    assert.equal(e.health,0);assert.equal(g.party.current.mastery,1);assert.equal(g.combat.lantern.ready,id);
  }
});
test('夜航中八人战技与爆发只打灯蛾，离场清除延时追击',()=>{
  for(const id of lanternOrder){
    const {g,e}=arena(id);
    assert.ok(g.night.start());
    const moth=g.night.foes[0],h=g.hero;
    Object.assign(moth,{x:h.x,y:h.y,z:h.z+1.9,health:600,max:600});
    Object.assign(e,{x:h.x,y:h.y,z:h.z+1.5});
    g.combat.skill();assert.ok(moth.health<600);
    const hp=moth.health;g.combat.burst();assert.ok(moth.health<hp);
    assert.equal(e.health,e.max);assert.equal(g.combat.opponents,g.night.foes);
    g.night.cancel();assert.equal(g.combat.opponents,g.foes);
    assert.equal(g.combat.lantern.zones.length,0);assert.equal(g.combat.lantern.ready,null);
  }
});
test('接棒人决定四种效果，只有第一次命中生效，护盾不削弱已有盾量',()=>{
  for(const id of partyOrder){
    const from=id==='ember'?'luna':'ember';
    const {g,e}=arena(from,id);g.combat.skill();
    g.party.state.members[from].hp-=20;
    assert.ok(g.switchCharacter(id));assert.equal(g.combat.lantern.pending,lanternAnswers[id]);
    e.mode='tell';e.clock=.1;
    const hp=e.health;
    g.combat.normal('light',false);
    assert.equal(g.combat.log.at(-1)?.reaction,lanternAnswers[id]);
    assert.equal(g.combat.lantern.pending,null);
    switch(lanternAnswers[id]){
      case '连灯':assert.ok(hp-e.health>=28);break;
      case '凝风':assert.ok(e.clock>=1.5);break;
      case '春潮':assert.equal(g.party.state.members[from].hp,characters[from].hp-14);break;
      case '护月':assert.equal(g.combat.shieldHp,18);break;
    }
    g.combat.normal('light',false);assert.equal(g.combat.log.length,1);
  }
  const {g}=arena('egg','luna');g.combat.skill();const hp=g.combat.shieldHp;
  g.switchCharacter('luna');g.combat.normal('light',false);assert.equal(g.combat.shieldHp,hp);
});
test('切人前和接棒后分别计时，迟到的水泡仍能交棒，清场结束接力与爆发',()=>{
  for(const late of [false,true]){
    const {g}=arena('ember','brook');g.combat.skill();
    if(!late)g.now+=4;
    g.switchCharacter('brook');
    if(late)g.now+=4;
    g.combat.normal('light',false);assert.equal(g.combat.log.length,0);
  }
  const {g}=arena('frog','gale');g.combat.skill();g.switchCharacter('gale');
  assert.equal(g.combat.lantern.pending,null);step(g,12);assert.equal(g.combat.lantern.pending,'凝风');
  g.combat.burst();g.combat.clear();
  assert.equal(g.combat.lantern.pending,null);assert.equal(g.combat.lantern.zones.length,0);
});
test('低画质和高画质八套特效使用同一个动态网格，绘制不改变战斗状态',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const visuals=new SpellVisuals(scene),eye=new Vector3(3,4,48);
    for(const id of lanternOrder){
      const {g,e}=arena(id);g.combat.skill();g.combat.burst();
      for(const s of g.signals)visuals.signal(s,g);
      const hp=e.health,beats=structuredClone(g.combat.lantern.zones);
      for(const low of [true,false]){
        visuals.update(g,g.hero,eye,1/60,low);
        assert.ok(scene.meshes[0].subMeshes[0].indexCount>0);
      }
      assert.equal(e.health,hp);assert.deepEqual(g.combat.lantern.zones,beats);
      visuals.update(g,g.hero,eye,1,true);
    }
    assert.equal(scene.meshes.length,1);
  }finally{scene.dispose();engine.dispose();}
});
