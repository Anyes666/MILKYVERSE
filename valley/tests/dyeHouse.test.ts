import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {dyeHouses,dyes,readDyes,learn,nextDye,wear} from '../src/dyeHouse.ts';
import {lanternOrder} from '../src/characters.ts';
import {MemoryJournal} from '../src/save.ts';
import {Adventure,neutral} from '../src/simulation.ts';
import {Valley,distance,solidAt} from '../src/world.ts';
import {findTrail} from '../src/trail.ts';
import {lightPoints} from '../src/lamplight.ts';
import {inYard} from '../src/workshopWalk.ts';
import {followCamera} from '../src/followCamera.ts';
import {goalTitle,actionClue} from '../src/guidance.ts';

test('四家工坊 · 每位家人一种颜色，带到邮路，再换回最初的颜色',()=>{
  assert.deepEqual(dyes.map(d=>d.artist).sort(),[...lanternOrder].sort());
  assert.equal(new Set(dyes.map(d=>d.warm+d.cool)).size,8);
  let current=readDyes(null);assert.equal(wear(current,'volt'),current);
  assert.deepEqual(readDyes({learned:['ember','ember','mouse'],worn:'volt'}),{learned:['ember'],worn:null});
  assert.equal(learn(current,dyeHouses[1],'ember'),current);
  for(const h of dyeHouses){
    for(const d of [h.a,h.b]){
      current=learn(current,h,d.artist);
      assert.deepEqual(current,learn(current,h,d.artist));
      assert.equal(current.worn,d.artist);
    }
  }
  assert.equal(current.learned.length,8);
  let s=wear(current,null);
  for(const d of dyes){s=nextDye(s);assert.equal(s.worn,d.artist);}
  assert.equal(nextDye(s).worn,null);
});

const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
test('镜头由北向南拉近蓝瓷窑时避开二层灯穗',()=>{
  const x=-185.17843,z=149.02749;
  const fit=followCamera(w,{x,z,y:w.ground(x,z)+1.05},.090758,.289306,5.216799,false);
  assert.ok(fit.obstructed&&fit.length<5);
});
for(const h of dyeHouses)test('工坊入口、灯光与山路 · '+h.name,()=>{
  const journal=new MemoryJournal(),game=new Adventure(w,structuredClone(journal.state),journal);
  const door=w.places.get(h.id)!,house=w.data.village.find(p=>p.tag===h.id)!;
  for(const epsilon of [0,.00001,.01]){
    const state=structuredClone(journal.state);
    state.checkpoint={x:house.x+epsilon,z:house.z};
    const restored=new Adventure(w,state,journal);
    restored.step(1/60,neutral());
    assert.ok(Math.abs(distance(house,restored.hero)-house.c-.28)<.0001);
  }
  const pos=inYard(house,0,-3.38);
  const fit=followCamera(w,{...pos,y:w.ground(pos.x,pos.z)+1.05},house.a+Math.PI,.22,7,false);
  assert.ok(fit.length>3.5);
  assert.equal(door.title,h.name);assert.equal(door.kind,'workshop');
  assert.equal(house.k,h.model);
  assert.ok(Math.abs(door.y-w.ground(door.x,door.z))<.01);
  assert.ok(Math.abs(distance(house,door)-4.52)<.01);
  assert.ok(solidAt(house,house.y+1));
  assert.ok(w.nearby(door.x,door.z).every(p=>!solidAt(p,door.y)||distance(door,p)>p.c+.38));
  const near=lightPoints({...w.data,props:[],village:[house]});
  assert.ok(near.length>=4&&near.some(l=>distance(l,door)<3.12));
  const path=findTrail(w,game.hero,door,{bridge:false,rift:false});
  assert.ok(path.length>1&&distance(path.at(-1)!,door)<2.8);
  assert.equal(game.festival.safeTravel(h.id),false);
  game.festival.knownWorkshops=()=>[h.id,'not-an-entry','bell'];
  assert.equal(game.festival.locations.filter(p=>p.id===h.id).length,1);
  assert.equal(game.festival.safeTravel('bell'),false);
  assert.equal(game.festival.safeTravel(h.id),true);
  assert.ok(distance(door,game.hero)<1e-6);
  assert.ok(Math.cos(game.hero.yaw-house.a)>.99);
  const cut=game.signals.find(s=>s.type==='travel')!;
  assert.equal(cut.label,'workshop');
  assert.equal(cut.value,game.hero.yaw);
  const camera=followCamera(w,{...door,y:door.y+1.05},cut.value,.016,7,false);
  assert.ok(camera.length>3.2&&camera.pitch<.48,JSON.stringify(camera));
  game.target=h.id;
  game.teleport(door);
  game.step(1/60,neutral());
  assert.equal(game.near?.id,h.id);
  assert.equal(game.objective().id,h.id);
  assert.ok(goalTitle(game,door).includes(h.name));
  assert.ok(actionClue(game,door).includes('F'));
  game.interact();assert.ok(game.signals.some(s=>s.type==='workshop'&&s.label===h.id));
  assert.deepEqual(game.save.lantern.draws,[]);
});

