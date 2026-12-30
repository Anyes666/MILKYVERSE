import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {distance,Valley} from '../src/world.ts';
import {findTrail} from '../src/trail.ts';
import {Adventure} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {layOut} from '../src/field/survey.ts';
import {groundPoint,planWards} from '../src/field/ward/plan.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const journal=new MemoryJournal();
const game=new Adventure(world,journal.state,journal);
const sites=layOut(world),story=sites.filter(p=>p.category==='story');
const {solids,prints,plots}=planWards(world,sites);

test('四十八站落地、地图轮廓、旧建筑和路面净距',()=>{
  assert.equal(plots.length,48);
  for(const p of plots){
    const s=story.find(s=>s.id===p.id)!;
    assert.ok(Math.abs(groundPoint(p,0,distance(s,p)/p.scale).x-s.x)<1e-5);
    assert.ok(prints.some(r=>r.id===p.id&&/^#[0-9a-f]{6}$/i.test(r.color)&&r.outline.length>=4));
  }
  for(const p of solids){
    assert.ok(world.canTraverse(p.x,p.z)&&!world.deep(p.x,p.z),p.tag);
    assert.equal(world.ground(p.x,p.z),p.y);
    for(const q of world.places.values())assert.ok(distance(p,q)-p.c>=6,p.tag+' / '+q.id);
    for(const q of world.nearby(p.x,p.z))assert.ok(distance(p,q)>p.c+q.c+.45,p.tag+' / '+q.k);
    for(const path of world.data.paths)for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z;
      const t=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz||1)));
      assert.ok(Math.hypot(p.x-x-dx*t,p.z-z-dz*t)>p.c+1.6,p.tag+' 压路');
    }
  }
});

test('从营地逐段步行到四十八站，关楼和星灯隧道可穿过',()=>{
  world.addObstacles(solids);
  const flags={bridge:false,rift:false};
  let from={x:game.hero.x,z:game.hero.z};
  for(const stop of story){
    const route=findTrail(world,from,stop,flags);
    assert.ok(route.length>0,stop.id);
    assert.ok(distance(route.at(-1)!,stop)<.01,stop.id);
    from=stop;
  }
  for(const p of plots.filter(p=>p.open)){
    const route=findTrail(world,groundPoint(p,0,2),groundPoint(p,0,-2),flags);
    assert.equal(route.length,2,p.id);
  }
});
