import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Adventure,neutral} from '../src/simulation.ts';
import {MemoryJournal,initial} from '../src/save.ts';
import {PostalPace,postalGateHeight,postalGateRadius,postalStamp,postalStampRadius} from '../src/postal.ts';
import {Valley,distance,solidAt,type WorldData} from '../src/world.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')) as WorldData;
const dt=1/60;
const world=()=>new Valley(data);
const start=(w:Valley)=>{
  const post=w.places.get('startRun')!;
  return {x:post.x+.83,z:post.z-.64};
};

test('阿鼠的八个过门时刻与地面路线一致，穿门和接信处可通行',()=>{
  const w=world(),gates=w.data.course,pace=new PostalPace(w.places.get('startRun')!,gates);
  assert.equal(pace.splits.length,8);
  for(const [index,seconds] of pace.splits.entries()){
    const gate=gates[index],before=pace.sample(seconds-.03),after=pace.sample(seconds+.03);
    assert.ok(distance(before,gate)>postalGateRadius&&distance(after,gate)<postalGateRadius);
    assert.ok(Math.abs(gate.y-w.ground(after.x,after.z))<postalGateHeight);
  }
  for(let t=0;t<=pace.splits.at(-1)!+3;t+=.035){
    const p=pace.sample(t),y=w.ground(p.x,p.z);
    assert.ok(!w.deep(p.x,p.z));
    assert.ok(!w.nearby(p.x,p.z).some(o=>solidAt(o,y)&&distance(p,o)<o.c+.49));
  }
  for(const index of [2,5])for(let elapsed=0;elapsed<5;elapsed+=.05){
    const letter=postalStamp(gates,index,elapsed)!;
    assert.ok(distance(letter,gates[index])>postalGateRadius+postalStampRadius);
    assert.ok(!w.deep(letter.x,letter.z));
    const y=w.ground(letter.x,letter.z);
    assert.ok(!w.nearby(letter.x,letter.z).some(o=>solidAt(o,y)&&distance(letter,o)<o.c+.28));
  }
});

function startRace(g:Adventure){
  const controls=neutral();controls.press.add('use');g.step(dt,controls);
  assert.equal(g.near?.id,'startRun');assert.equal(g.festival.race?.index,0);
}

async function finish(g:Adventure,sprint:boolean){
  startRace(g);
  const h=g.hero,course=g.world.data.course,started=g.now;
  let letters=0,lastIndex=0,lead=0;
  while(g.festival.race&&g.now-started<65){
    const race=g.festival.race;
    lastIndex=race.index;
    letters=Math.max(letters,race.stamps);
    lead=Math.min(lead,race.gap??0);
    const gate=course[race.index],target=sprint&&race.stamp&&distance(h,race.stamp)<10?race.stamp:gate;
    const length=distance(h,target)||1;
    g.step(dt,{...neutral(),x:(target.x-h.x)/length,z:(target.z-h.z)/length,sprint});
  }
  assert.equal(lastIndex,7);assert.equal(g.festival.race,null);
  await g.settle();
  return {letters,lead,seconds:g.now-started,summary:g.signals.filter(e=>e.label.startsWith('飞信送到')).at(-1)?.label};
}

test('慢走也能送信拿两颗蜜果，截两封飞信并连续疾跑能超越阿鼠',async()=>{
  const w=world(),saved=initial(),journal=new MemoryJournal();
  saved.checkpoint=start(w);journal.state=structuredClone(saved);
  const g=new Adventure(w,saved,journal);
  const stroll=await finish(g,false);
  assert.match(stroll.summary??'',/比阿鼠慢/);
  assert.ok(Math.abs(g.save.supper.best-stroll.seconds)<dt);
  assert.equal(g.save.fruit,saved.fruit+2);

  g.teleport(start(w));
  const sprint=await finish(g,true);
  assert.equal(sprint.letters,2);
  assert.ok(sprint.lead<0);
  assert.match(sprint.summary??'',/比阿鼠快/);
  assert.ok(Math.abs(g.save.supper.best-sprint.seconds)<dt);
  assert.ok(stroll.seconds-sprint.seconds>8);
  assert.equal((await journal.read()).fruit,saved.fruit+2);
});

test('不得跳过首门，退赛或超时不会覆盖旧纪录或发重复奖励',async()=>{
  const w=world(),saved=initial(),journal=new MemoryJournal();
  saved.checkpoint=start(w);saved.supper.best=19.7;saved.fruit=8;journal.state=structuredClone(saved);
  const g=new Adventure(w,saved,journal);
  startRace(g);
  g.teleport(w.data.course[1]);g.step(dt,neutral());
  assert.equal(g.festival.race?.index,0);
  g.festival.stopRace();
  assert.equal(g.festival.postalRunner,undefined);
  g.teleport(start(w));startRace(g);
  g.now+=100;g.step(dt,neutral());
  assert.equal(g.festival.race,null);
  g.teleport(start(w));await finish(g,false);
  const loaded=await journal.read();
  assert.equal(loaded.supper.best,19.7);assert.equal(loaded.fruit,8);
});

test('所有飞信都漏接仍可过第八门并领取首次送达奖励',async()=>{
  const w=world(),saved=initial(),journal=new MemoryJournal();
  saved.checkpoint=start(w);journal.state=structuredClone(saved);
  const g=new Adventure(w,saved,journal);
  startRace(g);
  const race=g.festival.race!;
  for(const gate of w.data.course){g.teleport(gate);g.step(dt,neutral());}
  await g.settle();
  assert.equal(race.stamps,0);assert.equal(g.festival.race,null);
  assert.ok(g.save.supper.best>0);assert.equal(g.save.fruit,saved.fruit+2);
});
