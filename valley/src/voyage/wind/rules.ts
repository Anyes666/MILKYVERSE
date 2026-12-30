import {characters} from '../../characters.ts';
import {limit,type Activity,type Finish,type Instructions,type Leg,type Meter,type Orders,type Pose,type Sound} from '../base.ts';
import {border,Course,doubleSilk,height,maxStride,silkEdge,target,type Mark} from './course.ts';

const terrain={檐:'飞檐',溪:'逐浪',风:'穿廊',天:'云端'};
const round=(n:number)=>Math.round(n*100)/100;
const pullTime=165, recharge=290, dashTime=65;

export class Wind implements Activity{
  readonly leg:Leg;
  readonly guide:Instructions;
  readonly track:Course;
  ticks=0;
  status:Finish='playing';
  sounds:Sound[]=[];
  slot=0;
  distance=0;
  stride=0;
  next=0;
  x=0;
  vx=0;
  h=0;
  vy=0;
  boost=0;
  magnet=0;
  ready=0;
  burst=0;
  dashWait=0;
  hurt=0;
  lights=0;
  catches=0;
  gold=0;
  centres=0;
  highCentres=0;
  // A high and a low ring make the two halves of a folding letter. Manual
  // steering is enough here. The smaller white centre is a separate skill.
  fold:0|1|2=0;
  letters=0;
  mail=0;
  saves=0;
  deputy=0;
  pounce=0;
  wingSide=1;
  foldAt=-1000;
  shieldAt=-1000;
  private guided=false;
  streak=0;
  crashes=0;
  assists=0;
  lastSlot=0;
  score=0;
  pulse=0;
  note='';
  constructor(leg:Leg){
    this.leg=leg;
    this.track=new Course(leg);
    this.guide={
      name:'追风',act:'展翼',skill:'牵引',dash:'冲刺',
      intro:'前推赶路，左右对准提灯。按住展翼飞高，松开落下，'+
        (leg.station%4===0?'双灯连续换边。':'偏了就用牵引。'),
      goal:'二星穿 8 个金环，亲自穿一高一低，合成风信挡红绸。三星还需手动正中 4 颗白星（含高空），共穿 20 金环或 16 金环并换手两次。'
    };
  }
  get z(){return this.distance/1000;}
  get mark():Mark|undefined{return this.track.marks[this.next];}
  get rider(){return this.leg.party[this.slot];}
  get mercy(){return this.rider.style==='haven'?this.rider.rank/50:0;}
  get spread(){return 2.27-this.leg.level*.095+this.mercy;}
  get flying(){const land=this.track.at(this.z);return land==='天'||land==='风';}
  get wings(){return this.flying||this.h>(this.vy>0?1.27:.52);}
  private say(note:string,sound:Sound){
    this.sounds.push(sound);
    this.note=note;this.pulse=54;
  }
  private aligned(m:Mark){
    const p=target(m,this.ticks);
    return Math.abs(this.x-p.x)<=this.spread&&Math.abs(this.h-p.h)<=1.96+this.mercy*.5;
  }
  get onStar(){
    const m=this.mark;
    if(!m||m.kind==='relay'||this.guided)return false;
    const p=target(m,this.ticks);
    return Math.abs(this.x-p.x)<=this.spread*.61&&Math.abs(this.h-p.h)<=1.28+this.mercy*.5;
  }
  get catReady(){
    return this.rider.id==='aster'&&!!this.mark?.high&&this.mark.kind!=='relay'&&!this.guided;
  }
  private stamp(m:Mark){
    if(this.guided)return '';
    const half=m.high?1:2;
    if(!this.fold||this.fold===half){
      const first=!this.fold;this.fold=half;
      return first&&!this.letters?(m.high?'收下晴空 · 再自己穿个低环':'收下水色 · 再自己穿个高环'):'';
    }
    this.letters++;this.score+=155;
    this.fold=0;this.foldAt=this.ticks;
    const more=this.mail===1&&this.rider.id==='gale';
    if(!this.mail||more)this.mail++;
    if(more)return '逐羽收好第二封信 · 可挡两次红绸';
    return this.letters===1?'高低相合 · 风信替你挡一次红绸':'寄出第 '+this.letters+' 封风信';
  }
  private cross(m:Mark){
    const p=target(m,this.ticks),direct=this.aligned(m);
    const safe=m.kind==='fork'&&Math.abs(this.x+p.x)<this.spread+.46&&this.h<2.1;
    const edge=silkEdge(m,this.ticks);
    const shutter=(m.kind==='hurdle'||m.kind==='swoop')&&this.x*m.side>edge;
    const back=doubleSilk(m)&&this.x*m.side<edge;
    const struck=(shutter&&(m.high?this.h<1.76:this.h>2.52))||
      (back&&(m.high?this.h>2.52:this.h<1.76));
    // The deputy can reach beyond a ring, never through the shutter.
    const hooked=!struck&&this.catReady&&!direct&&Math.abs(this.x-p.x)<=this.spread+1.42&&
      Math.abs(this.h-p.h)<=1.96+this.mercy*.5;
    if(m.kind==='relay'){
      const pass=this.slot!==this.lastSlot;
      this.lights++;this.lastSlot=this.slot;
      this.score+=pass?530:310;
      if(pass){this.assists++;this.ready=0;}
      this.boost=Math.max(this.boost,pass?128:72);
      this.say(pass?characters[this.rider.id].name+'接棒 · 顺风加速':('提灯 '+this.lights+' / '+this.track.handovers),'gate');
    }else if(direct||safe||hooked){
      const bright=direct||hooked;
      this.catches++;
      if(bright)this.gold++;
      const news=direct?this.stamp(m):'';
      this.streak++;
      const bonus=this.rider.style==='ember'?this.rider.rank:0;
      this.score+=(bright?220:110)+Math.min(this.streak,8)*25+bonus;
      this.boost=Math.max(this.boost,bright?106:58);
      if(bright)this.dashWait=0;
      // A clean centre earns a fresh pull for the next difficult ring. A
      // pull may expire before the line but still guided this approach.
      if(this.onStar){
        this.centres++;this.score+=120;this.ready=0;
        if(m.high)this.highCentres++;
        this.say(news||(m.high?'高空':'低空')+'穿心 · '+this.centres+' 次，牵引就绪','gate');
      }else if(hooked){
        this.deputy++;this.pounce=56;this.wingSide=p.x>this.x?1:-1;
        this.say('小满 · 接回高环','gate');
      }else this.say(news||(safe?'轻风 · 低空穿环':this.streak>1?'乘风 × '+this.streak:'金环 · 冲刺就绪'),news?'gate':'pick');
    }else if(struck&&!this.burst&&this.mail){
      this.mail--;this.saves++;this.shieldAt=this.ticks;
      this.say('风信替你挡住了红绸','dodge');
    }else if(struck&&!this.burst){
      this.streak=0;this.crashes++;
      this.boost=0;this.hurt=30-Math.round(this.mercy*20);
      this.stride=Math.min(this.stride,108);
      this.say(m.high!==back?'下次飞过红绸':'松开展翼，下潜避开','miss');
    }else{
      if(!this.burst)this.streak=0;
      if(struck)this.say('冲破红绸','dodge');
    }
    this.next++;this.magnet=0;this.guided=false;
  }
  step(o:Orders){
    if(this.status!=='playing')return;
    this.ticks++;
    if(this.pulse)this.pulse--;
    if(this.hurt)this.hurt--;
    if(this.pounce)this.pounce--;
    if(this.magnet)this.magnet--;
    if(this.ready)this.ready--;
    if(this.dashWait)this.dashWait--;
    if(this.burst)this.burst--;
    if(this.boost)this.boost--;
    if(o.slot!==undefined&&Number.isInteger(o.slot)&&this.leg.party[o.slot]&&o.slot!==this.slot){
      this.slot=o.slot;this.sounds.push('switch');
    }
    const m=this.mark,p=m&&target(m,this.ticks);
    if(o.cast&&!this.ready&&m){
      this.guided=true;this.magnet=pullTime;this.ready=recharge;
      this.say('风筝牵引','cast');
    }
    if(o.evade&&!this.dashWait){
      this.burst=dashTime;this.dashWait=164;this.hurt=0;
      this.sounds.push('dodge');
    }
    // x,h are offsets from the same curved surface that the artwork samples.
    // A held wing trims to the upper slipstream. Releasing it drops the rider.
    const pulled=this.magnet&&p;
    const steer=pulled?limit((pulled.x-this.x)*.72,-1,1):limit(o.x,-1,1);
    const move=limit((o.z-.08)/.49);
    const shelter=m?.kind==='relay'?limit((m.z-this.z-12)/12):1;
    const breath=m?.weather===9?1.95*Math.sin(this.ticks*.041):0;
    const gust=!pulled&&move?(this.track.wind(this.z)+breath)*shelter:0;
    const grip=m?.weather===10&&!pulled&&m.kind!=='relay'?.138:.265;
    this.vx+=(steer*9.9+gust-this.vx)*grip;
    this.x=limit(this.x+this.vx/60,-border,border);
    if(Math.abs(this.x)===border)this.vx=0;
    const lift=pulled?pulled.h>height/2:o.act||o.press;
    if(lift){
      if(!this.h)this.vy=10.6;
      const ceiling=height-this.h;
      this.vy+=(limit(ceiling*5,0,9)-this.vy)*.18;
    }else this.vy=Math.max(-11,this.vy-.425);
    this.h=limit(this.h+this.vy/60,0,height);
    if(this.h===0||this.h===height)this.vy=0;
    // z is an integer odometer. Even a tailwind, a baton pass and a dash on
    // the same step cannot exceed 300 mm. No other operation advances it.
    const cruise=this.hurt?124:this.burst||this.boost?maxStride:this.h>.22||this.flying?253:229;
    const desired=Math.round(cruise*move);
    this.stride=limit(desired,this.stride-24,this.stride+(this.burst?44:11));
    const remaining=m?Math.round(m.z*1000)-this.distance:Infinity;
    if(m?.kind==='relay'&&!this.aligned(m)){
      // Catch the player upstream rather than respawning them behind the
      // lantern. Steering, climbing, diving and wind assist remain live.
      this.stride=Math.min(this.stride,Math.max(0,Math.ceil((remaining-2950)*.085)));
    }
    this.distance=Math.min(this.track.finish,this.distance+limit(this.stride,0,maxStride));
    if(m&&this.distance>=Math.round(m.z*1000))this.cross(m);
    if(this.distance===this.track.finish&&this.lights===this.track.handovers){
      this.status='clear';this.sounds.push('reveal');
      this.score+=1000+this.lights*60;
    }
  }
  pose():Pose{
    const {x,h,z,track}=this,ground=track.y(z);
    const yaw=Math.atan((track.x(z+3)-track.x(z-3))/6+this.vx*.042);
    const surf=track.at(z)==='溪';
    const clip=this.hurt>16?'Hurt':this.wings?'Glide':this.h>0?'Jump':surf?'Drive':this.stride?'Run':'Idle';
    return {slot:this.slot,x:track.x(z)+x,y:ground+h,z,yaw,clip,ground:this.flying?undefined:ground};
  }
  hint(){
    const m=this.mark;
    if(!m)return this.leg.clue+' · 穿过灯架';
    if(!this.distance)return m.high?'向前推赶路，按住展翼飞高':'向前推赶路，松开展翼贴低';
    const dx=target(m,this.ticks).x-this.x;
    if(this.magnet)return '牵引中 · 保持前进';
    if(m.kind==='relay'){
      const steer=Math.abs(dx)<this.spread*.82?'':dx<0?'向左 · ':'向右 · ';
      if(this.aligned(m))return this.slot!==this.lastSlot?'已对准 · 前进接灯':'已对准 · 前进接灯，换人可续冲';
      return steer+(m.high?'按住展翼接高灯':'松开展翼接低灯')+(!this.ready?'，或牵引':'');
    }
    if(!this.stride)return '向前推赶路，左右调整方向';
    if(!this.letters&&!this.guided&&this.fold===(m.high?2:1)){
      return (m.high?'展翼穿高金环':'松开展翼穿低金环')+' · 不牵引，合成风信';
    }
    if(this.catReady&&m.kind==='hunt')return '展翼接高环 · 小满能捡回偏开的环';
    if(this.centres>=3&&!this.highCentres&&m.high&&!this.guided)return '展翼对准高空白星 · 不用牵引';
    if(doubleSilk(m))return '双闸 · 看箭头升降，或冲刺穿过';
    if(m.weather===5&&(m.kind==='hurdle'||m.kind==='swoop'))return '布边在动 · 顺着箭头穿过';
    if(m.kind==='hurdle')return '按住展翼飞过红绸，或冲刺穿过';
    if(m.kind==='swoop')return '松开展翼钻过红绸，或冲刺穿过';
    if(m.kind==='hunt'&&[3,6,8,11].includes(m.weather))return '看准过线方向 · 牵引追环';
    if(m.weather===9)return '龙息会吹偏纸鸢，左右抵住风';
    if(m.weather===10)return '霜冻路滑，转向时提前松手';
    if(this.centres<4&&!this.guided&&m.kind==='fork')return this.onStar?'对准白星 · 保持航向':'自己对准金环白星，穿心刷新牵引';
    if(m.kind==='hunt')return m.high?'展翼追上游动的金环':'贴低追上游动的金环';
    return '金环续冲，青环稳行';
  }
  meter():Meter{
    const skilled=this.letters>0&&this.centres>=4&&this.highCentres>0&&(this.gold>=20||this.gold>=16&&this.assists>=2);
    const stars=this.status==='clear'?(skilled?3:this.gold>=8&&this.letters?2:1):0;
    return {
      progress:this.distance/this.track.finish,stars,score:this.score,
      aim:terrain[this.track.at(this.z)]+' · 灯'+this.lights+'/'+this.track.handovers+' 金'+this.gold+(this.centres>=4&&!this.highCentres?' 缺高星':' 心'+Math.min(4,this.centres)+'/4')+' 棒'+Math.min(2,this.assists)+'/2',
      hint:this.hint(),power:1-this.ready/recharge,flash:this.pulse?this.note:undefined
    };
  }
  probe(){
    const m=this.mark;
    return {z:this.z,x:round(this.x),height:round(this.h),speed:this.stride*.06,
      land:this.track.at(this.z),lights:this.lights,gold:this.gold,centres:this.centres,highCentres:this.highCentres,onStar:this.onStar,crashes:this.crashes,assists:this.assists,
      letters:this.letters,fold:this.fold,mail:this.mail,saves:this.saves,deputy:this.deputy,
      next:m?{...target(m,this.ticks),kind:m.kind,ahead:round(m.z-this.z)}:null};
  }
}
export function create(leg:Leg){return new Wind(leg);}
