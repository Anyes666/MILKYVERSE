import test from 'node:test';
import assert from 'node:assert/strict';
import {introParty,rest} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {ferryX,forkX,islandY,pointsX,slowKey,trackY,type Bit} from '../../src/voyage/rail/chart.ts';
import {create,locked,type Dispatch} from '../../src/voyage/rail/rules.ts';
import {pilot} from './rail.ts';

const tap=(side:Bit)=>({...rest(),tap:{u:ferryX(side,forkX),v:islandY[1]}});
function drive(a:Dispatch,until:number){
  while(a.status==='playing'&&a.ticks<until)a.step(pilot(a));
}

test('调度 · 预扳只改下一班外岔，扳错可撤回，交接前最后一步仍有效',()=>{
  const leg=makeLeg(1,'rail'),a=create(leg),idle=create(leg);
  drive(a,384);
  assert.ok(a.next);
  assert.equal(a.prepared,false);
  const [left,right]=a.next.cars;
  const second=[left.second,right.second];
  a.sounds.length=0;
  a.step(tap(1));
  assert.ok(a.prepared&&a.sounds.includes('pick'));
  a.step(tap(0));
  assert.equal(a.prepared,false);
  const changes=a.changes;
  for(const c of a.next.cars){
    a.step({...rest(),tap:{u:ferryX(c.side,pointsX),v:trackY[c.exit]}});
  }
  assert.equal(a.changes,changes);
  assert.deepEqual([left.second,right.second],second);
  drive(a,479);drive(idle,479);
  assert.deepEqual(a.cars,idle.cars);
  assert.equal(a.meter().score,idle.meter().score);
  assert.equal(a.meter().progress,idle.meter().progress);
  const held={...rest(),x:-1};
  a.step(held);
  assert.equal(a.index,1);
  assert.equal(a.next,undefined);
  assert.ok(a.cars.every(c=>c.at===0&&c.first===c.lane&&!c.aboard));
  for(let i=0;i<50;i++)a.step(held);
  assert.equal(a.changes,changes+1);
  drive(a,a.runs.length*480);
  assert.equal(a.meter().stars,3);
});

test('调度 · 预扳遵守下一班外岔联动，快车可先对准，澪能缓行解联',()=>{
  const leg=makeLeg(32,'rail',[{id:'mio',style:'haven',rank:0},...introParty.slice(1)]);
  for(const brake of [true,false]){
    const a=create(leg);
    drive(a,400);
    assert.ok(a.next);
    assert.equal(a.run.link,2);
    assert.equal(a.next.run.link,1);
    assert.ok(a.linked);
    a.step({...rest(),press:true});
    assert.deepEqual(a.next.cars.map(c=>c.first),[1,0]);
    assert.ok(!a.prepared&&a.expressReady);
    assert.match(a.hint(),/过岔后再扳慢车/);
    if(brake){
      a.step({...rest(),tap:slowKey});
      assert.equal(a.slow,186);
      assert.equal(a.linked,false);
      a.step(tap(0));
      assert.ok(a.prepared);
    }
    drive(a,2*a.leg.span);
    assert.equal(a.meter().stars,3);
    assert.equal(a.ticks>a.runs.length*480,brake);
  }
});

test('调度 · 误扳带到下一班仍能按普通时机补救，不扣本班乘客或准点评价',()=>{
  const a=create(makeLeg(1,'rail'));
  drive(a,479);
  const current=a.cars;
  a.step(tap(0));
  assert.ok(current.every(c=>c.aboard&&c.docked));
  assert.equal(a.perfect,1);
  assert.ok(a.cars.every(c=>c.first!==c.lane));
  drive(a,a.runs.length*480);
  assert.equal(a.meter().stars,3);
  assert.equal(a.perfect,a.runs.length);
});

test('调度 · 本班错停、折返和末班均不接受预扳',()=>{
  const a=create(makeLeg(13,'rail'));
  drive(a,330);
  while(a.ticks<384)a.step(rest());
  assert.ok(a.cars.every(locked)&&a.overshot);
  const changes=a.changes;
  while(!a.misses&&a.ticks<480){
    assert.equal(a.next,undefined);
    a.step(tap(1));
  }
  assert.ok(a.cars.some(c=>c.back));
  assert.equal(a.changes,changes);
  while(a.cars.some(c=>c.back)&&a.ticks<960){
    assert.equal(a.next,undefined);
    a.step(pilot(a));
  }
  drive(a,2*a.leg.span);
  assert.equal(a.status,'clear');
  const end=create(makeLeg(48,'rail'));
  drive(end,end.runs.length*480-96);
  const old=end.changes;
  for(let i=0;i<96;i++){
    assert.equal(end.next,undefined);
    assert.match(end.hint(),/末班/);
    end.step(tap(i%2?1:0));
  }
  assert.equal(end.changes,old);
  assert.equal(end.meter().stars,3);
});

test('调度 · 48 站三种行李每班有 96 步可预扳，5 Hz 提前扳岔不改变时长或评级',()=>{
  for(let station=1;station<=48;station++)for(const choice of [0,1,2] as const){
    const a=create(makeLeg(station,'rail',introParty,choice));
    let ahead=0;
    while(a.status==='playing'&&a.ticks<a.runs.length*480){
      const next=a.next,frame=a.ticks%480;
      assert.equal(!!next,frame>=384&&a.index+1<a.runs.length);
      let order=rest();
      if(next){
        if(frame===384){
          assert.equal(next.run,a.runs[a.index+1]);
          assert.ok(a.cars.every(c=>locked(c)&&c.aboard&&!c.back));
          for(const car of next.cars){
            assert.equal(car.first,a.cars[car.side].first);
            assert.equal(car.lane,car.side?next.run.east:next.run.west);
          }
        }
        if(frame%12===0){
          const turn=next.cars.find(c=>c.lane!==c.first&&(next.run.link!==1||c.side===next.run.express));
          if(turn){order=tap(turn.side);ahead++}
        }
      }else if(frame%12===0)order=pilot(a);
      a.step(order);
      if(next&&frame===479){
        assert.equal(a.run,next.run);
        assert.ok(a.cars.every(c=>c.at===0&&c.branch===null&&c.spur===null));
        assert.ok(a.cars.every(c=>c.first===c.lane||a.run.link===1&&c.side!==a.run.express));
      }
    }
    assert.ok(ahead>0);
    assert.equal(a.ticks,a.runs.length*480);
    assert.equal(a.perfect,a.runs.length);
    assert.equal(a.meter().stars,3);
  }
});
