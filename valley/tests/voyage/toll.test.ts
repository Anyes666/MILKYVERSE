import test from 'node:test';
import assert from 'node:assert/strict';
import {rest} from '../../src/voyage/base.ts';
import {partyOrder} from '../../src/characters.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {create,type Toll} from '../../src/voyage/toll/rules.ts';
import {gap,gathering,movingPad,onThread,spanX,spanZ,type Spot} from '../../src/voyage/toll/score.ts';
import {pilot} from './toll.ts';

function play(a:Toll){
  let previous=rest(),last=0;
  while(a.status==='playing'&&a.ticks<a.leg.span*2+1200){
    const i=pilot(a);
    if(i.press)assert.ok(i.act&&!previous.act);
    if(i.cast)assert.ok(i.skill&&!previous.skill);
    if(i.evade)assert.ok(i.dash&&!previous.dash);
    if(i.slot!==undefined)assert.ok(i.slot>=0&&i.slot<4);
    assert.ok(Math.hypot(i.x,i.z)<=1.000001);
    previous=i;
    a.step(i);a.sounds.length=0;
    if(a.ticks%12===0){
      const m=a.meter();
      assert.ok(m.progress>=last&&m.progress<=1);
      assert.ok(m.hint.length<=23&&m.aim.length<=16,m.hint);
      last=m.progress;
    }
  }
  assert.equal(a.status,'clear',JSON.stringify(a.probe()));
  assert.equal(a.meter().progress,1);
  assert.ok(a.ticks>=a.leg.span);
  const t=a.ticks;
  a.step(rest());
  assert.equal(a.ticks,t);
}

test('四十八站正常输入抵达。每站的往返飞行总帧数等于路线下界',()=>{
  for(let s=1;s<=48;s++){
    const a=create(makeLeg(s,'toll'));
    const bound=a.strokes.reduce((n,p)=>n+p.from+p.back,0);
    assert.equal(bound,a.leg.span);
    play(a);
    assert.equal(a.ticks,bound);
    assert.equal(a.meter().stars,3);
  }
});

test('三种信物、两种训练方向和等级两端，轮换全部角色，576 段均无法跳程',()=>{
  for(let s=1;s<=48;s++)for(const choice of [0,1,2] as const){
    for(let k=0;k<4;k++){
      const party=Array.from({length:4},(_,i)=>({
        id:partyOrder[(s*4+k+i)%partyOrder.length],rank:k%2*20,style:k<2?'haven' as const:'ember' as const
      }));
      const a=create(makeLeg(s,'toll',party,choice));
      play(a);assert.equal(a.ticks,a.leg.span);
    }
    const {strokes}=create(makeLeg(s,'toll',undefined,choice));
    for(const stroke of strokes){
      for(let j=0;j<=stroke.from;j++){
        const p=movingPad(stroke,j/stroke.from);
        assert.ok(Math.hypot(p.x/spanX,p.z/spanZ)<=1.000001);
      }
    }
  }
});

test('终站给每个人一盏灯和一次独立回应，没有扫线',()=>{
  const a=create(makeLeg(48,'toll'));
  assert.equal(new Set(gathering.map(row=>row[0])).size,22);
  assert.equal(a.strokes.length,2*gathering.length);
  assert.ok(a.strokes.every(s=>!s.warning&&s.kind==='答'));
  assert.equal(gathering.at(-1)?.[0],'小晚');
});

test('不操作、固定方向连按都不能通关。落地后可接起，实耗增加',()=>{
  for(const station of [1,4,12,16,25,32,40,44,48]){
    const a=create(makeLeg(station,'toll'));
    for(let j=0;j<a.leg.span;j++)a.step(rest());
    assert.equal(a.progress,0);
    assert.equal(a.meter().progress,0);
    assert.equal(a.status,'playing');
    assert.ok(a.drops>0);
    const held={...rest(),act:true,dash:true,skill:true,x:1};
    for(let j=0;j<a.leg.span;j++)a.step(held);
    assert.equal(a.status,'playing');
  }
  const a=create(makeLeg(22,'toll'));
  for(let j=0;j<430;j++)a.step(rest());
  play(a);
  assert.ok(a.ticks>a.leg.span+200);
});

test('过门后留影仍按来路跑回去，在蓝圈停住。本人独自在金圈不能开双门',()=>{
  const a=create(makeLeg(13,'toll'));
  assert.equal(a.stroke.kind,'门');
  const runTo=(p:{x:number;z:number})=>{
    for(let j=0;j<110&&gap(p,a.hero)>.16;j++){
      const d=gap(p,a.hero);
      a.step({...rest(),x:(p.x-a.hero.x)/d,z:(p.z-a.hero.z)/d});
    }
  };
  runTo(a.pad);
  for(let j=0;j<220;j++)a.step({...rest(),act:true});
  assert.equal(a.progress,0);
  runTo(a.aux);runTo(a.pad);
  assert.ok(!a.linked);
  a.step({...rest(),cast:true,skill:true});
  for(let j=0;j<50;j++)a.step(rest());
  assert.ok(a.linked);
  assert.equal(a.progress,0);
  assert.equal(a.returning,0);
  assert.ok(gap(a.echo()!,a.aux)<=a.radius);
  assert.ok(a.near);
  a.step({...rest(),act:true});
  assert.ok(a.returning>0);
  play(a);
});

function approach(a:Toll,goal:()=>Spot,within=.17){
  for(let i=0;i<96;i++){
    const q=goal(),d=gap(a.hero,q);
    if(d<=within)return;
    a.step({...rest(),x:(q.x-a.hero.x)/d,z:(q.z-a.hero.z)/d});
  }
  assert.fail(JSON.stringify(a.probe()));
}
const knock={...rest(),press:true,act:true};
const evade={...rest(),evade:true,dash:true};
const cast={...rest(),cast:true,skill:true};
function waitForKnock(a:Toll){
  while(a.incoming<a.stroke.from)a.step(rest());
  assert.equal(a.returning,0,'回声、护送与信物都不替人叩门');
  assert.ok(a.near&&a.ready,JSON.stringify(a.probe()));
  a.step(knock);
  assert.equal(a.returning,a.stroke.back);
}

test('借晴可省去蓄力，定针能截停金圈，拿到交班卡可不换人',()=>{
  for(const [station,trick] of [[5,'借晴'],[9,'定针'],[29,'交班']] as const){
    const a=create(makeLeg(station,'toll'));
    if(station===9){
      approach(a,()=>a.pad);
      a.step(cast);
      const p=a.pad;
      for(let i=0;i<27;i++)a.step(rest());
      assert.deepEqual(a.pad,p);
      assert.ok(gap(a.pad,movingPad(a.stroke,a.travel))>.6);
    }else{
      approach(a,()=>a.aux);
      approach(a,()=>a.pad);
    }
    assert.equal(a.counter,trick);
    assert.equal(a.held,0);
    assert.equal(a.slot,0);
    waitForKnock(a);
  }
});

test('桃绒的丝线只在两结之间有用，原地招架不穿针',()=>{
  const a=create(makeLeg(20,'toll'));
  const mid={x:(a.aux.x+a.pad.x)/2,z:(a.aux.z+a.pad.z)/2};
  assert.ok(!onThread(a.aux,a.pad,a.pad));
  assert.ok(!onThread(a.aux,a.pad,{x:2*a.pad.x-mid.x,z:2*a.pad.z-mid.z}));
  approach(a,()=>mid);assert.ok(!a.linked);
  a.step(evade);
  while(a.ticks<a.dashAt)a.step(rest());
  assert.ok(!a.linked);
  a.step({...evade,x:1});
  assert.equal(a.counter,'穿针');
  assert.ok(a.linked&&gap(a.aux,a.hero)>a.radius);
  for(let j=0;j<10;j++)a.step(rest());
  approach(a,()=>a.pad);
  waitForKnock(a);
});

test('小满的假哨可闪身或碰真爪解除，蓝圈换人留在相遇处',()=>{
  for(const dash of [false,true]){
    const a=create(makeLeg(22,'toll'));
    const first=a.aux;
    approach(a,()=>a.falseSpot);
    assert.ok(a.misled&&!a.linked&&gap(first,a.aux)>.2);
    if(dash){
      a.step(evade);assert.ok(!a.misled&&!a.linked&&!a.showFalse);
      assert.equal(a.counter,'辨哨');
    }
    approach(a,()=>a.aux,.85);
    assert.ok(a.onDuty&&a.linked&&!a.misled);
    const met=a.aux;
    if(!dash){
      a.step({...rest(),slot:1});
      assert.equal(a.counter,'接哨');
      assert.equal(a.echo()?.slot,0);
      assert.equal(a.slot,1);
    }
    approach(a,()=>a.pad);
    assert.deepEqual(a.aux,met);
    if(!dash)assert.ok(gap(a.echo()!,met)<=a.radius);
    waitForKnock(a);
  }
});

test('雾岛栞的假信离开红圈仍能退，忽略退件只计一次失误',()=>{
  for(const rescue of [false,true]){
    const a=create(makeLeg(25,'toll'));
    approach(a,()=>a.aux);
    a.step(knock);assert.ok(a.misled);
    approach(a,()=>a.pad);
    assert.ok(a.misled);
    if(rescue){
      a.step(evade);
      assert.equal(a.counter,'退件');
      assert.ok(!a.showFalse&&!a.misled);
    }
    const before=a.drops;
    waitForKnock(a);
    assert.equal(a.drops-before,rescue?0:1);
  }
});

test('挡石能保留到落点，持火按住叩响可顶风，松开后风会重新推动',()=>{
  const a=create(makeLeg(33,'toll'));
  approach(a,()=>a.pad);
  while(a.incoming<a.hitStep-1)a.step(rest());
  a.step(evade);
  assert.equal(a.counter,'挡石');
  waitForKnock(a);
  assert.ok(a.guardUntil<a.ticks);
  const b=create(makeLeg(37,'toll'));
  approach(b,()=>b.aux,.3);
  assert.ok(b.linked);
  const x=b.hero.x;
  b.step(knock);
  for(let i=0;i<12;i++)b.step({...rest(),act:true});
  assert.equal(b.hero.x,x);
  assert.equal(b.counter,'护火');
  for(let i=0;i<16;i++)b.step(rest());
  assert.notEqual(b.hero.x,x);
});

test('章末合奏巧接和空车换人均能带来一拍护送，护送不代接',()=>{
  for(const station of [20,41]){
    const a=create(makeLeg(station,'toll'));
    if(station===20){
      while((a.phase!==2||a.stroke.kind!=='门')&&a.status==='playing')a.step(pilot(a));
      assert.ok(!a.ward);
      approach(a,()=>a.aux);
      a.step(cast);
      assert.equal(a.counter,'守门');
    }else{
      approach(a,()=>a.aux);
      approach(a,()=>a.pad);
      for(let i=0;i<20;i++)a.step(rest());
      a.step({...rest(),slot:1});
      assert.ok(!a.counter);
    }
    assert.ok(a.carries);
    const progress=a.progress;
    while(a.progress===progress&&a.ticks<a.leg.span)a.step(pilot(a));
    assert.ok(a.ward&&!a.counter);
    const drops=a.drops;
    while(a.incoming<a.stroke.from)a.step(rest());
    assert.equal(a.returning,0);assert.equal(a.drops,drops);
  }
});
