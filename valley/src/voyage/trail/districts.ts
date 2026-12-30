import {tau,type Theme} from '../base.ts';
import {Ink,mix,shade,tint,type V} from './ink.ts';

const cream=0xffefbe,gilt=0xffb958,wood=0x895040;

// Each verge has a silhouette as well as a colour. Root the heads in the
// existing flower patches, never in the footprint lanes or signpost bases.
export function verge(g:Ink,x:number,y:number,z:number,h:number,theme:Theme,stem:number){
  const {land}=theme;
  const bloom=tint(theme.petal),glow=tint(theme.gold);
  const lean=Math.sin(x*2.4-z)*.29;
  const p=(u:number,v:number,d=0):V=>[x+h*(u+v*lean),y+h*v,z+d*h];
  const stalk=(tip:number,c:number)=>g.quad(p(-.063,0),p(.063,0),p(.035,tip),p(-.035,tip),stem,c);
  const fan=(u:number,v:number,w:number,r:number,c:number)=>{
    g.tri(p(u,v),p(u+w,v+.09,-.08),p(u+r,v+.27),c,shade(c,1.23));
  };
  if(land==='hollow'){
    stalk(.65,cream);
    for(let i=0;i<6;i++){
      const rim=(j:number)=>p(.46*Math.cos(j*tau/6),.52,.44*Math.sin(j*tau/6));
      g.tri(rim(i),rim(i+1),p(0,.89),0x58bfaa,0xfff1b2);
      if(i>2)g.tri(rim(i),rim(i+1),p(0,.46),0xffd784,cream);
    }
    return;
  }
  if(land==='deep'){
    // Fan corals between the submerged tracks.
    for(const k of [-1,0,1]){
      const u=k*.39,t=k?.63:1;
      g.quad(p(-.08,0),p(.08,0),p(u+.065,t),p(u-.064,t),0x80599b,bloom);
      for(const s of [-1,1])fan(u*.81,t*.81,s*.16,s*.24,bloom);
    }
    return;
  }
  if(land==='keep'||land==='home'||land==='valley'){
    const c=land==='keep'?0xd689eb:land==='home'?0xf9aa47:0xdcb45a;
    stalk(1.2,c);
    for(const s of [-1,1]){
      fan(0,.16,s*.21,s*.44,stem);
      for(let i=0;i<4;i++){
        const v=.53+i*.155+s*.035,w=s*(.27-i*.034);
        g.tri(p(0,v),p(0,v+.21),p(w,v+.27,s*.072),c,land==='keep'?bloom:cream);
      }
    }
    return;
  }
  stalk(1,shade(stem,1.19));
  for(const s of [-1,1])fan(0,.26,s*.24,s*.53,stem);
  const blades=land==='loft'?4:land==='garden'?9:land==='port'?5:6;
  const petal=land==='rain'?0x73bbe7:land==='garden'?0xffac3d:
    land==='post'?0xff7143:land==='metro'?0xf57765:land==='port'?0x82cdfe:bloom;
  const disc=(j:number,k:number,d=0)=>{
    const t=tau*j/blades+lean;
    return p(Math.cos(t)*k,1+Math.sin(t)*k,d+.16*k*Math.sin(t));
  };
  for(let j=0;j<blades;j++){
    if(land==='loft'){
      g.tri(p(0,1),disc(j,.54),disc(j+.64,.33),j%2?cream:petal,0x9c5687);
    }else if(land==='port'||land==='garden'){
      g.tri(disc(j-.5,.21),disc(j+.5,.21),disc(j,.49),petal,cream);
    }else{
      g.quad(disc(j-.4,.09),disc(j-.48,.32),disc(j+.44,.41),disc(j+.51,.15),petal,shade(petal,1.28));
    }
  }
  const core=land==='garden'?0x7f4837:glow;
  for(let j=0;j<5;j++){
    const centre=(i:number)=>p(.17*Math.cos(tau*i/5),1+.17*Math.sin(tau*i/5),-.044);
    g.tri(centre(j),centre(j+1),p(0,1,-.11),core,shade(core,1.16));
  }
}

// Only the existing high rock props carry these silhouettes. Their base,
// walkable footprint and the river crossings stay where they were.
export function summit(g:Ink,h:number,theme:Theme){
  const {land}=theme;
  const dark=tint(theme.ink),lit=tint(theme.gold),petal=tint(theme.petal),a=tint(theme.accent);
  const cap=()=>g.lathe(0,h,0,[[-.43,1.43,dark],[.12,1.68,wood],[.24,1.68,gilt],[.24,0,wood]],8);
  if(land==='snow'){
    for(const i of [-1,0,1]){
      g.lathe(.73*i,h,.33*i,[[-.86,.62,0x75a6cf],[1.73+i,.49,0xa1dffa],[3.73+i,0,0xffffff]],5);
    }
  }else if(land==='keep'){
    cap();
    g.lathe(0,h,0,[[.2,1.33,dark],[1.56,1.33,0x815e83],[1.72,1.83,dark],[1.84,1.82,lit],[3.71,.18,0x61355c],[4.25,0,lit]],6);
    for(const k of [-1,1])g.box(k*.53,h+1,-1.17,.29,.77,.073,lit);
    g.quad([-.57,h+.2,-1.73],[.57,h+.2,-1.73],[.57,h-2.84,-2.14],[-.57,h-2.84,-2.14],0x85325e,petal);
    g.tri([-.57,h-2.84,-2.14],[.57,h-2.84,-2.14],[0,h-3.6,-2.3],petal,lit);
  }else if(land==='port'||land==='garden'){
    cap();
    const clock=land==='garden',r=1.91,y=h+2.38;
    g.beam([0,h,0],[0,y,0],.21,dark);
    g.ring(0,y,0,r,.157,lit,24,true);
    if(clock){
      g.ring(0,y,.02,r-.12,r-.12,cream,18,true);
      for(let j=0;j<12;j++){
        const t=j*tau/12;
        g.box(1.49*Math.sin(t),y+1.49*Math.cos(t),-.1,.09,.19,.13,wood);
      }
      g.beam([0,y,-.15],[1.38,y-.29,-.15],.065,wood);
      g.beam([0,y,-.15],[.69,y-.68,-.15],.077,dark);
    }else{
      g.ring(0,y,0,2.52,.138,a,22);
      g.oval(0,y,0,.71,.71,.71,lit,7);
      g.oval(-1.97,y,-1.31,.31,.31,.31,a,5);
    }
  }else if(land==='metro'||land==='deep'){
    const deep=land==='deep';
    cap();
    g.lathe(0,h,0,[[.18,1.23,dark],[2.53,.83,mix(dark,a,.43)],[2.73,1,dark],[3.83,.94,deep?petal:lit],[3.95,1,dark],[4.6,.05,a]],8);
    for(const k of [-1,1]){
      g.box(k*.69,h+3.28,-.67,.11,1.1,.14,dark);
      if(deep){
        g.beam([k*.79,h+2.49,-.36],[k*2.92,h-2.55,-.36],.036,petal,.021,4);
        for(let j=0;j<6;j++){
          const y=h+1.89-j*.74,x=k*(1.044+j*.313);
          g.tri([x-.18,y,-.36],[x+.18,y,-.36],[x+k*.32,y-.83,-.36],a,petal);
        }
      }
    }
  }else if(land==='hollow'){
    for(const k of [-1,1]){
      const y=h+(k>0?1.67:0);
      g.lathe(k*.79,y,0,[[-2,.46,dark],[.37,.4,0x64b5a1],[.61,2.1,cream],[.83,2.18,lit],[1.84,1.42,0x6db9ad],[2.11,0,a]],8,.94,.08);
    }
  }else{
    const rain=land==='rain',post=land==='post';
    g.beam([0,h,0],[0,h+4.22,0],.09,wood,.057,5);
    g.oval(0,h+4.26,0,.16,.19,.16,gilt,5);
    if(rain){
      for(let i=0;i<10;i++){
        const q=(j:number):V=>[2.14*Math.cos(j*tau/10),h+3.12,2.14*Math.sin(j*tau/10)];
        g.tri(q(i),q(i+1),[0,h+4.16,0],i%2?cream:petal,0xff9162);
        g.beam(q(i),[0,h+4.16,0],.027,wood,.021,3);
      }
    }else{
      g.kind=2;g.weight=.11;
      const strips=land==='loft'?4:1;
      for(let k=0;k<strips;k++){
        const y=h+4.07-k*.63,c=k%2?cream:post?0xff8547:petal;
        const edge=(i:number,v:number):V=>[i*.62,y+Math.sin(i*1.47+k)*.12-v,.31*Math.sin(i+k)];
        for(let i=0;i<5;i++)g.quad(edge(i,0),edge(i+1,0),edge(i+1,strips>1?.52:1.44),edge(i,strips>1?.52:1.44),c,shade(c,.81));
        if(post)g.tri([.31,y-.13,-.39],[2.79,y-.13,-.39],[1.53,y-1.03,-.39],cream,lit);
      }
      g.kind=1;g.weight=0;
    }
  }
}
