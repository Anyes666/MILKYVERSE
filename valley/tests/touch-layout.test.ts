import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultTouchLayout,dragFraction,readTouchLayout} from '../src/touchLayout.ts';

test('键位独立读取，损坏或旧格式的设置使用默认值',()=>{
  const moved={...defaultTouchLayout,move:{x:.27,y:.65}};
  assert.deepEqual(readTouchLayout(JSON.stringify({version:1,positions:moved})),moved);
  assert.deepEqual(readTouchLayout('{'),defaultTouchLayout);
  assert.deepEqual(readTouchLayout('{"version":2}'),defaultTouchLayout);
  const partial=readTouchLayout(JSON.stringify({version:1,positions:{attack:{x:4,y:-1},jump:{x:'0',y:.5}}}));
  assert.deepEqual(partial.attack,{x:1,y:0});
  assert.deepEqual(partial.jump,defaultTouchLayout.jump);
  assert.deepEqual(readTouchLayout(null),defaultTouchLayout);
});

test('拖拽保留按下的位置，四边完整可点，换屏后按可用距离重新定位',()=>{
  const key=77, inset=10, offset=21;
  const normal=dragFraction(inset+offset+123,offset,inset,487,key);
  assert.equal(normal,.3);
  for(const width of [487,810,1024]){
    const left=inset+normal*(width-key);
    assert.ok(Math.abs(dragFraction(left+offset,offset,inset,width,key)-normal)<1e-10);
    assert.equal(dragFraction(-1000,offset,inset,width,key),0);
    assert.equal(dragFraction(9999,offset,inset,width,key),1);
  }
  assert.equal(dragFraction(10,0,0,44,44),.5);
});
