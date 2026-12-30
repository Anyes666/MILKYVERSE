import {Form,mix,type V} from '../block.ts';
import {random,tau} from '../../voyage/base.ts';
import {hearth,leaves,mill,pasture,smoke} from './paint.ts';

const {sin,cos,PI,min,max}=Math;
const bake=0xf1cd93,bark=0x84553e,plum=0x68484d,white=0xffecb8;
const roof=[0xc15b41,0x33737b,0xb74a44,0xbb8350,0x497f8f,0xd8834a];

const shore=(x:number)=>-14.77+.42*sin(.38*x)+.25*sin(.92*x+1.9);

// The nearest crowns need broken edges against the water. Place small pairs
// of leaves on their sunlit shoulders, with paler tips on the peach trees.
function sprays(m:Form,[x,y,z]:V,r:number,c:number){
  const light=mix(c,0xfff2ad,.54),dark=mix(c,0x437651,.22);
  const n=m.low?3:6;
  for(let i=0;i<n;i++){
    const a=(i/n-.43)*PI*.94;
    const dx=r*.962*sin(a),dy=r*.779*cos(a),dz=r*.553;
    const t=r*(.118+.049*sin(i*71+x));
    const ox=x+dx,oy=y+dy,oz=z+dz;
    for(const s of [-1,1]){
      const p:V=[ox+s*t,oy+t*(.73+.5*sin(i)),oz];
      m.face([ox,oy,oz],[ox+s*t*.721,oy-.06*t,oz+.13*t],p,
        [ox+s*.22*t,oy+t*.71,oz+.193*t],dark,leaves+.25,light);
    }
  }
}
function slope(x:number,t:number){
  return -.73+min(t,1.1)*.52+t*.102+min(1,t*.26)*
    (.42*sin(.38*x+.43*t)+.35*sin(.28*t+.121*x)+.71);
}
function hills(m:Form){
  m.grid(m.low?76:141,m.low?5:9,(u,v)=>{
    const x=-46+143*u,t=18*v*v;
    const tone=.51-.21*cos(x*.92+t*1.65)+.23*cos(x*.38-t*.47);
    const c=t<.48?0x587873:mix(0x4a9166,0xe4cd66,tone);
    return [[x,slope(x,t),shore(x)-t],c];
  },pasture);
  // Broad curved strips of flowering fields behind the chimney pots.
  for(let i=0;i<(m.low?2:4);i++){
    m.grid(m.low?53:106,1,(u,v)=>{
      const x=-27+110*u,t=6.6+i*2.01+v*1.18+.76*sin(.31*x+.31*i);
      const w=.51+.47*cos(.42*x-t);
      return [[x,slope(x,t)+.124,shore(x)-t],mix(i%2?0xebbd55:0x70ac4a,0xfde079,w)];
    },pasture);
  }
}

// Groups of different crowns share a darker trunk and shaded undersides.
export function tree(m:Form,x:number,y:number,z:number,h:number,c:number,slim=false){
  const deep=mix(c,0x184959,.65),light=mix(c,0xffed89,.32);
  m.rod([x,y-.12,z],[x-.027*h,y+.69*h,z],h*.053,bark,h*.019,6,0,false);
  if(slim){
    m.ball([x,y+.61*h,z],[h*.157,h*.445,h*.172],deep,8,leaves,light);
    if(z> -6)sprays(m,[x,y+.763*h,z+h*.078],.096*h,c);
    if(!m.low){
      for(const i of [-1,1])m.ball([x+i*.094*h,y+h*(.563+.07*i),z+.08*h],
        [.105*h,.28*h,.102*h],deep,7,leaves,c);
    }
  }else{
    const count=m.low?3:5;
    for(let i=0;i<count;i++){
      const a=i*tau/count,r=h*(.278+.058*sin(3.27*i+x));
      const t=.67+.125*cos(a);
      const p:V=[x+h*.236*sin(a),y+h*t,z+h*.15*sin(a*2.51)];
      if(!m.low)m.rod([x,y+.315*h,z],p,.034*h,bark,.012*h,5,0,false);
      m.ball(p,[r*1.11,r,r],deep,8,leaves,mix(c,light,.5+.48*cos(a)));
      if(z> -6)sprays(m,p,r,c);
    }
  }
}

function cottage(m:Form,h:number,pigment:number,seed:number){
  const tall=seed%4===1,shop=seed%4===2;
  const a=(tall?.55:.724)*h,b=.529*h,t=(tall?1.037:.766)*h;
  const plaster=[0xf6b174,0xf9e9bd,0xffd896,0xffdfab][seed%4];
  const cladding=mix(pigment,plum,.34);
  const panel=(x:number,y:number,z:number,w:number,h:number,c:number,f=0)=>{
    m.face([x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z],c,f);
  };
  for(const s of [-1,1]){
    const gable=s*b;
    m.tri([-a,t,gable],[a,t,gable],[0,t+h*.54,gable],plaster,bake);
    m.face([s*a,-.61,-b],[s*a,-.61,b],[s*a,t,b],[s*a,t,-b],bake,0,plaster);
    const x=s*(a+.116*h),y=t-.031*h,r=b+.104*h;
    m.face([x,y,r],[x,y,-r],[0,t+.621*h,-r],[0,t+.621*h,r],pigment);
    m.face([x,y,r],[0,t+.621*h,r],[0,t+.534*h,r],[x,y-.09*h,r],cladding);
    if(!m.low){
      m.face([x,y,-r],[x,y,r],[x,y-.09*h,r],[x,y-.09*h,-r],cladding);
      const outside=s*(a+.024);
      m.face([outside,.268*h,-b*.56],[outside,.268*h,0],[outside,.546*h,0],[outside,.546*h,-b*.56],
        0x534652,hearth);
    }
  }
  m.face([-a,-.61,b],[a,-.61,b],[a,t,b],[-a,t,b],0x916d55,0,plaster);
  m.face([-a,-.61,-b],[a,-.61,-b],[a,t,-b],[-a,t,-b],bake,0,plaster);
  for(const j of [-1,0,1]){
    const x=j*.61*a,w=.158*a,k=j===0?0:.281*h,y=.579*h;
    panel(x,(y+k)*.5,b+.018,w,(y-k)*.5,j===0?0x7e5445:0x445969,j===0?0:hearth);
    if(tall)panel(x,h*.833,b+.018,w,.089*h,0x406155,hearth);
    if(!m.low&&j!==0){
      panel(x,.25*h,b+.043,.232*a,.034*h,pigment);
      panel(x,.422*h,b+.049,.019*h,.186*h,bark);
    }
  }
  if(!m.low){
    panel(0,t-.055*h,b+.026,a,.035*h,plum);
    panel(0,t+.164*h,b+.021,.092*h,.093*h,0x41556a,hearth);
    if(tall||seed%4===3){
      for(const sign of [-1,1])panel(sign*(a-.04),t*.39,b+.034,.036*h,t*.54,cladding);
      m.block([0,t+.603*h,0],[.097*h,.096*h,2*b+.296*h],cladding);
    }
    if(shop){
      for(let i=0;i<7;i++){
        const l=a*(i*2/7-1),r=l+a*2/7;
        m.face([l,t-.128,b+.372],[r,t-.128,b+.372],[r,t-.017,b],[l,t-.017,b],i%2?white:pigment);
      }
    }
  }
  if(seed%3!==1){
    const x=.382*h;
    m.block([x,t+.438*h,0],[.173*h,.59*h,.192*h],cladding);
    if(!m.low)m.block([x,t+.727*h,0],[.253*h,.093*h,.233*h],pigment);
    if(seed%2===0){
      // A single strip per chimney. The lower half remains anchored while
      // successive puffs curl away, growing cooler with the altitude.
      m.grid(2,m.low?4:8,(u,v)=>{
        const xOffset=(u-.5)*(.071+.16*v);
        return [[x+xOffset,t+h*.717+v*.863,0],mix(0xf8e8be,0xb2cfcd,v),[u,v]];
      },smoke);
    }
  }
}

function windmill(m:Form,x:number,t:number,scale:number,reverse:boolean){
  const y=slope(x,t)-.27,z=shore(x)-t;
  const tower=4.52*scale;
  m.rod([x,y,z],[x,y+tower,z],.78*scale,bake,.504*scale,12);
  m.rod([x,y+tower,z],[x,y+tower+1.159*scale,z],.741*scale,reverse?0x287885:0xc76647,.056,12);
  m.rod([x,y+tower-.14,z],[x,y+tower+.017,z],.691,plum,.691,12);
  const hub=y+tower-.45;
  for(const a of [0,PI*.5,PI,PI*1.5]){
    for(const sail of [true,false]){
      m.grid(1,1,(u,v)=>{
        const t=scale*((sail?.436:0)+v*(sail?.984:1.59));
        const d=scale*(sail?u*(.176+.185*v)-.051:(u-.5)*.062);
        const dx=t*cos(a)-d*sin(a),dy=t*sin(a)+d*cos(a);
        return [[x+dx,hub+dy,z+(sail?.881:.913)],sail?white:bark,[dx,dy]];
      },mill+(reverse?.22:0));
    }
  }
  m.rod([x,hub,z+.426],[x,hub,z+1.023],.181,bark,.114,9);
  m.ball([x,hub,z+1.068],[.126,.126,.088],0xf2a043,9);
  for(const j of [-1,1]){
    m.block([x+.196*j,y+.882,z+.706*scale],[.208,.351,.086],0x654759,hearth);
    const u=x+.224*j;
    m.face([u-.078,hub-1.35,z+.633],[u+.078,hub-1.35,z+.633],
      [u+.078,hub-1.029,z+.633],[u-.078,hub-1.029,z+.633],0x463d54,hearth);
  }
}

export function village(m:Form){
  hills(m);
  const rng=random(161);
  for(let i=0;i<35;i++){
    const x=-19+i*2.69+.69*rng(),t=1.63+rng()*2.16;
    const h=.8+rng()*.85;
    m.group([x,slope(x,t)-.165,shore(x)-t],[0,.72*sin(x*3.61),0],()=>{
      cottage(m,h,roof[(i*5+Math.floor(x+20))%roof.length],i);
    });
    if(i%2||!m.low){
      const side=x+1.184,d=t+.51;
      tree(m,side,slope(side,d)-.121,shore(side)-d,h*(1.25+.457*rng()),0x83b35d,true);
    }
  }
  // Cypress avenues break up the skyline of the nearer fields.
  const count=m.low?31:69;
  for(let i=0;i<count;i++){
    const x=-30+109*rng(),d=6.81+rng()*5.82,s=.234+rng()*.39;
    const y=slope(x,d)-.17,z=shore(x)-d;
    m.ball([x,y+s,z],[s*.69,s*1.94,s*.71],0x387d77,6,leaves,0x89bb67);
  }
  windmill(m,8.32,5.82,1.08,false);
  windmill(m,41.89,5.26,.896,true);
}
