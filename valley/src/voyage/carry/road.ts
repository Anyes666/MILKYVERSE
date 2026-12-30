import {limit,type Leg} from '../base.ts';

export type Obstacle='弯'|'坡'|'栏'|'风'|'岔'|'巷'|'塌'|'剪'|'街'|'裂'|'座'|'家';
export type Grip='free'|'brace'|'lift'|'turn';
export type Lane={x:number;room:number;grip:Grip};
export type Door={kind:Obstacle;from:number;to:number;side:number;slant:number;lanes:Lane[]};
type Plan={metres:number;between:number;cargo:string;landing:string;pattern:string;lesson:string};

// Read the layouts left to right in four groups of bends and crossings.
// The lengths are stage geometry, independent of the journal's time values.
const plans:Record<number,Plan>={
  1:{metres:189,between:3.16,cargo:'蓝碗',landing:'灶台',
    pattern:'弯弯坡  弯坡弯坡  弯坡弯',
    lesson:'先托稳第一勺汤。'},
  5:{metres:515,between:3.44,cargo:'雨篷',landing:'晴砖',
    pattern:'弯坡栏弯坡栏  岔弯栏坡岔栏  坡巷栏风岔坡  栏塌风弯栏岔坡',
    lesson:'雨篷挡在湿砖上，沿滴水的檐角托高。'},
  7:{metres:480,between:3.23,cargo:'燕巢',landing:'燕子家',
    pattern:'坡栏弯裂岔  风坡栏裂弯岔  裂巷弯坡风栏  岔裂风塌栏裂',
    lesson:'在断桥前托高燕巢，逆雨会把桥送上来。'},
  15:{metres:486,between:4.05,cargo:'长梁',landing:'灯铺',
    pattern:'弯巷巷坡栏  巷弯巷岔巷塌  弯坡巷巷栏巷  塌岔巷弯巷巷',
    lesson:'梁比巷子长，等后手出巷再拐弯。'},
  17:{metres:566,between:3.6,cargo:'线团',landing:'晾衣杆',
    pattern:'弯剪坡剪栏弯  剪风岔剪巷岔  坡剪剪巷剪塌剪  风岔剪栏坡剪巷剪',
    lesson:'托高拉开两端，让剪子咬空。'},
  19:{metres:535,between:3.76,cargo:'半间屋',landing:'安置所',
    pattern:'坡弯塌巷坡栏  塌弯栏岔塌塌  风巷塌坡岔栏  塌巷坡栏塌风岔塌',
    lesson:'礼服还在墙上，走到塌边先把屋子扶稳。'},
  23:{metres:483,between:3.25,cargo:'月灯',landing:'真岸',
    pattern:'弯街栏街坡  街风街巷岔街  坡街街栏裂街  岔街巷风街街',
    lesson:'星尖朝上的是岸，低头的是倒影。'},
  31:{metres:488,between:3.63,cargo:'空伞',landing:'换乘厅',
    pattern:'风弯风栏岔风  巷坡风风岔栏  风塌巷风栏岔  风巷风栏风岔',
    lesson:'留出伞下的空位。扶稳压低伞面，抵住风。'},
  35:{metres:532,between:3.37,cargo:'星灯',landing:'山腰',
    pattern:'弯裂坡裂风岔  裂巷塌裂裂坡  岔塌裂栏巷裂  风裂岔塌裂风栏裂',
    lesson:'在断口前一起托高星灯，照出山脊。'},
  37:{metres:516,between:3.14,cargo:'知更鸟',landing:'暖窗',
    pattern:'风巷风坡栏风  坡弯风风巷岔  裂风栏风岔塌  风巷坡栏风风岔',
    lesson:'扶稳挡住穿堂风，让小鸟缩回绒边里。'},
  39:{metres:486,between:3.98,cargo:'霜华杖',landing:'鸟架',
    pattern:'巷座巷坡座  座风岔巷座塌  坡座座巷风裂  岔巷座塌风座',
    lesson:'托起冰下的长椅，别让杖尖撞上椅背。'},
  47:{metres:482,between:3.82,cargo:'旧站牌',landing:'家门',
    pattern:'弯座坡巷栏街  风座街岔塌座  巷裂风座街岔  塌座巷座座家',
    lesson:'越过空座位，在最后一盏灯前把站牌转向家。'}
};
export const stride=70; // maximum northward travel in millimetres per physics step
export const verge=5.25;
export const arm=0.72; // half envelope of the actor or loaded cradle
export const width=(r:Road,l:Lane)=>l.room+([5,31].includes(r.leg.station)?1.06:arm);
export const shift=(d:Door,z:number)=>d.slant*(limit((z-d.from)/(d.to-d.from))-.5);
const glide=(u:number)=>u*u*(3-2*u);
const sides=[-2,2,1,-3,2,-2,-1,3,-2,1,3,-2,2,-1,-3,2,3,-2,1,-3,2,-1,2,3,-2,1,3,-1];
const gripFor:Record<Obstacle,Grip>={
  弯:'free',坡:'brace',栏:'lift',风:'brace',岔:'lift',巷:'free',塌:'brace',
  剪:'lift',街:'brace',裂:'lift',座:'lift',家:'turn'
};

export class Road{
  readonly leg:Leg;
  readonly plan:Plan;
  readonly finish:number;
  readonly berth:number;
  readonly doors:Door[]=[];
  private readonly turn:number;
  private readonly phase:number;
  constructor(leg:Leg){
    const plan=this.plan=plans[leg.station];
    if(!plan)throw RangeError('这站没有合抬的物件');
    this.leg=leg;
    this.turn=leg.choice===2?-1:1;
    this.phase=(leg.station*17%31)/5;
    this.finish=1000*(plan.metres+(leg.choice===2&&leg.station!==1?2:0));
    this.berth=this.centre(this.finish/1000+2.42);
    const pattern=Array.from(plan.pattern.replaceAll(' ','')) as Obstacle[];
    const first=leg.station===1?12:14;
    const pitch=(this.finish/1000-first-plan.between-7.6)/(pattern.length-1);
    pattern.forEach((kind,i)=>{
      const last=i===pattern.length-1;
      const from=first+i*pitch+(i&&!last?1.24*Math.sin(1.8*i+this.phase):0);
      const depth=kind==='巷'?4.45:kind==='裂'?4.12:kind==='塌'||kind==='坡'?3.5:
        kind==='风'||kind==='街'?2.9:kind==='家'?2.8:kind==='座'?1.65:1.06;
      const to=from+depth;
      const index=(i+leg.station-1+(leg.choice===2?5:0))%sides.length;
      const bend=this.turn*sides[index];
      const side=Math.sign(bend);
      const middle=this.centre((from+to)/2);
      const offset=kind==='家'?0:kind==='岔'||kind==='街'?side*2.58:side*(1.55+.47*Math.abs(bend));
      const room=kind==='巷'?.99:kind==='岔'?1.13:leg.station===1?1.76:1.52-leg.level*.045;
      const lanes:Lane[]=[{x:middle+offset,grip:gripFor[kind],room}];
      if(kind==='岔')lanes.push({x:middle-offset,room:1.7,grip:'brace'});
      // A long beam enters at one side and must leave closer to the
      // centre. Both the walls and the clipped pole use this same shear.
      const slant=kind==='巷'?-side*(leg.station===15||leg.station===39?1.74:1.46):0;
      this.doors.push({kind,side,from,to,lanes,slant});
    });
  }
  centre(z:number){
    const a=this.phase,b=this.turn;
    return b*(2.65*Math.sin(z*.047+a)+.93*Math.sin(z*.098-a));
  }
  grade(z:number){
    const a=this.phase;
    const climb=this.leg.station===7?.068:this.leg.station===35?.047:0;
    return 1.5*Math.sin(z*.069+a)+.49*Math.sin(z*.157-a)+climb*z;
  }
  // Only the nearest door can be underfoot. Store no moving time in the
  // terrain so a pause on an incline leaves both soles at the same height.
  near(z:number):Door|undefined{
    const d=this.doors,n=d.length;
    const i=limit(Math.round((z-d[0].from)/(d[n-1].from-d[0].from)*(n-1)),0,n-1);
    return d[i];
  }
  floor(x:number,z:number){
    const d=this.near(z);
    const y=this.grade(z);
    if(!d||d.kind!=='塌'&&d.kind!=='坡')return y;
    const cross=glide(limit(Math.min(z-d.from+2.6,d.to+2.6-z)/2.6));
    return y+cross*(x-this.centre(z))*d.side*(d.kind==='塌'?.18:.095);
  }
  edge(x:number,z:number){
    const centre=this.centre(z);
    return limit(x,centre-verge,centre+verge);
  }
}

