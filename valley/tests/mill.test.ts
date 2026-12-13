import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {Valley,distance,type Point,type WorldData} from '../src/world.ts';
import {MemoryJournal,applyChange,initial,type Change,type Progress} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {millPad,millSide,millSides,type MillSide} from '../src/mill.ts';
import {flow,outlets} from '../src/supper.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')) as WorldData;
const world=new Valley(data);
const bowls=outlets.map((_,i)=>world.places.get('spout'+i)!);

function apply(s:Progress,c:Change){
  const o=applyChange(s,c);
  assert.ok(o.ok,JSON.stringify(c));
  return o.state;
}

function start(at:Point,character:'mouse'|'frog'='mouse',progress=initial()){
  const journal=new MemoryJournal();
  journal.state={...progress,checkpoint:at,opened:['chest0'],
    party:normalizeParty({unlocked:['frog','mouse'],order:['frog','mouse'],active:character})};
  return {game:new Adventure(world,journal.state,journal),journal};
}

async function act(game:Adventure,key?:Key){
  const control=neutral();
  if(key)control.press.add(key);
  game.step(1/60,control);
  if(game.pending.size)await game.settle();
}

test('引水踏板与真实地面、下游走向和交互范围一致',()=>{
  const mill=world.data.village.find(p=>p.tag==='mill')!;
  const wheel={x:mill.x+1.45,z:mill.z-2.05};
  for(const [i,bowl] of bowls.entries()){
    assert.equal(millSide(bowl,bowl),undefined);
    assert.equal(millSide(bowl,{x:bowl.x+1.5,z:bowl.z+1.5}),undefined);
    const next=bowls[i+1]??wheel,d=distance(bowl,next);
    const x=(next.x-bowl.x)/d,z=(next.z-bowl.z)/d;
    const expected=millSides[outlets[i]];
    assert.ok(x*expected.x+z*expected.z>.99,'铜槽在该碗正确的出水方向');
    for(const side of [0,1,2,3] as const){
      const pad=millPad(bowl,side);
      assert.equal(millSide(bowl,pad),side);
      assert.equal(world.deep(pad.x,pad.z),false);
      assert.ok(Math.abs(world.ground(pad.x,pad.z)-bowl.y)<.42);
      assert.ok(world.nearby(pad.x,pad.z).every(o=>distance(o,pad)>o.c+.38),'可站在踏板上');
    }
  }
});

test('站在不同侧互动会朝自己扳动，同一侧连按不改变方向',async()=>{
  const {game,journal}=start(millPad(bowls[0],3));
  await act(game);
  assert.equal(game.character,'mouse');
  assert.match(game.context(bowls[0]),/朝西/);
  await act(game,'use');
  assert.deepEqual(game.save.supper.spouts,[3,3,1]);
  await act(game,'use');await act(game,'use');
  assert.equal(flow(game.save.supper),0);
  assert.deepEqual((await journal.read()).supper.spouts,[3,3,1]);
  game.teleport(millPad(bowls[0],1));
  await act(game,'use');
  assert.equal(flow(game.save.supper),1);
  game.teleport(millPad(bowls[1],0));
  await act(game,'use');
  assert.equal(flow(game.save.supper),2);
  game.teleport(millPad(bowls[2],3));
  await act(game,'use');
  assert.equal(flow(game.save.supper),3);
  game.teleport(millPad(bowls[2],0));
  await act(game,'use');
  assert.deepEqual((await journal.read()).supper.spouts,outlets);
});

test('允许先布置下游，奶蛙的实际战技只接上当前来水的一只',async()=>{
  let saved=apply(initial(),{type:'orient',index:2,side:3});
  assert.equal(flow(saved.supper),0);
  assert.equal(applyChange(saved,{type:'orient',index:2,water:true}).ok,false);
  assert.equal(applyChange(saved,{type:'orient',index:0,side:4 as MillSide}).ok,false);
  const miss=start(millPad(bowls[1],2),'frog',saved);
  await act(miss.game,'wave');
  assert.equal(flow(miss.game.save.supper),0);
  const {game,journal}=start(millPad(bowls[0],2),'frog',saved);
  await act(game,'wave');
  assert.equal(flow(game.save.supper),1);
  saved=await journal.read();
  const after=start(millPad(bowls[1],2),'frog',{...saved,party:initial().party});
  await act(after.game,'wave');
  assert.equal(flow(after.game.save.supper),3);
});
