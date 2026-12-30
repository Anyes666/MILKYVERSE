import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {characters} from '../../src/characters.ts';
import {catalogue,type Pin} from '../../src/field/catalog.ts';
import type {FieldContext} from '../../src/field/live.ts';
import {mainDest} from '../../src/field/route.ts';
import {StorySession} from '../../src/field/storySession.ts';
import {district,layOut} from '../../src/field/survey.ts';
import {MemoryJournal} from '../../src/save.ts';
import {Adventure} from '../../src/simulation.ts';
import {available,lockedBy,readVoyage,voyageEvent,type Voyage} from '../../src/voyage/book.ts';
import {chapters,responses,shortest,stations} from '../../src/voyage/levels.ts';
import {meetings,openMeeting} from '../../src/voyage/meeting.ts';
import {meetingSites} from '../../src/voyage/meetingSites.ts';
import {journal} from '../../src/voyage/tickets.ts';
import {Valley,type WorldData} from '../../src/world.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../../game/assets/valley.json',import.meta.url),'utf8'));
const world=new Valley(data);

function legacyThrough(stop:number){
  const v=readVoyage();
  for(let n=1;n<=stop;n++)v.pages[n]={
    result:Array.from({length:8},(_,i)=>({stars:1,score:0,frames:shortest(n,i),team:[...v.team]})),
    reply:2
  };
  v.last=stop;
  return v;
}

function valley(v:Voyage,supper=false){
  const store=new MemoryJournal();
  store.state.voyage=v;store.state.supper.dinner=supper;
  const sim=new Adventure(world,store.state,store),sites=layOut(world);
  const pins=new Map(catalogue(sim,sites).map(p=>[p.id,p]));
  return {sim,sites,pins};
}

function action(html:string,id:string){
  const button=html.match(new RegExp(`<button[^>]+data-vdo="${id}"[^>]*>`))?.[0];
  assert.ok(button,id);
  return button;
}

function locked(pin:Pin|undefined,label:string,secrets:string[]){
  assert.ok(pin?.lock,label);
  assert.equal(pin.go,undefined,label);
  assert.equal(pin.person,undefined,label);
  assert.ok(!('actor' in pin.place)&&!('tag' in pin.place),label);
  assert.ok(Number.isFinite(pin.place.x)&&Number.isFinite(pin.place.z),label);
  assert.equal(pin.area,district(pin.place),label);
  const visible=[pin.name,pin.title,pin.line,pin.tag,pin.place.title,pin.lock].join(' ');
  for(const secret of secrets)assert.ok(!visible.includes(secret),`${label} 提前展示 ${secret}`);
}

test('空白档可看全谷位置，锁定路标、检索和留念不公开未到访的章名、地点、旅伴或背景',()=>{
  const v=readVoyage(),{sim,pins}=valley(v);
  for(const s of stations){
    const c=chapters[s.chapter-1];
    locked(pins.get('story-'+s.id),`第 ${s.id} 站`,[
      c.title,s.title,s.place,s.scene,characters[s.lead].name
    ]);
  }
  for(let c=1;c<=12;c++){
    const m=meetings[c];
    locked(pins.get('meet-'+c),`第 ${c} 章赴约`,[
      m.title,m.scene,meetingSites[c-1].name,...m.pair.map(id=>characters[id].name)
    ]);
  }
  const goal=mainDest(sim);
  assert.ok(goal);
  const goals=journal(v,'goal',1,true,goal);
  assert.deepEqual(goals.match(/data-vdo="go:[^"]+"/g),[`data-vdo="go:${goal.id}"`]);
  const album=journal(v,'album',1,true),collection=journal(v,'collection',1,true);
  assert.match(album,/第一封信还在路上/);
  assert.doesNotMatch(goals+album+collection,/assets\/voyage-(?:0[2-9]|1[012])\.webp|data-vdo="(?:station|chapter|shelf|memo):/);
  assert.doesNotMatch(action(collection,'gifts'),/\bdisabled\b/);
  assert.match(action(collection,'miniatures'),/\bdisabled\b/);
  assert.match(action(collection,'credits'),/\bdisabled\b/);
});

test('旧档保留并行章节的先决条件，当前只追踪一站，完结档保留回信、赠礼、小车站和合照',()=>{
  const branch=readVoyage(legacyThrough(4));
  assert.ok(available(branch,5)&&available(branch,9));
  assert.equal(lockedBy(branch,13),'先完成第二章、第三章');
  assert.equal(lockedBy(readVoyage(legacyThrough(8)),13),'先完成第三章');
  const {sim,pins}=valley(branch,true);
  const goal=mainDest(sim);
  assert.equal(goal?.id,'story-5');
  assert.equal(pins.get('story-5')?.go,'story-5');
  assert.equal(pins.get('story-5')?.lock,undefined);
  assert.ok(pins.get('story-9')?.lock);
  assert.equal(pins.get('story-4')?.go,'story-4');
  const goals=journal(branch,'goal',5,true,goal);
  assert.deepEqual(goals.match(/data-vdo="go:[^"]+"/g),['data-vdo="go:story-5"']);
  assert.ok(goals.includes(stations[4].title));
  assert.match(goals,/assets\/voyage-02\.webp/);
  assert.ok(!goals.includes(stations[8].title));

  branch.pages[9]={result:[],reply:0};
  branch.last=9;
  const continuing=valley(readVoyage(branch),true);
  assert.equal(mainDest(continuing.sim)?.id,'story-9');
  assert.equal(continuing.pins.get('story-9')?.lock,undefined);
  assert.ok(continuing.pins.get('story-5')?.lock);

  const v=readVoyage(legacyThrough(48));
  const album=journal(v,'album',48,true),collection=journal(v,'collection',48,true);
  assert.match(album,/assets\/voyage-12\.webp/);
  assert.equal(album.match(/data-vdo="memo:\d+"/g)?.length,48);
  assert.ok(album.includes(stations[47].forks[1].token));
  assert.ok(album.includes(responses[47][1].text));
  assert.ok(!album.includes(responses[47][0].text));
  for(const id of ['gifts','miniatures','credits'])assert.doesNotMatch(action(collection,id),/\bdisabled\b/);
  for(const id of ['read','replay','marks'])assert.doesNotMatch(action(album,id),/\bdisabled\b/);
});

test('选完回答可在原处继续收信，回信入册前后续站和赴约继续折起',()=>{
  const raw=legacyThrough(4);
  raw.pages[4]!.reply=0;
  raw.pages[4]!.pendingReply=2;
  const v=readVoyage(raw),{sim,pins}=valley(v,true);
  const goal=mainDest(sim);
  assert.equal(goal?.id,'story-4');
  assert.match(journal(v,'goal',4,true,goal),/回去收信/);
  assert.doesNotMatch(journal(v,'album',3,true),/data-vdo="memo:4"/);
  assert.ok(pins.get('story-5')?.lock&&pins.get('story-9')?.lock&&pins.get('meet-1')?.lock);
  assert.doesNotMatch(journal(v,'collection',4,true),/data-vdo="go:meet-1"/);
  assert.equal(available(v,5),false);
  assert.equal(openMeeting(v,1),false);

  const stop=new AbortController();
  const ctx={ui:{sim,voices:{stop(){}},audio:{enabled:false}},signal:stop.signal} as unknown as FieldContext;
  const story=new StorySession(ctx,4,{
    paint(){},frame(){return undefined;},clear(){},
    play(){assert.fail('继续收信时不能重开已完成的八段');}
  });
  try{
    assert.equal(story.status.phase,'reply');
    assert.equal(story.status.text,stations[3].forks[1].text);
  }finally{story.dispose();}

  assert.ok(voyageEvent(v,{type:'voyage',expected:v.revision,request:{do:'answer',station:4,answer:2}}));
  const arrived=valley(v,true);
  assert.equal(mainDest(arrived.sim)?.id,'story-5');
  assert.equal(arrived.pins.get('meet-1')?.lock,undefined);
  assert.match(journal(v,'album',4,true),/data-vdo="memo:4"/);
  assert.doesNotMatch(action(journal(v,'collection',4,true),'go:meet-1'),/\bdisabled\b/);
});

test('尚未开放的赴约不出现在留念，练习和收到回信的约定只追踪同一山谷里的地点',()=>{
  const fresh=readVoyage();
  for(let chapter=1;chapter<=12;chapter++){
    const arrived=readVoyage(legacyThrough(chapter*4-1));
    const closed=journal(arrived,'collection',chapter*4-1,true);
    const open=journal(readVoyage(legacyThrough(chapter*4)),'collection',chapter*4,true);
    const go=`go:meet-${chapter}`;
    assert.doesNotMatch(action(closed,'go:meet-0'),/\bdisabled\b/);
    assert.ok(!closed.includes(`data-vdo="${go}"`));
    assert.ok(!closed.includes(meetings[chapter].title));
    assert.ok(!closed.includes(meetings[chapter].scene));
    assert.doesNotMatch(action(open,go),/\bdisabled\b/);
    assert.ok(open.includes(meetings[chapter].title));
    assert.doesNotMatch(closed+open,/data-vdo="(?:meetup:|pair-begin|chapter:)/);
  }
  const unlocked=readVoyage(legacyThrough(44));
  assert.ok(available(unlocked,45));
  assert.equal(openMeeting(unlocked,12),false);
  assert.equal(openMeeting(fresh,0),true);
  const all=readVoyage(legacyThrough(48)),{pins}=valley(all,true);
  assert.equal(pins.get('meet-12')?.name,meetingSites[11].name);
  assert.equal(pins.get('meet-12')?.go,'meet-12');
  assert.match(journal(all,'collection',48,true),/assets\/voyage-12\.webp/);
});

test('先走到晴铃身边，桌上的碗仍是主线，见过哞哞才指向小屋',()=>{
  const {sim}=valley(readVoyage());
  Object.assign(sim.hero,{x:20,z:-20});
  sim.target='rain-sunny';
  assert.equal(sim.festival.quest.id,'rain-sunny');
  assert.equal(mainDest(sim)?.id,'table');
  sim.target=null;
  assert.equal(mainDest(sim)?.id,'table');
  sim.save.supper.intro=true;
  assert.equal(mainDest(sim)?.id,'story-1');
});

test('有自己标记的地点时，行记和地图仍保留正在移动的主线目标',()=>{
  const {sim,sites}=valley(legacyThrough(1));
  const s=sim.save;
  s.supper.intro=true;s.opened=['chest0'];s.party.unlocked.push('mouse');
  sim.party.state.unlocked=[...new Set([...sim.party.state.unlocked,'mouse'] as const)];
  Object.assign(sim.hero,world.places.get('spout0')!);
  sim.target='lamp5';
  assert.equal(mainDest(sim)?.id,'spout0');
  s.supper.spouts[0]=1;
  assert.equal(mainDest(sim)?.id,'spout1');
  s.supper.spouts=[1,0,3];s.rift=true;
  assert.equal(mainDest(sim)?.id,'warden');
  const pins=catalogue(sim,sites);
  assert.equal(pins.filter(p=>p.id==='warden').length,1);
  assert.equal(sim.festival.quest.id,'lamp5');
  sim.target=null;
  assert.equal(sim.festival.quest.id,'warden');
});
