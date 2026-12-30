import test from 'node:test';
import assert from 'node:assert/strict';
import {rest} from '../../src/voyage/base.ts';
import {readVoyage} from '../../src/voyage/book.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {create,type Toll} from '../../src/voyage/toll/rules.ts';
import {gap,type Spot} from '../../src/voyage/toll/score.ts';
import {pilot} from './toll.ts';

const save=readVoyage({});
const party=save.team.map(id=>({id,rank:save.training[id].rank,style:save.training[id].style}));
const start=(n:number)=>create(makeLeg(n,'toll',party));
const press={...rest(),act:true,press:true},hold={...rest(),act:true};
const parry={...rest(),dash:true,evade:true};
function approach(a:Toll,goal:()=>Spot){
  for(let n=0;n<96;n++){
    const p=goal(),d=gap(a.hero,p);
    if(d<.25)return;
    a.step({...rest(),x:(p.x-a.hero.x)/d,z:(p.z-a.hero.z)/d});
  }
  assert.fail(JSON.stringify(a.probe()));
}

test('青圈前后沿与实际点按同步，抢拍不能靠连点补分，迟到仍可补接',()=>{
  for(const n of [1,25])for(const edge of [-1,1])for(const outside of [0,1]){
    const a=start(n);
    approach(a,()=>a.pad);
    const offset=edge*(a.beatWindow+outside);
    while(a.incoming<a.stroke.from+offset-1)a.step(rest());
    assert.equal(a.cue==='点叩响',!outside);
    a.step(press);
    if(offset<0&&outside){
      assert.equal(a.timing,'早');
      a.step(rest());a.step(press);
    }
    while(a.incoming<a.stroke.from)a.step(outside?hold:rest());
    assert.ok(a.returning);
    assert.equal(a.perfect,1-outside);
    assert.equal(a.lastPerfect,!outside);
    assert.equal(a.cue,'');
  }
});

test('蓝圈接哨与守门计入协作，巧接与凝风延长青圈，单换人不能合拍',()=>{
  for(const n of [13,22])for(const tap of [false,true]){
    const a=start(n),base=a.beatWindow;
    approach(a,()=>a.aux);
    a.step({...rest(),slot:1});
    assert.equal(a.counter,n===13?'守门':'接哨');
    assert.equal(a.talent,'凝风');
    assert.equal(a.beatWindow,base+9);
    approach(a,()=>a.pad);
    while(a.incoming<a.stroke.from-a.beatWindow-1)a.step(tap?rest():hold);
    if(tap){
      assert.equal(a.cue,'点叩响');
      a.step(press);
      while(a.incoming<a.stroke.from)a.step(rest());
    }else{
      while(a.incoming<a.stroke.from-1)a.step(hold);
      a.step({...hold,slot:0});
    }
    assert.ok(a.returning);
    assert.equal(a.relays,1);
    assert.equal(a.perfect,Number(tap));
  }
});

test('蓄满后拇指可移到闪身键，红线格挡不抢拍，空闪不代叩',()=>{
  const a=start(33);
  approach(a,()=>a.pad);
  a.step(press);
  while(a.incoming<a.hitStep-1)a.step(hold);
  a.step({...parry,act:true});
  assert.equal(a.counter,'挡石');
  assert.equal(a.timing,'');
  while(a.incoming<a.stroke.from-12)a.step(hold);
  for(let j=0;j<10;j++)a.step(rest());
  assert.equal(a.cue,'闪身');
  a.step(parry);a.step(rest());
  assert.equal(a.perfect,1);
  const b=start(1);
  approach(b,()=>b.pad);
  while(b.incoming<b.stroke.from-1)b.step(rest());
  b.step(parry);
  assert.equal(b.returning,0);
  assert.equal(b.timing,'');
});

test('默认四人零成长走完 95 种配置均能下界三星，长按追圈轮换仍可通关',()=>{
  assert.ok(party.every(p=>p.rank===0));
  let count=0;
  for(let n=1;n<=48;n++)for(const choice of n===1?[0] as const:[1,2] as const){
    count++;
    const leg=makeLeg(n,'toll',party,choice);
    const a=create(leg);
    while(a.status==='playing'&&a.ticks<leg.span)a.step(pilot(a));
    assert.equal(a.meter().stars,3,JSON.stringify(a.probe()));
    assert.equal(a.ticks,leg.span);
    // Sample an eight-way pursuit at 5 Hz. Never consult red lines or timing.
    const b=create(leg);
    let input=rest();
    while(b.status==='playing'&&b.ticks<2*leg.span){
      if(b.ticks%12===0){
        const p=b.needsKey&&!b.linked?b.aux:b.pad;
        const direction=Math.round(Math.atan2(p.x-b.hero.x,p.z-b.hero.z)*4/Math.PI)*Math.PI/4;
        input={...hold,press:b.ticks===0};
        if(b.ticks%36===0)input.slot=1-b.slot;
        if(gap(p,b.hero)>.6){input.x=Math.sin(direction);input.z=Math.cos(direction);}
      }
      b.step(input);input.press=false;delete input.slot;
    }
    assert.equal(b.status,'clear',JSON.stringify(b.probe()));
    assert.ok(b.ticks>=leg.span);
    if(!b.finale){
      assert.equal(b.perfect,0);
      assert.ok(b.meter().stars<3);
    }
  }
  assert.equal(count,95);
});
