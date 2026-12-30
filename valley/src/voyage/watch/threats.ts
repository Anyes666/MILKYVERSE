import {limit,type Leg} from '../base.ts';
import {approach,distance,lane,type Spot,type Kind} from './route.ts';

export const names:Record<Kind,string>={
  claw:'烛爪',wing:'剪翼',shell:'铁闸',mortar:'雨铃',snare:'收线人'
};
const stats:Record<Kind,[number,number,number,number]>={
  // base resolve, damage, windup, reach
  claw:[71,10,72,1.86],wing:[77,12,76,1.05],mortar:[78,11,93,2.05],
  shell:[122,21,103,2.48],snare:[96,15,89,1.25]
};
export type Signal=Spot&{from:Spot;kind:Kind;radius:number;line:boolean;time:number;total:number;gold:number};

export function spawn(leg:Leg,light:Spot,kind:Kind,side:number,index:number,elite:boolean){
  const life=Math.round(stats[kind][0]*(.83+leg.level*.13)*(elite?1.55:1));
  const x=side*(index===2?1.9:kind==='shell'?2.6:5.1);
  const z=light.z+(index===2?6.5:kind==='wing'?2.6:kind==='snare'?1.8:5.1);
  return {x,z,kind,side,elite,life,max:life,age:0,rest:index*17+10,yaw:0,
    damage:stats[kind][1]+(elite?5:0),tell:undefined as Signal|undefined,
    stagger:0,wet:0,mark:0,seal:-1,ice:0,shiver:0,scorch:0,
    armor:kind==='shell'?1+(elite?1:0):0};
}
export type Foe=ReturnType<typeof spawn>;
export function gold(s:Signal){return s.time<=s.gold;}

// Both warnings and collision use the same capsule endpoints or disc centre.
export function reaches(s:Signal,p:Spot){
  if(!s.line)return distance(s,p)<=s.radius;
  const dx=s.x-s.from.x,dz=s.z-s.from.z;
  const t=limit(((p.x-s.from.x)*dx+(p.z-s.from.z)*dz)/(dx*dx+dz*dz||1));
  return Math.hypot(p.x-s.from.x-dx*t,p.z-s.from.z-dz*t)<=s.radius;
}

export function advanceFoe(f:Foe,leg:Leg,light:Spot,lead:Spot,moving:boolean){
  f.age++;
  if(f.mark)f.mark--;if(f.wet)f.wet--;if(f.shiver)f.shiver--;
  if(f.ice){f.ice--;return;}
  if(f.stagger){f.stagger--;return;}
  const target=f.kind==='wing'?lead:light;
  if(f.tell){
    if(--f.tell.time>0)return;
    const attack=f.tell;
    f.tell=undefined;
    if(f.kind==='wing'){
      f.x=limit(attack.x,-lane,lane);
      f.z=limit(attack.z,light.z-2.6,light.z+5.8);
    }
    f.rest=f.kind==='shell'?83:59;
    return attack;
  }
  const range=distance(f,target);
  f.yaw=Math.atan2(target.x-f.x,target.z-f.z);
  if(f.kind==='mortar'||f.kind==='snare'){
    approach(f,{x:f.side*(f.kind==='snare'?4.6:3.9),z:light.z+3.7},.065);
  }else if(f.kind==='wing'){
    if(range>4.5)approach(f,target,.081);
    else if(f.rest>0&&range<2.4)approach(f,{x:4*f.side,z:light.z+4},.061);
  }else if(range>1.22){
    approach(f,target,f.kind==='shell'?.071:.094);
  }
  if(f.rest>0){f.rest--;return;}
  if((f.kind==='claw'||f.kind==='shell')&&range>1.56)return;
  if(f.kind==='wing'&&range>4.6)return;
  const total=stats[f.kind][2]+(leg.chapter===1?24:0)-leg.level*4;
  const radius=stats[f.kind][3]+(f.elite?.32:0);
  const line=f.kind==='wing'||f.kind==='snare';
  const extend=f.kind==='wing'?1.3/(range||1):0;
  // Lock the aim at the beginning of the windup. Stopping or drawing a
  // charge off the road can save the carriage without spending a dodge.
  const x=limit(target.x+(target.x-f.x)*extend,-lane,lane);
  const z=target.z+(target.z-f.z)*extend+(moving&&target===light?total*.022:0);
  f.tell={x,z,from:{x:f.x,z:f.z},line,kind:f.kind,radius,total,time:total,
    gold:leg.chapter===1?39:32-leg.level};
}
