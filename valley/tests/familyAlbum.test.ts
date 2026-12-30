import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Valley,solidAt,distance} from '../src/world.ts';
import {lanternOrder} from '../src/characters.ts';
import {portraitSpot} from '../src/portraitSpot.ts';
import type {PhotoWorld} from '../src/albumCards.ts';
const hook=registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
}});
const {checkWish,wishes,wishFor,frameWish}=await import('../src/familyAlbum.ts');
hook.deregister();
const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const desktop={left:96,top:59,width:1692,height:956,canvasWidth:1920,canvasHeight:1080};
const phone={left:27,top:50,width:545,height:205,canvasWidth:680,canvasHeight:308};
const load=(site?:string,clock=28)=>{
  const h=world.places.get(site??'snow')!;
  return {sim:{hero:{x:h.x,y:h.y,z:h.z},save:{groveBridge:true},world,cart:{active:false},
    party:{state:{unlocked:['frog']}}},view:{clock,whale:{orbit:{active:false,height:.811,distance:36}}},showPlayer:false} as unknown as PhotoWorld;
};

test('八份心愿与星位一一对应，六个取景地点可站立，镜头不跨区传送',()=>{
  const snapshot=JSON.stringify(world.data);
  assert.deepEqual(wishes.map(w=>w.owner),[...lanternOrder]);
  assert.equal(new Set(wishes.map(w=>w.title)).size,8);
  assert.equal(wishes.filter(w=>w.site).length,6);
  assert.equal(wishFor('snow'),undefined);
  for(const w of wishes){
    assert.equal(wishFor('wish-'+w.owner),w);
    if(!w.site)continue;
    for(const clock of [0,31,67,91,118])for(const box of [desktop,phone]){
      const g=load(w.site,clock),h=g.sim.hero;
      assert.ok(!world.deep(h.x,h.z));
      assert.ok(world.nearby(h.x,h.z).every(p=>!solidAt(p,h.y)||distance(p,h)>=p.c+.35));
      const cam=frameWish(w,g,box);
      assert.ok(cam&&cam.lens>.31&&cam.lens<=1.59,w.site);
      assert.ok([cam.tilt,cam.yaw,cam.eye.x,cam.eye.y,cam.eye.z].every(Number.isFinite));
      assert.ok(distance(cam.eye,h)<=12.001);
      g.sim.cart.active=true;assert.equal(frameWish(w,g,box),undefined);
      assert.equal(frameWish(w,load(),box),undefined);
      assert.equal(checkWish(w,g,box,true).ready,false);
    }
  }
  assert.equal(JSON.stringify(world.data),snapshot);
});

test('未入队的月眠也可以收到星图，鲸背照片需同时满足高度和距离',()=>{
  const game=load(),orbit=game.view.whale.orbit;
  const chart=wishFor('wish-luna')!,whale=wishFor('wish-gale')!;
  assert.equal(frameWish(chart,game,desktop),undefined);
  assert.equal(checkWish(chart,game,phone,false,'luna').ready,false);
  for(const id of lanternOrder)assert.equal(checkWish(chart,game,phone,true,id).ready,id==='luna');
  assert.equal(checkWish(whale,game,desktop,false).ready,false);
  orbit.active=true;
  for(const height of [.579,.58,.581,.88])for(const dist of [29.9,30,37]){
    orbit.height=height;orbit.distance=dist;
    assert.equal(checkWish(whale,game,desktop,false).ready,height>.58&&dist>=30);
  }
  assert.deepEqual(game.sim.party.state.unlocked,['frog']);
});

test('家人留影先避开水面、墙和路人，挤不下时不会改动主角',()=>{
  for(const id of ['snow','mother','bakery','stargazer','windmill','kiln']){
    const h=load(id).sim.hero,initial={...h};
    for(const angle of [0,1,2,Math.PI]){
      const p=portraitSpot(world,h,angle,true);
      assert.ok(p,id);assert.ok(distance(h,p)>1.92&&distance(h,p)<2.35);
      assert.ok(!world.deep(p.x,p.z));
      assert.ok(world.nearby(p.x,p.z).every(o=>!solidAt(o,p.y)||distance(p,o)>o.c+.6239));
      assert.equal(p.y,world.floor(p.x,p.z,h.y+.12,true));
      const next=portraitSpot(world,h,angle,true,[p]);
      if(next)assert.ok(distance(p,next)>1.45);
    }
    const crowd=Array.from({length:18},(_,i)=>({x:h.x+Math.sin(i*Math.PI/9)*2.1,z:h.z+Math.cos(i*Math.PI/9)*2.1}));
    assert.equal(portraitSpot(world,h,0,true,crowd),undefined);
    assert.deepEqual(initial,h);
  }
});
