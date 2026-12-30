/** Node 24: validate the map plates, icons and field approaches without moving a real player. */
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {Valley,distance} from '../../src/world.ts';
import {Adventure} from '../../src/simulation.ts';
import {MemoryJournal} from '../../src/save.ts';
import {findTrail} from '../../src/trail.ts';
import {walkingTrail} from '../../src/pedestrians.ts';
import {layOut} from '../../src/field/survey.ts';
import {planWards} from '../../src/field/ward/plan.ts';
import {lanes} from '../../src/field/lanes/plan.ts';
import {at,pointAt,fullScale,zoomTo} from '../../src/field/relief.ts';
import {catalogue} from '../../src/field/catalog.ts';

const file=rel=>new URL('../../../'+rel,import.meta.url);
const hash=name=>createHash('sha256').update(readFileSync(file(name))).digest('hex');
const w=new Valley(JSON.parse(readFileSync(file('game/assets/valley.json'))));
const db=new MemoryJournal(),game=new Adventure(w,db.state,db);
const sites=layOut(w),wards=planWards(w,sites);
w.addObstacles(wards.solids);
const paths=lanes(w,sites),pins=catalogue(game,sites),ids=new Set();
const digits=x=>Math.round(x*1000)/1000;
const totals={},report={
  sha256:hash('valley/tests/valley_links/survey.mjs'),geometry:hash('game/assets/valley.json'),
  main:hash('game/runtime/valley.js'),sites:sites.length,
  uniqueAddresses:new Set(sites.map(s=>s.x+','+s.z)).size,
  initialPins:pins.length,counts:totals,newPaths:paths.length,
  newPathLengthM:digits(paths.reduce((sum,r)=>sum+r.slice(1).reduce((n,p,j)=>n+distance(p,r[j]),0),0)),
  oldPaths:w.data.paths.length,grid:w.data.grid.nx*w.data.grid.nz,plates:{},routes:0,maxGapM:0,
  zoomChecks:0,maxDriftM:0,details:[]
};
for(const [key,left,top,scale,width,height] of [['region',-520,744,4,4160,4240],['valley',-260,474,9,4680,5166]]){
  const image='game/assets/survey-'+key+'.webp',coords='valley/node_modules/.atlas/'+key+'-coords.json';
  const stamp=hash(image);
  assert.equal(stamp,hash('valley/art/atlas/'+key+'.webp'));
  const bin=readFileSync(file(image));
  assert.equal(bin.toString('ascii',8,12),'WEBP');
  const dims=bin.toString('ascii',12,16)==='VP8X'?
      [bin.readUIntLE(24,3)+1,bin.readUIntLE(27,3)+1]:[bin.readUInt16LE(26)&0x3fff,bin.readUInt16LE(28)&0x3fff];
  assert.deepEqual(dims,[width,height]);
  const detail=report.plates[key]={stamp,left,top,scale,width,height};
  if(existsSync(file(coords))&&existsSync(file('valley/node_modules/.atlas/'+key+'-fine.webp'))){
    assert.equal(stamp,hash('valley/node_modules/.atlas/'+key+'-fine.webp'));
    const info=JSON.parse(readFileSync(file(coords)));
    assert.deepEqual([info.left,info.top,info.scale,info.w,info.h],[left,top,scale,width,height]);
    assert(info.maxdiff<.00012);
    detail.compared=info.valid;detail.maxElevationDeltaM=info.maxdiff;
  }
}
for(const p of sites){
  assert(!ids.has(p.id));ids.add(p.id);
  totals[p.category]=(totals[p.category]||0)+1;
  const pinsForPoint=pins.filter(q=>q.id===p.id);
  assert.equal(pinsForPoint.length,1,p.id);
  assert(distance(pinsForPoint[0].place,p)<1e-8,p.id);
  assert(w.canTraverse(p.x,p.z)&&!w.deep(p.x,p.z)&&Math.abs(w.ground(p.x,p.z)-p.y)<1e-4,p.id);
  const nearest=game.foes.filter(m=>distance(m,p)<7.4&&Math.abs(m.y-p.y)<3).map(m=>m.id);
  const row={id:p.id,name:p.title,x:p.x,z:p.z,y:digits(p.y),nearby:nearest,approaches:[]};
  report.details.push(row);
  for(const open of [false,true]){
    const t=findTrail(w,game.hero,p,{bridge:open,rift:open});
    assert(t.length,p.id+' 无法规划');
    const gap=distance(t.at(-1),p);
    assert(gap<=3.15,p.id+' 最后一段太长');
    report.maxGapM=Math.max(report.maxGapM,gap);
    row.approaches.push({open,gap:digits(gap),meters:digits(t.slice(1).reduce((n,e,j)=>n+distance(e,t[j]),0))});
    report.routes++;
  }
}
assert.equal(ids.size,141);
// Two fixed snapshots of residents. Use the actual hero (a probe point skips
// the dinner guest, resident, newcomer and railing portions of Adventure.move).
// This checks the geometry, not combat, moving traffic or automatic travel.
const h=game.hero,home={x:h.x,z:h.z,y:h.y};
const feet=report.footpaths={routes:0,steps:0,maxGapM:0,maxDriftM:0};
for(const open of [false,true]){
  Object.assign(game.save,{won:open,rift:open,groveBridge:open});
  Object.assign(game.save.supper,{intro:open,dinner:open,invited:open});
  if(open)game.party.state.unlocked.push('mouse','egg','aban');
  for(const site of sites){
    Object.assign(h,home);
    const path=walkingTrail(game,site);
    assert(path.length,site.id+' 没有步行路线');
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],count=Math.ceil(distance(a,b)/.08);
      for(let j=1;j<=count;j++){
        const x=a.x+(b.x-a.x)*j/count,z=a.z+(b.z-a.z)*j/count;
        game.move(x-h.x,z-h.z);feet.steps++;
        const drift=Math.hypot(x-h.x,z-h.z);
        assert(drift<1e-5,site.id+' 偏离路线 '+[x,z,h.x,h.z,open]);
        feet.maxDriftM=Math.max(feet.maxDriftM,drift);
        h.y=w.floor(h.x,h.z,h.y,open);
      }
    }
    feet.routes++;
    feet.maxGapM=Math.max(feet.maxGapM,distance(h,site));
    assert(distance(h,site)<3.15&&Math.abs(h.y-site.y)<2.8,site.id+' 无法抵达互动范围');
  }
}
Object.assign(h,home);
for(const [width,height] of [[1920,1080],[1680,945],[932,430],[430,932]]){
  for(const p of pins.map(k=>k.place)){
    for(const zoom of [fullScale(width,height),2.87,3.02,8.5,18,35]){
      const v={w:width,h:height,x:p.x-3,z:p.z+1.2,zoom};
      const projected=at(v,p),round=pointAt(v,projected.x,projected.y);
      const drift=distance(round,p);
      assert(drift<1e-9);
      report.maxDriftM=Math.max(report.maxDriftM,drift);report.zoomChecks++;
    }
  }
  const v={w:width,h:height,x:10,z:0,zoom:5};
  const point=pointAt(v,width*.53,height*.66);
  zoomTo(v,width*.53,height*.66,10);
  assert(distance(pointAt(v,width*.53,height*.66),point)<1e-8);
}
report.passed=true;
const out=file('verification/valley/unified-1/map/');
if(process.argv.includes('--evidence')){
  mkdirSync(out,{recursive:true});writeFileSync(new URL('survey.json',out),JSON.stringify(report,null,1)+'\n');
}
console.log(JSON.stringify({...report,details:undefined}));
