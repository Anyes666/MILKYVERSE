/** Node 24 from valley/: node tests/unified_journey.ts [--trace] */
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Valley,distance} from '../src/world.ts';
import {Adventure} from '../src/simulation.ts';
import {MemoryJournal,initial} from '../src/save.ts';
import {numbers,requirement,readVoyage} from '../src/voyage/book.ts';
import {stations,routes} from '../src/voyage/levels.ts';
import {founders} from '../src/characters.ts';
import {stopFor,canTell} from '../src/field/route.ts';
import type {StorySession} from '../src/field/storySession.ts';
import {fingerprints} from './night_bound.ts';
import {enter} from './unified/field.ts';
import {walker,travel} from './unified/trek.ts';
import {hit} from './unified/keys.ts';
import {legs,activeFrames,courseTicks,interval,decide} from './unified/rules.ts';

const started=performance.now();
const worldFile=new URL('../../game/assets/valley.json',import.meta.url);
const data=readFileSync(worldFile);
function checksums(){
  const paths=[...Object.keys(fingerprints(true)).filter(f=>f!=='tests/night_input.ts'),
    ...['simulation','trail','pedestrians','input','world','space','supper','festival','guidance','enemy','party',
      'field/director','field/survey','field/route','field/story','field/storySession','field/storyJournal',
      'field/course','field/circuit','field/ward/plan','field/lanes/plan','street/addresses','voyage/modes',
      'voyage/journeyVoice','voyage/report'].map(f=>'src/'+f+'.ts'),
    ...['unified_journey','unified/trek','unified/field','unified/keys','unified/rules'].map(f=>'tests/'+f+'.ts')];
  const root=new URL('../',import.meta.url);
  const selected=Object.fromEntries(paths.map(file=>[file,createHash('sha256')
    .update(readFileSync(new URL(file,root),'utf8').replace(/\r\n/g,'\n')).digest('hex')]));
  return {selected,world:createHash('sha256').update(readFileSync(worldFile)).digest('hex')};
}
const before=checksums();
const required=new Set<number>();
function visit(n:number){
  if(required.has(n))return;
  required.add(n);
  for(const p of requirement(n)){assert(p>0&&p<n);visit(p);}
}
visit(48);
assert.deepEqual([...required].sort((a,b)=>a-b),Array.from({length:48},(_,i)=>i+1));
assert.equal(stations.length,48);
for(const s of stations){assert.equal(s.sequence.length,8);assert.deepEqual(new Set(s.sequence),new Set(routes));}
const journal=new MemoryJournal();
const clock=()=>Date.UTC(2026,11,27)+(travel.frames+courseTicks)*1000/60;
const pos=(p:{x:number;z:number})=>[+p.x.toFixed(3),+p.z.toFixed(3)];
const reloads:{phase:string;xz:number[];goal:string|null;legs:number;answers:number;frames:number;stars:number}[]=[];
const visits:{n:number;name:string;address:number[];arrival:number[];gapM:number;walkFrames:number;distM:number;answer:number;phases:string[]}[]=[];
async function boot(){
  const saved=await journal.read();
  const sim=new Adventure(new Valley(JSON.parse(data.toString())),saved,journal,clock);
  const field=enter(sim),walk=walker(sim,field);
  assert(distance(sim.hero,saved.checkpoint)<.01);
  return {sim,field,walk};
}
let {sim,field,walk}=await boot();
assert.deepEqual(sim.save,initial());
async function reload(phase:string){
  await sim.settle();
  const saved=await journal.read();
  assert.deepEqual(saved,sim.save);
  assert.deepEqual(readVoyage(JSON.parse(JSON.stringify(saved.voyage))),saved.voyage);
  const old=walk.location();
  ({sim,field,walk}=await boot());
  assert.deepEqual(sim.save,saved);assert(distance(old,sim.hero)<.01);
  reloads.push({phase,xz:pos(sim.hero),goal:field.mainGoal()?.id??null,...numbers(saved.voyage)});
}
async function prompt(){
  await new Promise<void>(r=>setImmediate(r));
  await sim.settle();
  const state=field.status.activity as StorySession['status'];
  assert(state?.phase&&!state.pending&&!state.review,JSON.stringify(state));
  return state;
}
async function station(n:number){
  const id='story-'+n,site=field.index.get(id)!;
  assert.equal(stopFor(sim),n);assert.equal(field.mainGoal()?.id,id);assert(canTell(sim,n));
  if(n<48)assert(!canTell(sim,n+1));
  assert(distance(sim.hero,site)>4.15);
  field.resume(id);assert(!field.here,'不能远程恢复 '+id);
  const start=travel.frames,meters=travel.meters;
  await walk.use(id);
  assert.equal(field.here,id);assert(distance(site,sim.hero)<=3.15&&Math.abs(site.y-sim.hero.y)<2.8);
  const here=walk.location(),phases:string[]=[];
  const answer=n%2?1:2;
  let resumed=false;
  for(let i=0;i<100&&field.here;i++){
    const state=await prompt();
    assert.equal(state.station,n);assert.equal(field.here,id);
    if(!resumed&&(n===24&&state.phase==='crossing'&&legs.length===(n-1)*8+4||n===48&&state.phase==='reply')){
      field.back();assert(!field.here);
      await reload(n===24?'第 24 站第 4 段后':'第 48 站已选择回答、尚未收信');
      if(n===48)assert.equal(sim.save.voyage.pages[n]!.pendingReply,answer);
      assert.equal(field.mainGoal()?.id,id);
      await walk.use(id);assert.equal(field.here,id);
      assert.equal((await prompt()).phase,state.phase);resumed=true;
    }
    if(phases.at(-1)!==state.phase)phases.push(state.phase!);
    if(state.phase==='choice')hit('Digit'+answer);
    else if(state.phase==='course'){
      const count=legs.length;
      for(let j=0;j<30000&&legs.length===count;j++){decide();field.frame(1/60);}
      assert.equal(legs.length,count+1);assert.equal(distance(sim.hero,here),0);
    }else{
      assert(state.next&&!['retry','conflict','locked','memory'].includes(state.phase!),JSON.stringify(state));
      hit('KeyF');
    }
  }
  assert(!field.here);
  const saved=await journal.read(),p=saved.voyage.pages[n]!;
  assert.deepEqual(saved.voyage,sim.save.voyage);assert.equal(p.reply,answer);assert.equal(p.result.length,8);
  assert.equal(legs.length,n*8);assert.equal(distance(sim.hero,here),0);
  for(const [i,r] of p.result.entries()){
    const leg=legs[(n-1)*8+i];
    assert.equal(r.frames,leg.frames);assert.equal(r.score,leg.score);
    assert.equal(r.stars,leg.stars);assert.deepEqual(r.team,leg.team);
  }
  assert.equal(phases.filter(s=>s==='course').length,8);
  assert(phases.includes('reply')&&phases.includes('letter'));
  if(n===24||n===48)assert(resumed);
  if(n===48)assert(phases.includes('credits'));
  visits.push({n,name:site.title,address:pos(site),arrival:pos(here),gapM:+distance(here,site).toFixed(3),
    walkFrames:travel.frames-start,distM:+(travel.meters-meters).toFixed(2),answer,phases});
  if(n%4===0||process.argv.includes('--trace'))console.log('站',n,site.title,legs.length,courseTicks,travel.frames);
}
assert.equal(stopFor(sim),0);
await walk.use('table');assert(sim.save.supper.intro);
await station(1);
assert.equal(stopFor(sim),0);assert(!canTell(sim,2));
await reload('第 1 站回信');
await walk.supper();
assert.equal(travel.homeReturns,1);assert.equal(stopFor(sim),2);
for(let n=2;n<=48;n++){
  await station(n);
  if(n===24)await reload('第 24 站回信');
}
await reload('第 48 站终章');
assert.equal(stopFor(sim),0);assert.equal(field.mainGoal(),undefined);
assert(sim.save.supper.dinner&&sim.save.won&&!sim.save.voyage.pendingDoor);
assert.equal(numbers(sim.save.voyage).frames,courseTicks);
assert.equal(Object.values(activeFrames).reduce((sum,f)=>sum+f,0),courseTicks);
assert.equal(legs.length,384);assert.equal(new Set(visits.map(v=>v.address.join(','))).size,48);
assert.equal(numbers(sim.save.voyage).answers,48);
assert(founders.every(id=>(travel.bossDamage[id]??0)>0));
assert.deepEqual(before,checksums(),'Sources changed during simulation');
const sum=(f:(row:typeof legs[number])=>number)=>legs.reduce((n,r)=>n+f(r),0);
const span=sum(r=>r.span),minimum=sum(r=>r.minBound),chosen=sum(r=>r.bound);
const quiet=sum(r=>r.noCommandFrames),total=courseTicks+travel.frames;
assert(minimum>=span&&span>=36000*60&&chosen>=minimum&&courseTicks>=chosen);
const cases=sum(r=>r.bounds.length);assert.equal(cases,762);
const times=(frames:number)=>({frames,seconds:+(frames/60).toFixed(3),hours:+(frames/216000).toFixed(5)});
const summary={
  requiredStations:required.size,visits:visits.length,rejectedDistantResumes:visits.length,...numbers(sim.save.voyage),
  boundCases:cases,span:times(span),mechanicalFloor:times(minimum),chosenFloor:times(chosen),
  courses:times(courseTicks),adventure:times(travel.frames),overall:times(total),aboveFloor:times(total-minimum),
  courseNoCommand:times(quiet),adventureNoCommand:times(travel.noCommandFrames),
  withCommand:times(total-quiet-travel.noCommandFrames),courseKeyTransitions:sum(r=>r.keyTransitions),
  longestCourseQuiet:times(Math.max(...legs.map(r=>r.longestQuiet))),
  walkPositionDeltaM:+travel.meters.toFixed(3),maxArrivalGapM:Math.max(...visits.map(v=>v.gapM)),
  maxAnchorEndGapM:Math.max(...legs.map(r=>r.anchorEndGapM)),reloads:reloads.length
};
const byMode=Object.fromEntries([...new Set(legs.map(r=>r.mode))].map(mode=>{
  const rows=legs.filter(r=>r.mode===mode);
  return [mode,{count:rows.length,frames:rows.reduce((s,r)=>s+r.frames,0),
    noCommandFrames:rows.reduce((s,r)=>s+r.noCommandFrames,0),
    floorFrames:rows.reduce((s,r)=>s+r.minBound,0),keyTransitions:rows.reduce((s,r)=>s+r.keyTransitions,0)}];
}));
const result={
  command:'node tests/unified_journey.ts',passed:true,node:process.version,hz:60,courseDecisionHz:60/interval,
  generated:new Date().toISOString(),executionMs:Math.round(performance.now()-started),
  method:'单一空白 MemoryJournal。按 Adventure 输入走到各站，经真实 ValleyActivities、StorySession、Crossing 和键盘控制器推进。站内交替选择首项与次项回答。未设角色数值、未改档、未预置站点状态。',
  limits:'已知路线自动输入，可读取规则状态。替代渲染、声音与页面元素。跳过阅读耗时。未测浏览器、首玩、真人反应、触屏、IndexedDB 或全局最速。',
  summary,byMode,activeFrames,party:sim.save.party.unlocked,firstCrew:legs[0].team,afterSupperCrew:legs[8].team,
  conclusion:{stones:sim.save.stones,won:sim.save.won,dinner:sim.save.supper.dinner,lastReply:sim.save.voyage.lastReply,
    journalAdventureSeconds:sim.save.seconds,revision:sim.save.revision},
  reloads,travel,visits,legs,sha256:before
};
const dir=new URL('../../verification/valley/unified-1/walk/',import.meta.url);
mkdirSync(dir,{recursive:true});
writeFileSync(new URL('journey.json',dir),JSON.stringify(result,null,1)+'\n');
console.log('PASS',summary,activeFrames,travel.bossDamage);
