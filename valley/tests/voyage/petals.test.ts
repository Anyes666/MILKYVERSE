import test from 'node:test';
import {strict as assert} from 'node:assert';
import {makeLeg,stations} from '../../src/voyage/levels.ts';
import {create} from '../../src/voyage/trail/rules.ts';
import {dist} from '../../src/voyage/trail/map.ts';
import {glance,MissedPetals} from '../../src/voyage/trail/petals.ts';
import {pilot} from './trail.ts';

test('花笺　48 站 × 三种路线参数，直走时每一枚都能拾到或得到提示，坐标和计分不变',()=>{
  let glimpses=0,found=0;
  for(const {id} of stations)for(const choice of [0,1,2] as const){
    const leg=makeLeg(id,'trail',undefined,choice);
    const g=create(leg),original=create(leg),mem=new MissedPetals();
    const seen=new Set<number>();
    while(g.status==='playing'&&g.ticks<16000){
      const order=pilot(g);
      g.step(order);
      original.step(order);
      if(g.ticks%6!==0)continue;
      const banner=mem.update(g,!!g.letter);
      if(!banner)continue;
      const q=g.map.leaves[banner.i];
      assert.equal(banner.meters,Math.ceil(dist(g,q)));
      const rad=Math.atan2(q.x-g.x,q.z-g.z);
      assert.ok(Math.abs(rad-banner.angle)<=Math.PI/8+.0001);
      assert.ok(!g.delivery&&!g.stumble&&!g.leaves.has(banner.i));
      seen.add(banner.i);
    }
    assert.equal(g.status,'clear','第 '+id+' 站');
    assert.equal(new Set([...seen,...g.leaves]).size,3,id+' / '+choice);
    assert.deepEqual([g.ticks,g.x,g.z,g.leaves,g.meter()],[original.ticks,original.x,original.z,original.leaves,original.meter()]);
    glimpses+=seen.size;found+=g.leaves.size;
  }
  assert.ok(glimpses>0&&found>0);
});

test('花笺　向东的长坡也能识别折返，给栞、交接与避险让路，限时只看一次',()=>{
  const g=create(makeLeg(3,'trail')),mem=new MissedPetals();
  while(g.ticks<2754)g.step(pilot(g));
  assert.ok(g.z<g.map.leaves[1].z);
  assert.equal(mem.update(g,true),undefined);
  assert.equal(mem.update(g)?.i,1);
  const z=g.z;
  g.ticks+=glance-1;
  // Isolate the one-shot behaviour from drifting hazards.
  g.map.hazards.length=0;
  assert.equal(mem.update(g)?.i,1);
  g.ticks++;assert.equal(mem.update(g),undefined);
  assert.equal(mem.update(g),undefined);
  assert.equal(g.z,z);
  const seen=new MissedPetals();
  assert.equal(seen.update(g)?.i,1);
  g.leaves.add(1);
  assert.equal(seen.update(g),undefined);
});
