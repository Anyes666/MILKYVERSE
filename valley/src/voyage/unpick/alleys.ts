import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {random,tau,type Stage} from '../base.ts';
import {arc,cream,deep,gold,Ink,lagoon,mix,shade,tint,type Lacquer,type V} from './paint.ts';
import type {Unpick} from './rules.ts';
import {landmark} from './district.ts';

const {sin,cos}=Math,slab=18;
const wall=0x625580,wood=0x483453;
function lantern(b:Ink,x:number,y:number,z:number,c:number){
  b.beam([x,y+.51,z],[x,y+1.33,z],.029,wood);
  b.kind=2;
  b.lathe(x,y,z,[[-.6,.14,wood],[-.44,.27,c],[-.25,.35,0xffca75],[.22,.35,cream],[.41,.27,c],[.5,.16,wood]],8);
  b.beam([x,y-.45,z],[x,y-.96,z],.06,gold,.033);
  b.kind=1;
}
function house(b:Ink,x:number,y:number,z:number,h:number,roof:number,lit:number,low:boolean){
  // Drowned shopfronts follow the canal. The eaves curl back up at both
  // corners and the ridge ends in porcelain caps.
  const base=y-h,w=6,d=5;
  b.box(x,y-h*.5,z,w,h,d,wall);
  b.box(x,base+.21,z,w+.72,.5,d+.62,deep);
  for(const i of [-1,1]){
    b.box(x+i*2.76,y-h*.5,z-2.51,.26,h,.26,wood);
    b.kind=2;b.box(x+i*1.62,y-1.51,z-2.54,1.36,1.5,.11,lit);b.kind=1;
    b.box(x+i*1.62,y-1.51,z-2.63,.112,1.67,.12,wood);
    b.box(x+i*1.62,y-1.64,z-2.63,1.61,.126,.12,wood);
    b.kind=2;b.box(x+i*3.01,y-1.56,z,.15,1.38,2.95,lit);b.kind=1;
    for(const s of [-1,1])b.box(x+i*3.10,y-1.56,z+.56*s,.14,1.56,.13,wood);
  }
  b.box(x,y-1.68,z-2.57,1.35,3.32,.18,wood);
  for(let level=4;level<h-2.25;level+=3.42){
    b.box(x,y-level,z,6.71,.29,5.65,shade(roof,1.08));
    b.box(x,y-level-.25,z,6.41,.21,5.31,wood);
    for(const d of [-1,1]){
      b.kind=2;
      b.box(x+1.39*d,y-level-1.82,z-2.55,1.79,1.48,.14,lit);
      b.box(x+3.02*d,y-level-1.82,z,.132,1.46,3.03,lit);
      b.kind=1;
      b.box(x+1.39*d,y-level-1.82,z-2.66,.144,1.62,.16,wood);
      b.box(x+3.11*d,y-level-1.82,z,.14,1.62,.14,wood);
    }
  }
  b.box(x,y-.17,z,7.38,.4,6.31,wood);
  b.box(x,y-.07,z,7.55,.16,6.56,shade(roof,1.17));
  for(const side of [-1,1]){
    const q=(i:number,k:number):V=>[x+i*(3.1+.82*k),y+2.07*(1-k)**2+Math.pow(i,4)*k*.72+.14,z+k*side*3.4];
    b.kind=3;
    const n=low?4:8;
    for(let i=0;i<n;i++)for(let j=0;j<3;j++){
      const u=2*i/n-1,v=2*(i+1)/n-1;
      b.quad(q(u,j/3),q(v,j/3),q(v,(j+1)/3),q(u,(j+1)/3),roof,shade(roof,.8));
    }
    b.kind=1;
    b.beam(q(side,0),q(side,.5),.132,roof);b.beam(q(side,.5),q(side,1),.147,roof);
    b.oval(x+side*3.2,y+2.23,z,.21,.3,.21,gold,6);
  }
  b.beam([x-3.4,y+2.17,z],[x+3.4,y+2.17,z],.164,roof);
  lantern(b,x-2.62,y-1.25,z-3.11,lit);
  if(!low)lantern(b,x+2.62,y-1.25,z-3.11,lit);
}
function kelp(b:Ink,x:number,y:number,z:number,h:number,color:number,n:number){
  // Overlapping strips with a bright rib and a fixed root.
  for(let i=0;i<n;i++){
    const angle=i*2.41,r=sin(i*3.37+z)*.23+.74;
    const q=(v:number,side:number):V=>{
      const d=h*v*(.26+.15*sin(i*5.1))+.42*sin(v*6+angle)*v;
      const w=side*sin(v*Math.PI)*h*.066;
      return [x+cos(angle)*d+sin(angle)*w,y+h*r*v,z+sin(angle)*d-cos(angle)*w];
    };
    b.kind=5;
    for(let j=0;j<5;j++){
      b.weight=j*.2;
      for(const s of [-1,1])b.quad(q(j/5,0),q(j/5,s),q((j+1)/5,s),q((j+1)/5,0),
        shade(color,.63+j*.07),s>0?color:shade(color,.87));
    }
    b.weight=0;b.kind=1;
  }
}
function bridge(b:Ink,z:number,slate:number,low:boolean){
  const y=(x:number)=>-11.3-.044*x*x;
  for(let i=-7;i<7;i++){
    const q=(x:number,v:number,d:number):V=>[x,y(x)+v,z+d];
    b.quad(q(i,0,-1.7),q(i+1,0,-1.7),q(i+1,0,1.7),q(i,0,1.7),slate);
    b.quad(q(i,-.88,-1.7),q(i+1,-.88,-1.7),q(i+1,0,-1.7),q(i,0,-1.7),deep,slate);
    for(const d of [-1.54,1.54]){
      b.beam(q(i,.79,d),q(i+1,.79,d),.106,0xba6553);
      if(i%2===0)b.box(i,y(i)+.55,z+d,.233,1.2,.24,0x8b4a56);
    }
  }
  for(const i of [-1,1]){
    b.box(i*5.2,-13.74,z,.294,8,.31,wood);
    b.box(i*4.78,-9.81,z,1.24,.15,.18,wood);
    lantern(b,i*4.34,-11,z,gold);
  }
  if(!low)b.ring(0,-11.267,z,1.2,.12,gold);
}

// Thread around the actual curves. A single small stand sits outside
// both possible strands, including the wide return bend on a wrong turn.
function stall(b:Ink,a:Unpick,i:number,roof:number,petal:number,low:boolean){
  const side=i%2?-1:1,z=i*slab+6;
  let reach=0,floor=0;
  for(const strip of a.strips){
    if(strip.start.z>z+5||strip.end.z<z-5)continue;
    for(const line of strip.lines)for(const p of line.points)if(Math.abs(p.z-z)<5){
      reach=Math.max(reach,side*p.x);
      floor=Math.min(floor,p.y);
    }
  }
  const x=side*(reach+5.18),y=floor-3.82;
  const green=mix(0x328574,roof,.23),scale=.548;
  b.place(x,y,z,scale);
  b.lathe(0,0,0,[[-2.79,0,deep],[-1.37,4.23,wood],[-1.14,4.74,gold],
    [-.87,4.87,deep],[-.09,5.46,green],[0,0,green]],12,.859,.062);
  for(let j=0;j<8;j++){
    const t=j*tau/8;
    const at=(u:number,r:number,h=.035):V=>[cos(t+u)*r,h,sin(t+u)*r*.859];
    b.quad(at(-.29,3),at(0,2.09),at(.29,3),at(0,4.56),shade(green,.8),shade(green,1.18));
    b.tri(at(-.06,3.8,.056),at(.06,3.8,.056),at(0,4.41,.056),gold,cream);
  }
  for(let j=0;j<10;j++){
    const u=cos(j*tau/10)*4.94,v=sin(j*tau/10)*4.02;
    b.oval(u,-.295,v,.91,.52,.81,shade(green,.92+.097*sin(j)),6,.16);
    if(j%3===1)kelp(b,u,-.06,v,1.28,mix(petal,green,.72),4);
    else if(!low)b.oval(u,.28,v,.224,.194,.212,j%3?cream:petal,5);
  }
  b.place();
  if(i%3!==1)landmark(b,a.leg.station,x,z,i,mix(petal,a.pattern.shade,.45),{y,scale});
  else{
    b.place(x,y,z,scale);
    house(b,0,3.39,0,3.39,roof,0xffca70,low);
    b.place();
  }
}

function district(stage:Stage,a:Unpick,i:number,mat:Lacquer){
  const {theme,low}=stage,r=random((a.leg.seed+i*17938)>>>0);
  const b=new Ink(),z=i*slab,accent=tint(theme.accent),petal=tint(theme.petal);
  const roofs=[0x237084,0x28539b,0x24815a,0x683981,0xbf5764,0x24458a,0x9b4837,0x18665f,0x365d4a,0x44548d,0x292879,0x8c403b];
  const roof=mix(roofs[a.leg.chapter-1],accent,.18),slate=mix(0x26345e,tint(theme.stone),.39);
  if(stage.field){
    stall(b,a,i,roof,petal,low);
    return b.flush('灯绳旁的街铺 · '+i,mat);
  }
  b.kind=6;
  b.quad([-38,-18,z],[38,-18,z],[38,-18,z+slab],[-38,-18,z+slab],0x163863,0x225875);
  b.kind=1;
  if(!(i%2))bridge(b,z+8,slate,low);
  for(const side of [-1,1]){
    const x=side*(10.3+r()*2.3);
    b.box(side*17,-16.4,z+9,21.6,5.2,slab,slate);
    b.kind=6;b.box(side*17,-13.81,z+9,22,.25,slab,slate);b.kind=1;
    for(let k=0;k<3;k++){
      const u=z+3+k*6;
      b.box(side*5.99,-14.66,u,.62,2.48,5.88,slate);
      b.box(side*6.15,-13.25,u,.48,1.52,.48,wood);
      b.oval(side*6.15,-12.42,u,.36,.28,.36,0x9c8a67,6);
    }
    const hue=r()<.5?0xffce71:0xff9373;
    const special=i>=0&&i%3!==2&&side===(i%2?-1:1);
    if(special)landmark(b,a.leg.station,x,z+6,i,mix(petal,a.pattern.shade,.45));
    else if(i%3!==1||side<0)house(b,x,-10.4+r()*.41,z+6,3.39,roof,hue,low);
    else{
      b.lathe(x,-12.9,z+6,[[-.84,3.97,deep],[1.26,3.08,slate],[1.76,1.9,0x407889],[2,0,0x6bb59e]],9,.86,.16);
      kelp(b,x,-11.2,z+6,4.15,mix(accent,0x46cb9d,.61),low?5:9);
    }
    // The tall outer street stays beyond even the widest wrong turn.
    const far=(22+r()*2.5)*side,y=-7+8*r();
    if(!low||i%2===0){
      b.lathe(side*(34+r()*5),-17,z+5,[[0,9,deep],[9,8.71,deep],[17,5.2,shade(roof,.68)],[24,0,roof]],9,1.14,.21);
    }
    house(b,far,y,z+14,7+y+7,shade(roof,.88),hue,low);
    if(!low)house(b,far+side*6,-5+4*r(),z+6,11,roof,hue,low);
    b.lathe(x,-12.83,z+14,[[-1,2.42,deep],[.83,2.17,slate],[1.27,0,0x449286]],9,.81,.16);
    kelp(b,x,-11.81,z+14,3.86,mix(0x459ca3,petal,.44),low?3:6);
    for(let j=0;j<(low?4:10);j++){
      const px=side*(5.13+r()*1.62),v=z+1.3+r()*15.8;
      b.oval(px,-13.91,v,.8,.57,.82,slate,6,.17);
      if(j%2===0)kelp(b,px,-13.71,v,1.24+r()*1.47,0x33a886,3);
    }
    if(!low){
      const path=(u:number):V=>[x+side*(1.6+u*7),-8.68-1.12*sin(u*Math.PI)+1.5*u,z+1+u*11];
      arc(b,path,.042,wood,12,4);
      for(let k=1;k<6;k++){
        const [sx,sy,sz]=path(k/6);
        lantern(b,sx,sy-1.2,sz,hue);
      }
    }
  }
  return b.flush('水下街巷 · '+i,mat);
}

function shoal(low:boolean,mat:Lacquer){
  const b=new Ink(),r=random(6424);
  for(let i=0;i<(low?11:22);i++){
    const x=r()*12-6,z=r()*9-4,y=-1.4+r()*1.86;
    b.kind=7;b.weight=.18;
    const c=i%3?0xffb674:lagoon;
    b.oval(x,y,z,.16,.17,.48,c,6);
    b.tri([x,y,z-.33],[x,y+.25,z-.77],[x,y-.25,z-.77],gold,c);
    b.tri([x,y,z+.26],[x+.41,y-.14,z-.085],[x-.41,y-.14,z-.085],cream,c);
  }
  return b.flush('穿过灯绳的鱼群',mat);
}

export function alleys(stage:Stage,a:Unpick,mat:Lacquer){
  let block=NaN;
  const chunks=new Map<number,Mesh>();
  const fish=shoal(stage.low,mat),b=new Ink(),r=random(a.leg.seed);
  for(let i=0;i<(stage.low?53:112);i++){
    const x=29*r()-14.5,z=19*r()-5,y=-5*r()-2.4,h=.015+r()*.039;
    const speed=.38+r()*.85,start=r()*8;
    const k=b.vertex([x-h,y,z],0x6db6dd,8,speed,start);
    b.vertex([x+h,y,z],cream,8,speed,start);
    b.vertex([x,y+h*2.41,z],0x83f7ec,8,speed,start);
    b.indices.push(k,k+1,k+2);
  }
  const dust=b.flush('悬浮的花粉',mat);
  let sea:Mesh|undefined;
  if(!stage.field){
    const deepWater=new Ink();
    deepWater.kind=9;
    deepWater.quad([-218,-25,-53],[218,-25,-53],[218,-25,218],[-218,-25,218],0x17334a);
    sea=deepWater.flush('街巷深水 · 远处的光',mat);
  }
  return {draw(){
    const p=a.point,t=a.ticks/60,zone=Math.floor(p.z/slab);
    if(sea)sea.position.z=-p.z;
    if(zone!==block){
      block=zone;
      for(const [i,m] of chunks)if(i<zone-1||i>zone+4){m.dispose();chunks.delete(i);}
      for(let i=zone-1;i<=zone+4;i++)if(!chunks.has(i))chunks.set(i,district(stage,a,i,mat));
    }
    const yaw=.94*sin(t*.59);
    fish.position.set(5*sin(t*.47),-7.53+.39*sin(t*1.18),-p.z-7-4*cos(t*.73));
    fish.rotation.y=yaw;
    dust.position.set(p.x+.59*sin(t*.53),p.y,-p.z-.4);
  },dispose(){
    for(const m of chunks.values())m.dispose();
    fish.dispose();dust.dispose();sea?.dispose();
  }};
}
