import assert from 'node:assert/strict';
import {test} from 'node:test';
import {introParty,rest,type Orders,type Rider} from '../../src/voyage/base.ts';
import {makeLeg,stations} from '../../src/voyage/levels.ts';
import {create,position,type Loom,type Side} from '../../src/voyage/loom/rules.ts';
import {lineIndex,mode} from '../../src/voyage/loom/index.ts';
import {pilot} from './loom.ts';

const tap=(side:Side):Orders=>({...rest(),tap:{u:side?.86:.14,v:.85}});
function checkFrame(g:Loom,input:Orders){
  const before=g.landed;
  g.step(input);
  assert.ok(g.landed-before<=1);
  assert.ok(g.status==='playing'||g.ticks>=g.leg.span);
  if(g.landed!==before){
    assert.ok(g.meter().hint.length<=23&&g.meter().aim.length<=16);
    assert.equal(g.meter().progress,g.landed/g.count);
    assert.ok(g.sounds.length);
  }
  g.sounds.length=0;
}

test('48 站 × 3 种带回物，左右键和触摸逐步完成，最后一字恰好抵达物理下界',()=>{
  const signatures=new Set<string>();
  const team:Rider[]=introParty.map((s,i)=>({...s,id:i?s.id:'peach',rank:20}));
  let frames=0,hits=0;
  for(const station of stations)for(const choice of [0,1,2] as const){
    const g=mode.create(makeLeg(station.id,'loom',choice?team:introParty,choice));
    const {span}=g.leg;
    assert.deepEqual(g.voice,station.prologue[lineIndex(station.id)]);
    assert.ok(g.voice.who!=='旁白'&&g.glyphs.length>=6);
    const gates=g.river.flatMap(r=>r.gates);
    assert.equal(gates.length,g.count);
    assert.equal(gates.reduce((n,gate)=>n+gate.distance,0),span);
    assert.ok(gates.every(gate=>gate.distance>=60));
    if(choice===0){
      frames+=span;hits+=g.count;
      signatures.add(g.river.map(r=>r.moon+r.lamps.join('')+r.gates.map(h=>Number(h.cross)).join('')).join('/'));
    }
    while(g.ticks<span){
      const input=pilot(g);
      if(choice===1&&input.tap){
        input.x=input.tap.u<.5?-1:1;delete input.tap;
      }
      if(choice===2&&g.ticks%31===0)input.slot=(g.slot+1)%4;
      checkFrame(g,input);
    }
    assert.equal(g.status,'clear');
    assert.equal(g.perfect,g.count);
    assert.equal(g.errors,0);
    assert.equal(g.meter().stars,3);
    assert.equal(g.revealed,g.glyphs.length);
    const before=JSON.stringify([g.probe(),g.meter(),g.ticks,g.slot]);
    g.step({...tap(1),slot:2});
    assert.equal(JSON.stringify([g.probe(),g.meter(),g.ticks,g.slot]),before);
  }
  assert.equal(signatures.size,48);
  console.log({stations:signatures.size,frames,hits});
});

test('停在河心不自动通关。一直按住任一方向和动作键也只能选一次',()=>{
  for(let station=1;station<=48;station++){
    const leg=makeLeg(station,'loom');
    for(const x of [0,1,-1]){
      const g=create(leg);
      const held={...rest(),x,act:!!x,skill:!!x,dash:!!x};
      for(let i=0;i<leg.span+600;i++)g.step(held);
      assert.ok(g.landed<=(x?1:0));
      assert.equal(g.status,'playing');
      assert.equal(g.phase,1);
      assert.ok(g.rescue);
      assert.equal(g.meter().stars,0);
    }
  }
});

test('抵达前可改选，错接后原地补救，补接不冒领合拍',()=>{
  const g=create(makeLeg(48,'loom'));
  const d=g.target.distance;
  const dest=g.destination;
  g.step(tap(dest===1?0:1));
  while(!g.golden)g.step(rest());
  g.step(tap(dest));
  while(g.ticks<d)g.step(rest());
  assert.equal(g.perfect,1);
  while(g.phase<1)g.step(rest());
  const fixed=g.ticks;
  const to=g.destination;
  g.step(tap(to===1?0:1));
  assert.equal(g.errors,1);
  assert.equal(g.landed,1);
  assert.ok(g.miss&&g.rescue);
  g.step(tap(to));
  assert.equal(g.landed,2);
  assert.equal(g.perfect,1);
  assert.equal(g.ticks,fixed+2);
  while(g.status==='playing'&&g.ticks<=g.leg.span+2)checkFrame(g,pilot(g));
  assert.equal(g.status,'clear');
  assert.equal(g.ticks,g.leg.span+2);
});

test('桃绒在宽容错窗口第一步选边，换人不重判，提前一步选择不算合拍',()=>{
  const peach:Rider={id:'peach',rank:20,style:'haven'};
  for(const early of [true,false]){
    const g=create(makeLeg(17,'loom',[peach,...introParty.slice(1)]));
    while(g.target.distance-g.travel>g.window+(early?1:0))g.step(rest());
    assert.equal(g.golden,!early);
    g.step(tap(g.destination));
    g.step({...rest(),slot:1});
    assert.equal(g.slot,1);
    while(g.landed===0&&g.ticks<g.leg.span)g.step(rest());
    assert.equal(g.perfect,early?0:1);
  }
});

test('雾遮灯或月心前可以预判，到站停灯后两者都恢复',()=>{
  for(const station of [25,29]){
    const g=create(makeLeg(station,'loom'));
    while(!g.target.mist&&g.status==='playing'&&g.ticks<g.leg.span)g.step(pilot(g));
    const fog=station===25?'lamps':'moon';
    assert.equal(g.target.mist,fog);
    assert.equal(g.covered,undefined);
    while(g.phase<.7)g.step(rest());
    assert.equal(g.covered,fog);
    assert.equal(g.probe()[fog],null);
    while(g.phase<1)g.step(rest());
    assert.equal(g.covered,undefined);
    assert.ok(g.probe()[fog]);
  }
});

test('双线的可见落点与判定吻合，接力前后水线不断开',()=>{
  for(const s of stations){
    const g=create(makeLeg(s.id,'loom'));
    for(const r of g.river){
      for(const side of [0,1] as const){
        const from=side===0?-1:1;
        assert.equal(position(r,0,side,0),from);
        if(r.gates.length===2)assert.equal(position(r,0,side,1),position(r,1,side,0));
        for(const [j,gate] of r.gates.entries()){
          const start=position(r,j,side,0),end=position(r,j,side,1);
          assert.equal(Math.abs(end),1);
          assert.equal(start!==end,gate.cross);
        }
      }
    }
  }
});

test('慢速玩家各拍都停稳再接，完整原句和一星结算仍可得到',()=>{
  const g=create(makeLeg(20,'loom'));
  while(g.status==='playing'&&g.ticks<g.leg.span*3){
    checkFrame(g,g.rescue?tap(g.destination):rest());
  }
  assert.equal(g.status,'clear');
  assert.equal(g.revealed,g.glyphs.length);
  assert.equal(g.perfect,0);
  assert.equal(g.meter().stars,1);
});


test('预选可改，金圈亮后以第一次选边为准，错接松手后可补',()=>{
  const g=create(makeLeg(5,'loom'));
  const yes=g.destination,no=yes===0?1:0;
  g.step(tap(no));assert.equal(g.armed,no);
  while(!g.golden)g.step(rest());
  g.step(tap(yes));assert.equal(g.committed,true);
  g.step(tap(no));assert.equal(g.armed,yes);
  while(!g.landed)g.step(rest());
  assert.equal(g.perfect,1);
  const key=g.destination===0?-1:1;
  while(g.phase<1)g.step(rest());
  g.step({...rest(),x:-key});
  assert.equal(g.needsRelease,true);
  g.step({...rest(),x:key});assert.equal(g.landed,1);
  g.step(rest());g.step({...rest(),x:key});
  assert.equal(g.landed,2);assert.equal(g.perfect,1);
});

test('持续交替左右不能代替认纹，乱点补救不会获得二星',()=>{
  for(const order of [1,2] as const)for(let n=1;n<=48;n++){
    for(const touch of [true,false]){
      const g=create(makeLeg(n,'loom',undefined,order));
      while(g.ticks<g.leg.span*2&&g.status==='playing'){
        const side=g.ticks%24<12?0:1;
        g.step(touch?g.ticks%12?rest():tap(side):{...rest(),x:side?1:-1});
      }
      if(!touch)assert.equal(g.status,'playing');
      assert.ok(g.meter().stars<=1);
    }
  }
});

