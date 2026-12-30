import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {limit,type Stage} from '../base.ts';
import {shift,verge,width as radius,type Door,type Grip,type Lane,type Road} from './road.ts';
import {Ink,brass,cedar,cream,enamel,hot,ink,lamps,lantern,mint,mix,sea,shade,star,tint,wood,type V} from './studio.ts';
import type {Carry} from './rules.ts';

const deck=verge+.74;
const place=(g:Ink,r:Road,x:number,z:number)=>g.place(x,r.floor(x,z),z);

function marker(g:Ink,r:Road,l:Lane,d:Door,flip=false){
  const {x,grip}=l,lit=lamps[grip],base=enamel[grip];
  const w=radius(r,l),p=(u:number,z:number,h=.038):V=>[x+u,r.floor(x+u,z)+h,z];
  const n=Math.ceil((d.to-d.from)*2);
  for(let j=0;j<n;j++){
    const a=d.from+(d.to-d.from)*j/n,b=d.from+(d.to-d.from)*(j+1)/n;
    if(d.kind==='街'){
      g.kind=10;
      g.quad(p(-w,a),p(w,a),p(w,b),p(-w,b),0x225086,sea);
    }
    for(const k of [-1,1]){
      const u=k*(w-.17),v=u-.14*k;
      g.kind=18;g.quad(p(u,a,.047),p(v,a,.047),p(v,b,.047),p(u,b,.047),base);
      g.kind=6;g.quad(p(u,a,.056),p(u-k*.061,a,.056),p(u-k*.061,b,.056),p(u,b,.056),lit);
    }
  }
  for(const z of [d.from-.68,d.to+.36]){
    const chevron=(h:number,w:number,c:number,dy:number)=>{
      for(const k of [-1,1])g.quad(p(0,z+.31,h),p(w*k,z-.11,h),p(w*k,z-.11-dy,h),p(0,z+.31-dy,h),c);
    };
    g.kind=18;chevron(.052,.83,base,.38);
    g.kind=6;chevron(.069,.74,lit,.239);
  }
  if(d.kind==='街'){
    const s=d.side*(flip?-1:1);
    place(g,r,x+s*(w-.04),d.from-.82);
    g.kind=1;
    g.box(0,.91,0,.13,2.09,.13,brass);
    g.box(0,1.53,0,1.62,1.48,.2,cedar);
    g.box(0,1.53,-.11,1.51,1.365,.074,0x16365e);
    g.kind=5;
    star(g,0,1.53,-.21,.651,cream,5,flip?-1:1);
    g.place();
  }
  g.kind=1;g.weight=0;
}

function post(g:Ink,r:Road,x:number,z:number,grip:Grip,k:number,small=false){
  const lit=lamps[grip],c=enamel[grip];
  place(g,r,x,z);
  const h=small?.77:1.69;
  g.kind=4;
  g.box(0,h*.5-.13,0,.205,h+.26,.25,cedar);
  g.kind=1;
  g.box(0,.24,0,.31,.55,.35,c);g.box(0,.49,0,.329,.044,.369,brass);
  g.box(0,h,0,.331,.145,.363,wood);
  g.kind=6;
  g.box(0,h+.068,0,.341,.073,.377,lit);
  g.kind=1;
  if(!small){
    g.box(0,1.092,-.138,.214,.796,.048,c);
    g.box(0,1.088,-.168,.062,.474,.021,lit);
    lantern(g,0,h+.45,0,.255,lit);
    g.kind=2;g.weight=.8;
    g.quad([0,h+.087,.11],[.71*k,h+.12,.15],[.67*k,h-.375,.18],[0,h-.74,.11],c,lit);
  }else g.oval(0,h+.167,0,.111,.127,.11,cream,6);
  g.kind=1;g.weight=0;g.place();
}
function block(g:Ink,stage:Stage,r:Road,d:Door,left:number,right:number){
  if(right-left<.27)return;
  const c=mix(tint(stage.theme.stone),cedar,.43);
  const n=Math.ceil((right-left)/1.18);
  const count=d.kind==='巷'?3:1;
  for(let i=0;i<n;i++)for(let j=0;j<count;j++){
    const w=(right-left)/n,x=left+w*(i+.5);
    const h=d.kind==='巷'?1.5:d.kind==='塌'?.49:.79;
    const z=d.kind==='裂'?d.from-.36:d.from+(d.to-d.from)*(j+.5)/count;
    place(g,r,x,z);
    if(d.kind==='塌'){
      g.lathe(0,-.22,0,[[0,w*.5,ink],[h,w*.57,c],[h+.2,w*.37,hot],[h+.26,0,cream]],5,1,.13);
    }else{
      const size=d.kind==='巷'?(d.to-d.from)/count:.72;
      g.box(0,h*.5-.22,0,w-.022,h+.45,size,c);
      g.box(0,h+.036,0,w,.098,size+.089,mix(c,cream,.38));
      if(!j){
        g.box(0,h*.59,-size*.5-.017,w-.056,.217,.044,cedar);
        g.box(0,h*.59,-size*.5-.048,w*.72,.046,.036,0xffa483);
        if(d.kind==='巷')g.box(0,h+.173,0,w*.778,.241,size*.73,wood);
      }
    }
  }
  g.place();
}

function streak(g:Ink,at:V,side:number,phase:number,rain=false){
  const [x,y,z]=at,kind=rain?19:7;
  const k=g.coords.length/3;
  const v=(i:number,h:number)=>{
    const u=i*.207;
    g.vertex(rain?[x+h,y+u,z]:[x+side*u,y+h+.078*Math.sin(i*.741),z-.122*i],
      i%3?0xb9fcff:0xfbffea,kind,side,phase);
  };
  for(let i=0;i<=6;i++){
    const w=.018*Math.sin(i*.49);
    v(i,-w);v(i,w);
    if(i>0){const j=k+i*2;g.indices.push(j-2,j-1,j+1,j-2,j+1,j);}
  }
}

function chair(g:Ink){
  g.kind=4;
  g.box(0,.318,0,1.38,.147,.549,wood);
  for(const k of [-1,1]){
    g.box(.564*k,.316,.216,.106,.794,.108,cedar);
    g.box(.564*k,.121,-.18,.106,.361,.108,cedar);
    g.box(.564*k,.719,.216,.129,.087,.134,brass);
  }
  g.box(0,.598,.227,1.361,.213,.069,wood);
  g.kind=1;g.box(0,.654,.22,1.411,.067,.125,cream);
}
function feature(g:Ink,r:Road,d:Door,l:Lane){
  const {x}=l,w=radius(r,l);
  const z=(d.from+d.to)*.5;
  const bright=lamps[l.grip];
  if(d.kind==='座'){
    for(const k of [-1,1]){
      place(g,r,x+k*.714,z);chair(g);
    }
    g.place();
  }else if(d.kind==='栏'||d.kind==='岔'&&l.grip==='lift'){
    place(g,r,x,z);
    g.kind=4;
    g.box(0,.204,0,2*w,.287,.18,cedar);
    g.kind=6;g.box(0,.356,0,2*w,.061,.237,bright);
    g.kind=1;
    for(let i=-2;i<=2;i++)for(const k of [-1,1]){
      const u=i*w*.343;
      g.beam([u,.278,-.11],[u+.136*k,.163,-.11],.026,brass,.028,4);
    }
    g.place();
  }else if(d.kind==='风'){
    for(let i=0;i<23;i++){
      const v=d.from-4.1+8.1*((i*9)%23)/23;
      streak(g,[x+Math.sin(i*5.45)*2,r.floor(x,v)+.45+(i%5)*.36,v],d.side,(i*.71)%1);
    }
  }else if(d.kind==='裂'&&r.leg.station===7){
    for(let i=0;i<30;i++)streak(g,[x+Math.cos(i*2.5)*w,r.floor(x,z)-1.4,z+Math.sin(i*.71)*1.69],1,(i*.493)%1,true);
  }else if(d.kind==='坡'||d.kind==='塌'){
    for(let i=0;i<6;i++){
      const v=d.from+.18+i*(d.to-d.from-.36)/5;
      const p=(k:number,h:number):V=>[x+k,r.floor(x+k,v)+.051,v+h];
      g.kind=18;
      g.quad(p(-w,0),p(w,0),p(w,.103),p(-w,.103),sea,mint);
    }
    g.kind=1;
  }
}

export function obstacle(g:Ink,stage:Stage,r:Road,d:Door){
  const first=g.coords.length;
  const lanes=[...d.lanes];
  if(d.kind==='街')lanes.push({...lanes[0],x:lanes[0].x-5.16*d.side});
  let wall=r.centre(d.from)-deck;
  for(const l of lanes.sort((a,b)=>a.x-b.x)){
    const w=radius(r,l);
    block(g,stage,r,d,wall,l.x-w);
    wall=l.x+w;
    for(const k of [-1,1]){
      post(g,r,l.x+k*(w+.041),d.from,l.grip,k);
      if(d.to-d.from>2.4)post(g,r,l.x+k*(w+.041),d.to,l.grip,k,true);
    }
    marker(g,r,l,d,!d.lanes.includes(l));
    feature(g,r,d,l);
  }
  block(g,stage,r,d,wall,r.centre(d.from)+deck);
  if(d.slant){
    // Shear the entire jamb, not just the aiming arrows. Taper the
    // outer ends to the rails, without widening the marked opening.
    const l=lanes[0],w=radius(r,l)+.35;
    for(let i=first;i<g.coords.length;i+=3){
      const z=-g.coords[i+2],x=g.coords[i],side=Math.sign(x-l.x);
      const rim=r.centre(z)+side*deck;
      const u=limit((Math.abs(x-l.x)-w)/Math.max(.01,Math.abs(rim-l.x)-w));
      g.coords[i]=x+shift(d,z)*(1-u);
    }
  }
}

export function bridge(g:Ink,r:Road,d:Door){
  const l=d.lanes[0],w=radius(r,l);
  for(let i=0;i<13;i++){
    const z=d.from+(i+.5)*(d.to-d.from)/13;
    place(g,r,l.x,z);
    g.kind=18;
    g.box(0,-.089,0,w*2,.171,.307,mix(sea,brass,.29));
    g.kind=6;
    for(const k of [-1,1])g.box(k*(w-.26),.012,0,.089,.028,.298,cream);
    g.box(0,.019,0,.24,.039,.103,brass);
  }
  g.place();g.kind=1;
}

// One pair of articulated shears is enough. Bring it from one actual cut
// to the next as soon as the previous one has left the camera.
export function shears(a:Carry,mat:ShaderMaterial){
  if(!a.road.doors.some(d=>d.kind==='剪'))return;
  const blades=[-1,1].map(k=>{
    const g=new Ink();
    g.tri([0,-.061,0],[0,.089,0],[1.74*k,.019,0],0x6cacc1,cream);
    g.tri([0,-.061,-.014],[1.74*k,.019,-.014],[.227*k,.004,-.014],cream);
    g.beam([0,0,0],[-.42*k,.033,0],.062,brass);
    g.ring(-.647*k,.067,0,.264,.086,hot,16,true);
    g.oval(0,0,.015,.106,.113,.074,brass,7);
    return g.flush('浮袖滩 · 剪口',mat);
  });
  return {update(){
    const d=a.road.doors.find(q=>q.kind==='剪'&&q.to>a.rearZ-4);
    const ready=!!d&&d.from<a.z+32;
    for(const [index,m] of blades.entries()){
      m.setEnabled(ready);
      if(!d||!ready)continue;
      const x=d.lanes[0].x,z=(d.from+d.to)/2;
      const open=limit(1-a.lift*1.28);
      m.position.set(x,a.road.floor(x,z)+.261,-z+.023*index);
      m.rotation.z=(index?1:-1)*open*(.38+.261*Math.sin(a.ticks*.09));
    }
  },dispose(){for(const m of blades)m.dispose();}};
}

