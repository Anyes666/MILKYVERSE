import test from 'node:test';
import assert from 'node:assert/strict';
import {isCharacter} from '../../src/characters.ts';
import {applyChange,initial} from '../../src/save.ts';
import {passes} from '../../src/starBook.ts';
import {rest,type Orders} from '../../src/voyage/base.ts';
import {balance,numbers,readVoyage,voyageEvent,type Order,type Voyage} from '../../src/voyage/book.ts';
import {shortest} from '../../src/voyage/levels.ts';
import {MeetingGame,meetings,openMeeting,rating,stepsIn,togetherRadius,withinBeat,
  type Dot,type MeetingSound} from '../../src/voyage/meeting.ts';

const distance=(a:Dot,b:Dot)=>Math.hypot(a.x-b.x,a.z-b.z);
function walk(g:MeetingGame,keys=false):Orders{
  if(!g.goal||g.atGoal||g.phase!=='draw'&&g.phase!=='answer')return rest();
  const d=distance(g.feet,g.goal);
  const axis=(delta:number)=>keys?Math.round(delta/d):delta/d;
  return {...rest(),x:axis(g.goal.x-g.feet.x),z:axis(g.goal.z-g.feet.z)};
}
function until(g:MeetingGame,stop:()=>boolean,input=()=>walk(g)){
  for(let i=0;i<2400&&!stop();i++)g.step(input());
  assert.ok(stop(),JSON.stringify({chapter:g.chapter,phase:g.phase,index:g.index,feet:g.feet}));
}
function idle(g:MeetingGame,n:number){for(let i=0;i<n;i++)g.step(rest());}

// Count elapsed frames ourselves. Leave some slack on the first pass, then
// use only eight keyboard directions and short pauses to time the return.
function duet(chapter:number,pick:1|2){
  const g=new MeetingGame(chapter,pick),spans:number[]=[];
  for(let i=0;i<g.count;i++){
    const start=g.ticks;
    g.step(walk(g,true));idle(g,16);
    until(g,()=>g.index!==i,()=>walk(g,true));
    assert.ok(distance(g.feet,g.paths[0][i])<=togetherRadius);
    spans.push(g.ticks-start);
  }
  assert.equal(g.phase,'change');
  until(g,()=>g.phase==='answer');
  for(const [i,span] of spans.entries()){
    const start=g.ticks;
    until(g,()=>g.index!==i,()=>{
      const remaining=Math.ceil((distance(g.goal!,g.feet)-togetherRadius)*60/4.65);
      return g.ticks===start||g.ticks-start+remaining>=span?walk(g,true):rest();
    });
    assert.ok(distance(g.partner,g.paths[0][i])<=togetherRadius);
    assert.ok(distance(g.feet,g.paths[1][i])<=togetherRadius);
  }
  assert.equal(g.phase,'close');
  until(g,()=>g.phase==='done');
  assert.equal(g.results.length,g.count);
  assert.equal(g.earned,g.count);
  assert.equal(rating(chapter,g.earned),3);
  const finished=structuredClone([g.ticks,g.feet,g.partner,g.results]);
  g.step({...rest(),x:-1,press:true,cast:true});
  assert.deepEqual([g.ticks,g.feet,g.partner,g.results],finished);
  return g;
}

test('脚印 · 练习可直接走完，十二章的两封回信各有开场和不同的两岸路线',()=>{
  assert.equal(meetings.length,13);
  assert.ok(openMeeting(readVoyage(),0));
  duet(0,1);
  for(const [chapter,m] of meetings.entries()){
    assert.equal(m.chapter,chapter);
    assert.ok(m.pair.every(isCharacter)&&new Set(m.pair).size===2);
    assert.ok(m.join.length&&m.finish.length>=2);
    assert.equal(m.start.length,chapter?2:0);
    if(!chapter)continue;
    assert.notEqual(m.start[0].text,m.start[1].text);
    const a=duet(chapter,1),b=duet(chapter,2);
    for(const side of [0,1]){
      assert.equal(a.paths[side].length,stepsIn(chapter));
      assert.notDeepEqual(a.paths[side],b.paths[side]);
      assert.deepEqual(a.paths[side].at(-1),b.paths[side].at(-1));
    }
  }
});

test('脚印 · 后期直走会错拍，零合拍也能会合并走到结尾',()=>{
  assert.deepEqual(meetings.map(m=>withinBeat(m.chapter)),[69,50,50,27,27,27,13,13,13,10,10,10,10]);
  const fast=new MeetingGame(12,1);
  until(fast,()=>fast.phase==='done');
  assert.ok(fast.earned<fast.count);
  const g=new MeetingGame(12,2),sounds:MeetingSound[]=[];
  g.sound=s=>sounds.push(s);
  until(g,()=>g.phase==='answer');
  idle(g,600);
  assert.equal(g.pace,0);
  for(let i=0;i<g.count;i++){
    g.step(walk(g));idle(g,300);
    assert.ok(g.otherReady&&!g.atGoal);
    assert.equal(g.results.length,i);
    const held={...g.partner};
    idle(g,120);
    assert.deepEqual(g.partner,held);
    until(g,()=>g.index!==i);
  }
  until(g,()=>g.phase==='done');
  assert.equal(g.earned,0);
  assert.equal(rating(g.chapter,g.earned),1);
  assert.equal(sounds.filter(s=>s==='catch').length,g.count);
  assert.equal(sounds.at(-1),'end');
});

test('脚印 · 同伴逐帧复现手走弯路、转身和短暂停顿，先到的一方留在脚印内',()=>{
  const g=new MeetingGame(0,1),actual=[{...g.feet}];
  idle(g,480);
  assert.equal(g.tape[0].length,1);
  function record(o:Orders){g.step(o);actual.push({...g.feet});}
  for(let i=0;i<28;i++)record({...rest(),x:-1});
  for(let i=0;i<14;i++)record(rest());
  for(let i=0;i<16;i++)record({...rest(),z:-1});
  for(let i=0;i<240&&g.index===0;i++)record(walk(g));
  assert.equal(g.index,1);
  until(g,()=>g.phase==='answer');
  let held:Dot|undefined;
  for(const expected of actual.slice(1)){
    g.step(held?{...rest(),x:1,evade:true}:walk(g));
    if(g.atGoal)held??={...g.feet};
    if(held)assert.deepEqual(g.feet,held);
    assert.ok(distance(g.partner,expected)<1e-8);
    assert.ok(Math.abs(g.partner.yaw-expected.yaw)<1e-8);
  }
  assert.ok(held);
  assert.equal(g.index,1);
  assert.ok(g.results[0]<0);
});

test('脚印 · 久停只留半秒，反复绕行后录制有界，回放仍抵达原落脚点',()=>{
  const g=new MeetingGame(0,1);
  g.step(walk(g));idle(g,3600);
  assert.equal(g.tape[0].length,32);
  for(let i=0;i<5200;i++)g.step({...rest(),x:i%40<20?-1:1});
  until(g,()=>g.index===1);
  const end={...g.feet};
  assert.ok(g.tape[0].length<=900);
  until(g,()=>g.phase==='answer');
  const start=g.ticks;
  until(g,()=>g.index===1);
  assert.ok(g.ticks-start<=540);
  assert.deepEqual(g.partner,end);
  until(g,()=>g.phase==='done');
});

test('脚印 · 练习两侧路线对称，早晚差正负 69 帧均算合拍，多一帧就错过',()=>{
  for(const offset of [-70,-69,0,69,70]){
    const g=new MeetingGame(0,1);
    function delay(n:number){
      // Stay below the 30-frame compression threshold for each stop.
      for(;n>0;n-=24){g.step(walk(g));idle(g,Math.min(n,24));}
    }
    delay(-offset);until(g,()=>g.phase==='answer');
    delay(offset);until(g,()=>g.index===1);
    assert.deepEqual(g.results,[offset]);
    assert.equal(g.earned,Number(Math.abs(offset)<=69));
  }
  for(let c=0;c<=12;c++){
    const count=stepsIn(c),half=Math.ceil(count/2);
    assert.deepEqual([0,half-1,half,count-1,count].map(n=>rating(c,n)),[1,1,2,2,3]);
  }
});

test('脚印 · 冲刺和呼停每段各一次，等待冻结同伴 48 帧，下一段恢复可用',()=>{
  const g=new MeetingGame(0,1),sounds:MeetingSound[]=[];
  g.sound=s=>sounds.push(s);
  g.step({...rest(),press:true});
  assert.ok(g.sprinting&&!g.dashReady&&g.moving);
  for(let i=0;i<25;i++)g.step({...rest(),evade:true});
  assert.ok(!g.sprinting&&!g.dashReady);
  assert.equal(sounds.filter(s=>s==='dash').length,1);
  until(g,()=>g.index===1);
  assert.ok(g.dashReady);
  g.step({...rest(),evade:true});
  assert.ok(g.sprinting);
  until(g,()=>g.phase==='answer');
  const start={...g.partner};
  g.step({...walk(g),cast:true});
  assert.ok(g.waiting&&!g.charge);
  idle(g,47);
  assert.deepEqual(g.partner,start);
  g.step({...rest(),cast:true});
  assert.ok(!g.waiting&&g.otherMoving);
  assert.equal(sounds.filter(s=>s==='wait').length,1);
  until(g,()=>g.index===1);
  assert.ok(g.charge&&g.dashReady);
  until(g,()=>g.phase==='done');
});

test('脚印 · 末章同一段晚走 12 帧可冲刺追上，晚走 48 帧可呼停同伴补救',()=>{
  function first(delay:number,action?:'dash'|'wait'){
    const g=new MeetingGame(12,1);
    until(g,()=>g.phase==='answer');
    g.step({...walk(g),cast:action==='wait'});
    idle(g,delay);
    g.step({...walk(g),evade:action==='dash'});
    until(g,()=>g.results.length===1);
    return g.earned;
  }
  assert.equal(first(12),0);assert.equal(first(12,'dash'),1);
  assert.equal(first(48),0);assert.equal(first(48,'wait'),1);
});

function send(v:Voyage,request:Order,ok=true,expected=v.revision){
  const revision=v.revision,before=ok?undefined:structuredClone(v);
  assert.equal(voyageEvent(v,{type:'voyage',expected,request}),ok,JSON.stringify(request));
  assert.equal(v.revision,revision+Number(ok));
  if(!ok)assert.deepEqual(v,before);
}
const pair=(chapter:number,matched:number):Order=>({do:'pair',chapter,matched});
// Synthetic completion receipts isolate the journal rules from the 384
// main-story activities. Only the meeting tests above drive both runners.
function chapterEnd(v:Voyage,chapter:number){
  for(let station=4*chapter-3;station<=4*chapter;station++){
    send(v,{do:'arrive',station});
    for(let index=0;index<8;index++){
      send(v,{do:'finish',station,index,mark:{stars:1,score:0,frames:shortest(station,index),team:v.team}});
    }
    if(station%4)send(v,{do:'answer',station,answer:1});
  }
}

test('脚印 · 练习不写档，每章须回完最后一封信，零合拍可登记，只收更好的一趟',()=>{
  let v=readVoyage();
  send(v,pair(0,stepsIn(0)),false);
  for(let chapter=1;chapter<=12;chapter++){
    chapterEnd(v,chapter);
    assert.ok(!openMeeting(v,chapter));
    send(v,pair(chapter,0),false);
    send(v,{do:'answer',station:4*chapter,answer:chapter%2?1:2});
    assert.ok(openMeeting(v,chapter));
    const stats=numbers(v),money=balance(v),expected=v.revision;
    send(v,pair(chapter,0));
    v=readVoyage(v);
    assert.equal(v.meetings?.[chapter],0);
    send(v,pair(chapter,1),false,expected);
    send(v,pair(chapter,1));
    send(v,pair(chapter,1),false);
    send(v,pair(chapter,0),false);
    send(v,pair(chapter,stepsIn(chapter)));
    assert.deepEqual(numbers(v),stats);
    assert.equal(balance(v),money);
    assert.deepEqual(readVoyage(v),v);
  }
  assert.equal(Object.keys(v.meetings!).length,12);
  for(let i=1;i<=12;i++)assert.equal(v.meetings![i],stepsIn(i));
});

test('脚印 · 旧档新增同行成绩，借用未招募伙伴不覆盖队长、约定、位置、时长、雨笺和任务',()=>{
  const s=initial(),v=s.voyage;
  chapterEnd(v,1);send(v,{do:'answer',station:4,answer:2});
  send(v,{do:'rank',id:'frog',to:4});
  send(v,{do:'bond',id:'frog',stage:0});
  send(v,{do:'bond',id:'frog',stage:1,answer:2});
  s.checkpoint={x:17,z:-32};s.seconds=1245;s.fighting=18;s.opened=['chest0'];s.fruit=7;
  assert.ok(!s.party.unlocked.includes('mouse'));
  assert.ok(!Object.hasOwn(v,'meetings'));
  const original=structuredClone(s),saved=applyChange(s,{type:'voyage',expected:v.revision,
    request:pair(1,4),position:{x:-12,z:9}});
  assert.ok(saved.ok);
  assert.deepEqual(s,original);
  assert.deepEqual(saved.state,{...s,revision:s.revision+1,
    voyage:{...v,revision:v.revision+1,meetings:{1:4}}});
  assert.equal(passes(saved.state.stars,saved.state.voyage),passes(s.stars,v));
  const next=applyChange(saved.state,{type:'checkpoint',x:2,z:3,elapsed:5,combat:0});
  assert.ok(next.ok);assert.deepEqual(next.state.voyage,saved.state.voyage);
  assert.equal(next.state.seconds,s.seconds+5);
  const legacy=initial();
  Reflect.deleteProperty(legacy,'voyage');
  const locked=applyChange(legacy,{type:'voyage',expected:0,request:pair(1,0)});
  assert.ok(!locked.ok);assert.deepEqual(locked.state,initial());
});

test('脚印 · 失效回信和坏成绩不越章、不污染其他记录，拒绝非法章节、选项及合拍数',()=>{
  const v=readVoyage();
  for(let c=1;c<=3;c++){
    chapterEnd(v,c);send(v,{do:'answer',station:4*c,answer:1});
  }
  const invalid=[NaN,Infinity,-1,.5,'1' as never,null as never,undefined as never];
  for(const c of [...invalid,13]){
    assert.throws(()=>new MeetingGame(c,1),RangeError);
    assert.ok(!openMeeting(v,c));
    assert.equal(rating(c,0),0);
    send(v,pair(c,0),false);
  }
  for(const pick of [...invalid,0,3])assert.throws(()=>new MeetingGame(1,pick as never),RangeError);
  for(const n of [...invalid,stepsIn(2)+1]){
    assert.equal(rating(2,n),0);
    send(v,pair(2,n),false);
    const raw={...v,meetings:{0:1,1:3,2:n,3:0,4:2,13:1}};
    assert.deepEqual(readVoyage(raw).meetings,{1:3,3:0});
  }
  v.meetings={1:3,2:1,3:0};
  v.pages[8]!.result.pop();
  const before=structuredClone(v);
  assert.deepEqual(readVoyage(v).meetings,{1:3,3:0});
  assert.deepEqual(v,before);
});

test('脚印 · 非有限摇杆轴置零，超界输入限幅，冲刺和回放仍能完成',()=>{
  const g=new MeetingGame(5,2),safe=new MeetingGame(5,2);
  for(const [x,z] of [[NaN,Infinity],[-Infinity,1],[1e9,-1e6],[NaN,1]]){
    const clean=(v:number)=>Number.isFinite(v)?Math.max(-1,Math.min(v,1)):0;
    const press=Number.isNaN(x)&&z===1;
    g.step({...rest(),x,z,press});
    safe.step({...rest(),x:clean(x),z:clean(z),press});
    assert.deepEqual(g.feet,safe.feet);
  }
  until(g,()=>g.phase==='done');
  assert.ok(g.results.every(Number.isFinite));
});
