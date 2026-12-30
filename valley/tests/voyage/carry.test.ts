import test from 'node:test';
import assert from 'node:assert/strict';
import {introParty,random,rest,type Orders} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {create,lowerBound,type Carry} from '../../src/voyage/carry/rules.ts';
import {stride} from '../../src/voyage/carry/road.ts';
import {pilot} from './carry.ts';

const stations=[1,5,7,15,17,19,23,31,35,37,39,47];

// Eight-way keyboard. The decision changes held keys, never manufactures
// extra presses or a fresh direction in the intervening simulation steps.
function key(input:Orders,old:Orders){
  assert(Math.hypot(input.x,input.z)<=1+1e-9);
  const x=Math.sign(input.x),z=Math.sign(input.z),k=Math.max(1,Math.hypot(x,z));
  return {...input,x:x/k,z:z/k,press:input.act&&!old.act,cast:input.skill&&!old.skill,evade:input.dash&&!old.dash};
}
function advance(a:Carry,o:Orders){
  const old=a.distance,slot=a.next;
  a.step(o);a.sounds.length=0;
  assert(Number.isSafeInteger(a.distance)&&a.distance>=old&&a.distance-old<=stride);
  if(slot!==a.next)assert(a.rearZ>a.road.doors[slot].to);
  assert.notEqual(a.slot,a.partner);
}
function drive(a:Carry,period=12,decide=pilot){
  const end=a.ticks+a.leg.span*1.15;
  let o=rest();
  while(a.status==='playing'&&a.ticks<end){
    if(a.ticks%period===0)o=key(decide(a),o);
    advance(a,o);o.press=o.cast=o.evade=false;o.slot=undefined;
  }
  assert.equal(a.status,'clear',JSON.stringify(a.probe()));
  assert.equal(a.next,a.road.doors.length);assert.equal(a.distance,a.road.finish);
  assert.equal(a.meter().progress,1);assert(a.meter().stars>0);
  assert(a.ticks>=lowerBound(a.leg)&&lowerBound(a.leg)>=a.leg.span);
}
test('合抬 · 12 站、两份回信、两种队伍及两档决策速度，必须等后手出门',()=>{
  let runs=0,worst=0;
  for(const s of stations)for(const party of [introParty,[...introParty].reverse()]){
    for(const choice of [1,2] as const)for(const period of [1,12]){
      const l=makeLeg(s,'toll',party,choice),a=create(l);
      assert.equal(lowerBound({...l,span:l.span+77}),lowerBound(l));
      assert.equal(a.echo().solid,true);assert.equal(a.echo().slot,1);
      assert.equal(a.road.doors.filter(d=>d.kind==='岔').length>=2,s!==1);
      for(let i=1;i<a.road.doors.length;i++){
        assert(a.road.doors[i].from>a.road.doors[i-1].to+a.road.plan.between+3);
      }
      drive(a,period);
      assert.equal(a.drops,0);assert.equal(a.meter().stars,3);
      if(s===47)assert.equal(a.turn,1);
      const snapshot=JSON.stringify(a);
      a.step({...rest(),z:1,slot:3});assert.equal(JSON.stringify(a),snapshot);
      runs++;worst=Math.max(worst,a.ticks/l.span);
    }
  }
  console.log('合抬回放',runs,'趟，最大步数比',worst.toFixed(4));
});
test('合抬 · 静置、按住上、全程斜推并长按全部动作都不能抄近道',()=>{
  for(const s of stations){
    for(const dir of [0,1,-1]){
      const a=create(makeLeg(s,'toll')),o=rest();
      for(let i=0;i<a.leg.span+12;i++)advance(a,o);
      assert.equal(a.distance,0);assert.equal(a.status,'playing');
      o.x=dir*Math.SQRT1_2;o.z=dir?Math.SQRT1_2:1;o.act=o.skill=o.dash=!!dir;
      for(let i=0;i<a.leg.span*1.3;i++)advance(a,o);
      assert.equal(a.status,'playing');assert(a.door);
      drive(a);
    }
  }
});
test('合抬 · 汤珠留在碰撞位置，扶稳能接回，换位不跳过门',()=>{
  const a=create(makeLeg(1,'toll'));
  while(!a.drop&&a.ticks<900)advance(a,{...rest(),z:1});
  assert(a.drop);const z=a.z;
  for(const slot of [1,2,3,0]){
    const old=a.slot;
    advance(a,{...rest(),z:1,slot});
    assert.equal(a.slot,slot);assert.equal(a.echo().slot,old);assert.equal(a.z,z);
  }
  drive(a);assert.equal(a.drops,1);assert.equal(a.rescued,1);assert.equal(a.meter().stars,2);
});
test('合抬 · 每处岔路都可走宽桥，手忙脚乱也能原地找回路线',()=>{
  const rng=random(705);
  for(const s of stations){
    const b=create(makeLeg(s,'toll',undefined,2));
    drive(b,12,a=>{
      if(a.door?.kind!=='岔')return pilot(a);
      const dx=a.door.lanes[1].x-a.x;
      const x=Math.abs(dx)>.52?Math.sign(dx)*Math.SQRT1_2:0;
      return {...rest(),x,z:x?Math.SQRT1_2:1,act:true};
    });
    assert.equal(b.high,0);assert.equal(b.drops,0);
    const a=create(makeLeg(s,'toll',undefined,1));
    for(let i=0;i<375;i++){
      const o=pilot(a);
      if(rng()<.55){o.x=rng()<.5?-1:1;o.z=1;o.act=rng()<.5;o.skill=rng()<.5;}
      const held=key({...o,x:o.x/Math.SQRT2,z:o.z/Math.SQRT2},rest());
      for(let t=0;t<12;t++){advance(a,held);held.press=held.cast=held.evade=false;}
    }
    drive(a);
  }
});
test('合抬 · 每帧复查斜巷内的杠身、剪口两端和两人的落脚点',()=>{
  for(const s of [15,17,39]){
    const a=create(makeLeg(s,'toll'));
    let held=rest(),inAlley=0,taut=0;
    while(a.status==='playing'&&a.ticks<a.leg.span*1.15){
      if(a.ticks%12===0)held=key(pilot(a),held);
      advance(a,held);held.press=held.cast=held.evade=false;
      const d=a.door,l=a.lane;
      if(!d||!l)continue;
      const front=a.pose(),rear=a.echo();
      assert.equal(front.ground,a.road.floor(front.x,front.z));
      assert.equal(rear.ground,a.road.floor(rear.x,rear.z));
      if(d.kind==='剪'){
        assert(front.z-rear.z>=a.road.plan.between+.49-1e-8);
        taut++;
      }
      if(d.kind!=='巷')continue;
      assert(Math.abs(d.slant)>1);
      for(let i=0;i<=16;i++){
        const t=i/16,z=front.z+(rear.z-front.z)*t;
        if(z<d.from||z>d.to)continue;
        const centre:number=l.x+((z-d.from)/(d.to-d.from)-.5)*d.slant;
        assert(Math.abs(front.x+(rear.x-front.x)*t-centre)<l.room+1e-8);
        inAlley++;
      }
    }
    assert.equal(a.status,'clear');assert(inAlley>500);
    assert.equal(taut>0,s===17);
  }
});
test('合抬 · 站牌只在家门前能转，未转向不能抵达终点',()=>{
  const a=create(makeLeg(47,'toll'));
  while(a.door?.kind!=='家'&&a.ticks<a.leg.span*1.15){
    advance(a,{...pilot(a),dash:true});
    assert.equal(a.turn,0);
  }
  assert.equal(a.door?.kind,'家');
  for(let i=0;i<600;i++)advance(a,{...pilot(a),dash:false,evade:false});
  assert.equal(a.turn,0);assert.equal(a.stop,'grip');assert(a.z<a.door!.from);
  for(let i=0;i<40;i++)advance(a,{...rest(),dash:true});
  assert.equal(a.turn,1);
  assert.doesNotMatch(a.hint(),/按住转牌/);
  drive(a);assert.equal(a.turn,1);
});
test('合抬 · 雨篷走金路时，前后两人分别跨过栏杆',()=>{
  const a=create(makeLeg(5,'toll'));
  let front=false,rear=false;
  while(a.status==='playing'&&a.high===0&&a.ticks<a.leg.span){
    advance(a,pilot(a));
    const d=a.door;
    if(d?.kind!=='岔'||a.lane?.grip!=='lift')continue;
    const bar=(d.from+d.to)/2;
    for(const p of [a.pose(),a.echo()]){
      if(Math.abs(p.z-bar)>.12)continue;
      assert.equal(p.clip,'Jump');assert(p.y>p.ground!+.39);
      if(p.slot===a.slot)front=true;
      else{assert(front);rear=true;}
    }
  }
  assert(front&&rear);
});
