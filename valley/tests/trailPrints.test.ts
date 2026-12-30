import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PrintClock} from '../src/trailPrints.ts';
import {partyOrder} from '../src/characters.ts';

test('十二位旅人有序着地，变更绘制频率不改变雪地印记',()=>{
  for(const id of partyOrder) for(const hz of [19,30,60,90,144]){
    const c=new PrintClock(),list:number[]=[];
    for(let i=0;i<=hz*5;i++){
      const phase=(.17+2.4*i/hz)%1,x=4.71*i/hz;
      const foot=c.mark(id,phase,x,0,true);
      if(foot>=0)list.push(foot);
      assert.equal(c.mark(id,phase,x,0,true),-1);
    }
    assert.deepEqual(list,Array.from({length:24},(_,i)=>i%2));
  }
});
test('静止、过场、换人或传送不补脚印，低帧可越过取样点',()=>{
  const c=new PrintClock();
  assert.equal(c.mark('luna',.17,0,0,true),-1);
  assert.equal(c.mark('luna',.55,.32,.1,true),0);
  assert.equal(c.mark('luna',.79,.32,.1,true),-1);
  assert.equal(c.mark('luna',.132,8,55,true),-1);
  assert.equal(c.mark('ember',.28,8,55.5,true),-1);
  assert.equal(c.mark('ember',.56,8,56,false),-1);
  assert.equal(c.mark('ember',.81,8,56.5,true),-1);
  assert.equal(c.mark('ember',.19,8,57,true),-1);
  assert.equal(c.mark('ember',.26,8,57.24,true),0);
});