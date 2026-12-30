import type {SpellMesh} from '../../spellMesh.ts';
import {tau} from '../base.ts';
import {handReach,pace,road,type Spot} from './route.ts';
import {closeRadius} from './pursuit.ts';
import {gold,type Signal} from './threats.ts';
import {hex,light} from './lacquer.ts';
import type {Watch} from './rules.ts';

const amber=0xffcb49,mint=0x71ffdc,red=0xff424a;
export function circle(fx:SpellMesh,p:Spot,r:number,y:number,width:number,c:number,alpha:number,start=0,end=tau,n=28){
  for(let i=0;i<=n;i++){
    const a=start+end*i/n;
    fx.point(p.x+r*Math.sin(a),y,p.z+r*Math.cos(a));
  }
  fx.stroke(width,c,alpha,1,1);
}
export function shadow(fx:SpellMesh,p:Spot,r:number,c=0x1c1838,a=.31,h=.015){
  for(let i=0;i<16;i++){
    const t=i*tau/16,u=(i+1)*tau/16;
    fx.facet(p.x+r*Math.sin(t),h,p.z+r*.78*Math.cos(t),p.x+r*Math.sin(u),h,p.z+r*.78*Math.cos(u),p.x,h,p.z,c,a);
  }
}
function rim(fx:SpellMesh,s:Signal,r:number,color:number,alpha:number,fill=false){
  const angle=s.line?Math.atan2(s.x-s.from.x,s.z-s.from.z):0;
  // End caps match the capsule test, including around the attacker's feet.
  let x=0,z=0;
  for(let i=0;i<=33;i++){
    const right=i<17||i===33,p=right||!s.line?s:s.from;
    const a=angle-Math.PI*.5+(i===33?0:i<17?i:i-1)*tau/32;
    const u=p.x+r*Math.sin(a),v=p.z+r*Math.cos(a);
    fx.point(u,.06,v);
    if(fill&&i)fx.facet(x,.035,z,u,.035,v,(s.x+(s.line?s.from.x:s.x))*.5,.035,(s.z+(s.line?s.from.z:s.z))*.5,color,alpha*.31);
    x=u;z=v;
  }
  fx.stroke(fill?.091:.053,color,alpha,1,1);
}
export function signal(fx:SpellMesh,s:Signal,t:number){
  const c=gold(s)?amber:red;
  rim(fx,s,s.radius,c,1,true);
  rim(fx,s,s.radius*s.time/s.total,light,.8);
  if(gold(s))rim(fx,s,s.radius+.09,0xfffcb5,.95);
  for(let i=0;i<4;i++){
    const a=t*1.4+i*tau/4;
    fx.glint(s.x+Math.sin(a)*s.radius,.19,s.z+Math.cos(a)*s.radius,.062,.24,c,1);
  }
}

export function path(fx:SpellMesh,w:Watch,t:number,petal:string,low:boolean){
  const p=w.light;
  shadow(fx,p,1.32);
  if(w.coat){
    circle(fx,p,1.25,.09,.125,mint,.88);
    for(let j=0;j<3;j++){
      const k=t*1.8+j*tau/3;
      for(let i=0;i<=12;i++){
        const a=k+1.3*i/12;
        fx.point(p.x+1.23*Math.cos(a),.3+.25*Math.sin(i*.2),p.z+1.23*Math.sin(a));
      }
      fx.stroke(.18,mint,.84,.15,.5,light);
    }
  }
  if(!w.hp||!w.together)circle(fx,p,w.hp?1.23:handReach,.044,.101,w.hp?amber:red,.87);
  if(w.hp){
    shadow(fx,p,1.98,0xffb654,.098,.017);
    if(w.pursuit?.gold(p)){
      const close=w.pursuit.close(p);
      circle(fx,p,closeRadius,.07,close?.13:.055,close?light:amber,.97);
    }else circle(fx,p,1.15+.074*Math.sin(3*t),.04,.036,amber,.81);
    for(let j=0;j<6;j++){
      const a=(t*.43+j*.16)%1;
      fx.glint(p.x+.33*Math.sin(a*6+j),1.1+1.28*a,p.z+.26*Math.cos(a*8+j),
        .06*(1-a),.2*(1-a),light,.86*(1-a));
    }
  }
  for(let i=0;i<10;i++){
    const z=Math.floor(p.z/1.5)*1.5+(i+1)*1.5;
    if(z>w.leg.span*pace+2)break;
    const x=road(w.leg,z),a=.42+.18*Math.sin(t*4-i);
    fx.point(x-.144,.023,z-.11);fx.point(x,.023,z+.116);fx.point(x+.144,.023,z-.11);
    fx.stroke(.105,amber,a,.67,.67,light);
  }
  for(const g of w.guests){
    circle(fx,g,handReach,.049,.085,mint,.89);
    circle(fx,g,.92+.19*Math.cos(t*4),.133,.06,light,.83);
    fx.point(g.x-.21,2.04,g.z);fx.point(g.x,1.8,g.z);fx.point(g.x+.21,2.04,g.z);
    fx.stroke(.109,mint,.96,.5,.5);
  }
  const c=hex(petal);
  for(let i=0;i<(low?21:40);i++){
    const x=6.67*Math.sin(i*63.41)+1.4*Math.sin(i+t*.54);
    const z=p.z-5+((i*8.731-p.z*.79)%21+21)%21;
    const y=.4+3.5*((i*.27+t*.16)%1);
    if(w.weather===2){
      const lift=w.leg.station===7,f=(i*.27+t*(lift?.72:.93))%1;
      const rain=3.8*(lift?f:1-f);
      fx.point(x,rain,z);fx.point(x-.021,rain+(lift?-.31:.5),z);
      fx.stroke(.035,lift?0xffeb83:0x7de9ff,.79,.23,.97,light);
    }else if(w.weather===10){
      const h=4-y;
      fx.glint(x,h,z,.054,.138,light,.75);
      fx.glint(x,h,z,.106,.044,0xbeffff,.87);
    }else fx.glint(x,y,z,.042+.024*Math.sin(4*t+i),.102,i%2?c:light,.4+.32*Math.sin(t+i));
  }
  if(w.weather===9)circle(fx,p,2.8,.031,.061,mint,.57);
  if(w.knotted)for(const f of w.foes)if(f.kind==='snare'&&f.tell){
    for(let i=0;i<=18;i++){
      const u=i/18;
      fx.point(f.x+(p.x-f.x)*u,.57+.18*Math.sin(23*u+t*9),f.z+(p.z-f.z)*u);
    }
    fx.stroke(.086,0xff5998,.91,.44,.78,light);
  }
}

export function attacks(fx:SpellMesh,w:Watch){
  if(w.canopy){
    const t=1-w.canopy/60,fade=Math.min(1,w.canopy/26);
    const span=w.lampRadius*(1-(1-t)**8),p=w.light;
    // Crossing threads meet in a star above the lantern, leaving the floor
    // visible for any follow-up attack. No extra meshes or render passes.
    for(let j=0;j<8;j++){
      const a=j*tau/8+t*.38;
      for(let i=0;i<=12;i++){
        const u=i/12,r=span*Math.sin(u*Math.PI*.5),angle=a+.6*u;
        fx.point(p.x+r*Math.cos(angle),.21+2.5*Math.cos(u*Math.PI*.5),p.z+r*Math.sin(angle));
      }
      fx.stroke(.069,light,.74*fade,.15,.14,amber);
      fx.glint(p.x+span*Math.cos(a+.6),.22,p.z+span*Math.sin(a+.6),.13,.38,amber,fade);
    }
    circle(fx,p,span*.72,1.94,.044,amber,.65*fade);
    fx.glint(p.x,2.71,p.z,.26,.72,amber,fade);
    fx.glint(p.x,2.71,p.z,.62,.13,light,fade);
  }
  for(let j=w.events.length-1;j>=0;j--){
    const e=w.events[j],u=(w.ticks-e.at)/(e.kind==='return'?58:32),f=1-u;
    const {x,z,color:c,size:r}=e;
    if(e.kind==='wave'){
      circle(fx,e,r*(1-f**3),.096+.14*u,r*.091*f,c,f);
      circle(fx,e,r*(1-f**2),.17,.08*f,light,f*.8);
    }else if(e.kind==='cut'&&u<.59){
      for(let i=0;i<=14;i++){
        const a=e.yaw-1.8+u*2.6+i*.18;
        fx.point(x+r*Math.sin(a),.51+i*.044,z+r*Math.cos(a));
      }
      fx.stroke(.26*f,c,1-u*1.69,.016,.08,light);
    }else if(e.kind==='ribbon'&&e.source){
      const a=e.source;
      for(let i=0;i<=8;i++){
        const t=i/8;
        const y=(a.y||.82)*(1-t)+(e.y??.82)*t;
        fx.point(a.x+(x-a.x)*t,y+Math.sin(t*Math.PI)*.62*f,a.z+(z-a.z)*t);
      }
      fx.stroke(r*f,c,f*f,.33,.65,light);
    }else if(e.kind==='return'){
      const v=u*u*(3-2*u);
      const x1=x+(w.light.x-x)*v,z1=z+(w.light.z-z)*v,y=(e.y??1)*(1-v)+v+Math.sin(u*Math.PI)*1.85;
      fx.glint(x1,y,z1,.32*r,.64*r,c,.84);
      fx.glint(x1,y,z1,.48*r,.15*r,light,1);
      for(let i=0;i<9;i++){
        const k=Math.max(0,u-i*.028),q=k*k*(3-2*k);
        fx.point(x+(w.light.x-x)*q,(e.y??1)*(1-q)+q+Math.sin(k*Math.PI)*1.85,z+(w.light.z-z)*q);
      }
      fx.stroke(.24,c,.88,.51,.05,light);
    }else if(e.kind!=='cut'){
      const ash=e.kind==='ash',rise=e.kind==='aid'||ash;
      for(let i=0;i<(ash?14:7);i++){
        const a=i*2.39+e.yaw;
        const scale=(.28+u)*r,dx=Math.cos(a)*scale,dz=Math.sin(a)*scale;
        const y=(e.y??.77)+u*(rise?1.29:.18)+Math.sin(a*3)*scale*.59;
        fx.glint(x+dx,y,z+dz,f*.121,r*f*.286,i%3?c:light,f);
      }
      fx.glint(x,e.y??.84,z,.72*f*f,1.21*f*f,light,f*f);
    }
  }
}
