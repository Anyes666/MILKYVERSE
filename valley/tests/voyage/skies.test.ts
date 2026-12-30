import {test} from 'node:test';
import assert from 'node:assert/strict';
import {skies} from '../../src/encounters/skies.ts';
import {skies as examples} from '../object_examples/skies.ts';
import type {Choice,Chime,Example} from '../../src/encounters/objects.ts';

function stage(id:keyof typeof skies,keepsake:Choice=0,reduced=false){
  const sounds:Chime[]=[];
  const prop=skies[id]({keepsake,reduced,play:e=>sounds.push(e)});
  let down=false;
  function go(x:number,y:number,next:boolean,ticks=1){
    for(let i=0;i<ticks;i++){
      prop.step({x,y,down:next,press:!down&&next,release:down&&!next});
      down=next;
      assert.ok(prop.progress>=0&&prop.progress<=1);
      assert.ok(prop.hint.length>0&&prop.hint.length<=20);
    }
  }
  function tap(x:number,y:number){go(x,y,true);go(x,y,false);}
  function run(moves:Example){for(const m of moves)go(m.x,m.y,m.down,m.ticks);}
  return {prop,go,tap,run,sounds};
}

for(const id of ['eve','shiori','serenna'] as const){
  test(id+' · 无输入不推进，六种礼物与动态组合均可按示例完成，两种回答锁定',()=>{
    for(const gift of [0,1,2] as const)for(const reduced of [false,true])for(const answer of [1,2] as const){
      const {prop,go,tap,run,sounds}=stage(id,gift,reduced);
      assert.equal(prop.id,id);
      go(300,210,false,1200);tap(12,12);
      assert.equal(prop.progress,0);assert.equal(prop.ready,false);
      assert.deepEqual(sounds,[]);
      run(examples[id]);
      assert.equal(prop.ready,true);assert.equal(prop.progress,1);
      assert.equal(sounds.filter(x=>x==='clear').length,1);
      prop.finish(answer);
      const n=sounds.length;
      tap(300,210);go(300,210,false,360);prop.finish(answer);
      assert.equal(sounds.length,n);assert.equal(prop.ready,true);
    }
  });
  test(id+' · 可直接回答，后续触摸不会再触发解谜',()=>{
    for(const answer of [1,2] as const){
      const {prop,run,sounds}=stage(id);
      prop.finish(answer);const n=sounds.length;
      run(examples[id]);assert.equal(sounds.length,n);
      assert.equal(prop.ready,true);assert.equal(prop.progress,1);
    }
  });
}

test('星盘 · 空转不记数，同一颗星只记一次，能反向转回另一颗',()=>{
  const {prop,tap,go}=stage('eve');
  tap(300,217);tap(300,350);
  assert.equal(prop.progress,0);
  tap(415,162);tap(410,137);
  assert.equal(prop.progress,.5);
  go(399,154,true);go(300,103,true,15);go(208,150,true,15);
  assert.equal(prop.ready,false);go(206,150,false);
  assert.equal(prop.ready,true);
});

test('退件条 · 要先转到斜光，再从下往上翻，未翻过半会回落',()=>{
  const {prop,go}=stage('shiori');
  go(330,210,true);go(360,210,false);
  assert.equal(prop.progress,0);
  go(145,167,true);go(264,167,true,10);go(264,167,false,28);
  assert.equal(prop.progress,.5);
  go(300,215,true);go(300,350,false);
  go(300,240,true);go(300,190,false);
  assert.equal(prop.progress,.5);
  go(305,241,true);go(305,120,true,24);go(305,120,false);
  assert.equal(prop.ready,true);
});

test('风铃 · 只听到铃声时过早松开可重来，羽纹出现后需主动松手',()=>{
  const {prop,go,sounds}=stage('serenna');
  go(300,155,true,30);go(300,155,false,200);
  assert.equal(prop.progress,0);assert.deepEqual(sounds,['light','tick']);
  go(310,160,true,59);assert.equal(sounds.at(-1),'light');
  go(310,160,true);assert.equal(sounds.at(-1),'wings');
  go(300,150,true,480);assert.equal(prop.ready,false);
  go(300,150,false);assert.equal(prop.ready,true);assert.equal(sounds.at(-1),'clear');
});

test('风铃 · 短点后保留护持，等多久都要再点一次',()=>{
  const {prop,go,tap}=stage('serenna',1,true);
  tap(315,185);tap(320,188);
  go(0,0,false,3600);tap(30,25);
  assert.equal(prop.ready,false);assert.match(prop.hint,/再点/);
  tap(310,180);assert.equal(prop.ready,true);
});
