import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral} from '../src/simulation.ts';
import {Valley} from '../src/world.ts';
import {MemoryJournal} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {partyOrder,type CharacterId} from '../src/characters.ts';
import {lanternAnswers} from '../src/lanternCombat.ts';
import {answerBeat,replyWindow} from '../src/enemy.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const world=new Valley({...data,grid:{x:-30,z:-60,step:100,nx:2,nz:2,heights:[0,0,0,0]},props:[],platforms:[],
  village:[],enemies:[{id:'first',kind:'beast',x:28,z:-40}]});
function arena(from:CharacterId='frog',to:CharacterId='mouse',...rest:CharacterId[]){
  const j=new MemoryJournal(),order=[from,to,...rest];
  j.state.party=normalizeParty({active:from,unlocked:[...partyOrder],order});
  const g=new Adventure(world,structuredClone(j.state),j);
  g.teleport({x:28,z:-38.25});g.hero.yaw=Math.PI;
  const e=Object.assign(g.foes[0],{attack:'swipe',mode:'tell' as const,clock:replyWindow,yaw:0,max:900,health:900});
  const c=g.combat,l=c.lantern;
  return {g,e,c,l};
}
test('四百二十种双人接拍由后手定色，第一下实际命中才消耗，反击与余响各记一次',()=>{
  for(const from of partyOrder)for(const to of partyOrder){
    if(from===to)continue;
    const {g,e,c,l}=arena(from,to);
    assert.equal(g.character,from);
    assert.ok(answerBeat(g));
    assert.deepEqual(l.catchBeat,{from,swapped:false,left:4});
    assert.equal(l.pending,null);
    assert.ok(g.switchCharacter(to));
    assert.equal(l.pending,lanternAnswers[to]);
    const hits=g.combat.log.length;
    e.mode='down';
    assert.equal(c.normalHit(to,e,12),false);
    assert.ok(l.catchBeat?.swapped);
    e.mode='exposed';
    assert.ok(c.normalHit(to,e,12));
    assert.equal(l.catchBeat,undefined);assert.equal(l.pending,null);
    assert.equal(c.log.length,hits+1);
    assert.equal(c.log.at(-1)?.reaction,lanternAnswers[to]);
    const caught=g.signals.find(s=>s.type==='catch')!;
    assert.equal(caught.source,from);assert.equal(caught.target,e.id);
    assert.equal(caught.label,lanternAnswers[to]);assert.ok(caught.value>0);
    c.normalHit(to,e,12);
    assert.equal(g.signals.filter(s=>s.type==='catch').length,1);
  }
});

test('用实战输入敲碗、换人、普攻，击破目标的一击也能接拍',()=>{
  const {g,e,l}=arena('frog','egg');
  e.health=1;
  const a=neutral();a.press.add('bowl');g.step(1/60,a);
  assert.ok(l.catchBeat);
  assert.ok(g.switchCharacter('egg'));
  const b=neutral();b.press.add('attack');g.step(1/60,b);
  for(let i=0;i<48;i++)g.step(1/60,neutral());
  assert.equal(e.mode,'down');assert.equal(g.combat.guardName,'护月');
  assert.equal(g.signals.filter(s=>s.type==='catch').length,1);
});
test('四秒从敲碗起算，临近截止切人、空敲、再换一次和撤离都不能续时',()=>{
  for(const late of [true,false]){
    const {g,e,l,c}=arena();
    e.clock=replyWindow+.01;assert.ok(!answerBeat(g));assert.equal(l.catchBeat,undefined);
    e.clock=replyWindow;assert.ok(answerBeat(g));
    g.now+=3.96;assert.ok(g.switchCharacter('mouse'));assert.ok(l.catchBeat!.left<.041);
    g.now+=late?.04:.021;
    c.normalHit('mouse',e,11);
    assert.equal(g.signals.some(s=>s.type==='catch'),!late);
  }
  for(const bail of [true,false]){
    const {g,e,c,l}=arena('frog','mouse','egg');
    assert.ok(answerBeat(g));assert.ok(g.switchCharacter('mouse'));
    if(bail)c.clear();
    else {g.party.switchCd=0;assert.ok(g.switchCharacter('egg'));}
    assert.equal(l.pending,null);
    c.normalHit(g.character,e,10);
    assert.equal(g.signals.some(s=>s.type==='catch'),false);
  }
});
test('护盾破裂时仍报出抵挡来源，双盾并存和耗尽后都不串名',()=>{
  for(const combo of [['peach'],['milu'],['peach','milu']] as const){
    const {g,c}=arena('peach','milu','egg');
    for(const who of combo){
      if(g.character!==who)assert.ok(g.switchCharacter(who));
      c.skill();
    }
    const label=combo.length===2?'绒线星灯':combo[0]==='peach'?'绒线':'星灯';
    assert.equal(c.guardName,label);
    assert.ok(c.shieldHp>0);
    c.absorb(c.shieldHp+1);
    assert.equal(c.shieldHp,0);
    assert.equal(g.signals.findLast(s=>s.type==='block')?.label,label);
    g.party.switchCd=0;assert.ok(g.switchCharacter('egg'));c.skill();
    assert.equal(c.guardName,'壳光');
  }
});
