import {clamp,distance,facing,type Point,type WorldData} from './world.ts';

type Gate=WorldData['course'][number];
export const postalGateRadius=2.33,postalGateHeight=3.6;
export const postalStampRadius=1.15,postalStampStamina=37;
export type PostalRunner=Point&{yaw:number;speed:number};
type Section=PostalRunner&{seconds:number};
export type PostalStamp=Point&{y:number};
export interface PostalRace {
  index:number;start:number;gap:number|null;rival:PostalRunner;
  stamp:PostalStamp|null;stamps:number;pickedGate:number;pickup:PostalStamp|null;pickedAt:number;
}

// The demonstration runs wider through the turns. An inside line and the
// stamina from intercepting relay letters leave room to overtake.
const outside=[1.06,-.82,1.12,-1.04,.92,-1.03,.84,.98,.69];
const pace=[4.25,4.52,4.62,4.61,4.55,4.64,4.44,4.52,3.2];

function direction(a:Point,b:Point):Point{
  const length=distance(a,b)||1;
  return {x:(b.x-a.x)/length,z:(b.z-a.z)/length};
}

function bend(a:Point,b:Point,c:Point,d:Point,t:number):Point{
  const coordinate=(key:keyof Point)=>{
    const t2=t*t,t3=t2*t;
    return b[key]+.5*((c[key]-a[key])*t+(2*a[key]-5*b[key]+4*c[key]-d[key])*t2+
      (3*b[key]-3*c[key]+d[key]-a[key])*t3);
  };
  return {x:coordinate('x'),z:coordinate('z')};
}

export class PostalPace {
  readonly splits:number[]=[];
  private readonly route:Section[]=[];
  constructor(post:Point,gates:Gate[]){
    const centers=[post,...gates];
    const knots=centers.map((p,i)=>{
      const lane=direction(centers[Math.max(0,i-1)],centers[Math.min(i+1,centers.length-1)]);
      const side=outside[i]??.8,headStart=i===0?1.25:0;
      return {x:p.x+lane.z*side+lane.x*headStart,z:p.z-lane.x*side+lane.z*headStart};
    });
    const finish=knots.at(-1)!,exit=direction(knots.at(-2)!,finish);
    knots.push({x:finish.x+exit.x*2.55,z:finish.z+exit.z*2.55});

    let seconds=0;
    for(let i=0;i<knots.length-1;i++){
      const a=knots[i-1]??knots[i],b=knots[i],c=knots[i+1],d=knots[i+2]??c;
      let prev=b;
      for(let step=1;step<=32;step++){
        const point=bend(a,b,c,d,step/32),speed=pace[i]??4.8;
        const yaw=facing(point.x-prev.x,point.z-prev.z);
        if(!this.route.length)this.route.push({...prev,seconds,yaw,speed});
        const nextSeconds=seconds+distance(prev,point)/speed;
        const gate=gates[this.splits.length];
        if(gate){
          const before=distance(prev,gate),after=distance(point,gate);
          if(before>postalGateRadius&&after<=postalGateRadius){
            const fraction=(before-postalGateRadius)/(before-after);
            this.splits.push(seconds+(nextSeconds-seconds)*fraction);
          }
        }
        seconds=nextSeconds;
        this.route.push({...point,seconds,yaw,speed});
        prev=point;
      }
    }
  }
  sample(seconds:number):PostalRunner{
    const last=this.route.at(-1)!;
    if(seconds>=last.seconds)return {x:last.x,z:last.z,yaw:last.yaw,speed:0};
    let left=0,right=this.route.length-1;
    while(left+1<right){
      const middle=(left+right)>>1;
      if(this.route[middle].seconds<=seconds)left=middle;
      else right=middle;
    }
    const a=this.route[left],b=this.route[right];
    const u=clamp((seconds-a.seconds)/(b.seconds-a.seconds),0,1);
    const turn=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
    return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,yaw:a.yaw+turn*u,speed:a.speed+(b.speed-a.speed)*u};
  }
}

/** The letter swings across the approach, outside the gate's scoring radius. */
export function postalStamp(gates:Gate[],index:number,seconds:number):Point|null{
  if(index!==2&&index!==5)return null;
  const gate=gates[index],prev=gates[index-1];
  const d=direction(prev,gate);
  const side=1.92*Math.sin(seconds*1.62+(index===2?.54:2.28));
  return {x:gate.x-d.x*3.72+d.z*side,z:gate.z-d.z*3.72-d.x*side};
}

export function postalGap(gap:number):string{
  if(Math.abs(gap)<.05)return '并肩';
  return (gap<0?'领先 ':'落后 ')+Math.abs(gap).toFixed(1)+' 秒';
}
