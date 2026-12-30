import type {CharacterId} from '../characters.ts';
import type {Orders} from './base.ts';
import type {Voyage} from './book.ts';
import script from '../../art/night-script.json' with {type:'json'};

export type Dot={x:number;z:number};
export type Step=Dot&{yaw:number};
export type MeetPhase='draw'|'change'|'answer'|'close'|'done';
export type MeetingSound='step'|'catch'|'replay'|'wait'|'dash'|'together'|'end';
export const meetings=script.meetings.map(m=>({...m,pair:m.pair as [CharacterId,CharacterId]}));

// x is a distance from the stream down the middle, in metres. Each pair
// has different turns, rests and long stretches. The second reply folds
// both patterns across the middle of their respective paths.
const paths:readonly [number[],number[]][]=[
  [[3.2,2,4.3,2.1],[3.2,2,4.3,2.1]],
  [[3.2,2,2.6,4.9,2.2],[2.5,4,2.4,4.7,2.2]],
  [[1.8,3,5,3.3,1.8],[4.7,3,1.9,3.4,2.3]],
  [[1.8,4.6,5.2,2.1,3.6,2],[2.7,4.9,2.7,2.1,4.4,2]],
  [[2.6,5.3,2.1,5.2,2.4],[3.8,1.7,4.5,1.8,2.4]],
  [[2.3,4.9,2.9,5.3,4.1,1.8],[4.6,5.3,3,1.7,4.2,1.8]],
  [[5,2.2,4.4,5.1,1.7,3,1.9],[1.8,4.8,2.7,5,2.7,3.2,1.9]],
  [[3.5,1.7,3.3,5.3,3.1,1.8],[5,3.6,1.8,3.5,5.1,1.8]],
  [[2,2,5.1,5.1,2,2,2.8],[4.4,1.8,2.6,4.6,2.1,3,2.8]],
  [[3.5,2,5,2.6,4.4,2.3],[2.7,4.3,3.4,1.7,4.6,2.3]],
  [[1.7,3.1,4.9,5.1,3.6,1.7,2.4],[5.2,3.5,1.8,3.7,5.1,3.5,2.4]],
  [[2,4.7,1.9,3,4.8,5.1,2.1],[4.6,3.1,1.9,5,3,1.7,2.1]],
  [[2,4,2,4.7,1.9,5.1,3.4,1.7],[5,2,4,1.8,4.2,3.7,2.2,1.7]]
];
export const stepsIn=(chapter:number)=>paths[chapter]?.[0].length??0;
export function openMeeting(v:Voyage,chapter:number){
  return Number.isInteger(chapter)&&chapter>=0&&chapter<meetings.length&&(chapter===0||!!v.pages[4*chapter]?.reply);
}
export function rating(chapter:number,matched:number){
  if(!Number.isInteger(chapter)||!Number.isInteger(matched)||matched<0||matched>stepsIn(chapter)||!stepsIn(chapter))return 0;
  return matched===stepsIn(chapter)?3:matched>=Math.ceil(stepsIn(chapter)/2)?2:1;
}
export const togetherRadius=1.06;
export const withinBeat=(chapter:number)=>chapter===0?69:chapter<3?50:chapter<6?27:chapter<9?13:10;
export function layout(chapter:number,pick:1|2){
  return paths[chapter].map((p,side)=>p.map((x,i)=>({
    x:(side?1:-1)*(pick===2&&i!==p.length-1?7-x:x),z:-11.5+22*i/p.length+22/p.length
  })));
}
const origin=(side:number):Step=>({x:side?3.2:-3.2,z:-11.5,yaw:0});
const dist=(a:Dot,b:Dot)=>Math.hypot(a.x-b.x,a.z-b.z);
const bound=(x:number,a:number,b:number)=>Math.max(a,Math.min(x,b));

// Pausing to look around does not produce a long wait on the way back.
// Keep at most half a second of footfall silence per stop. An unusually
// long detour is thinned evenly, retaining both endpoints and all stops.
class PathTape{
  points:Step[];
  private spacing=1;
  private age=0;
  private idle=0;
  constructor(first:Step){this.points=[{...first}];}
  push(p:Step,landed:boolean){
    const tail=this.points[this.points.length-1];
    this.idle=dist(tail,p)<.0001?this.idle+1:0;
    if(!landed&&(this.idle>30||++this.age%this.spacing))return;
    if(this.points.length>=900){
      this.points=this.points.filter((_,i)=>i%2===0);
      this.spacing*=2;
    }
    this.points.push({...p});
  }
  get frames(){return Math.min(540,this.points.length-1);}
  at(n:number):Step{
    const t=bound(n/Math.max(1,this.frames),0,1)*(this.points.length-1);
    const a=this.points[Math.floor(t)],b=this.points[Math.ceil(t)],f=t%1;
    const angle=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
    return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,yaw:a.yaw+angle*f};
  }
}
export class MeetingGame{
  readonly chapter:number;
  readonly paths:Dot[][];
  phase:MeetPhase='draw';
  feet:Step=origin(0);
  partner:Step=origin(0);
  index=0;
  ticks=0;
  moving=false;
  otherMoving=false;
  results:number[]=[];
  private taken:PathTape[]=[];
  private running=false;
  private beat=0;
  private response=0;
  private arrived=0;
  private streak=0;
  private dashing=0;
  private haste={x:0,z:1};
  private wait=0;
  charge=true;
  dashReady=true;
  veil=0;
  flash='';
  flashLeft=0;
  sound:(s:MeetingSound)=>void=()=>{};
  constructor(chapter:number,pick:1|2){
    if(!Number.isInteger(chapter)||!stepsIn(chapter)||(pick!==1&&pick!==2))throw RangeError('没有这场约定');
    this.chapter=chapter;this.paths=layout(chapter,pick);
    this.taken.push(new PathTape(this.feet));
  }
  get count(){return this.paths[0].length;}
  get earned(){return this.results.filter(x=>Math.abs(x)<=withinBeat(this.chapter)).length;}
  get side(){return Number(this.phase==='answer'||this.phase==='close'||this.phase==='done');}
  get goal():Dot|undefined{return this.paths[this.side][this.index];}
  get atGoal(){return !!this.arrived;}
  get waiting(){return this.wait>0;}
  get otherReady(){return this.phase==='answer'&&this.response>=this.taken[this.index].frames;}
  get repeated(){return this.running;}
  get sprinting(){return this.dashing>0;}
  get tape(){return this.taken.map(p=>p.points);}
  get pace(){return this.beat;}
  private notice(text:string){this.flash=text;this.flashLeft=48;}
  private stepFeet(o:Orders,goal:Dot){
    const p=this.feet;
    let dx=Number.isFinite(o.x)?bound(o.x,-1,1):0;
    let dz=Number.isFinite(o.z)?bound(o.z,-1,1):0;
    const d=Math.hypot(dx,dz),near=dist(p,goal);
    if(d>1){dx/=d;dz/=d;}
    if(this.dashReady&&(o.press||o.evade)){
      this.dashReady=false;this.dashing=19;
      this.haste=d>.25?{x:dx/Math.min(d,1),z:dz/Math.min(d,1)}:{x:(goal.x-p.x)/near,z:(goal.z-p.z)/near};
      this.sound('dash');
    }
    const burst=this.dashing>0;
    if(burst){this.dashing--;dx=this.haste.x;dz=this.haste.z;}
    const speed=(burst?8.6:4.65)/60;
    const x=bound(p.x+dx*speed,this.side?.93:-6.25,this.side?6.25:-.93);
    const z=bound(p.z+dz*speed,-12.33,12.33);
    this.moving=Math.hypot(x-p.x,z-p.z)>.0001;
    if(this.moving)p.yaw=Math.atan2(x-p.x,z-p.z);
    p.x=x;p.z=z;
  }
  private resetStep(){
    this.index++;this.dashing=0;this.wait=0;this.dashReady=true;this.charge=true;
    this.beat=this.response=this.arrived=0;
  }
  private lead(o:Orders,goal:Dot){
    this.stepFeet(o,goal);
    if(!this.running&&!this.moving)return;
    this.running=true;
    const arrived=dist(this.feet,goal)<=togetherRadius;
    this.taken[this.index].push(this.feet,arrived);
    if(!arrived)return;
    this.resetStep();
    if(this.index<this.count){
      this.taken.push(new PathTape(this.feet));this.sound('step');
    }else{
      this.sound('replay');this.phase='change';this.veil=54;this.moving=false;
      this.notice('脚印已留好');
    }
  }
  private join(o:Orders,goal:Dot){
    if(!this.arrived)this.stepFeet(o,goal);
    else this.moving=false;
    if(!this.running&&!this.moving)return;
    this.running=true;this.beat++;
    const tape=this.taken[this.index];
    if(this.charge&&o.cast&&!this.arrived&&!this.otherReady){this.charge=false;this.wait=48;this.sound('wait');}
    if(this.wait>0&&!this.arrived)this.wait--;
    else if(!this.otherReady){
      this.response++;
      const p=tape.at(this.response);
      this.otherMoving=dist(p,this.partner)>.0001;
      this.partner=p;
    }
    if(this.otherReady&&!this.stoppedAt)this.stoppedAt=this.beat;
    if(!this.arrived&&dist(this.feet,goal)<=togetherRadius){
      this.arrived=this.beat;this.dashing=0;this.wait=0;
      if(!this.otherReady)this.sound('step');
    }
    // The first arrival is held on the lit step until the other arrives.
    // A slow player can finish the story even with no perfect footsteps.
    if(!this.arrived||!this.otherReady)return;
    const offset=this.arrived-this.stoppedAt;
    this.results.push(offset);
    const close=Math.abs(offset)<=withinBeat(this.chapter);
    this.streak=close?this.streak+1:0;
    this.sound(close?'together':'catch');
    this.notice(close?this.streak>1?`合拍 × ${this.streak}`:'刚好同一步':(offset>0?'伙伴等到了你':'你等到了伙伴'));
    this.resetStep();this.stoppedAt=0;
    if(this.index===this.count){
      this.phase='close';this.veil=78;this.moving=this.otherMoving=false;this.sound('end');
      this.feet.yaw=-Math.PI*.62;this.partner.yaw=Math.PI*.62;
    }
  }
  private stoppedAt=0;
  step(input:Orders){
    if(this.phase==='done')return;
    this.ticks++;this.otherMoving=false;
    if(this.flashLeft&&!--this.flashLeft)this.flash='';
    if(this.phase==='change'){
      if(--this.veil===27){
        this.feet=origin(1);this.partner=origin(0);this.index=0;this.running=false;
      }
      if(!this.veil)this.phase='answer';
      return;
    }
    if(this.phase==='close'){if(!--this.veil)this.phase='done';return;}
    const target=this.goal!;
    if(this.phase==='draw')this.lead(input,target);
    else this.join(input,target);
  }
}
