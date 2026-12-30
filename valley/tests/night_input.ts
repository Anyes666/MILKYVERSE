// Run from valley/ with Node 24: node tests/night_input.ts
// Two fresh saves at each cadence, all first and all second replies. Feed real Controls
// through Node EventTargets. No renderer, clock pacing or player database.
import assert from 'node:assert/strict';
import {partyOrder} from '../src/characters.ts';
import {initial,applyChange} from '../src/save.ts';
import {type Activity,type Driver,type Leg,type Orders,rest} from '../src/voyage/base.ts';
import {type Order,mission,numbers,readVoyage} from '../src/voyage/book.ts';
import {Controls} from '../src/voyage/control.ts';
import {routes,stations} from '../src/voyage/levels.ts';
import {evidence,fingerprints,travelBound} from './night_bound.ts';

import {otherFinales,variant} from '../src/voyage/ending.ts';
const before=fingerprints(true);
const modes=new Map<string,{create:(leg:Leg)=>Activity;pilot:Driver}>();
for(const k of [...routes,...otherFinales]){
  const {create}=await import('../src/voyage/'+k+'/rules.ts');
  const {pilot}=await import('./voyage/'+k+'.ts');
  modes.set(k,{create,pilot});
}

// Supply only the surface on which Controls registers listeners. All taps
// land outside buttons. Hit geometry, focus, key repeat, device timing,
// event delivery between animation frames and browser UI are out of scope.
class Surface extends EventTarget {
  style={transform:''};
  classList={add(){},remove(){}};
  closest(){return null;}
  querySelector(){return this;}
  getBoundingClientRect(){return {x:0,y:0,width:1000,height:1000};}
}
const keys=new EventTarget();
function key(code:string,down:boolean){
  keys.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup',{cancelable:true}),{code}));
}
const tally=()=>({frames:0,stars:0,presses:0,taps:0,swaps:0,directionChanges:0,
  noCommandFrames:0,longestNoCommand:0,correctedEdges:0});
type Tally=ReturnType<typeof tally>;

class Keyboard {
  surface=new Surface();
  controls=new Controls(this.surface as unknown as HTMLElement);
  previous=rest();
  fraction=0;
  quiet=0;
  constructor(){this.controls.enabled=true;}
  // Interleave axial and diagonal steps. For a major component u and minor
  // component v, a diagonal contributes sqrt(1/2) to each. The ratio below
  // reproduces v/u on a long straight segment without analog steering.
  read(sample:Orders|undefined,stats:Tally){
    const prev=this.previous;
    // Between decisions, held buttons and directions persist. One-shot
    // actions (tap, digit, rising edge) must have been consumed by read().
    const plan=sample??{...rest(),act:prev.act,skill:prev.skill,dash:prev.dash};
    const ux=Math.abs(plan.x),uz=Math.abs(plan.z),r=Math.hypot(ux,uz);
    assert(Number.isFinite(r)&&r<=1+1e-9);
    let x=sample?0:Math.sign(prev.x),z=sample?0:Math.sign(prev.z);
    if(r>0){
      const u=Math.max(ux,uz),v=Math.min(ux,uz);
      this.fraction+=Math.SQRT2*v/(u+(Math.SQRT2-1)*v);
      const diagonal=this.fraction>=1;
      if(diagonal)this.fraction--;
      if(r>.12){
        if(diagonal||ux>uz)x=Math.sign(plan.x);
        if(diagonal||uz>=ux)z=Math.sign(plan.z);
      }
    }
    if(x!==Math.sign(prev.x)||z!==Math.sign(prev.z))stats.directionChanges++;
    if((x<0)!==(prev.x<0))key('KeyA',x<0);
    if((x>0)!==(prev.x>0))key('KeyD',x>0);
    if((z<0)!==(prev.z<0))key('KeyS',z<0);
    if((z>0)!==(prev.z>0))key('KeyW',z>0);
    if(plan.act!==prev.act)key('KeyJ',plan.act);
    if(plan.skill!==prev.skill)key('KeyE',plan.skill);
    if(plan.dash!==prev.dash)key('KeyK',plan.dash);
    if(plan.slot!==undefined){
      assert(Number.isInteger(plan.slot)&&plan.slot>=0&&plan.slot<4);
      const code='Digit'+(plan.slot+1);
      key(code,true);key(code,false);stats.swaps++;
    }
    if(plan.tap){
      const {u,v}=plan.tap;
      assert(u>=0&&u<=1&&v>=0&&v<=1);
      const point={pointerId:1,button:0,clientX:u*1000,clientY:v*1000};
      this.surface.dispatchEvent(Object.assign(new Event('pointerdown'),point));
      this.surface.dispatchEvent(Object.assign(new Event('pointerup'),point));
      stats.taps++;
    }
    const o=this.controls.read(),mag=Math.max(1,Math.hypot(x,z));
    assert(o.x===x/mag&&o.z===z/mag&&Math.hypot(o.x,o.z)<=1+1e-9);
    assert(o.slot===plan.slot);
    if(plan.tap)assert(o.tap&&Math.abs(o.tap.u-plan.tap.u)<1e-9&&Math.abs(o.tap.v-plan.tap.v)<1e-9);
    else assert.equal(o.tap,undefined);
    // Assertions use the controller output, never a direct pilot edge.
    assert(o.act===plan.act&&o.skill===plan.skill&&o.dash===plan.dash);
    assert(o.press===(o.act&&!prev.act)&&o.cast===(o.skill&&!prev.skill)&&o.evade===(o.dash&&!prev.dash));
    stats.correctedEdges+=Number(o.press!==plan.press)+Number(o.cast!==plan.cast)+Number(o.evade!==plan.evade);
    stats.presses+=Number(o.press)+Number(o.cast)+Number(o.evade);
    if(!x&&!z&&!o.act&&!o.skill&&!o.dash&&!o.tap&&o.slot===undefined){
      stats.noCommandFrames++;
      stats.longestNoCommand=Math.max(stats.longestNoCommand,++this.quiet);
    }else this.quiet=0;
    this.previous=o;
    return o;
  }
}

function play(answer:1|2,period:1|12){
  const started=performance.now(),byRoute=Object.fromEntries(routes.map(k=>[k,tally()]));
  let g=initial();
  const activeFrames=Object.fromEntries(partyOrder.map(id=>[id,0]));
  const rows=[];
  function submit(request:Order,expected=g.voyage.revision){
    const out=applyChange(g,{type:'voyage',expected,request});
    assert(out.ok,JSON.stringify(request)+' '+out.note);
    g=out.state;
  }
  for(const {id:station} of stations){
    submit({do:'arrive',station});
    for(let index=0;index<8;index++){
      const team=[0,1,2,3].map(j=>partyOrder[((station-1)*8+index+j*5)%partyOrder.length]);
      submit({do:'party',team});
      const expected=g.voyage.revision,leg=mission(g.voyage,station,index);
      assert.equal(leg.choice,station===1?0:answer);
      const {create,pilot}=modes.get(variant(leg))!;
      const a=create(leg),keyboard=new Keyboard(),stats=byRoute[leg.route],bound=travelBound(leg);
      try{
        while(a.status==='playing'&&a.ticks<leg.span*2){
          const t=a.ticks;
          const o=keyboard.read(t%period===0?pilot(a):undefined,stats);
          if(a.guide.team===false)assert.equal(o.slot,undefined);
          a.step(o);a.sounds.length=0;
          assert.equal(a.ticks,t+1);
          activeFrames[leg.party[a.slot].id]++;
        }
      }finally{keyboard.controls.dispose();}
      const m=a.meter(),frames=a.ticks;
      assert.equal(a.status,'clear',JSON.stringify({answer,station,index,route:leg.route,frames,m,probe:a.probe?.()}));
      assert(frames>=bound&&bound>=leg.span&&m.stars>0);
      submit({do:'finish',station,index,mark:{stars:m.stars,score:m.score,frames,team,favor:a.handover}},expected);
      stats.frames+=frames;stats.stars+=m.stars;
      rows.push({station,index,route:leg.route,mode:variant(leg),favor:leg.favor,seed:leg.seed,choice:leg.choice,team,span:leg.span,bound,frames,stars:m.stars});
    }
    submit({do:'answer',station,answer});
    assert.deepEqual(readVoyage(JSON.parse(JSON.stringify(g.voyage))),g.voyage);
  }
  const result=numbers(g.voyage);
  assert.equal(result.legs,384);assert.equal(result.answers,48);
  assert.equal(Object.values(activeFrames).filter(n=>n>0).length,21);
  assert.equal(result.frames,Object.values(activeFrames).reduce((a,b)=>a+b,0));
  const summary={answer,decisionHz:60/period,...result,simSeconds:result.frames/60,executionMs:Math.round(performance.now()-started)};
  console.log(summary);
  return {...summary,activeFrames,byRoute,rows};
}

assert.equal(typeof window,'undefined');
Object.defineProperty(globalThis,'window',{value:keys,configurable:true});
try{
  const runs=[play(1,1),play(2,1),play(1,12),play(2,12)];
  evidence('input',before,{command:'node tests/night_input.ts',
    scope:'每趟从空白内存档开始。分别始终选第一或第二项答复，轮换 21 名角色。自动策略经游戏 Controls 接收八方向键盘、动作键、数字键和画面点按事件。每秒推进 60 步，分别按每秒 60 次和 5 次做输入决策，两次决策之间保持方向和按键。',
    limits:'脚本可读取规则状态并在同一步改变多项输入。未测浏览器渲染、页面遮挡、实体设备、真人反应或连续十小时挂钟。结果是可行的模拟路线，未证明最速。',
    metrics:'executionMs 是 Node 脚本实耗，simSeconds 是规则时间。correctedEdges 记录控制器按实际按下动作生成的边沿与策略建议的差异。noCommandFrames 统计无方向、无持续按键、无点按或切人指令的步数，可能包括观察、思考与等待。',
    runs});
}finally{Reflect.deleteProperty(globalThis,'window');}
