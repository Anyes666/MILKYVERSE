import {limit,tau,type Leg,type Point} from '../base.ts';
import {distance,pace,type Crossing,type Spot} from './route.ts';

// A pursuit starts only on open water. Reserve room for the first *visible*
// passenger as well as for the next fight, even at maximum axle speed.
export const forwardReach=5.85;
export const pickupRadius=1.21;
export const fireLimit=3;
export const starTeam=2,starFire=12;
export const dangerNames=['','扑灯影','倒雨珠','花钟针','飞闸','滚线轴','假路标','退信','逆行灯','落石','冰棱','空车票'];

export function opening(leg:Leg,gate:Crossing,index:number,light:Spot){
  // Leave a whole bend quiet every few crossings. Let the first two show
  // both kinds of defence before introducing a longer rest.
  if(index>2&&(index+leg.station)%5===0&&!gate.last)return 0;
  let end=gate.at;
  for(const g of gate.guests)end=Math.min(end,g.z-forwardReach);
  const budget=Math.floor((end-light.z)/pace)-30;
  if(budget<108-leg.level*4)return 0;
  const variation=((index*5+leg.station+leg.choice)%4)*12;
  return Math.min(budget,278-17*leg.level-variation);
}

// A red pursuer follows the bowl's moving light. Its centre crosses the
// guard circle exactly once, then hits the rim. The same points and two
// radii drive drawing, the counter window and the impact.
const rim=.84;
export const closeRadius=1.5;
export class Pursuit implements Point{
  x=0;y=0;z=0;
  readonly kind:number;
  readonly side:number;
  readonly name:string;
  readonly radius:number;
  readonly total:number;
  readonly window:number;
  readonly trail:Point[]=[];
  left:number;
  constructor(leg:Leg,light:Spot,kind:number,index:number,total:number){
    this.kind=kind;this.name=dangerNames[kind];
    this.side=Math.abs(light.x)>.7?-Math.sign(light.x):((index+leg.station+leg.choice)%2?1:-1);
    this.radius=leg.chapter===1?3.12:2.8;
    this.window=leg.chapter===1?58:47-leg.level*3;
    this.total=this.left=total;
    this.locate(light);
  }
  gold(light:Spot){return distance(this,light)<=this.radius+1e-8;}
  close(light:Spot){return distance(this,light)<=closeRadius+1e-8;}
  step(light:Spot){
    this.trail.unshift({x:this.x,y:this.y,z:this.z});
    if(this.trail.length>22)this.trail.pop();
    this.left--;
    this.locate(light);
    return distance(this,light)<=rim+1e-8;
  }
  private locate(light:Spot){
    const u=1-this.left/this.total;
    const a=tau*u,wave=Math.sin(a),side=this.side;
    let angle=.48+.26*wave,height=.82+.12*Math.cos(2*a);
    let travel=limit(1-(this.left-this.window)/(this.total-this.window));
    // Rise with the upside-down rain, tick with the flower clock, wind
    // across the seam or come up behind the last carriage.
    switch(this.kind){
      case 2:height+=1.15*Math.sin(a*.5);angle=.14+.5*wave;break;
      case 3:travel-=Math.sin(travel*10*Math.PI)/(10*Math.PI);angle=.57-.6*u;break;
      case 4:travel*=travel;angle=.13;break;
      case 5:angle=.2+.52*Math.sin(a*2);height=.6;break;
      case 6:angle=-.47-.1*wave;break;
      case 7:angle=.45+.34*Math.cos(a);height+=.38*Math.sin(3*a);break;
      case 8:angle=.67-.98*travel;break;
      case 9:height=.7+Math.abs(Math.sin(3*Math.PI*u))*(1.3-u);angle=.34;break;
      case 10:angle=.58;travel=1-(1-travel)**1.5;break;
      case 11:angle=.09-.42*wave;height+=.24*Math.cos(3*a);break;
    }
    const start=limit(5.96-side*light.x,this.radius+.82,5.39);
    const r=this.left>this.window?this.radius+(start-this.radius)*(1-travel)
      :rim+(this.radius-rim)*this.left/this.window;
    // The right bank sits over the touch buttons. Keep the rear approach
    // on the same circle while clearing the player's thumb.
    if(side>0&&r>1.1)angle=Math.max(angle,-Math.asin(1.1/r));
    this.x=light.x+side*r*Math.cos(angle);
    this.z=light.z+r*Math.sin(angle);
    this.y=height;
  }
}
