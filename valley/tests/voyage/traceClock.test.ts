import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rest,type Orders,type Rider} from '../../src/voyage/base.ts';
import {makeLeg,stations} from '../../src/voyage/levels.ts';
import {reach,speed} from '../../src/voyage/trace/bridges.ts';
import {create,type Trace} from '../../src/voyage/trace/rules.ts';
import {pilot} from './trace.ts';

const party:Rider[]=[
  {id:'frog',rank:0,style:'haven'},{id:'milu',rank:0,style:'haven'},
  {id:'eve',rank:0,style:'ember'},{id:'ember',rank:0,style:'haven'}
];
const eve=2,ember=3;
const knock={...rest(),act:true,press:true},pass={...rest(),skill:true,cast:true};
const leap={...rest(),z:1,dash:true,evade:true};
const course=(station:number,c:0|1=0)=>create(makeLeg(station,'trace',party,c));
function advance(a:Trace,done:()=>boolean,read:()=>Orders=()=>pilot(a)){
  while(!done()){
    if(a.ticks>=a.leg.span*2||a.status!=='playing')assert.fail(JSON.stringify(a.probe()));
    a.step(read());a.sounds.length=0;
  }
}
function stepOut(a:Trace){
  assert.ok(a.near()?.valid);
  const x=Math.abs(a.x)<4?a.bank:-a.bank;
  advance(a,()=>!a.near(),()=>({...rest(),x}));
}

test('花钟只留真实踩对的金圈，错身后第 90 步仍能换伊芙琳补敲',()=>{
  const a=course(1);
  advance(a,()=>!!a.near());
  stepOut(a);a.step({...knock,slot:eve});
  assert.equal(a.clock,0);assert.equal(a.completed,0);assert.equal(a.stamps.length,0);
  advance(a,()=>a.replay&&!!a.near());
  const done=a.completed,recorded=structuredClone(a.stamps);
  stepOut(a);
  assert.equal(a.clock,1);
  a.step({...knock,slot:0});assert.equal(a.completed,done);
  assert.match(a.hint(),/伊芙琳/);
  for(let i=0;i<87;i++)a.step({...rest(),slot:i%4,act:true,skill:true,dash:true});
  assert.equal(a.completed,done);assert.equal(a.clock,2/90);
  const {x,z}=a;
  a.step({...knock,slot:eve});
  assert.equal(a.completed,done+1);assert.equal(a.clock,0);
  assert.equal(a.x,x);assert.equal(a.z,z);assert.deepEqual(a.stamps,recorded);
  assert.match(a.flash!,/花钟/);
  a.step(knock);assert.equal(a.completed,done+1);
});

test('横跳越过金圈没有落脚，换伊芙琳也不能凭空留拍',()=>{
  const a=course(1);
  advance(a,()=>a.replay);
  const p=a.plates()[0],done=a.completed;
  advance(a,()=>a.z>=p.z,()=>({...rest(),x:p.x-1.6-a.x,z:1}));
  assert.ok(!a.near());
  let above=false;
  for(let i=0;i<50;i++){
    a.step({...rest(),slot:eve,x:1,evade:i===0,dash:true});
    if(a.near()&&a.raise>0)above=true;
  }
  assert.ok(above&&!a.near()&&a.raise===0);
  a.step(knock);
  assert.equal(a.clock,0);assert.equal(a.completed,done);
});

test('花钟过时、退回印前或踩进错误纹样都要重新走到正确金圈',()=>{
  for(const reason of ['timeout','back','wrong']){
    const a=course(9);
    advance(a,()=>a.replay&&!!a.near());
    const done=a.completed;
    stepOut(a);
    if(reason==='timeout'){
      for(let i=1;i<90;i++)a.step({...rest(),slot:i%4});
      assert.ok(a.clock>0);
    }else if(reason==='back'){
      advance(a,()=>a.z<a.targetZ-reach,()=>({...rest(),z:-1}));
    }else{
      const wrong=a.plates().find(p=>!p.valid)!;
      advance(a,()=>a.near()?.valid===false,()=>({...rest(),x:wrong.x-a.x,z:wrong.z-a.z}));
    }
    a.step({...knock,slot:eve});
    assert.equal(a.clock,0);assert.equal(a.completed,done);assert.equal(a.errors,Number(reason==='wrong'));
    advance(a,()=>a.completed===done+1);
  }
});

test('反向金桥也能补敲，先递灯且落地才能合印',()=>{
  const a=course(5);
  advance(a,()=>a.turned&&a.needPass&&!!a.near());
  const done=a.completed;
  stepOut(a);a.step({...knock,slot:eve});
  assert.equal(a.completed,done);assert.equal(a.needPass,true);
  a.step({...pass,evade:true,dash:true});
  a.step(knock);assert.equal(a.completed,done);
  advance(a,()=>a.raise===0,rest);
  assert.ok(a.clock);a.step(knock);assert.equal(a.completed,done+1);
  advance(a,()=>a.status==='clear');
  assert.equal(a.meter().stars,3);assert.ok(a.ticks>=a.leg.span);
});

test('绯灯从沉桥或雨幕前起跳，纸狐接火开路，过障落地后交到指定一侧',()=>{
  for(const station of [3,5]){
    const a=course(station);
    advance(a,()=>a.replay&&a.arch().kind===(station===3?'lift':'rain'));
    if(!a.blocked())a.step(pass);
    const done=a.completed,edge=a.arch().z-.44;
    advance(a,()=>a.foxReady,()=>({...rest(),z:1}));
    assert.ok(a.blocked());
    a.step({...leap,slot:0});
    for(let i=0;i<50;i++)a.step({...rest(),z:1,dash:true,slot:i%4});
    assert.equal(a.z,edge);assert.equal(a.fox,false);
    a.step({...rest(),slot:ember});assert.match(a.hint(),/纸狐/);
    a.step(leap);
    assert.ok(a.fox&&!a.blocked()&&a.z>edge);
    assert.equal(a.needPass,station===5);
    for(let i=0;i<49;i++)a.step({...rest(),z:1,dash:true,act:true});
    assert.equal(a.needPass,false);assert.equal(a.raise,0);
    assert.equal(a.completed,done);assert.equal(a.carrier,'echo');
    advance(a,()=>!!a.near(),()=>({...rest(),x:a.plates()[0].x-a.x,z:a.targetZ-a.z}));
    assert.equal(a.fox,false);assert.equal(a.completed,done);
    a.step(knock);assert.equal(a.completed,done+1);
    advance(a,()=>a.status==='clear');assert.equal(a.meter().stars,3);
  }
});

test('远处起跳不接灯，折返没有第二次交接，主动递灯会接管纸狐',()=>{
  for(const reason of ['early','back','manual']){
    const a=course(5);
    advance(a,()=>a.replay&&a.arch().kind==='rain');
    const done=a.completed;
    if(reason!=='early')advance(a,()=>a.foxReady,()=>({...rest(),z:1}));
    a.step({...leap,slot:ember});
    assert.equal(a.fox,reason!=='early');
    if(reason==='manual'){
      a.step(pass);assert.equal(a.fox,false);
      a.step(pass);
    }
    for(let i=0;i<100;i++)a.step({...rest(),z:reason==='back'?-1:1,slot:i%4,dash:true,act:true});
    assert.equal(a.fox,false);assert.equal(a.carrier,'self');assert.equal(a.completed,done);
  }
});

test('原路线带两名旅伴走完 48 站，每趟录制及重走仍受独立里程约束',()=>{
  for(const station of stations){
    const a=course(station.id);
    let start=0;
    while(a.status==='playing'&&a.ticks<2*a.leg.span){
      const {room,replay,z,bridge,completed}=a;
      const o=pilot(a);
      a.step(o);a.sounds.length=0;
      assert.ok(a.z-z<=speed+1e-8);
      assert.ok(a.completed===completed||o.press&&a.completed===completed+1);
      if(room!==a.room||replay!==a.replay||a.status==='clear'){
        const min=bridge.marks.length*bridge.pitch-reach;
        assert.ok((a.ticks-start)*speed>=min-1e-7&&z+speed>=min-1e-7);
        start=a.ticks;
      }
    }
    assert.equal(a.status,'clear');assert.equal(a.meter().stars,3);assert.equal(a.errors,0);
    assert.equal(a.duets,a.count/2);assert.ok(a.ticks>=a.leg.span);
  }
});
