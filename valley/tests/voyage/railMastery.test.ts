import test from 'node:test';
import assert from 'node:assert/strict';
import {rest} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {readVoyage} from '../../src/voyage/book.ts';
import {create,helpKey,inner,locked} from '../../src/voyage/rail/rules.ts';
import {platform} from '../../src/voyage/rail/chart.ts';
import {pilot} from './rail.ts';

const save=readVoyage({});
const party=save.team.map(id=>({id,...save.training[id]}));
const legs=Array.from({length:48},(_,i)=>(i?[1,2] as const:[0] as const)
  .map(choice=>makeLeg(i+1,'rail',party,choice))).flat();

test('调度 · 95 种行李按图扳岔全程准点，第二章起提示只报任务，不随扳岔泄露对错',()=>{
  assert.equal(legs.length,95);
  for(const leg of legs){
    const a=create(leg);
    while(a.status==='playing'&&a.ticks<a.runs.length*480){
      const input=pilot(a),car=a.urgent,hint=a.hint();
      assert.ok(hint.length<=23,hint);
      const manual=leg.chapter>1&&!locked(car);
      if(manual){
        const job=inner(car)?platform[a.run.berth]+'站台':car.side===a.run.human?a.run.person:a.run.memory;
        assert.ok(hint.includes(job),hint);
        assert.doesNotMatch(hint,/扳岔|换轨|已接通|向上|向下|（[AD]）/);
      }
      a.step(input);
      if(manual&&input.tap)assert.equal(a.hint(),hint);
      for(let t=1;t<12;t++)a.step(rest());
    }
    assert.equal(a.meter().stars,3);
    assert.equal(a.misses,0);
    assert.equal(a.ticks,a.runs.length*480);
  }
});

test('调度 · 95 种行李只跟报键均有补救路，问路不代扳，首章外均不能凭报键拿三星',()=>{
  for(const leg of legs)for(const help of [false,true])for(const period of [48,60]){
    const a=create(leg);
    if(help){
      a.step(period===48?{...rest(),evade:true}:{...rest(),tap:helpKey});
      assert.equal(a.changes,0);
      assert.equal(a.assisted,leg.chapter>1);
    }
    while(a.status==='playing'&&a.ticks<4*leg.span){
      const order=rest();
      if(a.ticks%period===0){
        const key=a.hint().match(/扳岔（([AD])）/)?.[1];
        if(key){
          if(period===48)order.press=true;
          else order.x=key==='A'?-1:1;
        }
      }
      a.step(order);
    }
    assert.equal(a.status,'clear');
    if(help||leg.chapter===1)assert.equal(a.misses,0);
    else assert.ok(a.misses>0);
    assert.equal(a.meter().stars,leg.chapter===1?3:help?2:1);
  }
});

test('调度 · 错停先补救本班，澪上场缓行解联仍可自主三星',()=>{
  const leg=makeLeg(13,'rail',[{id:'mio',style:'haven',rank:0},...party.slice(1)]);
  const late=create(leg);
  while(late.ticks<384)late.step(late.ticks<330?pilot(late):rest());
  assert.ok(late.overshot);
  assert.match(late.hint(),/折返/);
  while(!late.misses&&late.ticks<480)late.step(rest());
  assert.match(late.hint(),/扳岔（[AD]）/);
  const a=create(leg);
  assert.ok(a.linked);
  a.step({...rest(),cast:true});
  assert.equal(a.slow,186);
  assert.equal(a.linked,false);
  while(a.status==='playing'&&a.ticks<2*leg.span)a.step(pilot(a));
  assert.equal(a.meter().stars,3);
  assert.equal(a.assisted,false);
});
