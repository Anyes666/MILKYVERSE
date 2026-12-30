import assert from 'node:assert/strict';
import test from 'node:test';
import {introParty,rest,type Orders} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {create,lowerBound,type Prism} from '../../src/voyage/prism/rules.ts';
import {Bridge,distance,island,pace,reach,stations,width} from '../../src/voyage/prism/rooms.ts';
import {pilot} from './prism.ts';

// Same interleaving of axis and diagonal key holds as night_drive. Derive
// action edges from the last held state, not the driver's proposed edges.
function keys(period:1|12){
  let previous=rest(),fraction=0;
  return (a:Prism)=>{
    let order:Orders={...previous,press:false,cast:false,evade:false};
    if(a.ticks%period===0){
      order=pilot(a);
      const x=Math.abs(order.x),z=Math.abs(order.z);
      const u=Math.max(x,z),v=Math.min(x,z);
      assert.ok(Math.hypot(x,z)<=1+1e-9);
      if(u)fraction+=Math.SQRT2*v/(u+(Math.SQRT2-1)*v);
      const diagonal=fraction>=1;
      if(diagonal)fraction--;
      const moved=Math.hypot(x,z)>.12;
      const dx=moved&&(diagonal||x>z)?Math.sign(order.x):0;
      const dz=moved&&(diagonal||z>=x)?Math.sign(order.z):0;
      const m=Math.max(1,Math.hypot(dx,dz));
      order.x=dx/m;order.z=dz/m;
      order.press=order.act&&!previous.act;order.cast=order.skill&&!previous.skill;order.evade=order.dash&&!previous.dash;
    }
    previous=order;
    return order;
  };
}

test('借光 · 两封回信、正反队伍、每帧和每十二帧的八方向键均能收全粉星并回到起点',()=>{
  const reverse=introParty.slice().reverse().map(p=>({...p,rank:20}));
  assert.deepEqual(stations,[3,9,11,13,21,27,29,33,38,41,43,45]);
  for(const i of stations)for(const answer of [1,2] as const)for(const period of [1,12] as const)for(const team of [introParty,reverse]){
    const leg=makeLeg(i,'toll',team,answer),a=create(leg),drive=keys(period);
    const bound=lowerBound(leg);
    assert.ok(Number.isSafeInteger(bound)&&bound>=leg.span);
    assert.equal(lowerBound({...leg,span:leg.span*2}),bound);
    let active=0;
    for(const p of a.court.lamps)assert.ok(p.name&&p.trial);
    while(a.status==='playing'&&a.ticks<leg.span*1.15){
      const p={x:a.x,z:a.z},o=drive(a);
      if(o.x||o.z||o.act||o.skill||o.dash)active++;
      a.step(o);a.sounds.length=0;
      assert.ok(distance(p,a)<=pace+1e-9);
      if(a.ticks%32===0){
        const m=a.meter();
        assert.ok(m.hint.length<=23&&m.aim.length<=16&&m.progress>=0&&m.progress<=1);
        assert.ok(Number.isFinite(a.pose().y));
      }
    }
    assert.equal(a.status,'clear',JSON.stringify({i,answer,period,probe:a.probe()}));
    assert.ok(active>=bound&&a.ticks/leg.span<=1.15);
    assert.equal(a.visited.size,a.court.lamps.length);assert.equal(a.traces.length,a.visited.size);
    assert.equal(a.source,a.court.origin);assert.ok(distance(a,a.source)<=reach);
    assert.equal(a.sparks.size,4);assert.equal(a.meter().stars,3);assert.equal(a.meter().progress,1);
    const t=a.ticks;a.step(rest());assert.equal(a.ticks,t);
  }
});

test('借光 · 静置、只前推和所有按键长按均不能独自通过第一庭',()=>{
  for(const i of stations)for(const o of [rest(),{...rest(),z:1},{...rest(),z:1,act:true,dash:true,skill:true}]){
    const a=create(makeLeg(i,'toll'));
    a.step({...o,press:o.act,cast:o.skill,evade:o.dash});
    for(let j=0;j<a.leg.span*1.17;j++)a.step(o);
    assert.equal(a.roomIndex,0);assert.equal(a.status,'playing');
    if(!o.z)assert.deepEqual([a.x,a.z,a.traces.length],[0,0,0]);
  }
});

test('借光 · 锁住的主人、镜面高度、两种起手、离台后转镜均按可见光路判定',()=>{
  const routes=new Set<string>();
  for(const lamp of [0,2]){
    const a=create(makeLeg(9,'toll'));
    a.step({...rest(),tap:{u:.5,v:.45}});
    assert.ok(a.survey);
    const cycle=()=>a.step({...rest(),press:true,act:true});
    const flip=()=>a.step({...rest(),cast:true,skill:true});
    for(let i=0;i<4&&a.target!==a.room.lamps[1];i++)cycle();
    assert.ok(a.target&&a.blocked(a.target));
    if(a.day!==a.target.day)flip();
    assert.ok(!a.road);
    for(let i=0;i<4&&a.target!==a.room.lamps[lamp];i++)cycle();
    if(a.day===a.target.day)flip();
    assert.ok(!a.road);flip();
    const r=a.preview!;
    assert.ok(a.road===r);
    for(let i=0;i<60;i++)a.step({...rest(),x:r.ux,z:r.uz});
    assert.ok(!a.survey&&!a.atLens);cycle();flip();
    assert.equal(a.road,r);routes.add(r.b.name);
    for(let i=0;i<30;i++)a.step({...rest(),x:-r.ux,z:-r.uz});
    assert.ok(a.atLens&&distance(a,a.source)<island);
  }
  assert.equal(routes.size,2);
});

test('借光 · 印台未举起时转镜无效，在印前可以原地再试；换人不移位',()=>{
  const a=create(makeLeg(27,'toll'));
  while(a.ticks<5000&&a.road?.b.trial!=='lift')a.step(pilot(a));
  const r=a.road!;
  assert.equal(r.b.trial,'lift');
  const move={...rest(),x:r.ux,z:r.uz};
  for(let i=0;i<900;i++)a.step(move);
  assert.equal(a.road,r);assert.ok(!a.passed&&a.errors>0);
  const p=a.pose();
  a.step({...rest(),slot:2,act:true,press:true});
  assert.equal(a.slot,2);assert.ok(!a.passed&&distance(a,p)<1e-8);
  a.step({...rest(),act:true,dash:true,evade:true});
  for(let j=0;j<12;j++)a.step({...rest(),act:true});
  assert.ok(a.passed&&a.air>.6);
  for(let i=0;i<1200&&a.road===r;i++)a.step(move);
  assert.equal(a.source,r.b);
});

test('借光 · 任意连线跨过第三座镜台时，整段桥面高于镜框，所有起落区都是平的',()=>{
  let routes=0,over=0;
  for(const n of stations){
    const {court}=create(makeLeg(n,'toll'));
    for(const room of court.rooms)for(const a of [room.entry,...room.lamps])for(const b of [...room.lamps,room.exit]){
      if(a===b)continue;
      const r=new Bridge(a,b,room);routes++;
      assert.ok(r.length>island*4);
      assert.equal(r.height(reach),a.y);
      assert.ok(Math.abs(r.height(r.length-reach)-b.y)<1e-8);
      for(const p of court.lamps){
        if(p===a||p===b||Math.abs(r.side(p))>width+island)continue;
        const s=r.along(p);
        if(s<=0||s>=r.length)continue;
        over++;
        for(const u of [s-island,s,s+island])assert.ok(r.height(u)>p.y+4.5,[n,a.name,b.name,p.name].join(' '));
      }
    }
  }
  assert.equal(routes,798);assert.ok(over>0);
});

test('借光 · 长桥需要逐段接光，冲向断口或等候都无法跨过未点亮的阶梯',()=>{
  const a=create(makeLeg(3,'toll'));
  while(!a.relay&&a.ticks<1300)a.step(pilot(a));
  const r=a.road!,relay=a.relay!;
  assert.ok(r&&relay&&relay.day!==a.hand);
  const ahead={...rest(),x:r.ux,z:r.uz};
  for(let i=0;i<600;i++)a.step(ahead);
  assert.equal(a.relay,relay);assert.ok(a.along<relay.s);
  const there=a.pose();
  for(let i=0;i<700;i++)a.step(rest());
  assert.equal(distance(there,a),0);
  a.step({...ahead,cast:true,skill:true});
  for(let i=0;i<32;i++)a.step(ahead);
  assert.equal(a.relayed,1);assert.ok(a.along>relay.s);
  assert.ok(a.relay&&a.hand!==a.relay.day);
});
