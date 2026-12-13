import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {Valley} from '../src/world.ts';
import {MemoryJournal} from '../src/save.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const keys=['use','bowl','attack'] as const;
function setup(song=4){
  const j=new MemoryJournal();
  j.state.supper.song=song;j.state.supper.heard=true;
  const g=new Adventure(new Valley(data),structuredClone(j.state),j);
  const p=g.world.places.get('score')!;
  g.teleport({x:p.x,z:p.z-1.8});
  function frame(...actions:Key[]){
    const input=neutral();input.press=new Set(actions);
    g.step(1/60,input);
  }
  frame();assert.equal(g.near?.id,'score');
  return {g,j,d:g.duet,frame,p};
}
type Trial=ReturnType<typeof setup>;
function perform({frame,d}:Trial,delay=0,skip=1,extra=false){
  for(let i=0;i<2400;i++){
    const {phase,notes,index,until}=d.status;
    if(phase==='ready'||phase==='result')return;
    if(i%skip===0&&phase==='play'&&index<notes.length&&until<=-delay+1e-6)frame(keys[notes[index]]);
    else if(extra&&i%7===0)frame('attack');
    else frame();
  }
  assert.fail('合奏超时');
}
test('谱架仍可重听，解开原谱才可开始；离开不会续播旧曲',()=>{
  const locked=setup(3);
  locked.frame('use');assert.equal(locked.d.active,false);
  assert.ok(locked.g.festival.melodyStart>0);
  const {g,d,frame,p}=setup();
  frame('bowl');assert.ok(g.festival.melodyStart>0);
  frame('use');assert.equal(d.phase,'ready');
  assert.equal(g.festival.melodyStart,-1);
  frame('use');frame('jump');assert.equal(d.active,false);
  assert.equal(g.hero.mode,'ground');assert.equal(g.save.picnic.duets,0);
  g.inBattle=true;d.start(p);assert.equal(d.active,false);
  g.inBattle=false;g.teleport({x:p.x,z:p.z-5});d.start(p);assert.equal(d.active,false);
});
test('试敲只教第一段，不写记录。每六个模拟步采一次输入仍能全接上',async()=>{
  const t=setup(),{g,d,frame,j}=t;
  const fruit=j.state.fruit;
  frame('use');frame('bowl');perform(t);
  assert.equal(d.phase,'ready');assert.equal(d.hits,4);
  await g.settle();assert.equal(j.state.picnic.duets,0);assert.equal(j.state.fruit,fruit);
  g.signals=[];
  frame('use');perform(t,0,6);
  assert.equal(d.phase,'result');assert.equal(d.hits,15);assert.equal(d.points,100);
  assert.equal(g.signals.filter(s=>s.type==='duetTone').length,30);
  assert.equal(g.signals.filter(s=>s.type==='duetCount').length,12);
  await g.settle();
  assert.equal(j.state.picnic.duets,100);assert.equal(j.state.fruit,fruit+1);
  for(let i=0;i<20;i++)frame();
  frame('use');perform(t,.18);assert.equal(d.points,70);
  await g.settle();assert.equal(j.state.picnic.duets,100);assert.equal(j.state.fruit,fruit+1);
  frame('dodge');assert.equal(g.activity,false);assert.equal(g.hero.clip,'Idle');
});
test('空过、三键齐按、夹杂乱按都不能刷满分',async()=>{
  for(const mode of ['none','all','extra']){
    const t=setup(),{g,d,frame}=t;
    frame('use');frame('use');
    if(mode==='extra')perform(t,0,1,true);
    else for(let i=0;i<2400&&d.phase!=='result';i++){
      if(mode==='none')frame();else frame(...keys);
    }
    assert.equal(d.phase,'result');assert.equal(d.points,0);
    if(mode!=='none')assert.ok(d.extra>0);
    await g.settle();assert.equal(g.save.picnic.duets,0);
  }
});
test('触屏重复敲击只消耗当前拍，提前或迟到仍有边界',()=>{
  const {g,d,frame}=setup();
  frame('use');frame('use');
  while(d.phase!=='play'||d.until>.24)frame();
  d.tap(0);d.tap(0);frame();assert.equal(d.index,1);assert.equal(d.hits,0);assert.equal(d.extra,1);
  while(d.until>.2)frame();
  d.tap(2);frame();assert.equal(d.hits,1);assert.equal(d.marks[1],'good');
  while(d.index===2)frame();
  assert.equal(d.marks[2],'miss');
  d.tap(1);frame();assert.equal(d.index,3);assert.equal(d.extra,2);
  d.cancel();assert.equal(g.festival.flash,-1);
});
