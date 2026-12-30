import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {followCamera} from '../../src/followCamera.ts';
import {lensFloor} from '../../src/riverside.ts';
import {MemoryJournal} from '../../src/save.ts';
import {Adventure} from '../../src/simulation.ts';
import {findTrail} from '../../src/trail.ts';
import {distance,Valley,type Point,type WorldData} from '../../src/world.ts';
import {meetingSites} from '../../src/voyage/meetingSites.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../../game/assets/valley.json',import.meta.url),'utf8'));
const world=new Valley(data);
const journal=new MemoryJournal();
const game=new Adventure(world,structuredClone(journal.state),journal);
const width=6.4,depth=12.5; // Half extents of the walkable rectangle.

test('十二处双人场地互不重叠，修桥和开启裂岩前后均能从营地抵达',()=>{
  assert.equal(meetingSites.length,12);
  assert.equal(new Set(meetingSites.map(p=>p.name)).size,12);
  const camp=world.places.get('camp')!;
  for(const [i,site] of meetingSites.entries()){
    for(const other of meetingSites.slice(0,i)){
      assert.ok(distance(site,other)>2*Math.hypot(width,depth),site.name+' / '+other.name);
    }
    for(const bridge of [false,true])for(const rift of [false,true]){
      const path=findTrail(world,camp,site,{bridge,rift});
      assert.ok(path.length&&distance(path.at(-1)!,site)<.01,site.name+' '+JSON.stringify({bridge,rift}));
    }
  }
});

for(const site of meetingSites)test(site.name+' · 净空、地面、移动与跟随镜头',()=>{
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw);
  // Exact circle-to-rectangle clearance also covers tiny posts between samples.
  function gap(p:Point){
    const dx=p.x-site.x,dz=p.z-site.z;
    return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-width),Math.max(0,Math.abs(dx*s+dz*c)-depth));
  }
  for(const bucket of world.buckets.values())for(const p of bucket)assert.ok(gap(p)>p.c+.6,p.k);
  for(const p of data.platforms)assert.ok(gap(p)>p.r+.6,p.id);
  for(const p of game.places)assert.ok(gap(p)>(p.kind==='guide'?6:1.5),p.title);
  for(const p of data.enemies)assert.ok(gap(p)>(p.kind==='boss'?19:16),p.id);

  // Include all four edges. Check both feet's neighbourhood (24 cm from centre)
  // and compare actual movement with the requested position on each surface.
  for(let i=-16;i<=16;i++)for(let j=-25;j<=25;j++){
    const u=i*.4,v=j*.5,x=site.x+u*c+v*s,z=site.z+v*c-u*s,y=world.ground(x,z);
    const label=site.name+' ('+u+', '+v+')';
    assert.ok(Number.isFinite(y)&&!world.deep(x,z),label);
    assert.equal(lensFloor(world,x,z,y),y,label);
    const dx=world.ground(x+.24,z)-world.ground(x-.24,z);
    const dz=world.ground(x,z+.24)-world.ground(x,z-.24);
    assert.ok(Math.hypot(dx,dz)<.48*.25,label);
    for(const open of [false,true]){
      game.save.groveBridge=open;
      game.save.rift=open;
      game.teleport({x,z});
      game.move(0,0);
      assert.equal(game.hero.y,y,label);
      assert.equal(game.hero.x,x,label);
      assert.equal(game.hero.z,z,label);
    }
    for(const pitch of [.65,.76,.87]){
      // The longest arm sweeps the shorter 8–11 m views as well.
      const shot=followCamera(world,{x,y:y+1.05,z},site.yaw,pitch,11,false);
      assert.equal(shot.obstructed,false,label);
    }
  }
});
