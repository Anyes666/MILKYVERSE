import {limit,random,tau} from '../base.ts';
import type {Leg} from '../base.ts';

export type Spot={x:number;z:number};
export const gap=(a:Spot,b:Spot)=>Math.hypot(a.x-b.x,a.z-b.z);
export const start={x:0,z:-1.2};
export const spanX=6.9,spanZ=4.3;

/** Letters name actual parts of the rescue. Every fourth score reprises
 * the chapter, then weaves its two motifs into a longer third movement. */
export type Motif='敲'|'雨'|'针'|'门'|'线'|'救'|'信'|'班'|'盾'|'火'|'答';
export const captains=[
  '捞月空车','倒雨天幕','花钟蜗牛','双阙夜哨','千结绸蛾','星图领航员',
  '代笔机关','无终点的夜班','睡山巨龙','冻羽王冠','满员的空车','万家灯火'
];
// Read each row from left to right on successive visits to a chapter.
const scores=[
  ['敲敲敲线敲雨','线敲针线敲','敲线敲敲门','敲针线敲门线'],
  ['雨敲雨','线雨雨线','雨敲针雨','雨线雨针门雨'],
  ['针敲针','线针针敲','针雨针线','针线针雨针门'],
  ['门敲敲','门线敲门','针门门敲','门线门班门针'],
  ['线敲线','针线门线','线门雨线','门线针门线救'],
  ['救敲线','救针敲救','门救救针','救线班救门救'],
  ['信敲信','线信雨信','信针信门','信门信救班信'],
  ['班敲班','班信针班','门班雨班','班门班针救班'],
  ['盾敲救','针盾线盾','盾救门盾','盾雨救盾门针'],
  ['火敲火','火盾线火','针火门火','火救盾火门班'],
  ['救班线信','针门信雨线','班火门盾救','门班盾针救火信线'],
  ['雨线盾火','线门救门','信班针门','答答']
];
export const lessons:Record<Motif,string>={
  敲:'进金圈，按住叩响接来光',
  雨:'金圈按住叩响撑伞，或先捡晴光',
  针:'跟金圈叩响，或圈内留影定针',
  门:'进蓝圈用留影或换人，再去金圈',
  线:'碰蓝扣或闪身穿过丝线，再回金圈',
  救:'碰爪星或在星上换人，再回金圈',
  信:'绕开假信，或进红圈闪身退件',
  班:'换人、留影或取交班卡，再去金圈',
  盾:'金圈按住叩响，或落石时闪身格挡',
  火:'接火后按住叩响挡风，送到金圈',
  答:'到金圈接住回答，再送进家门'
};
export const gathering=[
  ['阿鼠','歪砖后面，第三步到家！'],['奶蛋','我也想躲你身后。'],['阿斑','这次，背影拍进去了。'],
  ['晴铃','这一勺，留给我。'],['泠汐','船慢一点，等你。'],['伊芙琳','请再等我一分钟。'],
  ['栗芽','明早一起去浇花吧。'],['薇尔娜','陪我回去。'],['绯灯','这盏歪的照着咱俩。'],
  ['桃绒','今天只想去吃碗甜的。'],['砂砾','房梁我扛，袖子借你。'],['星柚','全员清点，包括推车的。'],
  ['月眠','第二十二颗星也亮了。'],['逐羽','亲自拆开看看吧。'],['雾岛栞','你……再陪我一会儿。'],
  ['月见里澪','今晚，麻烦你们接班啦。'],['鸣弦','交给我吧。好好睡。'],['米露','怕的时候，就叫我的名字。'],
  ['雪绒','王庭也该有一穗麦。'],['瑟琳娜','我也在等第一只燕子。'],['奶蛙','我怕。再来接我一回吧。'],
  ['小晚','小晚，也到了。']
] as const;
export type Stroke={
  kind:Motif;round:number;place:Spot;aux:Spot;sign:number;
  warning:'行'|'列'|'十'|'斜'|'';origin:Spot;from:number;back:number;
};

/** 60 Hz. Two legs per exchange. The next lamp cannot leave the socket
 * until the preceding one has flown back to it. The two flight lengths in
 * ticks partition the route exactly, including any integer remainder. */
export function score(leg:Leg){
  const {chapter,station,span}=leg, verse=(station-1)%4, boss=verse===3;
  const moves=scores[chapter-1][verse],rand=random(leg.seed^station*103);
  const count=station===1?14:station===2?18:station===48?gathering.length*2:chapter===6||chapter===11?44:chapter===1?42:48;
  const result:Stroke[]=[];
  let last=start;
  for(let i=0;i<count;i++){
    const round=Math.min(2,Math.floor(i*3/count)),sign=(i+verse+leg.choice)%2?1:-1;
    const text=boss&&round<2?scores[chapter-1][round===0?0:2]:moves;
    const kind=station===48?'答':text[i%text.length] as Motif;
    const pattern=tau*(i*(verse+1)/9+station/17);
    let place={x:0,z:0};
    // A rotating pinwheel, alternating banks, a pass through the middle,
    // then a full circuit. Never ask for a second hit on a stationary pad.
    for(let j=0;j<6;j++){
      const angle=pattern+(rand()-.5)*.85+j*.74;
      const x=verse===1?sign*(2+rand()*2.7):Math.sin(angle)*4.9;
      const z=verse===2?sign*(1.6+rand()*.72):Math.cos(angle)*2.45;
      // The player and even the outer arc of the moving rings must be
      // able to reach their centre on the elliptical inlaid floor.
      const reach=Math.max(1,Math.hypot(x/(spanX-.91),z/(spanZ-.66)));
      place={x:x/reach,z:z/reach};
      if(gap(last,place)>3.6)break;
    }
    if(gap(last,place)<3.6)place={x:last.x>0?-4.4:4.4,z:-last.z*.7};
    if(station===48&&i===count-1)place={x:0,z:2.5};
    // Catches needing a second body are on opposite ends of a cord.
    const aux={x:limit((last.x+place.x)*.31+sign*1.55,-4.4,4.4),z:place.z>0?-1.75:1.75};
    if(gap(aux,place)<3.8)aux.x=place.x>0?-3.45:3.45;
    if(kind==='信'){aux.x=place.x>0?-3.9:3.9;aux.z=place.z*.67;}
    const base=Math.floor(span*(i+1)/count)-Math.floor(span*i/count);
    const lilt=[9,-9,-6,6][i%4];
    const back=Math.round(base*(.23+.048*rand()));
    const from=base+lilt-back;
    let warning:Stroke['warning']='';
    if(station!==48&&(station>1||i>6)&&(boss||i%4!==1)){
      warning=chapter>2&&i%4===2?'斜':boss&&round===2&&i%3===0?'十':i%2?'列':'行';
    }
    result.push({kind,round,place,aux,sign,from,back,origin:last,warning});
    last=place;
  }
  return result;
}

export function movingPad(stroke:Stroke,travel:number,aux=false):Spot{
  const p=aux?stroke.aux:stroke.place;
  if(aux?stroke.kind!=='救':stroke.kind!=='针')return p;
  const a=limit(travel)*tau*(aux?.75:.84)*stroke.sign;
  const x=p.x+Math.sin(a)*(aux?.82:1.08),z=p.z+Math.cos(a)*.65;
  const edge=Math.max(1,Math.hypot(x/spanX,z/spanZ));
  return {x:x/edge,z:z/edge};
}
export function inSweep(stroke:Stroke,point:Spot){
  const {warning,origin,sign}=stroke,dx=point.x-origin.x,dz=point.z-origin.z;
  if(warning==='斜')return Math.abs(dx*sign+dz)*Math.SQRT1_2<.9;
  return ((warning==='行'||warning==='十')&&Math.abs(dz)<.9)||
    ((warning==='列'||warning==='十')&&Math.abs(dx)<.9);
}

// A moving dash may catch the thread anywhere between its two knots.
// Project onto the finite segment so its invisible extension never counts.
export function onThread(a:Spot,b:Spot,p:Spot){
  const x=b.x-a.x,z=b.z-a.z;
  const u=((p.x-a.x)*x+(p.z-a.z)*z)/Math.max(.001,x*x+z*z);
  return u>0&&u<1&&Math.hypot(p.x-a.x-x*u,p.z-a.z-z*u)<=.34;
}

// Pick an empty part of the deck. Keep the false whistle clear of both
// the full paw orbit and the gold landing, even with a trained haven rider.
export function falseWhistle(s:Stroke){
  const options=[{x:0,z:3.6},{x:0,z:-3.6},{x:5.7,z:0},{x:-5.7,z:0}];
  const room=(p:Spot)=>Math.min(gap(p,s.aux)-.82,gap(p,s.place));
  return options.reduce((best,p)=>room(p)>room(best)?p:best);
}
