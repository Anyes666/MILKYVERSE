import type {SpellMesh} from '../../spellMesh.ts';
import {tau,type Canvas} from '../base.ts';
import {Glaze,brass,gold,ink,light,type V} from './lacquer.ts';
import {fireLimit,pickupRadius} from './pursuit.ts';
import {distance,type Spot} from './route.ts';
import {circle,shadow} from './shine.ts';
import type {Watch} from './rules.ts';

const scarlet=0xff475b,rose=0xff9379,night=0x491f4a,mint=0x76ffdf,amber=0xffdc52;

// One painted mesh per local motif. A scarlet four-pointed notch is the
// sign of the pursuers, even as the object following the light changes.
export function pursuer(kind:number){
  const m=new Glaze();
  let front=-.52;
  if(kind<=2){
    const edge=kind===1?scarlet:0x8471eb;
    m.turn(0,0,0,[[-.61,0,ink],[-.41,.49,night],[-.2,.6,edge],[.16,.53,night],
      [.4,.31,edge],[.88,0,rose]],14,.86);
    for(const s of [-1,1]){
      m.rod([.46*s,-.1,0],[.74*s,.29,.06],.128,night,.082,edge);
      m.rod([.74*s,.29,.06],[.68*s,.56,.17],.09,edge,.014,light);
      if(kind===2)m.drop(s*.36,.65,.07,.1,.19,.1,0x43afff,light);
    }
  }else if(kind===3){
    m.drop(0,0,0,.55,.55,.14,night,rose);
    for(let i=0;i<12;i++){
      const a=i*tau/12,b=(i+1)*tau/12;
      const dot=(t:number,k:number):V=>[Math.cos(t)*k,Math.sin(t)*k,-.08];
      m.rod(dot(a,.52),dot(b,.52),.07,brass,.08,gold);
      m.rod(dot(a,.54),dot(a,i%3?.65:.74),.057,gold,.038,light);
    }
    m.rod([0,-.41,-.18],[0,.84,-.18],.085,scarlet,.02,light);
    m.rod([0,0,-.18],[.39,-.19,-.18],.063,light);
    front=-.23;
  }else if(kind===4){
    m.box(0,.24,0,1.35,.22,.51,brass,gold);
    for(let i=-1;i<=1;i++){
      const x=.43*i;
      m.rod([x,.58,0],[x,-.38,0],.157,night,.15,scarlet,4);
      m.rod([x,-.38,0],[x,-.8,0],.156,scarlet,0,light,4);
    }
    front=-.28;
  }else if(kind===5){
    m.turn(0,0,0,[[-.66,0,ink],[-.58,.6,brass],[-.46,.6,gold],[-.45,.45,night],
      [.44,.45,scarlet],[.45,.61,ink],[.58,.61,brass],[.6,0,gold]],12);
    for(let i=0;i<7;i++)m.turn(0,-.36+i*.12,0,[[0,.458,rose],[.05,.459,scarlet]],12);
  }else if(kind===6){
    m.rod([0,-.73,0],[0,.69,0],.09,brass);
    m.box(.1,.06,0,1,.64,.27,night,scarlet);
    m.tri([-.87,.06,0],[-.39,.58,-.14],[-.39,-.46,-.14],rose,scarlet);
    front=-.16;
  }else if(kind===7||kind===11){
    m.box(0,0,0,1.47,.86,.19,kind===7?0xf5b47e:0xbedbf1);
    if(kind===7){
      m.tri([-.75,.43,-.12],[.75,.43,-.12],[0,-.13,-.26],rose,light);
      for(const s of [-1,1])m.rod([s*.75,.43,-.15],[0,-.09,-.265],.026,brass);
    }else{
      m.box(0,.3,-.116,1.47,.12,.02,scarlet);
      for(let i=0;i<5;i++)m.box(.39,-.34+i*.135,-.12,.032,.075,.027,ink);
      m.box(-.45,-.22,-.12,.35,.046,.018,brass);
    }
    front=-.27;
  }else if(kind===8){
    m.box(0,0,0,.89,1.33,.39,ink,night);
    for(const s of [-1,1]){
      m.box(s*.48,.02,0,.069,1.42,.48,gold);
      m.rod([s*.18,-.45,-.22],[0,-.62,-.22],.053,scarlet,.038,light);
    }
    m.drop(0,.41,-.21,.186,.186,.093,scarlet,light);
    front=-.25;
  }else if(kind===9){
    m.drop(0,0,0,.71,.63,.56,ink,0x99708b,6);
    for(const s of [-1,1]){
      m.rod([0,0,-.56],[.26*s,.22*s,-.48],.06,scarlet,.049,rose);
      m.rod([.26*s,.22*s,-.48],[.52*s,.19*s,-.33],.056,rose,.01,light);
    }
    front=-.57;
  }else{
    for(const s of [-1,0,1]){
      const x=.37*s,h=s?.54:.92;
      m.rod([x*1.38,h,0],[x,.12,0],0,light,.299,0x7bd3fd,5);
      m.rod([x,.12,0],[x*.7,-h,0],.299,0x7194d5,0,light,5);
    }
    front=-.32;
  }
  m.drop(0,0,front,.26,.26,.095,0xa82e46,scarlet);
  m.star(0,0,front-.107,.194,light);
  return m;
}

function pointTo(fx:SpellMesh,from:Spot,to:Spot,c:number,t:number){
  const d=distance(from,to);
  if(d<1.6)return;
  const x=(to.x-from.x)/d,z=(to.z-from.z)/d;
  for(let i=0;i<3;i++){
    const u=(t*1.13+i/3)%1,k=.66+(d-1.49)*u;
    const a=from.x+k*x,b=from.z+k*z;
    fx.point(a-z*.19,.087,b+x*.19);fx.point(a+x*.18,.087,b+z*.18);fx.point(a+z*.19,.087,b-x*.19);
    fx.stroke(.093,c,.38+.6*Math.sin(Math.PI*u),.58,.58,light);
  }
}

export function pursuitLight(floor:SpellMesh,fx:SpellMesh,w:Watch,t:number){
  const p=w.pursuit,l=w.light;
  if(w.returning>=0){
    const a=w.returnPoint;
    fx.glint(a.x,.96,a.z,.23,.48,amber,1);
    fx.glint(a.x,.96,a.z,.44,.096,light,1);
    for(let i=0;i<17;i++){
      const v=i/16,k=t*3.86-v*1.17;
      fx.point(l.x+1.23*Math.sin(k),.96-.37*v,l.z+1.23*Math.cos(k));
    }
    fx.stroke(.21,light,.9,.46,.03,amber);
    if(w.wideReturn)for(const side of [-1,1]){
      const k=t*3.86+side*tau/3;
      const x=l.x+1.23*Math.sin(k),z=l.z+1.23*Math.cos(k);
      fx.glint(x,.96,z,.17,.36,light,1);fx.glint(x,.96,z,.3,.094,amber,1);
    }
  }
  if(!p)return;
  const gold=p.gold(l),inside=!!w.guarding,c=gold?amber:mint;
  shadow(floor,p,.63,scarlet,.33);
  circle(floor,p,.6,.05,.065,gold?amber:scarlet,.93,0,tau,20);
  pointTo(floor,p,l,gold?amber:scarlet,t);
  const e=w.fetchable;
  if(e){
    circle(floor,e,pickupRadius,.041,.049,amber,.86);
    pointTo(floor,w.lead,e,amber,t);
  }else if(!inside&&(!w.canFire||gold))pointTo(floor,w.lead,l,c,t);
  const pulse=.5+.5*Math.sin(t*6);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    circle(floor,l,p.radius,.061,gold?.135:.079,c,gold?1:.79,a,gold?tau/8:.59,6);
    const x=l.x+p.radius*Math.sin(a),z=l.z+p.radius*Math.cos(a);
    floor.glint(x,.11,z,.075,(gold?.51:.18)+.19*pulse,c,.96);
  }
  if(gold){
    circle(floor,l,p.radius-.11,.078,.041,light,1);
    circle(floor,l,p.radius*p.left/p.window,.084,.04,amber,.8);
  }
  const color=gold?amber:scarlet;
  for(const v of p.trail)fx.point(v.x,v.y,v.z);
  fx.stroke(.31,color,.86,.87,.03,rose);
  for(let i=0;i<3;i++){
    const k=t*3.44+i*tau/3;
    fx.glint(p.x+.73*Math.sin(k),p.y+.46*Math.cos(k),p.z-.16,.095,.25,color,.9);
  }
}

// The three flames show inventory. The lower line uses
// cumulative pickups, so spending fire can never undo a star requirement.
export function watchCard(w:Watch,{ctx,w:width,top}:Canvas,font:number){
  const lost=!!w.relights||!w.hp,done=w.qualified;
  const tight=width<700;
  const x=width*.022,y=top+font*.51;
  const h=font*3.17,b=font*(tight?8.9:12.78);
  ctx.save();ctx.translate(x,y);
  const glaze=ctx.createLinearGradient(0,0,b,h);
  glaze.addColorStop(0,'#142944f5');glaze.addColorStop(1,'#141731cf');
  ctx.beginPath();ctx.roundRect(0,0,b,h,font*.72);ctx.fillStyle=glaze;ctx.fill();
  ctx.lineWidth=1;ctx.strokeStyle=done?'#ffda91af':'#cdeafa65';ctx.stroke();
  ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.fillStyle='#ffdea0';ctx.fillText('金火',font*(tight?.41:.71),font*.88);
  const blink=w.events.some(e=>e.kind==='return'&&e.source&&w.ticks-e.at<17);
  for(let i=0;i<fireLimit;i++){
    const on=i<w.fire,k=on&&blink&&i+1===w.fire?1.16:1;
    ctx.save();ctx.translate((tight?2.98+i:3.58+i*1.22)*font,font*.89);ctx.scale(font*k,font*k);
    ctx.beginPath();ctx.moveTo(.02,-.6);ctx.quadraticCurveTo(.15,-.32,.37,-.11);
    ctx.bezierCurveTo(.68,.29,.18,.56,0,.57);
    ctx.bezierCurveTo(-.47,.5,-.54,.08,-.34,-.16);ctx.closePath();
    ctx.fillStyle=on?'#ffb745':'#101935';ctx.strokeStyle=on?'#fff0af':'#8c9cb5';
    ctx.lineWidth=.096;ctx.fill();ctx.stroke();
    if(on){ctx.beginPath();ctx.ellipse(0,.12,.15,.24,0,0,tau);ctx.fillStyle='#fffbe5';ctx.fill();}
    ctx.restore();
  }
  ctx.fillStyle=done?'#96ffe2':lost?'#ffccbf':'#f9edcf';
  ctx.textAlign='right';
  ctx.fillText(lost?'一星':tight?'三星':done?'三星 · 护灯':'三星还差',b-(tight?.41:.68)*font,.88*font);
  ctx.fillStyle='#f4fbff';ctx.textAlign='center';
  const goal=lost?'重新点灯也能到家':done?'守住灯就能拿三星':
    tight?'差配合 '+w.needTeam+' 或拾火 '+w.needFire:'反击/联携 '+w.needTeam+' 次 或 拾火 '+w.needFire;
  ctx.fillText(goal,b*.5,font*2.31,b-font*(tight?.65:1.08));
  ctx.restore();
  return x+b;
}
