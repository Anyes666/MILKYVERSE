import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drops} from '../../src/encounters/drops.ts';
import {still,type Chime,type Choice} from '../../src/encounters/objects.ts';
import {drops as actions} from '../object_examples/drops.ts';

const ids=['sunny','mio','milu'] as const;
function scene(id:typeof ids[number],keepsake:Choice=0,reduced=false){
  const sounds:Chime[]=[];
  const game=drops[id]({keepsake,reduced,play:event=>sounds.push(event)});
  let previous=still;
  function move(x:number,y:number,down:boolean,ticks=1){
    for(let i=0;i<ticks;i++){
      const f={x,y,down,press:down&&!previous.down,release:!down&&previous.down};
      game.step(f);previous=f;
      assert.ok(game.hint.length<=20);
      assert.ok(game.progress>=0&&game.progress<=1);
      assert.equal(game.ready,game.progress===1);
    }
  }
  function tap(x:number,y:number,wait=1){move(x,y,true);move(x,y,false,wait);}
  function replay(){for(const a of actions[id])move(a.x,a.y,a.down,a.ticks);}
  return {game,move,tap,replay,sounds};
}

for(const id of ids)test(id+' · 放置不会完成，手势能完成，跳过也能接两种收尾',()=>{
  for(const reduced of [false,true])for(const gift of [0,1,2] as const){
    for(const choice of [1,2] as const)for(const skip of [false,true]){
      const {game,move,replay}=scene(id,gift,reduced);
      move(300,180,false,604);
      assert.equal(game.progress,0);
      if(!skip){
        replay();
        assert.ok(game.ready);
        move(0,0,true,150);
        assert.ok(game.ready);
      }
      game.finish(choice);
      assert.ok(game.ready);
      move(591,391,true,180);
      assert.ok(game.ready);
    }
  }
});

test('晴铃 · 任意滴水相位都能以点按接雨，漏接后保留水位',()=>{
  for(let phase=0;phase<64;phase++){
    const {game,move,tap,sounds}=scene('sunny');
    move(250,150,false,phase);
    tap(181,169,250);
    assert.equal(game.progress,1/3);
    tap(425,199,80);tap(295,244,80);
    assert.ok(game.ready);
    assert.deepEqual(sounds,['tick','tap','water']);
  }
});

test('澪 · 可逐颗点开或一笔拂开，只扶空杯没有用',()=>{
  const {game,tap}=scene('mio');
  tap(205,270,40);
  assert.equal(game.progress,0);
  tap(430,145);tap(294,114);tap(160,142);
  assert.equal(game.progress,.75);
  tap(422,261,60);
  assert.equal(game.progress,.75);
  tap(222,294,28);
  assert.ok(game.ready);
  const sweep=scene('mio');
  sweep.move(109,117,true);
  sweep.move(466,135,true);
  assert.equal(sweep.game.progress,.75);
  sweep.move(212,250,true);
  sweep.move(212,250,false,26);
  assert.ok(sweep.game.ready);
});

test('米露 · 直射会惊动小糯，抬灯再照，越过一个踏石会停住',()=>{
  const {game,move,tap}=scene('milu');
  move(207,223,true,95);
  assert.match(game.hint,/抬/);
  assert.equal(game.progress,0);
  move(214,146,true,60);
  assert.equal(game.progress,1/3);
  move(444,141,true,160);
  assert.equal(game.progress,1/3);
  move(334,147,true,65);
  assert.equal(game.progress,2/3);
  move(334,147,false);
  tap(435,303,65);
  assert.ok(game.ready);
});
