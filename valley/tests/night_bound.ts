// Run from valley/ with Node 24: node tests/night_bound.ts
// Check the travel limits directly from level geometry and movement rules.
// This is a conservative bound, never a record time or a claim about humans.
// The maximum per-step motion and the absence of bypasses are code-review
// premises, not consequences of a successful replay or of accepting a receipt.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {getLeg,routes,stations} from '../src/voyage/levels.ts';
import {requirement} from '../src/voyage/book.ts';
import type {Leg,Route} from '../src/voyage/base.ts';
import {makeMap,pace,reach,type Pin} from '../src/voyage/trail/map.ts';
import {buildChart,maxStep} from '../src/voyage/tide/course.ts';
import {bridges,speed,reach as echoRange} from '../src/voyage/trace/bridges.ts';
import {length,timetable} from '../src/voyage/rail/chart.ts';
import {crossings,pace as wheel} from '../src/voyage/watch/route.ts';
import {create as loom} from '../src/voyage/loom/rules.ts';
import {Course,maxStride} from '../src/voyage/wind/course.ts';
import {lowerBound as carry} from '../src/voyage/carry/rules.ts';
import {lowerBound as prism} from '../src/voyage/prism/rules.ts';
import {lowerBound as unpick} from '../src/voyage/unpick/rules.ts';
import {closing,variant,otherFinales} from '../src/voyage/ending.ts';
import {score} from '../src/voyage/toll/score.ts';

const root=resolve(import.meta.dirname,'..');
const output=resolve(root,'../verification/valley/starfall/night');
const files=['art/night-script.json','art/party-moves.json','tests/night_bound.ts','src/characters.ts',
  ...['base','boards','levels','book','ending','companions',
    'carry/road','carry/rules','unpick/skein','unpick/rules','prism/rooms','prism/rules','trail/map','trail/story','tide/course','trace/bridges','rail/chart',
    'watch/route','watch/pursuit','watch/threats','watch/moves','wind/course','toll/score',...routes.map(k=>k+'/rules')]
    .map(p=>'src/voyage/'+p+'.ts')];
export function fingerprints(inputs=false){
  const names=inputs?[...files,'tests/night_input.ts','src/voyage/control.ts','src/save.ts','src/lanternCombat.ts',
    ...[...routes,...otherFinales].map(k=>'tests/voyage/'+k+'.ts')]:files;
  return Object.fromEntries(names.map(name=>[name,createHash('sha256').update(readFileSync(resolve(root,name))).digest('hex')]));
}
export function evidence(type:'bound'|'input',before:Record<string,string>,data:object){
  assert.deepEqual(fingerprints(type==='input'),before,'Audited sources changed during the check. Rerun it.');
  mkdirSync(output,{recursive:true});
  const record={node:process.version,generated:new Date().toISOString(),hz:60,...data,sha256:before};
  writeFileSync(resolve(output,'audit-'+type+'.json'),JSON.stringify(record,null,1)+'\n');
}

// Subtract a small tolerance before rounding up to whole simulation steps.
// Each turn may use either order, so enumerate both even when the closest
// target or a terrain obstacle would favor a particular order.
const up=(steps:number)=>Math.ceil(steps-1e-6);
function trailBound(leg:Leg){
  const {rows}=makeMap(leg);
  let orders:Pin[][]=[[]];
  for(const row of rows){
    assert(row.length===1||row.length===2);
    orders=orders.flatMap(a=>row.length===1?[[...a,...row]]:[[...a,...row],[...a,...row.slice().reverse()]]);
  }
  return Math.min(...orders.map(list=>{
    const e:{x:number;z:number}[]=[];
    let length=0;
    for(const [i,p] of list.entries()){
      const q=list[i-1]??{x:0,z:0};
      const dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz);
      assert(d>0);e.push({x:dx/d,z:dz/d});length+=d;
    }
    // Touching a disk of radius R can save at most 2R between neighbors
    // and R at the last disk. An echo can only use an actual earlier touch.
    assert(length-(2*list.length-1)*reach>=pace*leg.span);
    // Tighter check: project each step between successive disks onto the
    // direction e_i of their centers. At disk i, the offset from its center
    // has dot product >= -R |e_i - e_(i+1)|. The initial offset is zero.
    e.push({x:0,z:0});
    const cut=list.reduce((s,_,i)=>s+reach*Math.hypot(e[i].x-e[i+1].x,e[i].z-e[i+1].z),0);
    return up((length-cut)/pace);
  }));
}

export function travelBound(leg:Leg):number{
  const {span}=leg;
  switch(leg.route){
    case 'trail':return trailBound(leg);
    case 'tide':{
      const c=buildChart(leg),home=c.reaches.at(-1)!;
      assert(home.kind==='home'&&home.z===c.finish&&c.finish>=maxStep*span);
      // vz starts at zero. At most .35 of the gap to maxStep is closed
      // each tick. Count only the first 12 ticks of mandatory acceleration.
      assert(span>=12);
      return up((c.finish+maxStep*.65/.35*(1-.65**12))/maxStep);
    }
    case 'trace':{
      // Each bridge is crossed twice from z=0. A successful knock on its
      // last plate requires z >= n*pitch - reach. No step crosses two rooms.
      const rooms=bridges(leg);
      return 2*rooms.reduce((s,b)=>s+up((b.marks.length*b.pitch-echoRange)/speed),0);
    }
    case 'rail':{
      // Either side can be express. Both cars must dock before the next pair.
      const runs=timetable(leg);
      assert(runs.every(r=>r.express===0||r.express===1));
      return Math.ceil(length/5)*runs.length;
    }
    case 'watch':{
      // follow() increments the axle at most once and requires distance>=span
      // after every encounter. Hero rushes and echoes do not move the axle.
      const gates=crossings(leg);
      assert(gates.length&&gates.every(g=>g.at<g.stop&&g.stop<wheel*span));
      return span;
    }
    case 'loom':{
      const a=loom(leg),gates=a.river.flatMap(r=>r.gates);
      assert.equal(gates.length,a.count);
      assert(gates.every(g=>Number.isInteger(g.distance)&&g.distance>0));
      return gates.reduce((s,g)=>s+g.distance,0);
    }
    case 'wind':{
      // Start from zero. Even dashing, the first six strides are at most
      // 44,88,...,264 mm. Every later stride is capped at 300 mm.
      const track=new Course(leg);
      assert(maxStride===300&&span>6&&track.finish===maxStride*span);
      return up((track.finish+6*maxStride-44*21)/maxStride);
    }
    case 'toll':{
      const mode=closing(leg.station);
      if(mode!=='toll')return {carry,prism,unpick}[mode](leg);
      // Incoming and returning flight use disjoint steps. An early
      // response can ready the player but cannot shorten either flight.
      const strokes=score(leg);
      assert(strokes.every(s=>s.from>=1&&s.back>=1&&Number.isInteger(s.from+s.back)));
      return strokes.reduce((n,s)=>n+s.from+s.back,0);
    }
  }
}

if(import.meta.main){
  const before=fingerprints(),needed=new Set<number>();
  function visit(n:number){
    if(needed.has(n))return;
    needed.add(n);
    for(const p of requirement(n)){assert(Number.isInteger(p)&&p>0&&p<n);visit(p);}
  }
  visit(48);
  assert.deepEqual([...needed].sort((a,b)=>a-b),Array.from({length:48},(_,i)=>i+1));
  assert.equal(stations.length,48);
  const byRoute=Object.fromEntries(routes.map(k=>[k,{span:0,bound:0}])) as Record<Route,{span:number;bound:number}>;
  const rows=[];
  for(const [index,s] of stations.entries()){
    assert.equal(s.id,index+1);assert.equal(s.sequence.length,8);
    assert.deepEqual(new Set(s.sequence),new Set(routes));
    const choices=s.id===1?[0] as const:[1,2] as const;
    let subtotal=0;
    for(const [i,k] of s.sequence.entries()){
      const span=getLeg(s.id,i).span;
      // Both hands are playable after the first crossing. Also include the
      // neutral version read from a save made before the choice was retained.
      const favors:Leg['favor'][]=s.id===1&&k==='tide'?[undefined,'soup','hand']:[undefined];
      const branches=choices.flatMap(choice=>favors.map(favor=>{
        const leg={...getLeg(s.id,i,undefined,choice),favor};
        assert(leg.index===i&&leg.route===k&&leg.span===span);
        const bound=travelBound(leg);
        assert(Number.isSafeInteger(bound)&&bound>=span,JSON.stringify({leg,bound}));
        return {choice,favor,bound};
      }));
      // Even independently choosing the shortest branch on every leg
      // cannot overestimate a run in which all eight share one choice.
      const bound=Math.min(...branches.map(b=>b.bound));
      byRoute[k].span+=span;byRoute[k].bound+=bound;subtotal+=span;
      rows.push({station:s.id,index:i,route:k,mode:variant(getLeg(s.id,i)),span,bound,branches});
    }
    assert.equal(subtotal,(s.id===1?396:s.id===2?548:768)*60);
  }
  const summary={requiredStations:needed.size,legs:rows.length,configurations:rows.reduce((s,r)=>s+r.branches.length,0),
    spanFrames:rows.reduce((s,r)=>s+r.span,0),boundFrames:rows.reduce((s,r)=>s+r.bound,0)};
  assert.equal(summary.configurations,762);assert.equal(summary.spanFrames,2_176_320);
  assert(summary.boundFrames>=summary.spanFrames&&summary.spanFrames>=10*3600*60);
  evidence('bound',before,{command:'node tests/night_bound.ts',
    scope:'从空白夜渡档走完第 48 站所需的固定步数。逐段按前站两种答复分别验算。首站另验接汤、牵手及旧档过河的三种水路。',
    limits:'依赖本版源码的速度上限、必经目标和单步推进条件。没有证明下界可达，没有计入读剧情、切场景、暂停与重试，也没有测量浏览器或真人用时。',
    ...summary,spanSeconds:summary.spanFrames/60,boundSeconds:summary.boundFrames/60,byRoute,rows});
  console.log(summary,byRoute);
}
