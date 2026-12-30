import test from 'node:test';
import assert from 'node:assert/strict';
import {introParty,rest,type Orders} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {create,type Wind} from '../../src/voyage/wind/rules.ts';
import {border,height} from '../../src/voyage/wind/course.ts';
import {pilot} from './wind.ts';

function frame(a:Wind,o:Orders){
  const before=a.distance,m=a.mark;
  assert.ok(Math.hypot(o.x,o.z)<=1+1e-9);
  a.step(o);
  assert.ok(Number.isInteger(a.distance)&&a.distance>=before&&a.distance-before<=300);
  assert.ok(Math.abs(a.x)<=border&&a.h>=0&&a.h<=height);
  if(m?.kind==='relay'&&m!==a.mark){
    assert.ok(Math.abs(a.x-m.side*3.08)<=a.spread);
    assert.ok(Math.abs(a.h-(m.high?height:0))<=1.96+a.mercy*.5);
  }
  a.sounds.length=0;
}
function finish(a:Wind){
  const end=a.ticks+a.leg.span*2;
  let previous:Orders|undefined;
  while(a.status==='playing'&&a.ticks<end){
    const order=pilot(a);
    if(previous){
      assert.equal(order.press,order.act&&!previous.act);
      assert.equal(order.evade,order.dash&&!previous.dash);
    }
    frame(a,order);previous=order;
  }
  assert.equal(a.status,'clear');
  assert.equal(a.distance,a.leg.span*300);
  assert.equal(a.lights,a.leg.station%4?8:12);
  assert.ok(a.ticks>=a.leg.span);
  assert.equal(a.meter().progress,1);
}
test('追风 · 48 站按三种信物选择回放，每步最多 300 毫米',()=>{
  let min=0,run=0;
  const paths=new Set<string>();
  for(let station=1;station<=48;station++){
    for(const choice of [0,1,2] as const){
      const party=introParty.map(r=>({...r,rank:choice*10}));
      const a=create(makeLeg(station,'wind',party,choice));
      paths.add(a.track.path);
      finish(a);
      assert.equal(a.gold+a.lights,32);
      assert.equal(a.assists,a.lights);
      assert.equal(a.crashes,0);
      assert.equal(a.meter().stars,3);
      if(choice===0){run+=a.ticks;min+=a.leg.span;}
      const snapshot=JSON.stringify(a);a.step({...rest(),z:1,slot:2});assert.equal(JSON.stringify(a),snapshot);
    }
  }
  assert.equal(paths.size,48);
  console.log('48 站 · 无信物路线下界',min,'步 · 键盘回放',run,'步');
});
test('追风 · 空闲、单向长按、持续展翼与冲刺无法跳过接力',()=>{
  for(let station=1;station<=48;station++){
    for(const x of [-1,0,1]){
      const a=create(makeLeg(station,'wind'));
      for(let i=0;i<a.leg.span+60;i++)frame(a,rest());
      assert.equal(a.distance,0);
      for(let i=0;i<a.leg.span*2;i++){
        frame(a,{...rest(),x:x*Math.SQRT1_2,z:x?Math.SQRT1_2:1,act:true,dash:true,skill:true,press:!i,evade:!i,cast:!i});
      }
      assert.equal(a.status,'playing');assert.equal(a.mark?.kind,'relay');
      assert.equal(a.stride,0);
      assert.ok(a.lights<3);
      finish(a);
    }
  }
});
test('追风 · 红绸减速后可立刻冲刺，牵引可接回错过的灯',()=>{
  const a=create(makeLeg(1,'wind'));
  while(!a.crashes&&a.ticks<1000)frame(a,{...rest(),z:1});
  assert.equal(a.crashes,1);
  assert.ok(a.hurt>0);
  frame(a,{...rest(),z:1,evade:true,dash:true});
  assert.equal(a.hurt,0);
  while(a.stride&&a.ticks<2000)frame(a,{...rest(),z:1});
  assert.equal(a.mark?.kind,'relay');
  assert.equal(a.lights,0);
  for(let i=0;i<120;i++)frame(a,{...rest(),z:1,cast:!i,skill:!i});
  assert.equal(a.lights,1);
  finish(a);
});
test('追风 · 青环低线与纯手动接灯都可走，不依赖训练或换人',()=>{
  const a=create(makeLeg(1,'wind'));
  for(let i=0;i<a.leg.span*2&&a.status==='playing';i++){
    const o=pilot(a);
    delete o.slot;
    o.evade=o.dash=false;
    const m=a.mark;
    if(m?.kind==='fork'){
      o.act=o.press=false;
      const dx=-m.side*3.08-a.x;
      o.x=Math.abs(dx)<.34?0:Math.sign(dx)*Math.SQRT1_2;
      o.z=o.x?Math.SQRT1_2:1;
    }
    frame(a,o);
  }
  assert.equal(a.status,'clear');
  assert.ok(a.catches>a.gold);
  assert.equal(a.assists,0);
});


test('追风 · 只看提灯，最后 20 米才开始转向，四十八站均能接完',()=>{
  for(let station=1;station<=48;station++){
    const a=create(makeLeg(station,'wind'));
    let held=false;
    while(a.ticks<a.leg.span*2&&a.status==='playing'){
      const o={...rest(),z:1},m=a.mark;
      if(m?.kind==='relay'&&m.z-a.z<=20){
        o.x=m.side*Math.SQRT1_2;o.z=Math.SQRT1_2;
        o.act=m.high;o.press=o.act&&!held;
      }
      held=o.act;
      frame(a,o);
    }
    assert.equal(a.status,'clear');
    assert.equal(a.assists,0);
    assert.ok(a.meter().stars>=1);
  }
});
test('追风 · 启跑、跃起、展翼、收翼着地，松开方向后不会自行推进',()=>{
  const a=create(makeLeg(1,'wind'));
  assert.equal(a.pose().clip,'Idle');
  const held={...rest(),z:1,act:true};
  frame(a,{...rest(),z:1});
  assert.equal(a.pose().clip,'Run');
  frame(a,{...held,press:true});
  assert.equal(a.pose().clip,'Jump');
  for(let i=0;i<50;i++)frame(a,held);
  assert.equal(a.pose().clip,'Glide');
  for(let i=0;i<60;i++)frame(a,rest());
  assert.equal(a.pose().clip,'Idle');
  const d=a.distance;
  for(let i=0;i<180;i++)frame(a,rest());
  assert.equal(a.distance,d);
});


test('追风 · 前推加定时牵引保留辅助通关，三星需要准头或接力',()=>{
  for(const choice of [1,2] as const)for(let n=1;n<=48;n++){
    const g=create(makeLeg(n,'wind',undefined,choice));
    while(g.ticks<g.leg.span*2&&g.status==='playing'){
      const cast=g.ticks%30===0;
      g.step({...rest(),z:1,cast,skill:cast});
    }
    assert.equal(g.status,'clear');assert.equal(g.assists,0);
    assert.ok(g.meter().stars<3);
  }
});


test('追风 · 不同信物的 95 段航线，定时牵引和换人能过关，三星需要亲自展翼',()=>{
  for(let n=1;n<=48;n++)for(const reply of n===1?[0] as const:[1,2] as const){
    for(const [step,dash] of [[60,0],[24,0],[60,180]]){
      const a=create(makeLeg(n,'wind',undefined,reply));
      while(a.status==='playing'&&a.ticks<a.leg.span*2){
        const cast=a.ticks%step===0,evade=!!dash&&a.ticks%dash===0;
        const slot=a.ticks%60?undefined:(a.slot+1)%4;
        a.step({...rest(),z:1,cast,skill:cast,evade,dash:evade,slot});
      }
      assert.equal(a.status,'clear');assert.ok(a.meter().stars<3);
    }
  }
});

test('追风 · 白星刷新牵引，使用牵引去接的环不重发奖励',()=>{
  const a=create(makeLeg(12,'wind'));
  let starCount=0,magnetAt=-1,tethered=0;
  while(a.status==='playing'&&a.ticks<a.leg.span*2){
    const m=a.mark,o=pilot(a),before=a.centres;
    if(m&&a.next%3===0&&m.kind!=='relay'&&!a.ready&&magnetAt!==a.next){
      o.skill=o.cast=true;magnetAt=a.next;tethered++;
    }
    const guided=magnetAt===a.next;
    a.step(o);
    if(guided)assert.equal(a.centres,before);
    if(a.centres>before){starCount++;assert.equal(a.ready,0);}
  }
  assert.equal(a.status,'clear');assert.ok(tethered>3);assert.ok(starCount>=4);assert.ok(a.highCentres>0);
  assert.equal(a.meter().stars,3);
});
