import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {Valley,distance,obstacleHeight} from '../src/world.ts';
import {shopAccess,streetPlots,streetSolids,streetStops} from '../src/street/addresses.ts';
import {addresses,type StoryPage} from '../src/street/book.ts';
import {Walk} from '../src/street/walk.ts';
import {Hand} from '../src/street/hand.ts';

test('明天街 · 十个门前站位都在岸上，路和店间通道不被石台挡住',()=>{
  const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
  const world=new Valley(data),stops=streetStops(world),solids=streetSolids(world),plots=streetPlots(world);
  function walkable(x:number,z:number){
    assert.ok(world.canTraverse(x,z));
    assert.ok(world.frontierWater(x,z)<world.ground(x,z));
    assert.ok(solids.every(p=>distance(p,{x,z})>=p.c+.45));
  }
  assert.equal(stops.length,10);
  for(const [i,s] of stops.entries()){
    assert.equal(s.id,'shop-'+i);assert.equal(s.y,world.ground(s.x,s.z));
    walkable(s.x,s.z);
    const plot=plots[i],base=solids.filter(p=>p.tag===s.id);
    assert.equal(plot.id,s.id);
    assert.ok(base.every(p=>Math.abs(p.y+obstacleHeight(p)-plot.y-4.2)<1e-7));
    for(let dx=-3.6;dx<=3.6;dx+=.25)for(let dz=-2.2;dz<=1.8;dz+=.25){
      assert.ok(base.some(p=>distance(p,{x:plot.x+dx,z:plot.z+dz})<=p.c+.4));
    }
    if(i>0)for(let z=-99;z<=-90;z+=.25)walkable((s.x+stops[i-1].x)/2,z);
  }
  for(let x=16;x<=121;x+=.25)for(const z of [-92,-90,-88])walkable(x,z);
});
test('明天街 · 待寄的回信不亮灯，九家分别接受两种试摆，保留已寄的选择',()=>{
  const book:StoryPage={pages:{}};
  for(const [i,a] of addresses.entries()){
    assert.equal(a.station,8+i*4);
    book.pages[a.station]={result:[],reply:0,pendingReply:1};
    assert.equal(shopAccess(book,i).open,false);
    assert.equal(shopAccess(book,9).missing?.station,a.station);
    const page=book.pages[a.station]={result:[],reply:i%2?2:1};
    const original=structuredClone(page),access=shopAccess(book,i);
    assert.ok(access.open);
    const w=new Walk(access.replies,['frog'],i);
    assert.ok(w.knock());assert.equal(w.phrase?.text,a.lines[2+page.reply]);
    const h=new Hand(a.id);
    assert.ok(w.exhibit(h));
    for(const side of [1,2] as const){
      h.move(side);
      for(let j=0;j<216;j++)w.step(1/60,false);
      assert.ok(h.finished);assert.equal(w.appearance(i,0).side,side);
    }
    w.leave();
    assert.equal(w.appearance(i,0).side,page.reply);
    assert.deepEqual(book.pages[a.station],original);
  }
  assert.equal(shopAccess(book,9).open,true);
  const w=new Walk(shopAccess(book,9).replies,['frog'],9);
  assert.ok(w.knock());assert.equal(w.mode,'window');
  w.next();w.next();w.step(1,false);
  assert.equal(w.door,1);assert.equal(w.phrase?.who,'小晚');
});
