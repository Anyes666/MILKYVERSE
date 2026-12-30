import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import {tau} from '../base.ts';
import {Ink,type V} from './ink.ts';
import {bowl} from './landmarks.ts';
import {dist,type Pin,type Site} from './map.ts';
import {drift,hazardAt,type Trail} from './rules.ts';
import {duty,paw} from './deputy.ts';
import {hands} from './hands.ts';

export const amber=0xffbd34,blue=0x43f6ee,pink=0xff71af;
const white=0xfff9cf,dark=0x273050;
function rim(g:Ink,t:Trail,p:Site,r:number,w:number,c:number){
  const q=(i:number,s:number):V=>{
    const a=tau*i/40,x=p.x+s*Math.cos(a),z=p.z+s*Math.sin(a);
    return [x,Math.max(t.map.floor(x,z),t.map.height(x,z)-.55)+.079,z];
  };
  for(let i=0;i<40;i++)if(i%10!==9)g.quad(q(i,r),q(i+1,r),q(i+1,r-w),q(i,r-w),c,white);
}
function seal(g:Ink,p:Pin){
  g.beam([0,-.1,0],[0,2.4,0],.082,0xad5c3d);
  g.box(0,1.9,0,1.6,1.32,.15,dark);
  g.ring(0,1.9,-.09,.57,.034,white,24,true);
  if(p.sigil===0){
    g.ring(0,1.9,-.13,.39,.39,amber,24,true);g.ring(.15,2.02,-.15,.33,.33,dark,24,true);
  }else if(p.sigil===1){
    for(const s of [-1,1]){
      g.tri([0,1.59,-.12],[s*.41,2.12,-.12],[s*.1,1.92,-.12],white,amber);
      g.tri([0,1.59,-.12],[s*.41,2.12,-.12],[s*.27,1.7,-.12],amber,white);
    }
  }else{
    for(const s of [-1,1]){
      g.tri([-.43,1.9,-.12],[.43,1.9,-.12],[0,1.9+s*.19,-.12],amber,white);
      g.tri([0,1.44,-.12],[0,2.36,-.12],[s*.19,1.9,-.12],white,amber);
    }
  }
}

function shine(g:Ink,t:Trail,p:Pin,receiving=false){
  const c=!receiving&&(p.action==='e'||(p.action==='b'&&t.map.finale))?blue:amber;
  rim(g,t,p,1.93,.13,c);rim(g,t,p,1.65,.046,c);
  const y=t.map.floor(p.x,p.z);
  g.place(p.x,y,p.z);
  if(p.action==='r'){seal(g,p);return;}
  if(t.leg.station===1&&p.row===0)bowl(g,0,.06,0,1.08);
  if(t.leg.station===1&&p.row===7)return;
  g.kind=5;
  if(t.leg.chapter===6&&(c===blue||receiving)){
    g.ring(0,1.39,0,.74,.072,c,28,true);
    paw(g,0,1.39,0,.566,t.leg.station===24&&p.row===6?0x326ed0:undefined);
    return;
  }
  if(p.action==='j'){
    g.ring(0,2.32,0,.77,.096,c,24,true);
    g.oval(0,2.3,0,.26,.42,.26,c,8);
    for(const s of [-1,1])g.beam([s*.28,1,0],[0,1.33,0],.048,c,.058);
  }else if(p.action==='k'){
    g.box(0,1.22,0,2.68,.19,.11,amber);g.box(0,1.01,0,2.68,.072,.11,white);
    for(const s of [-1,1])g.beam([s*1.33,0,0],[s*1.33,1.31,0],.065,c);
  }else if(p.action==='e'||(p.action==='b'&&t.map.finale)){
    g.ring(0,1.4,0,.75,.048,white,22,true);
    g.oval(0,1.36,0,.32,.29,.16,c);
    for(let j=0;j<4;j++)g.oval(-.25+.17*j,1.78-.08*Math.abs(j-1.5),0,.066,.17,.092,white);
    g.oval(-.36,1.4,0,.103,.16,.08,c);
  }else{
    const k=p.row===0&&t.leg.station===1?1.21:.93;
    g.lathe(0,k,0,[[-.42,0,0xf37537],[-.12,.24,c],[.14,.19,white],[.47,0,c]],8);
    g.ring(0,k,0,.52,.052,white,22,true);
  }
}

function footsteps(game:Trail,p:Pin,source:Site,m:ShaderMaterial){
  const g=new Ink(),d=dist(source,p);
  const first=game.leg.station===1&&p.row===0;
  for(let s=first?1:2,i=0;s<d-(p.action==='r'?12:1.7);s+=first?.91:2.58,i++){
    const t=s/d,dx=(p.x-source.x)/d,dz=(p.z-source.z)/d;
    const zig=(i%2?.23:-.23)+.31*Math.sin(t*7.73);
    const x=source.x+dx*s+zig*dz,z=source.z+dz*s-zig*dx;
    const y=Math.max(game.map.floor(x,z),game.map.height(x,z)-.54)+.1;
    g.kind=5;
    if(game.leg.station===1){
      const k=first?.149:.105;
      g.oval(x,y+.12,z,k,k*1.21,k,amber,6);
      g.oval(x-.018,y+.19,z-k*.79,k*.34,k*.45,k*.31,white,5);
      g.ring(x,y,z,k*1.62,k*.23,0xffe78f,10);
    }else{
      const p=(u:number,v:number):V=>[x+dx*u+dz*v,y,z+dz*u-dx*v];
      g.quad(p(-.23,-.093),p(-.23,.093),p(.08,.132),p(.08,-.132),amber,white);
      g.tri(p(.13,-.145),p(.13,.145),p(.33,0),white,amber);
    }
  }
  if(!g.indices.length)return undefined;
  return g.flush('被水记住的路',m);
}
function warning(g:Ink,type:number){
  const red=0xff6861;
  g.ring(0,.24,0,1.46,.13,0xef3954);g.ring(0,.24,0,1.24,.044,0xffae80);
  switch(type){
    case 2:case 12:
      for(let j=0;j<7;j++){
        const x=Math.sin(tau*j/7),z=Math.cos(tau*j/7);
        g.lathe(x,1.43+.35*Math.sin(j),z,[[-.48,0,white],[0,.17,red],[.52,.04,0x944689]],5);
      }
      break;
    case 3:case 6:
      g.ring(0,.43,0,1.11,.044,red);
      for(let j=0;j<12;j++){
        const a=tau*j/12;
        g.box(Math.sin(a),.42,Math.cos(a),.065,.095,.19,white,-a);
      }
      g.beam([-1.33,.47,0],[1.31,.47,0],.092,red,.055);
      g.beam([0,.49,0],[0,.49,.89],.09,type===3?red:blue);
      g.oval(0,.49,0,.16,.16,.16,amber);break;
    case 5:
      for(const s of [-1,1]){
        g.ring(-.83,1.49,s*.29,.34,.13,red,14);
        g.tri([-.64,1.52,s*.22],[1.48,1.54,-s*.45],[0,1.49,-s*.18],white,0x737291);
      }
      g.oval(0,1.56,0,.14,.14,.14,amber);break;
    case 7:
      g.box(0,.77,0,1.46,.87,.14,0xffd3a7);
      for(const s of [-1,1])g.beam([.7*s,1.17,-.091],[0,.72,-.091],.04,red);
      g.ring(0,.7,-.1,.18,.18,red,12,true);break;
    case 8:
      g.box(0,1.47,0,2.56,.44,.46,dark);
      for(const s of [-1,1])g.ring(s*.84,1.46,-.25,.18,.18,red,12,true);
      g.box(0,1.46,-.26,.96,.09,.05,white);break;
    case 9:
      g.oval(0,1.81,0,.96,.65,.87,0x735672,7,.19);
      g.ring(0,1.51,0,.95,.15,red,11);break;
    case 10:
      for(const s of [-1,0,1])g.lathe(s*.63,.21,0,[[0,.36,0xf05674],[.29,.29,red],[.61,0,white]],5);
      break;
    default:
      for(const s of [-1,1])g.tri([0,.21,-.21],[0,.27,.24],[s*1.36,.55,0],dark,red);
      g.lathe(0,.58,0,[[-.42,0,dark],[-.1,.49,0x622e60],[.26,.34,0xf25761],[.64,0,dark]],7);
      g.oval(0,.56,-.41,.16,.09,.06,0xffd696,7);
  }
}
export function signs(t:Trail,m:ShaderMaterial){
  const {map}=t;
  const showHands=hands(t,m);
  const deputy=t.leg.chapter===6?duty(t,m):undefined;
  const route=t.leg.station===24?map.rows[6].map(p=>{
    const g=new Ink(),a=map.rows[5][0],d=dist(p,a);
    for(let i=4;i<d-2;i+=4.5){
      const x=a.x+(p.x-a.x)*i/d-1.24,z=a.z+(p.z-a.z)*i/d;
      paw(g,x,Math.max(map.floor(x,z),map.height(x,z)-.54)+.68,z,.32);
    }
    const mesh=g.flush('副官巡路 · '+p.name,m);
    mesh.freezeWorldMatrix();
    return {p,mesh};
  }):[];
  const ripple=(name:string)=>{
    const g=new Ink();
    g.kind=5;
    g.ring(0,.13,0,.79,.054,blue,22);
    g.ring(0,.14,0,.61,.019,white,20);
    return g.flush(name,m);
  };
  const wake=ripple('水上滑步'),rest=ripple('留步的涟漪');
  const pins=[...map.marks,...map.falseSigns].filter(p=>!map.forks.some(f=>f.print===p)).map(p=>{
    const ink=new Ink();shine(ink,t,p);const mesh=ink.flush('水印 · '+p.name,m);
    mesh.freezeWorldMatrix();
    if(p.action==='r'){
      const g=new Ink();g.place(p.x,map.floor(p.x,p.z),p.z);
      if(p.id<0){
        for(const s of [-1,1])g.beam([s*.53,1.41,-.21],[-s*.53,2.39,-.21],.082,0xff625c);
      }else g.ring(0,1.9,-.2,.65,.074,amber,28,true);
      const reveal=g.flush(p.id<0?'错路':'真印',m);reveal.freezeWorldMatrix();
      return {p,mesh,reveal};
    }
    if(t.leg.station===24&&p.action==='b'){
      const other=new Ink();shine(other,t,p,true);
      const end=other.flush('交接 · '+p.name,m);
      end.freezeWorldMatrix();return {p,mesh,end};
    }
    return {p,mesh};
  });
  const paths=map.marks.flatMap(p=>{
    const fork=map.forks.find(f=>f.exit===p);
    const sources:Site[]=fork?fork.lanes:[...(map.rows[p.row-1]??[{x:0,z:0}]),...map.rows[p.row].filter(v=>v!==p)];
    return sources.map(source=>({p,source,mesh:footsteps(t,p,source,m)}));
  });
  const leaves=map.leaves.map((p,i)=>{
    const ink=new Ink();ink.kind=5;
    for(const s of [-1,1]){
      ink.oval(s*.29,0,0,.35,.27,.17,pink,7);
      ink.oval(s*.18,.32,0,.21,.29,.16,0xffaad6,7);
    }
    ink.oval(0,.12,-.14,.17,.17,.16,white);
    ink.box(0,-.3,.04,.62,.84,.06,0xffe6b6);
    const mesh=ink.flush('花笺 '+i,m);
    mesh.position.set(p.x,map.floor(p.x,p.z)+1.18,-p.z);
    return mesh;
  });
  const perils=map.hazards.map((_,i)=>{
    const ink=new Ink();ink.kind=5;
    const {type,name}=hazardAt(t.leg.chapter,i);
    warning(ink,type);
    const mesh=ink.flush(name+' '+i,m);
    return {mesh,i,type};
  });
  return ()=>{
    showHands();
    deputy?.();
    for(const {p,mesh} of route)mesh.setEnabled(t.row===6&&p===t.guardedSeat&&t.wantsEcho(p));
    wake.setEnabled(t.moving&&!t.jump&&(t.wading||t.skim));
    wake.position.set(t.x,map.floor(t.x,t.z)+(t.wading?.2:0),-t.z);
    wake.scaling.setAll(.8+(t.ticks%34)/55);
    const held=t.hold&&t.echo();
    rest.setEnabled(!!held);
    if(held){
      rest.position.set(held.x,held.ground??held.y,-held.z);
      rest.scaling.setAll(1.12+.17*Math.sin(t.ticks*.1));
    }
    for(const {p,mesh,end,reveal} of pins){
      const active=!t.delivery&&p.row===t.row&&!t.found.has(p.id),receiving=!!end&&active&&!t.wantsEcho(p);
      mesh.setEnabled(active&&!receiving);end?.setEnabled(receiving);
      reveal?.setEnabled(active&&t.knowsSign);
    }
    const previous=Array.from(t.found).at(-1);
    for(const {p,source,mesh} of paths)mesh?.setEnabled(!t.delivery&&!t.found.has(p.id)&&t.row===p.row&&
      (previous===undefined?p.row===0:source===(t.relay?.mine??map.marks[previous])));
    leaves.forEach((mesh,i)=>{
      mesh.setEnabled(!t.leaves.has(i)&&dist(map.leaves[i],t)<69);
      mesh.rotation.y=.6*Math.sin(t.ticks/46);
    });
    for(const {mesh,i,type} of perils){
      // The deputy moves one warning to the unguarded road at station 24.
      const h=map.hazards[i];
      const nearby=dist(t,h)<65;mesh.setEnabled(nearby);
      if(!nearby)continue;
      const {x,z}=drift(h,i,t.ticks,t.leg.chapter);
      mesh.position.set(x,map.floor(x,z),-z);
      const yaw=type===8||type===7?Math.sin(t.ticks*.027)*.45:t.ticks*.026;
      const dx=map.floor(x+.5,z)-map.floor(x-.5,z),dz=map.floor(x,z+.5)-map.floor(x,z-.5);
      mesh.rotationQuaternion=Quaternion.RotationYawPitchRoll(0,Math.atan(dz),Math.atan(dx))
        .multiply(Quaternion.RotationYawPitchRoll(yaw,0,0));
    }
  };
}
