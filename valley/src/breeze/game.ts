import {advance,arrive,basket,bearing,bound,catchY,curve,gravity,reach,step,toss,wall,wing,
  type Aim,type Parcel,type Point} from './arc.ts';
import {scoreBook,trinket,type Round,type Choice} from './route.ts';

export type Phase='rain'|'return'|'held'|'soar'|'away'|'dropped'|'done';
export type Kind='ready'|'basket'|'centre'|'throw'|'miss'|'bank'|'brush'|'gift'|'perfect'|'turn'|'bow';
export type Event=Point&{kind:Kind;frame:number;number:number};
export type Result={
  choice:Choice;ticks:number;throws:number;misses:number;steady:number;precise:number;
  banks:number;relay:number;help:number;score:number;stars:number;
};
const bell=(p:number)=>1-(1-Math.min(1,p))**3;

// One horizontal integrator for the player and the preview of a catch.
// Calling with a copy must never consume an actual pointer destination.
function stride(body:{center:number;speed:number},heading:number,destination?:number){
  let velocity=heading*5.42;
  if(destination!==undefined){
    const gap=destination-body.center;
    if(Math.abs(gap)<.018){body.center=destination;body.speed=0;return;}
    velocity=bound(gap*12,-5.65,5.65);
  }
  body.speed+=bound(velocity-body.speed,-.73,.73);
  const x=body.center+step*body.speed;
  if(destination!==undefined&&(x-destination)*(body.center-destination)<0){
    body.center=destination;body.speed=0;return;
  }
  body.center=bound(x,-reach,reach);
  if(Math.abs(body.center)===reach)body.speed=0;
  return destination;
}
export class WindGame{
  readonly n:number;
  readonly list:readonly Round[];
  ticks=0;
  at=0;
  phase:Phase='rain';
  choice?:Choice;
  parcel!:Parcel;
  center=0;
  speed=0;
  aim:Aim={turn:0,pull:.625};
  queued=false;
  pulling=false;
  spot=0;
  drift=0;
  blows=0;
  caught=0;
  clean=0;
  routed=0;
  quick=0;
  misses=0;
  missesHere=0;
  shots=0;
  off=0;
  attempts=0;
  helping=0;
  perfect=false;
  used=false;
  score=0;
  ripple=100;
  spring=100;
  private catchOffset=0;
  private pending?:Choice;
  private strikes=0;
  private heading=0;
  private destination?:number;
  private events:Event[]=[];
  constructor(day:number){
    this.n=day;this.list=scoreBook(day);
    this.fall(true);
  }
  get round(){return this.list[this.at];}
  get last(){return this.round.choice;}
  get time(){return this.ticks*step;}
  get token(){return trinket(this.n,this.at);}
  get loaded(){return this.phase==='held';}
  get ready(){return this.loaded&&this.ripple>=9;}
  get falling(){return this.phase==='rain'||this.phase==='return';}
  get airborne(){return this.phase==='rain'||this.phase==='soar'||this.phase==='return';}
  get hand(){return this.loaded?this.aim.pull:0;}
  get radius(){return (this.n===1?.798:.69)+Math.min(.17,this.missesHere*.053);}
  get half(){return wing+(this.n===8?.148:0)+Math.min(.32,this.missesHere*.115);}
  get bed(){
    if(this.loaded)return .84+(basket(this.aim.pull)-.84)*bell(this.ripple/9);
    return .84+.47*Math.exp(-this.spring*.085)*Math.sin(this.spring*.43);
  }
  get rim(){return 1.093+this.hand*.128+Math.max(0,this.bed-.84)*.214;}
  get strike(){return Math.max(0,1-this.spring*.044);}
  get heldAim(){return this.pending;}
  get result():Result|undefined{
    if(this.phase!=='done'||!this.choice)return;
    const stars=this.clean*2>=this.list.length&&this.misses===0&&this.helping===0?
      3:this.misses<=this.list.length&&this.clean+this.routed+this.caught>0?2:1;
    return {choice:this.choice,ticks:this.ticks,throws:this.shots,misses:this.misses,steady:this.caught,
      precise:this.clean,banks:this.routed,relay:this.quick,help:this.helping,score:this.score,stars};
  }
  get forecast(){
    if(this.loaded)return curve(this.center,this.aim,this.round,this.time+Math.max(0,9-this.ripple)*step,this.radius);
    if(!this.queued&&!this.pulling)return;
    const contact=this.contact();
    if(!contact)return;
    const p={center:this.center,speed:this.speed};
    let destination=this.destination;
    for(let i=0;i<contact.frames;i++)destination=stride(p,this.heading,destination);
    if(Math.abs(p.center-contact.x)>this.half)return;
    return curve(p.center,this.aim,this.round,this.time+(contact.frames+9)*step,this.radius);
  }
  get landing(){return this.contact()?.x;}
  private contact(){
    if(!this.airborne)return;
    const p={...this.parcel};
    for(let i=1;i<=163;i++){
      if(this.phase==='soar'){
        advance(p,this.round);
        if(arrive(p,this.round,this.time+i*step,this.radius))return;
      }else this.advanceFall(p);
      if(p.vy<=0&&p.y<=catchY)return {x:p.x,frames:i};
    }
  }
  private advanceFall(p:Parcel){
    p.x+=step*(p.vx+this.drift*step*.5);p.vx+=step*this.drift;
    p.y+=step*(p.vy-gravity*.68*step*.5);p.vy-=step*gravity*.68;
  }
  take(){
    const list=this.events;this.events=[];return list;
  }
  private emit(kind:Kind){
    const {x,y}=this.parcel;
    this.events.push({kind,frame:this.ticks,number:this.at,x,y});
  }
  private fall(fresh:boolean){
    this.phase=fresh?'rain':'return';
    this.off=0;
    const r=this.round,delay=fresh?1.56:1.13;
    const h=fresh?5.84:4.72;
    this.spot=fresh?r.fall:bound(this.center+(r.fall-this.center)*.19,-reach,reach);
    this.drift=fresh?r.wind*.71:0;
    const vx=this.drift*delay*.42;
    const vy=(catchY-h)/delay+gravity*.68*delay*.5;
    this.parcel={x:this.spot-vx*delay-this.drift*delay*delay*.5,y:h,vx,vy,brush:0,bank:0};
    // Keep the falling parcel inside the frame on a strong crosswind.
    if(Math.abs(this.parcel.x)>wall-.38){
      this.parcel.x=Math.sign(this.parcel.x)*(wall-.38);
      this.parcel.vx=(this.spot-this.parcel.x)/delay-this.drift*delay*.5;
    }
    if(fresh){
      this.attempts=this.missesHere=0;this.used=false;
      this.perfect=false;this.strikes=0;
      this.resetAim();this.emit(this.last?'turn':'ready');
    }
  }
  steer(direction:number){
    // Releasing a keyboard direction must not cancel a pointer target.
    this.heading=bound(direction,-1,1);
    if(this.heading!==0)this.destination=undefined;
  }
  walkTo(x:number){
    this.heading=0;this.destination=bound(x,-reach,reach);
  }
  stop(){this.heading=0;this.destination=undefined;this.pulling=this.queued=false;}
  aimAt(turn:number,pull:number){
    if(this.phase==='done'||this.phase==='away'||this.queued)return;
    this.pending=undefined;
    this.aim={turn:bound(turn,-1,1),pull:bound(pull,0,1)};
  }
  resetAim(){
    this.pending=undefined;this.pulling=this.queued=false;
    this.aim={turn:0,pull:.625};
  }
  suggest(pick:Choice=1){
    if(!this.loaded||this.queued||!this.last&&pick===2)return false;
    const wanted=bearing(this.center,this.round,this.time+Math.max(0,9-this.ripple)*step,pick,this.radius);
    if(!wanted)return false;
    if(!this.used)this.helping++;
    this.used=true;this.aim=wanted;this.pending=pick;
    return true;
  }
  // The guide chooses a bearing once. It never follows a moving target,
  // and one more pull immediately hands aiming back to the player.
  serve(){
    this.pulling=false;
    if(this.ready)this.release();
    else if(this.loaded||this.airborne)this.queued=true;
  }
  private release(){
    this.queued=false;this.pending=undefined;
    this.parcel=toss(this.center,this.aim);
    this.phase='soar';this.shots++;this.attempts++;
    this.spring=this.off=0;this.emit('throw');
  }
  private receive(){
    const dx=this.parcel.x-this.center;
    if(Math.abs(dx)>this.half){
      this.phase='dropped';this.off=0;
      this.misses++;this.missesHere++;
      this.emit('miss');this.resetAim();
      return;
    }
    this.phase='held';this.ripple=this.off=0;this.catchOffset=dx;
    this.perfect=Math.abs(dx)<.431;
    if(this.perfect&&!this.missesHere&&!this.attempts)this.caught++;
    this.emit(this.perfect?'centre':'basket');
  }
  private deliver(pick:Choice,precise:boolean){
    this.phase='away';this.off=0;
    this.strikes=this.parcel.bank;
    if(precise)this.clean++;
    if(this.strikes)this.routed++;
    if(this.ripple<=38)this.quick++;
    const neat=precise?40:0,bank=this.strikes?25:0,fast=this.ripple<=38?15:0;
    this.score+=100+neat+bank+fast+(this.perfect?20:0)+(this.attempts===1?25:0);
    if(this.last)this.choice=pick;
    this.emit(precise?'perfect':'gift');this.resetAim();
  }
  private move(){
    this.destination=stride(this,this.heading,this.destination);
  }
  step(){
    if(this.phase==='done')return;
    ++this.ticks;++this.off;++this.spring;
    // The silk takes nine frames to settle. Once a shot has been committed
    // the contact point is pinned to the visible bearing until release.
    if(this.loaded&&this.queued)this.speed=0;else this.move();
    const p=this.parcel,r=this.round;
    if(this.phase==='held'){
      this.ripple++;
      p.x=this.center+this.catchOffset*(1-bell(this.ripple/9));
      p.y=this.bed+.31;
      if(this.queued&&this.ready)this.release();
      return;
    }
    if(this.phase==='away'){
      if(this.off>=31){
        if(this.choice){this.phase='done';this.stop();this.emit('bow');}
        else{this.at++;this.fall(true);}
      }
      return;
    }
    if(this.phase==='dropped'){
      p.y+=p.vy*step;
      if(this.off>=22)this.fall(false);
      return;
    }
    if(this.phase==='soar'){
      const bank=p.bank,brush=p.brush;
      advance(p,r);
      if(p.bank!==bank)this.emit('bank');
      if(p.brush!==brush)this.emit('brush');
      const hit=arrive(p,r,this.time,this.radius);
      if(hit){this.deliver(hit.pick,hit.bull);return;}
    }else this.advanceFall(p);
    if(p.y<=catchY&&p.vy<=0)this.receive();
  }
}
