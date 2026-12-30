import assert from 'node:assert/strict';
import test from 'node:test';
import {seams} from '../../src/encounters/seams.ts';
import {seams as examples} from '../object_examples/seams.ts';
import {still,type Choice,type Chime,type Example,type ObjectPlay} from '../../src/encounters/objects.ts';

type Id=keyof typeof seams;
function scene(id:Id,reduced=false,keepsake:Choice=0){
  const sounds:Chime[]=[];
  const game=seams[id]({reduced,keepsake,play:s=>sounds.push(s)});
  return {game,sounds};
}

function idle(game:ObjectPlay,ticks:number){
  for(let i=0;i<ticks;i++)game.step(still);
}
function replay(game:ObjectPlay,path:Example,inbetween=0){
  let previous=still;
  for(const {x,y,down,ticks} of path){
    if(previous.down&&down){
      for(let i=1;i<=inbetween;i++){
        const t=i/(inbetween+1);
        game.step({x:previous.x+(x-previous.x)*t,y:previous.y+(y-previous.y)*t,down,press:false,release:false});
      }
    }
    for(let i=0;i<ticks;i++){
      previous={x,y,down,press:down&&!previous.down,release:!down&&previous.down};
      game.step(previous);
      assert.ok(game.progress>=0&&game.progress<=1);
      assert.ok(game.hint.length<=20);
    }
  }
}
function tap(game:ObjectPlay,x:number,y:number){
  replay(game,[{x,y,down:true,ticks:1},{x,y,down:false,ticks:1}]);
}
for(const id of Object.keys(seams) as Id[]){
  test(id+' 只看不解开，示例能直接回放也能连续拖动，完成一次后锁定',()=>{
    for(const reduced of [false,true])for(const keepsake of [0,1,2] as const)for(const steps of [0,16]){
      const {game,sounds}=scene(id,reduced,keepsake);
      assert.equal(game.id,id);
      idle(game,1200);
      assert.equal(game.progress,0);
      assert.ok(!game.ready);
      assert.deepEqual(sounds,[]);
      replay(game,examples[id],steps);
      assert.ok(game.ready);
      tap(game,510,338);
      idle(game,100);
      assert.equal(game.progress,1);
      assert.ok(game.ready);
      assert.equal(sounds.filter(e=>e==='clear').length,1);
    }
  });
  test(id+' 直接回答不会播放通关提示音',()=>{
    for(const choice of [1,2] as const){
      const {game,sounds}=scene(id);
      game.finish(choice);idle(game,200);tap(game,300,210);
      assert.deepEqual(sounds,[]);
      assert.equal(game.progress,1);
    }
  });
}
test('紫影会跟随移动，提前拉开晚光就要重新等候',()=>{
  const {game}=scene('verna');
  tap(game,315,359);idle(game,16);
  assert.ok(game.progress>0&&!game.ready);
  tap(game,464,350);idle(game,120);
  assert.ok(!game.ready);
  tap(game,282,353);idle(game,80);
  assert.ok(game.ready);
});
test('木扣可逐个点按，跳扣、重复点同一个、漏掉最后一个都不收针',()=>{
  const {game}=scene('peach');
  tap(game,352,147);tap(game,198,200);
  assert.equal(game.progress,0);
  tap(game,209,90);tap(game,198,103);tap(game,198,200);
  assert.equal(game.progress,.25);
  tap(game,354,135);tap(game,195,219);idle(game,500);
  assert.equal(game.progress,.75);
  tap(game,364,254);assert.ok(game.ready);
});
test('观察镜可以先看任意一路，观察一处不会解开，水涨后才结束',()=>{
  for(const reverse of [true,false]){
    const {game,sounds}=scene('aster');
    const points=[[336,121],[192,260]] as const;
    const [p,r]=reverse?[points[1],points[0]]:points;
    tap(game,p[0]-16,p[1]+21);idle(game,200);
    assert.equal(game.progress,.5);assert.ok(!game.ready);
    tap(game,r[0]+24,r[1]+3);
    if(!reverse)assert.ok(!game.ready);
    idle(game,42);assert.ok(game.ready);
    assert.deepEqual(sounds,reverse?['water','tick','clear']:['tick','water','clear']);
  }
});
