import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AutoQuality,autoSelected} from '../src/autoQuality.ts';
import type {Quality} from '../src/settings.ts';

function feed(a:AutoQuality,q:Quality,fps:number,seconds:number,safe=true,goal=60){
  const shifts:Quality[]=[];
  for(let i=0;i<fps*seconds;i++){
    const change=a.sample(q,1000/fps,goal,safe);
    if(change){shifts.push(change);q=change;}
  }
  return shifts;
}
test('only touch journeys auto-select; explicit manual preferences and frame tests win',()=>{
  for(const q of ['high','medium','low'])assert.equal(autoSelected(q,true,false),false);
  assert.equal(autoSelected(null,true,false),true);
  assert.equal(autoSelected(null,true,true),false);
  assert.equal(autoSelected('auto',true,true),true);
  assert.equal(autoSelected('auto',false,false),false);
  assert.deepEqual(feed(new AutoQuality(false),'high',22,40),[]);
});
test('steady phone climbs one level per interval, never changes on a blocked screen',()=>{
  const a=new AutoQuality(true);
  assert.deepEqual(feed(a,'low',60,25,false),[]);
  assert.deepEqual(feed(a,'low',60,5),[]);
  assert.deepEqual(feed(a,'low',60,13),['medium','high']);
  assert.deepEqual(feed(a,'high',23,15,false),[]);
});
test('sustained pressure backs off. Brief spikes and 30 fps caps do not produce oscillation',()=>{
  const a=new AutoQuality(true);
  assert.deepEqual(feed(a,'high',30,15,true,30),[]);
  assert.deepEqual(feed(a,'high',30,4),[]);
  assert.deepEqual(feed(a,'high',30,2),['medium']);
  assert.deepEqual(feed(a,'medium',60,24),[]);
  assert.deepEqual(feed(a,'medium',60,9),['high']);
  assert.deepEqual(feed(a,'high',25,4),['medium']);
  assert.deepEqual(feed(a,'medium',60,50),[]);
  assert.deepEqual(feed(a,'medium',60,15),['high']);
  a.reset(false);
  assert.deepEqual(feed(a,'high',20,24),[]);
});
test('pauses and irregular long delays are excluded, stable slow scenes stop at low',()=>{
  const a=new AutoQuality(true);
  for(const ms of [0,NaN,Infinity,12000])assert.equal(a.sample('high',ms,60,true),undefined);
  assert.deepEqual(feed(a,'high',22,25),['medium','low']);
  const b=new AutoQuality(true);
  for(let i=0;i<1000;i++)assert.equal(b.sample('medium',i%65===0?140:16.66,60,true),undefined);
});
