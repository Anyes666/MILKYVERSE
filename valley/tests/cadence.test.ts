import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {duration,followThrough,inflection} from '../src/ferry/cadence.ts';
import {ReadingClock} from '../src/ferry/welcome.ts';
import type {StarId} from '../src/characters.ts';

const syllables=JSON.parse(readFileSync(new URL('../art/starfall/articulation.json',import.meta.url),'utf8'));
function at(id:StarId,word:string,which=0){
  const track:string=syllables[id+'-01'];
  const mark=track.split(' ').filter(span=>span.endsWith(':'+word))[which];
  assert.ok(mark,id+word);
  const [start,end]=mark.split(':').map(Number);
  return inflection(id,(start+end)/200);
}
test('初遇 · 声轨中称呼与动作各自有落点',()=>{
  assert.ok(at('shiori','wu').x>.24&&at('shiori','wu').blush>.14);
  assert.ok(Math.abs(at('shiori','huan').x)<.06);
  assert.ok(at('sunny','zuo').x*at('sunny','you').x<0);
  assert.ok(at('eve','zhong').yaw>.06&&at('verna','shen').yaw<-.07);
  const one=at('peach','liang'),two=at('peach','liang',1);
  assert.ok(one.measure>.9&&two.measure>.9&&one.lift*two.lift<0);
  assert.ok(at('aster','kou').y<-.12&&at('aster','huo').y>=0);
  assert.ok(at('mio','jie').smile>.7&&at('milu','na',1).warmth>.72);
  assert.ok(at('serenna','wo').y<-.09);
});

test('初遇 · 弱网等待、手动重听和中途静音仍在各自的节拍里',()=>{
  let sample:number|'waiting'|undefined='waiting';
  const clock=new ReadingClock('peach',()=>sample);
  for(let i=0;i<300;i++)assert.ok(clock.step(1/30));
  assert.equal(clock.seconds,0);
  sample=3.56/duration.peach;clock.step(.5);
  assert.equal(clock.action?.name,'Offer');
  assert.ok(clock.near);
  sample=0;clock.step(1/60);
  assert.equal(clock.action?.name,'Welcome');
  assert.equal(clock.near,false);
  sample=undefined;clock.step(6);
  assert.ok(clock.seconds<.18);
  for(let i=0;i<230;i++)clock.step(1/30);
  assert.ok(!clock.step(1/30));
});

test('初遇 · 姿势从中性起落，表情不拖到下一次见面',()=>{
  assert.equal(Object.keys(duration).length,9);
  for(const who of Object.keys(duration) as StarId[]){
    for(const t of [0,duration[who],duration[who]+1]){
      assert.ok(Object.values(inflection(who,t)).every(n=>Math.abs(n)<.001),who);
      assert.equal(followThrough(who,t),undefined);
    }
    for(let t=0;t<duration[who];t+=1/60){
      const v=inflection(who,t);
      assert.ok(Math.abs(v.x)<=.33&&Math.abs(v.y)<=.184);
      assert.ok(Math.max(Math.abs(v.pitch),Math.abs(v.roll),Math.abs(v.yaw))<.16);
      const next=followThrough(who,t);
      if(next)assert.ok(t>=2.55&&next.phase>=0&&next.phase<1);
    }
  }
});
