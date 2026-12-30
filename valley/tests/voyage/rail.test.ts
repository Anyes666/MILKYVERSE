import test from 'node:test';
import assert from 'node:assert/strict';
import {introParty,rest,type Orders} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {length,slowKey} from '../../src/voyage/rail/chart.ts';
import {create,type Dispatch} from '../../src/voyage/rail/rules.ts';
import {pilot} from './rail.ts';

function drive(a:Dispatch,input:(a:Dispatch)=>Orders=pilot){
  while(a.status==='playing'&&a.ticks<3*a.leg.span){
    const old=a.cars.map(c=>c.at);
    const wave=a.index;
    a.step(input(a));
    if(a.index===wave){
      for(const c of a.cars){
        assert.ok(c.at>=0&&c.at<=length&&Math.abs(c.at-old[c.side])<=c.speed);
        if(c.docked)assert.ok(c.aboard&&c.spur!+c.exit===a.run.berth);
      }
    }
    a.sounds.length=0;
  }
  assert.equal(a.status,'clear',JSON.stringify([a.leg.station,a.probe()]));
  assert.equal(a.meter().progress,1);
  assert.ok(a.ticks>=a.leg.span);
  const ticks=a.ticks;
  a.step({ ...rest(),press:true });
  assert.equal(a.ticks,ticks);
}
test('调度 · 48 站三种行李均可准点，两车完成后才能发下一班',()=>{
  const charts=new Set();
  for(let station=1;station<=48;station++){
    for(const choice of [0,1,2] as const){
      const a=create(makeLeg(station,'rail',introParty,choice));
      if(!choice)charts.add(a.runs.map(r=>[r.west,r.east,r.berth,+r.bridge[0],+r.bridge[1],r.link].join('')).join('/'));
      for(const r of a.runs){
        assert.ok([0,1].includes(r.berth-(r.west^Number(r.bridge[0]))));
        assert.ok([0,1].includes(r.berth-(r.east^Number(r.bridge[1]))));
      }
      const actions=a.runs.map(()=>[0,0]);
      drive(a,a=>{
        const input=pilot(a);
        if(input.tap)actions[a.index][input.tap.u<.24||input.tap.u>.76?0:1]++;
        return input;
      });
      assert.equal(a.ticks,a.runs.length*480);
      assert.equal(a.meter().stars,3);
      assert.equal(a.perfect,a.runs.length);
      assert.ok(actions.every(([pick,drop])=>pick>=1&&drop>=1),JSON.stringify({station,choice,actions}));
    }
  }
  assert.equal(charts.size,48);
});
test('调度 · 无操作和长按方向、所有动作均无法自动值完班',()=>{
  for(let i=1;i<=48;i++)for(const o of [rest(),{...rest(),x:-1,z:1,act:true,skill:true,dash:true}]){
    const a=create(makeLeg(i,'rail'));
    for(let t=0;t<2*a.leg.span;t++)a.step(o);
    assert.equal(a.status,'playing');
    assert.ok(a.index<2);
  }
});
test('调度 · 键盘交接和满阶专长均遵守限速',()=>{
  for(let station=1;station<=48;station++){
    const a=create(makeLeg(station,'rail',introParty.map(r=>({...r,rank:20}))));
    drive(a,a=>{
      const o=pilot(a);
      return {...rest(),x:o.tap?o.tap.u<.5?-1:1:0,slot:(a.index+a.leg.station)%4};
    });
    assert.equal(a.meter().stars,3);
    assert.equal(a.ticks,a.runs.length*480);
  }
});
test('调度 · 漏接乘客及错停可原路救援，慢行解联不跳过路程',()=>{
  for(const delay of [150,390]){
    const a=create(makeLeg(32,'rail'));
    for(let t=0;t<delay;t++)a.step(delay===390&&t<210?pilot(a):rest());
    while(!a.misses&&a.ticks<960)a.step(rest());
    assert.ok(a.misses);
    a.step({...rest(),tap:slowKey});
    assert.ok(a.slow);
    drive(a);
    assert.ok(a.meter().stars<3&&a.ticks>a.runs.length*480);
  }
});
test('调度 · 共享道岔有机械联动，解联和列车通过均会释放另一侧',()=>{
  const a=create(makeLeg(13,'rail'));
  assert.equal(a.run.link,1);
  const right=a.cars[1].first;
  a.step({...rest(),x:-1});
  assert.notEqual(a.cars[1].first,right);
  a.step({...rest(),cast:true});
  a.step({...rest(),x:-1});
  assert.notEqual(a.cars[1].first,right);
  assert.equal(a.slow,149);
  drive(a);
  const b=create(makeLeg(13,'rail'));
  while(b.ticks<120)b.step(pilot(b));
  const express=b.cars[b.run.express],direction=express.first;
  assert.notEqual(express.branch,null);
  b.step({...rest(),x:express.side?-1:1});
  assert.equal(express.first,direction);
  assert.equal(express.branch,direction);
  drive(b);
});
