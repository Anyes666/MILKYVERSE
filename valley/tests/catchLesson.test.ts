import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral,type Key,type Signal} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {Valley,distance} from '../src/world.ts';
import {starOrder,type CharacterId,type StarId} from '../src/characters.ts';
import type {StartBeat} from '../src/catchLesson.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const partner:Record<StarId,CharacterId>={
  sunny:'shiori',eve:'brook',verna:'mio',peach:'aster',aster:'mouse',
  shiori:'sunny',mio:'milu',milu:'serenna',serenna:'sunny'
};
const dt=1/60;
function setup(){
  const j=new MemoryJournal();
  j.state.party=normalizeParty({revision:3,unlocked:['frog','mouse','egg'],order:['egg','mouse'],active:'egg'});
  Object.assign(j.state.party.members.egg,{hp:16,energy:17,mastery:7,skillCd:3,burstCd:2});
  j.state.party.members.mouse.hp=0;
  const g=new Adventure(new Valley(data),structuredClone(j.state),j);
  g.hero.stamina=31;g.hero.yaw=-.73;g.party.switchCd=.33;g.echoCooldown=.17;g.invincible=.4;g.dodging=.2;
  return {g,j};
}
function snapshot(g:Adventure){
  const {x,y,z,yaw,stamina}=g.hero;
  return {x,y,z,yaw,stamina,party:structuredClone(g.party.state),swap:g.party.switchCd,
    bowl:g.echoCooldown,invincible:g.invincible,dodging:g.dodging};
}
async function begin(g:Adventure,id:StarId,mode:StartBeat){
  assert.ok(await g.stars.begin(id,mode),g.stars.error);
  assert.deepEqual(g.party.state.order,[partner[id],id]);
  assert.equal(g.character,partner[id]);
  const a=g.rainStage.lesson;
  assert.ok(a);assert.equal(a.phase,mode);
  return a;
}
function step(g:Adventure,act?:Key,z=0){
  const input=neutral();
  if(act)input.press.add(act);
  input.z=z;input.sprint=!!z;
  g.step(dt,input);
  return g.signals.splice(0);
}
function waitFor(g:Adventure,ready:()=>boolean,frames=300){
  for(let i=0;i<frames&&!ready();i++)step(g);
  assert.ok(ready(),String(ready));
}

// Only feed inputs exposed to the player. Count a wave once its *live*
// enemies appear, since the wave number can change during intermission.
function play(g:Adventure,stop=()=>!g.rainStage.active){
  const n=g.rainStage,a=n.lesson!,lantern=g.combat.lantern,star=g.combat.star;
  const phases:string[]=[],waves:number[]=[],catches:Signal[]=[],signature:Signal[]=[];
  const hits=new Set<string>();
  let blades=0,refund=0,ice=false;
  for(let t=0;t<60*60&&!stop();t++){
    assert.ok(n.active);
    const phase=a.phase;
    if(phases.at(-1)!==phase)phases.push(phase);
    if(phase==='guard'&&n.target&&waves.at(-1)!==a.wave)waves.push(a.wave);
    const cue=a.instruction(false);
    let key:Key|undefined;
    if(t%10===0&&!g.busy){
      if(cue.switchTo)g.switchCharacter(cue.switchTo);
      if(cue.act){
        assert.ok(['bowl','attack','wave','burst'].includes(cue.act));
        key=cue.act as Key;
      }
    }
    const before=g.party.state.members.milu.skillCd;
    const wet=n.foes.filter(e=>e.wetUntil>g.now);
    const signals=step(g,key);
    if(phase==='bowl'){
      for(const s of signals)if(s.type==='catch'){
        assert.equal(g.character,a.id);
        assert.equal(s.source,partner[a.id]);
        assert.ok(s.value>0&&s.value<=4);
        assert.ok(signals.some(h=>h.type==='hit'&&h.source===a.id&&h.target===s.target&&h.value>0));
        assert.equal(lantern.catchBeat,undefined);catches.push(s);
      }
    }
    if(phase!=='signature')continue;
    signature.push(...signals);
    for(const s of signals)if(s.type==='hit'&&s.source===a.id&&s.target&&s.value>0)hits.add(s.target);
    if(g.character==='mio'){
      if(signals.some(s=>s.source==='verna'&&s.label==='echo'))blades++;
      if(signals.some(s=>s.type==='hit'&&s.source==='mio'))refund=Math.max(refund,before-dt-g.party.state.members.milu.skillCd);
    }
    if(g.character==='serenna'&&wet.some(e=>star.frozen(e)))ice=true;
    if(a.id==='aster'&&signals.some(s=>s.label==='pounce'))assert.equal(g.character,'mouse');
    if(a.id==='milu'&&signals.some(s=>s.type==='block'))assert.equal(g.character,'serenna');
    if(a.id==='shiori'&&signals.some(s=>s.label==='ink'))assert.equal(g.character,'sunny');
  }
  assert.ok(stop(),[a.id,g.cameraYaw,a.phase,a.wave,g.character,a.instruction(false).hint].join(' '));
  return {phases,waves,catches,signature,hits,blades,refund,ice};
}
function checkSignature(id:StarId,r:ReturnType<typeof play>){
  const effect=(label:string)=>r.signature.find(s=>s.type==='star'&&s.source===id&&s.label===label);
  const blocked=(label:string)=>r.signature.some(s=>s.type==='block'&&s.label.includes(label)&&s.value>0);
  switch(id){
    case 'sunny':assert.ok(effect('bounce'));assert.equal(r.hits.size,2);break;
    case 'eve':assert.ok(r.signature.some(s=>s.type==='reaction'&&s.label==='折光共鸣'));break;
    case 'verna':assert.equal(r.blades,3);break;
    case 'peach':assert.ok(blocked('绒线')&&effect('thorn'));break;
    case 'aster':assert.equal(effect('pounce')?.target,effect('skill')?.target);assert.ok(effect('pounce')?.target);break;
    case 'shiori':assert.equal(effect('ink')?.target,effect('skill')?.target);assert.ok(effect('ink')?.target);break;
    case 'mio':assert.ok(Math.abs(r.refund-2)<1e-6);break;
    case 'milu':assert.ok(blocked('星灯'));break;
    case 'serenna':assert.ok(r.ice);break;
  }
}

for(const id of starOrder)test('接一拍 · '+id+' 两种开局、三种朝向实战通关，重温不重复结算',async()=>{
  const {g,j}=setup(),back=snapshot(g),expected=await j.read();
  expected.revision++;expected.stars.revision++;expected.stars.together=[id];
  for(const yaw of [0,Math.PI/2,-2.36])for(const mode of ['bowl','signature'] as const){
    g.cameraYaw=yaw;
    const lines:string[]=[];
    g.stars.onLine=(_who,line)=>lines.push(line);
    const a=await begin(g,id,mode),r=play(g);
    assert.deepEqual(r.phases,mode==='bowl'?['bowl','signature','guard','home']:['signature','guard','home']);
    assert.equal(r.catches.length,mode==='bowl'?1:0);
    checkSignature(id,r);assert.deepEqual(r.waves,[1,2,3]);
    assert.deepEqual(lines,[a.pair.catch.text]);
    await g.settle();
    assert.deepEqual(g.stars.pair,{id,cancelled:false,status:'saved',breaks:a.breaks});
    assert.equal(g.stars.receipt,undefined);
    assert.deepEqual(snapshot(g),back);
    assert.deepEqual(await j.read(),expected);assert.deepEqual(g.save,expected);
  }
});

test('接一拍 · 退出后落盘仍保留原有主线时长，练习不计入冒险和战斗',async()=>{
  const {g,j}=setup();
  g.uptime=5;g.combatTime=2;
  await begin(g,'sunny','bowl');
  for(let i=0;i<120;i++)step(g);
  g.rainStage.cancel();g.checkpoint(true);await g.settle();
  assert.deepEqual([g.playedSeconds,j.state.seconds,j.state.fighting],[5,5,2]);
});

test('接一拍 · 早敲、错人敲、出圈敲和原人连攻均不能过关，余响换人不续时',async()=>{
  const {g}=setup(),a=await begin(g,'verna','bowl'),c=g.combat.lantern;
  waitFor(g,()=>!!g.rainStage.squall);
  assert.ok(!a.gold);step(g,'bowl');assert.equal(c.catchBeat,undefined);
  assert.ok(g.switchCharacter('verna'));
  waitFor(g,()=>a.gold);step(g,'bowl');assert.equal(c.catchBeat,undefined);
  assert.ok(g.switchCharacter('mio'));
  for(let i=0;i<32;i++)step(g,undefined,-1);
  assert.ok(a.gold&&!a.close);step(g,'bowl');assert.equal(c.catchBeat,undefined);
  waitFor(g,()=>a.gold&&a.close);
  step(g,'bowl');assert.equal(c.catchBeat?.from,'mio');
  const health=g.rainStage.target!.health;
  for(let i=0;i<120;i++)step(g,i%6===0?'attack':i%6===3?'bowl':undefined);
  assert.ok(g.rainStage.target!.health<health);
  assert.equal(a.phase,'bowl');assert.ok(g.switchCharacter('verna'));
  assert.ok(c.catchBeat?.swapped&&Math.abs(c.catchBeat.left-2)<1e-6);
  for(let i=0;i<119;i++)step(g);
  assert.ok(c.catchBeat);step(g);assert.equal(c.catchBeat,undefined);
  const target=g.rainStage.target!,hp=target.health;
  step(g,'attack');waitFor(g,()=>!g.busy);assert.ok(target.health<hp);
  for(let i=0;i<60;i++)step(g);
  assert.equal(a.phase,'bowl');
  assert.equal(play(g,()=>a.phase==='signature').catches.length,1);
});

test('接一拍 · 换人后挥空没有接拍，战技未命中也不会产生影剑或解锁守灯',async()=>{
  const {g}=setup(),a=await begin(g,'verna','bowl'),c=g.combat.lantern;
  waitFor(g,()=>a.gold);step(g,'bowl');assert.ok(g.switchCharacter('verna'));
  for(let i=0;i<90;i++)step(g,undefined,-1);
  const foe=g.rainStage.target!,hp=foe.health;
  assert.ok(distance(g.hero,foe)>g.profile.light.reach);
  step(g,'attack');assert.ok(g.busy);waitFor(g,()=>!g.busy);
  assert.equal(foe.health,hp);assert.ok(c.catchBeat?.swapped);
  assert.ok(a.canRestart);a.restart();assert.equal(c.catchBeat,undefined);
  play(g,()=>a.phase==='signature');
  assert.equal(g.character,'verna');
  for(let i=0;i<100;i++)step(g,undefined,-1);
  const next=g.rainStage.target!,before=next.health;
  step(g,'wave');waitFor(g,()=>!g.busy);
  assert.ok(g.ability>0);assert.equal(next.health,before);assert.equal(g.combat.star.swords,0);
  assert.ok(a.canRestart);a.restart();assert.equal(a.phase,'signature');
  checkSignature('verna',play(g,()=>a.phase==='guard'));
});

test('接一拍 · 星柚本人看见追击不算，切到阿鼠后才可守灯',async()=>{
  const {g}=setup(),a=await begin(g,'aster','signature');
  assert.ok(g.switchCharacter('aster'));step(g,'wave');
  let pounces=0;
  for(let t=0;t<5*60;t++)pounces+=step(g).filter(s=>s.label==='pounce'&&s.source==='aster').length;
  assert.ok(pounces>0);assert.equal(a.phase,'signature');
  play(g,()=>a.phase==='guard');assert.equal(g.character,'mouse');
});

test('接一拍 · 连按普攻和战技无法替代点灯换人，取消不留进度，借用期间不写回旧队',async()=>{
  const {g,j}=setup(),back=snapshot(g),before=await j.read();
  const a=await begin(g,'milu','signature');
  assert.ok(!g.switchCharacter('frog'));assert.ok(!g.configure(['frog']));
  assert.ok(!await g.stars.begin('eve','bowl'));
  assert.equal(await g.stars.request({type:'rainChapter',id:'sunny',branch:1}),null);
  let hits=0;
  for(let i=0;i<60*16;i++){
    const act=i%12===0?'wave':i%12===3?'attack':i%12===6?'bowl':i%12===9?'burst':undefined;
    hits+=step(g,act).filter(s=>s.type==='hit').length;
    assert.equal(a.phase,'signature');
  }
  assert.ok(hits>0);
  g.saveParty();g.checkpoint(true);await g.settle();assert.deepEqual(await j.read(),before);
  g.rainStage.cancel();g.rainStage.cancel();g.stars.rememberPair();await g.settle();
  assert.ok(g.stars.pair?.cancelled);assert.equal(g.rainStage.lesson,undefined);
  assert.ok(!g.inBattle&&!g.combat.star.lit&&!g.combat.lantern.catchBeat);
  assert.deepEqual(snapshot(g),back);assert.deepEqual(await j.read(),before);
});

test('接一拍 · 第二阵敲金圈能护灯，三芯尽灭只重来第二阵，通关只结算一次',async()=>{
  const {g,j}=setup(),a=await begin(g,'sunny','signature'),n=g.rainStage;
  let returned=0;g.stars.onReturn=()=>returned++;
  play(g,()=>a.phase==='guard'&&a.wave===2&&!!n.target);
  const original=n.foes.map(e=>e.id),before=await j.read(),prior=a.breaks;
  assert.equal(a.wicks,3);
  waitFor(g,()=>a.gold);assert.ok(a.close);step(g,'bowl');
  assert.ok(!n.squall&&g.combat.lantern.catchBeat);
  waitFor(g,()=>a.wicks===2,360);
  waitFor(g,()=>a.wicks===1);
  waitFor(g,()=>a.wicks===0);
  assert.equal(a.breaks,prior+3);assert.equal(returned,0);
  waitFor(g,()=>a.wicks===3);
  assert.equal(a.wave,2);assert.equal(a.phase,'guard');
  assert.ok(n.foes.every(e=>!original.includes(e.id)&&e.health===e.max));
  assert.deepEqual(await j.read(),before);assert.equal(g.stars.pair,undefined);
  assert.deepEqual(play(g).waves,[2,3]);await g.settle();
  assert.equal(returned,1);assert.deepEqual(j.state.stars.together,['sunny']);
  assert.equal(g.stars.pair?.breaks,a.breaks);assert.equal(j.state.revision,before.revision+1);
});

test('接一拍 · 资源失败不借队，结算写入中断可重试，读回存档保留记号且不再奖励',async()=>{
  const {g,j}=setup(),back=snapshot(g),before=await j.read();
  const loads:CharacterId[][]=[];
  g.ensureActors=async ids=>{loads.push([...ids]);throw Error('asset missing');};
  assert.ok(!await g.stars.begin('eve','bowl'));assert.deepEqual(loads,[['eve','brook']]);
  assert.ok(!g.deskBusy&&!g.rainStage.active);assert.deepEqual(snapshot(g),back);
  assert.deepEqual(await j.read(),before);
  g.ensureActors=async()=>{};
  const change=j.change.bind(j);
  let writes=0;
  j.change=async event=>{
    if(event.type==='catchClear'&&++writes===1)throw Error('transaction aborted');
    return change(event);
  };
  await begin(g,'eve','bowl');play(g);await g.settle();
  assert.equal(g.stars.pair?.status,'failed');assert.deepEqual(snapshot(g),back);
  assert.deepEqual(await j.read(),before);
  g.stars.rememberPair();g.stars.rememberPair();await g.settle();
  assert.equal(g.stars.pair?.status,'saved');assert.equal(writes,2);
  const saved=await j.read();
  assert.deepEqual(saved.stars.together,['eve']);assert.equal(saved.revision,before.revision+1);
  const loaded=new Adventure(new Valley(data),await j.read(),j);
  await begin(loaded,'eve','signature');play(loaded);await loaded.settle();
  assert.equal(writes,2);assert.deepEqual(await j.read(),saved);
});
