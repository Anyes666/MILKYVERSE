// Accept only normal control inputs, the pure game modules and real journal
// transactions. The optional wall run paces the same replay with a monotonic
// clock. Neither variant includes the browser, rendering or a human player.
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,relative} from 'node:path';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import type {Order} from '../src/voyage/book.ts';
import type {Activity,Orders,Route} from '../src/voyage/base.ts';

const here=import.meta.dirname;
const root=resolve(here,'../..');
const path=resolve(root,'verification/valley/starfall/night');
mkdirSync(path,{recursive:true});
// Record actual imports, including save rules, JSON content and the controller.
// Visual-only files aren't inputs to this simulation.
const inputs=new Set<string>([fileURLToPath(import.meta.url)]);
const tracker=registerHooks({load(url,context,next){
  if(url.startsWith('file:'))inputs.add(fileURLToPath(url));
  return next(url,context);
}});
const {applyChange,initial}=await import('../src/save.ts');
const {mission,numbers,balance,readVoyage,available}=await import('../src/voyage/book.ts');
const {stations,routes}=await import('../src/voyage/levels.ts');
const {partyOrder}=await import('../src/characters.ts');
const {otherFinales,variant}=await import('../src/voyage/ending.ts');
const modules=new Map();
const wall=process.argv.includes('--wall');
const alt=process.argv.includes('--reverse');
const randomTeam=process.argv.includes('--roster');
const tag=(wall?'realtime':'play')+(alt?'-reverse':'')+(randomTeam?'-crew':'');
if(wall&&existsSync(resolve(path,tag+'.json')))throw Error('实时时间记录已存在，请先核对该次记录');
for(const k of [...routes,...otherFinales]){
  const {create}=await import('../src/voyage/'+k+'/rules.ts');
  const {pilot}=await import('./voyage/'+k+'.ts');
  modules.set(k,{create,pilot});
}
tracker.deregister();
const files=[...inputs].sort();
assert(files.some(x=>x.endsWith('save.ts'))&&files.some(x=>x.endsWith('rules.ts')));
const hashes=()=>Object.fromEntries(files.map(f=>[relative(root,f),createHash('sha256').update(readFileSync(f)).digest('hex').slice(0,16)]));
const before=hashes(),begin=performance.now();
const start=new Date().toISOString();
let g=initial(),lower=0,tick=0,interfaces=0;
const rows=[] as any[];
function submit(request:Order){
  const r=applyChange(g,{type:'voyage',expected:g.voyage.revision,request});
  assert.equal(r.ok,true,JSON.stringify(request)+' '+r.note);
  g=r.state;
}
const makeList=(seq:number[])=>[0,1,2,3].flatMap(i=>seq.map(k=>4*k-3+i));
const order=alt?[1,2,3,4,...makeList([3,2]),...makeList([6,5,4]),...makeList([9,8,7]),...makeList([10]),...makeList([11]),...makeList([12])]:
  stations.map(s=>s.id);
const totals=Object.fromEntries(routes.map(r=>[r,{frames:0,min:0,stars:0}]));
const modes=Object.fromEntries([...routes,...otherFinales].map(r=>[r,{count:0,frames:0,min:0,stars:0}]));
const now=()=>Math.round(performance.now()-begin);
function record(complete=false){
  const report={tag,start,complete,utc:new Date().toISOString(),elapsedMs:now(),simSeconds:tick/60,minimumSeconds:lower/60,
    stepHz:60,totals,modes,interfaces,played:numbers(g.voyage),credit:balance(g.voyage),hashes:before,
    changedAtEnd:complete?Object.entries(hashes()).filter(([key,v])=>v!==before[key]).map(([key])=>key):undefined,rows};
  writeFileSync(resolve(path,tag+'.json'),JSON.stringify(report,null,1)+'\n');
}
const pace=async()=>{
  const target=tick*1000/60;
  for(;;){
    const ms=target-(performance.now()-begin);
    if(ms<=0)break;
    await delay(Math.max(1,ms));
  }
};
for(const station of order){
  assert(available(g.voyage,station));
  submit({do:'arrive',station});
  for(let index=0;index<8;index++){
    if(randomTeam)submit({do:'party',team:[0,1,2,3].map(i=>partyOrder[(station*8+index+i*5)%21])});
    const leg=mission(g.voyage,station,index);
    const {create,pilot}=modules.get(variant(leg))!;
    const a:Activity=create(leg);
    let edges=0;
    while(a.status==='playing'&&a.ticks<leg.span*6){
      const o:Orders=pilot(a);
      assert(Number.isFinite(o.x)&&Number.isFinite(o.z)&&Math.abs(o.x)<=1&&Math.abs(o.z)<=1);
      if(o.tap)assert(o.tap.u>=0&&o.tap.u<=1&&o.tap.v>=0&&o.tap.v<=1);
      if(o.slot!==undefined)assert(Number.isInteger(o.slot)&&o.slot>=0&&o.slot<4);
      if(o.press||o.cast||o.evade||o.tap||o.slot!==undefined)edges++;
      const prev=a.ticks;
      a.step(o);
      assert.equal(a.ticks,prev+1,leg.route+' '+station);
      if(a.sounds.length)a.sounds.length=0;
      tick++;
      if(wall&&tick%6===0)await pace();
    }
    const m=a.meter();
    if(a.status!=='clear')console.error({station,index,route:leg.route,status:a.status,ticks:a.ticks,probe:a.probe?.(),m});
    assert.equal(a.status,'clear');
    assert(a.ticks>=leg.span&&m.stars>=1);
    if(wall)await pace();
    lower+=leg.span;
    interfaces+=edges;
    submit({do:'finish',station,index,mark:{stars:m.stars,score:m.score,frames:a.ticks,team:g.voyage.team,favor:a.handover}});
    const stats=totals[leg.route];
    stats.frames+=a.ticks;stats.min+=leg.span;stats.stars+=m.stars;
    const mode=modes[variant(leg)];
    mode.count++;mode.frames+=a.ticks;mode.min+=leg.span;mode.stars+=m.stars;
    rows.push({station,index,route:leg.route,mode:variant(leg),favor:leg.favor,seed:leg.seed,choice:leg.choice,frames:a.ticks,minimum:leg.span,edges,stars:m.stars,score:m.score,elapsedMs:now()});
    if(wall)record();
  }
  submit({do:'answer',station,answer:(station+(alt?1:0))%2?1:2});
  console.log(tag,station,stations[station-1].title,(tick/60).toFixed(2),'s');
  assert.deepEqual(readVoyage(JSON.parse(JSON.stringify(g.voyage))),g.voyage);
  if(station%4===0)record();
}
assert.equal(lower,36272*60);
assert.equal(numbers(g.voyage).answers,48);
assert.equal(rows.length,384);
if(wall)assert(performance.now()-begin>=tick*1000/60);
record(true);
console.log(JSON.stringify({tag,seconds:tick/60,lower:lower/60,wallMs:now(),totals}));
