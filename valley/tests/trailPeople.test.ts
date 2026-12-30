import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Valley,distance,type Point} from '../src/world.ts';
import {MemoryJournal} from '../src/save.ts';
import {Adventure} from '../src/simulation.ts';
import {dinnerHost} from '../src/homecoming.ts';
import {walkingTrail} from '../src/pedestrians.ts';
import {layOut} from '../src/field/survey.ts';
import {planWards} from '../src/field/ward/plan.ts';

function setup(){
  const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
  const db=new MemoryJournal(),g=new Adventure(w,db.state,db);
  const sites=layOut(w);w.addObstacles(planWards(w,sites).solids);
  Object.assign(g.save,{won:true,groveBridge:true,rift:true,stones:['grove','wind','crag']});
  Object.assign(g.save.supper,{intro:true,invited:true,dinner:true});
  Object.assign(g.hero,{x:-5.21,z:-31.88,y:w.ground(-5.21,-31.88)});
  g.target='lamp3';
  return g;
}
function gap(path:Point[],q:Point){
  return Math.min(...path.slice(1).map((p,i)=>{
    const a=path[i],dx=p.x-a.x,dz=p.z-a.z;
    const t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    return Math.hypot(q.x-a.x-dx*t,q.z-a.z-dz*t);
  }));
}

test('过河走向第四盏灯，地面指引绕开桌边的石鼓及居民',()=>{
  const g=setup();
  g.festival.trace();
  const p=g.festival.trail;
  assert.ok(p.length>1&&distance(p.at(-1)!,g.world.places.get('lamp3')!)<.01);
  assert.ok(gap(p,dinnerHost)>1.58,JSON.stringify(p));
  for(const n of g.festival.inhabitants)assert.ok(gap(p,n.p)>1.03);
  const goal=g.world.places.get('lamp3')!;
  assert.deepEqual(walkingTrail(g,goal),p);
  // Invoke the real player solver. A probe point never collides with people.
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],steps=Math.ceil(distance(a,b)/.04);
    for(let j=1;j<=steps;j++){
      const x=a.x+(b.x-a.x)*j/steps,z=a.z+(b.z-a.z)*j/steps;
      g.move(x-g.hero.x,z-g.hero.z);
      assert.ok(Math.hypot(g.hero.x-x,g.hero.z-z)<1e-5,JSON.stringify({x,z}));
      g.hero.y=g.world.floor(g.hero.x,g.hero.z,g.hero.y,true);
    }
  }
  assert.ok(distance(g.hero,goal)<.01);
});

test('从吊桥东端跟随分段指引去桥下钓鱼，不会从岸边重新吸回桥面',()=>{
  const g=setup(),{hero:h,world:w,festival:f}=g;
  const p=w.places.get('fishBridge')!;
  Object.assign(h,{x:4.952,z:233,y:w.floor(4.952,233,-Infinity,true)});
  g.target=p.id;g.cameraYaw=0;
  f.signalTime=g.now;f.trace();
  for(let t=0;t<590&&distance(h,p)>1.2;t++){
    const q=f.via(g.objective());
    const d=Math.max(.01,distance(h,q));
    g.step(1/60,{x:(q.x-h.x)/d,z:(q.z-h.z)/d,sprint:false,press:new Set()});
  }
  assert.ok(distance(h,p)<=1.2,JSON.stringify({end:[h.x,h.z],trail:f.trail}));
});
