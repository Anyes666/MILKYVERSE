import type {StarId} from '../characters.ts';
import type {Reply} from '../voyage/book.ts';
import type {BlockState} from './block.ts';
import type {Side} from './book.ts';

type Point={x:number;y:number};
type Press={x:number;y:number;offset:Point;target:number;goal:Reply;reported:boolean;resting:boolean;moved:boolean};
type Sound='pickup'|'tick'|'place'|'undo';
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
const chase=(v:number,to:number,step:number)=>v+clamp(to-v,-step,step);
const finite=(p:Point)=>Number.isFinite(p.x)&&Number.isFinite(p.y);
const side=(x:number):Reply=>x<0?1:x>0?2:0;
const sign=(which:Reply)=>which===1?-1:which===2?1:0;
const {PI,abs,sin,cos}=Math;

// One unit is the span from the handle to a destination. Screen Y points down.
// Each route follows a different piece of handiwork: a lock turns, a pen rubs
// several times, and the two points on the switch leave the same short stem.
export function track(id:StarId,value:number):Point{
  const t=abs(value),s=Math.sign(value),arc=sin(t*PI);
  let x=t,y=0;
  switch(id){
    case 'sunny':y=value<0?.15*sin(t*PI*1.38)-.24*t:.062*sin(t*PI*2)+.08*t;break;
    case 'eve':y=value<0?-.33*arc-.065*t:-.126*sin(t*PI*5)-.04*t;break;
    case 'verna':x=.93*sin(t*PI*.556);y=-.71*(1-cos(t*PI*.556));break;
    case 'peach':y=(value<0?-.13:.115)*sin(t*PI*5)+.07*t;break;
    case 'aster':x=clamp((t-.1)/.9);y=.125*clamp(t*10)-.157*x;break;
    case 'shiori':y=value<0?-.23*arc-.2*t:.14*arc-.13*t;break;
    case 'mio':x=clamp((t-.18)/.82);y=.18*clamp(t/.18)-.295*x-(value<0?.16:0)*sin(x*PI);break;
    case 'milu':y=value<0?.2*sin(t*PI*2.24)+.1*t:.22*arc-.295*t*t;break;
    case 'serenna':y=value<0?-.44*t+.085*sin(t*PI*3):.212*t-.09*arc;break;
  }
  return {x:s*x,y};
}
function near(id:StarId,p:Point,last:number){
  let best=Infinity,place=last;
  // Flat or rising parts of a curve are deliberately generous on a phone.
  for(let i=-44;i<=44;++i){
    const v=i/44,q=track(id,v);
    const cost=(q.x-p.x)**2+.68*(q.y-p.y)**2+.004*(v-last)**2;
    if(cost<best){best=cost;place=v;}
  }
  return place;
}
export function mounted(which:Reply,age:number):BlockState{
  return {side:which,age,slide:sign(which),lift:which?1:0,settle:which?1:0};
}

export class Hand{
  readonly id:StarId;
  readonly value:BlockState=mounted(0,0);
  private sound:(effect:Sound)=>void;
  private point:(n:Reply)=>void;
  private press?:Press;
  private touched=false;
  private target=0;
  private home=false;
  private preview:Reply=0;
  private notch=0;
  private restoring:Reply=0;
  constructor(id:StarId,sound:(effect:Sound)=>void=()=>{},point:(n:Reply)=>void=()=>{}){
    this.id=id;this.sound=sound;this.point=point;
  }
  get holding(){return !!this.press;}
  get lifted(){return this.touched;}
  get aimed(){return this.preview;}
  get finished(){return this.value.side!==0&&this.preview===this.value.side&&this.value.settle>=1;}
  get nub(){return track(this.id,this.value.slide);}
  private take(){
    if(this.touched)return;
    this.touched=true;this.home=false;this.sound('pickup');this.point(0);
  }
  start(at:Point){
    if(this.press||!finite(at))return false;
    this.take();
    this.press={...at,offset:this.nub,target:this.target,goal:this.preview,
      reported:this.preview===this.value.side||this.preview===this.restoring,resting:this.finished,moved:false};
    this.target=this.value.slide;return true;
  }
  drag(at:Point){
    const p=this.press;if(!p||!finite(at))return;
    const x=at.x-p.x,y=at.y-p.y;
    if(!p.moved&&Math.hypot(x,y)<.064)return;
    p.moved=true;
    const q={x:p.offset.x+x,y:p.offset.y+y};
    const v=near(this.id,q,this.target);
    this.aim(v,0);
  }
  end(){
    const p=this.press;if(!p)return;
    this.press=undefined;
    if(!p.moved){
      if(p.resting)this.aim(0,0);
      else this.target=p.target;
      return;
    }
    if(abs(this.target)>=.72)this.move(side(this.target) as Side);
    else if(abs(this.target)<.09)this.aim(0,0);
  }
  cancel(){
    const p=this.press;if(!p)return;
    this.press=undefined;this.aim(p.target,p.goal);
    if(p.reported&&this.value.side!==p.goal)this.restoring=p.goal;
  }
  // Arrow keys, tapping either end and single-switch controls use the same
  // transitions. Nothing here is allowed to commit a journey response.
  move(to:Side){
    if(to!==1&&to!==2)return;
    this.press=undefined;this.take();this.aim(sign(to),to);
  }
  private aim(t:number,which:Reply){
    this.target=t;this.preview=which;this.restoring=0;
  }
  reset(){
    this.press=undefined;this.touched=false;this.home=true;
    this.sound('undo');this.aim(0,0);
  }
  step(dt:number,still=false){
    if(!(dt>0)||!Number.isFinite(dt))return;
    const q=this.value;
    if(!still)q.age+=dt;
    if(q.side&&q.side!==this.preview){
      q.settle=chase(q.settle,0,still?1:dt*4.9);
      if(q.settle>0)return;
      q.side=0;
    }
    q.lift=chase(q.lift,this.touched?1:0,still?1:dt*3.5);
    if(q.lift>.3||this.home){
      const travel=this.press?6.45:this.id==='eve'||this.id==='peach'?1.125:1.66;
      q.slide=chase(q.slide,this.target,still?2:dt*travel);
      const level=Math.trunc(q.slide*3.95);
      if(this.notch!==level){
        if(!this.home)this.sound('tick');
        this.notch=level;
      }
    }
    if(!this.press&&this.preview&&q.slide===sign(this.preview)&&!q.side&&q.lift===1){
      q.side=this.preview;
      if(this.restoring!==this.preview){this.sound('place');this.point(this.preview);}
      this.restoring=0;
    }
    if(q.side)q.settle=clamp(q.settle+(still?1:dt/1.4));
  }
}
