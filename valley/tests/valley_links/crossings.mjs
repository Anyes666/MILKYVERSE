/** Follow the live markers with normal 60 Hz input from multiple points
 * on the finished bridge. A different leg of the trail can be selected
 * while leaving a deck. This exercises that hand-off and the guard rails.
 */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {Valley,distance} from '../../src/world.ts';
import {Adventure} from '../../src/simulation.ts';
import {MemoryJournal} from '../../src/save.ts';
import {layOut} from '../../src/field/survey.ts';
import {planWards} from '../../src/field/ward/plan.ts';

const root=new URL('../../../',import.meta.url);
const file=rel=>new URL(rel,root);
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const data=JSON.parse(readFileSync(file('game/assets/valley.json'),'utf8'));
const world=new Valley(data);
const base=new MemoryJournal();
new Adventure(world,base.state,base);
const sites=layOut(world);
world.addObstacles(planWards(world,sites).solids);
const along=[0,3,-3,6.8,-6.8,7.55,-7.55,8.32,-8.32];
const offsets=[-.8,0,.8],ends=['fishBridge','fruit4','stove2','dock1','chest2'];
const details=[];
for(const a of along)for(const side of offsets)for(const id of ends)for(const sprint of [false,true]){
  const db=new MemoryJournal();
  Object.assign(db.state,{won:true,rift:true,groveBridge:true,stones:['grove','wind','crag'],fallen:['warden','boss']});
  Object.assign(db.state.supper,{intro:true,dinner:true,invited:true});
  const g=new Adventure(world,db.state,db),{hero:h,festival:f}=g;
  const x=world.data.bridge.x+a,z=world.data.bridge.z+side;
  Object.assign(h,{x,z,y:world.floor(x,z,-Infinity,true)});
  const p=world.places.get(id);
  g.target=id;g.cameraYaw=0;
  let tick=0;
  for(;tick<900&&distance(h,p)>1.30;tick++){
    if(!(tick%510)){f.signalTime=g.now;f.trace();}
    const q=f.via(g.objective()),d=Math.max(.01,distance(h,q));
    g.step(1/60,{x:(q.x-h.x)/d,z:(q.z-h.z)/d,sprint,press:new Set()});
  }
  const end=distance(h,p);
  assert.ok(end<=1.30,JSON.stringify({id,a,side,sprint,end,trace:f.trail}));
  details.push({id,a,side,sprint,tick,gap:+end.toFixed(3)});
}
assert.equal(details.length,270);
const report={passed:true,script:hash(new URL(import.meta.url)),build:hash(file('game/runtime/valley.js')),
  sources:Object.fromEntries(['world','festival','guidance','simulation','pedestrians','trail'].map(k=>[k,hash(file('valley/src/'+k+'.ts'))])),
  method:'已修桥。27 个起点朝向 5 个谷地旧地点，各按普通行走和疾跑实际推进，900 帧内进入 1.3 米。使用 Adventure.step，直接依据分段导航选择方向，不测画面和落点交互。',count:details.length,
  maxTicks:Math.max(...details.map(d=>d.tick)),maxGap:Math.max(...details.map(d=>d.gap)),details};
if(process.argv.includes('--evidence')){
  const out=file('verification/valley/unified-1/map/');
  mkdirSync(out,{recursive:true});
  writeFileSync(new URL('crossings.json',out),JSON.stringify(report,null,1)+'\n');
}
console.log('PASS',report.count,report.maxTicks,report.maxGap);
