import test from 'node:test';
import assert from 'node:assert/strict';
import {introParty,rest,type Orders} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {bank,center,maxStep,shoalRadius} from '../../src/voyage/tide/course.ts';
import {create,type Ferry} from '../../src/voyage/tide/rules.ts';
import {pilot} from './tide.ts';

function run(a:Ferry,drive:(a:Ferry)=>Orders=pilot){
  while(a.status==='playing'&&a.ticks<a.leg.span*3){
    const z=a.z;
    const order=drive(a);
    assert.ok(Math.hypot(order.x,order.z)<=1+1e-10);
    a.step(order);
    if(a.ticks%30===0){
      const meter=a.meter();
      assert.ok(meter.aim.length<=16&&meter.hint.length<=23);
      assert.ok(a.deck<=4);
    }
    assert.ok(a.z>=z&&a.z<=z+maxStep+1e-10);
    assert.ok(Math.abs(a.x-center(a.z,a.chart.phase))<=bank+1e-8);
    for(const i of [a.index-1,a.index]){
      const island=a.chart.reaches[i]?.shoal;
      if(island)assert.ok(Math.abs(a.x-island.x)+1e-7>=shoalRadius(a.z-island.z));
    }
    a.sounds.length=0;
  }
  assert.equal(a.status,'clear',JSON.stringify([a.leg.station,a.probe()]));
  assert.equal(a.z,a.chart.finish);
  assert.ok(a.ticks>=a.leg.span);
  assert.equal(a.rescued,a.chart.reaches.filter(r=>r.kind==='passenger').length);
  assert.ok(a.meter().stars>0);
  assert.equal(a.meter().progress,1);
  const ticks=a.ticks;a.step(rest());assert.equal(a.ticks,ticks);
}

test('渡灯 · 四十八站均能从起点连续划到终点，每一步受航速与分汊约束',()=>{
  const layouts=new Set<string>();
  for(let i=1;i<=48;i++){
    const a=create(makeLeg(i,'tide'));
    assert.ok(a.chart.finish>maxStep*a.leg.span);
    layouts.add(a.chart.reaches.map(r=>r.kind[0]+Math.sign(r.x-center(r.z,a.chart.phase))).join(''));
    run(a);
  }
  assert.equal(layouts.size,48);
});
test('渡灯 · 满级两种专长，另一岸与不同选择仍能完成',()=>{
  for(const style of ['ember','haven'] as const){
    const party=introParty.map(r=>({...r,rank:20,style}));
    for(let i=1;i<=48;i++)run(create(makeLeg(i,'tide',party,style==='ember'?1:2)));
  }
});
test('渡灯 · 原地、持续前推、固定方向按满所有键都不能穿过渡口',()=>{
  for(const input of [rest(),{...rest(),z:1},{...rest(),z:1,act:true,skill:true,dash:true}]){
    const a=create(makeLeg(1,'tide'));
    for(let i=0;i<a.leg.span+500;i++)a.step(input);
    assert.equal(a.status,'playing');assert.ok(a.index<3);
    if(!input.z)assert.equal(a.z,0);
  }
});
test('渡灯 · 无技能撞涡后恢复，有效按键才能上客，满分须收集蓝珠',()=>{
  const a=create(makeLeg(24,'tide'));
  run(a,x=>{
    const p=pilot(x),e=x.reach.eddy;
    p.dash=p.evade=p.cast=p.skill=false;
    if(e&&x.z<e.z&&x.bumps===0)p.x=Math.sign(e.x-x.x);
    return p;
  });
  assert.ok(a.bumps>0);assert.ok(a.meter().stars<3);
  assert.equal(a.slow,0);assert.equal(a.cool,0);
});

test('渡灯 · 分汊左右皆通，护航和额外蓝珠分别生效',()=>{
  for(const side of [-1,1]){
    const a=create(makeLeg(1,'tide'));
    while(a.reach.kind!=='fork'&&a.ticks<a.leg.span)a.step(pilot(a));
    assert.equal(a.reach.kind,'fork');
    const fork=a.reach;
    while(a.reach===fork&&a.ticks<a.leg.span){
      const px=a.targets[side===1?1:0],pearls=a.pearls;
      a.step({...rest(),act:true,x:Math.sign(px-a.x)});
      if(a.reach!==fork){
        assert.equal(Math.sign(a.x-fork.x),side);
        if(side===-1)assert.equal(a.shield,180);
        else assert.equal(a.pearls,pearls+1);
      }
    }
    assert.notEqual(a.reach,fork);
    run(a);
  }
});
test('渡灯 · 漏接可就地回舵，接到客人才算营救',()=>{
  const a=create(makeLeg(1,'tide'));
  while(a.reach.kind!=='passenger'&&a.ticks<a.leg.span)a.step(pilot(a));
  const target=a.reach;
  while(!a.snag&&a.ticks<a.leg.span)a.step({...rest(),z:1});
  assert.equal(a.z,target.z);assert.equal(a.rescued,0);
  while(a.reach===target&&a.ticks<a.leg.span)a.step(pilot(a));
  assert.equal(a.z,target.z);assert.equal(a.deck,1);
  run(a);
});
