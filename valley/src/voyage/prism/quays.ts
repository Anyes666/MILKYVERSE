import {random,tau,type Stage} from '../base.ts';
import {Ink,mix,tint,type V} from '../trail/ink.ts';
import {brass,bronze,coal,dark,day,gold,ice,jade,lagoon,night,pearl,rose,waterline,type Paint} from './glass.ts';
import {cloud,wheat} from './relics.ts';
import type {Prism} from './rules.ts';

function canopy(m:Ink,x:number,y:number,z:number,c:number){
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const u=i/3,v=(i+1)/3;
      const q=(t:number,edge:number):V=>[x+edge*(2.52+.62*t),y+.97*(1-t)**2+t*.134,z+s*1.74*t];
      m.quad(q(u,-1),q(u,1),q(v,1),q(v,-1),mix(c,dark,.36*u),c);
    }
    m.beam([x-3.11,y+.14,z+s*1.75],[x+3.11,y+.14,z+s*1.75],.057,brass,.062,4);
  }
  m.beam([x-2.796,y+.95,z],[x+2.796,y+.95,z],.103,gold,.103,5);
}

function lamp(m:Ink,x:number,y:number,z:number,color:number){
  m.beam([x,y,z],[x,y-.632,z],.018,brass,.019,4);
  m.kind=2;
  m.lathe(x,y-.87,z,[[-.61,0,rose],[-.382,.13,brass],[-.27,.187,color],[.016,.237,pearl],[.268,.196,color],[.336,.126,gold],[.385,0,bronze]],6);
  m.kind=1;
}

function crest(m:Ink,x:number,y:number,z:number,r:number,c:number,lit:boolean){
  for(const [scale,w,ink] of [[1,.093,brass],[.91,.042,c],[.73,.028,pearl]]){
    m.ring(x,y,z,r*scale,r*w,ink,28,true);
  }
  for(let i=0;i<12;i++){
    const q=(radius:number):V=>[x+radius*Math.sin(tau*i/12),y+radius*Math.cos(tau*i/12),z];
    m.beam(q(.79*r),q(i%3?.888*r:1.16*r),r*.035,lit?pearl:gold,r*.026,4);
  }
  if(lit){
    for(const [angle,length] of [[17/60,.661],[(4+17/60)/12,.492]]){
      const phi=tau*angle;
      m.beam([x,y,z],[x+r*length*Math.sin(phi),y+r*length*Math.cos(phi),z],r*.03,pearl,r*.018);
    }
    m.oval(x,y,z,r*.091,r*.091,r*.091,day);
  }
}

function stone(m:Ink,x:number,y:number,z:number,w:number,h:number,col:number){
  m.lathe(x,y,z,[[0,w*.89,coal],[h*.26,w,dark],[h*.8,w*.789,col],[h,w*.476,col],[h*1.043,0,mix(col,ice,.22)]],7,.8,.19);
}

// Continuous inhabited banks flank the four open mirror courts. Local
// runs stay beyond the convex hull of every playable bridge and landing.
function bank(station:number,pitch:number,outer:boolean,low:boolean,seed:number,c:number,petal:number){
  const m=new Ink(),roll=random(seed),span=outer?5.13*pitch:3.29*pitch;
  const count=Math.round(span/(outer?8.64:7.88)),dx=span/count;
  const snow=station===38,garden=station===9||station===11;
  const caves=station===33,port=station===21;
  const urban=station===29||station===41||station===43;
  const sky=station===45;
  const roof=mix(0x24495e,c,.26);
  for(let j=0;j<count;j++){
    const x=dx*(j+.5-count/2),r=roll();
    const y=outer?-3.23+Math.sin(j*1.15)*1.235:-2.25;
    const left=x-dx/2,right=x+dx/2;
    if(sky){
      cloud(m,x,y,0,dx*.67,mix(ice,petal,.13));
      if(j%2)cloud(m,x+.8,y+.82,.3,dx*.421,pearl);
      continue;
    }
    if(outer||garden||snow||caves){
      const base=mix(0x294863,c,.224);
      stone(m,x,waterline-.36,0,dx*.779,y-waterline+.87,base);
      stone(m,x+1.21,waterline-.11,-2.4,dx*.451,(y-waterline)*.58,base);
      if(snow||garden){
        for(let k=0;k<3;k++){
          const h=.73*k,r=2.81-.393*k;
          m.lathe(x,y+h,.372*k,[[-.53,r,bronze],[-.16,r,lagoon],[.015,r,snow?ice:jade],[0,0,snow?ice:0x68a684]],7,.792);
          if(snow)wheat(m,x+.53*(k-1),y+h,-1.67,.85+.23*k,k%2===0,low);
        }
      }
      if(caves){
        for(let k=0;k<5;k++){
          const u=x-1.6+k*.744;
          const h=1.23+2.91*Math.abs(Math.sin(k+1.22*j));
          m.lathe(u,y,.13,[[0,.61,dark],[h*.641,.408,lagoon],[h,0,c]],5);
        }
      }
    }
    if(caves||snow)continue;
    // Arched support, brass keystone and a continuous rail above the water.
    const arch=(i:number,z:number):V=>{
      const theta=tau*i/16;
      return [x-dx*.474*Math.cos(theta),y-3.774+3.092*Math.sin(theta),z];
    };
    for(let i=0;i<8;i++){
      const p=arch(i,-1.19),q=arch(i+1,-1.19);
      m.quad(p,q,[q[0],y,-1.19],[p[0],y,-1.19],dark,roof);
      if(!low)m.quad(p,q,arch(i+1,-.18),arch(i,-.18),coal,dark);
      m.beam(p,q,.078,brass,.078,4);
    }
    m.box(left,y-3.67,-1.02,.493,7.327,.843,bronze);
    m.box(x,y-.24,0,dx+.077,.54,2.807,roof);
    m.box(x,y+.003,0,dx+.07,.149,2.947,brass);
    m.beam([left,y+.46,-1.37],[right,y+.46,-1.37],.062,gold,.062,4);
    const h=y+(urban?2.15:2.73);
    for(const u of [left,left+.429*dx,left+.715*dx]){
      m.beam([u,y,-1.369],[u,y+.72,-1.369],.066,bronze,.047,4);
    }
    if(port||garden){
      if(j%2===0)crest(m,x,h-.084,-.391,2.246,c,station===11);
      m.beam([left,y,-.39],[left,h+1.7,-.39],.089,brass,.057,5);
      lamp(m,left,h+1.933,-.413,c);
      for(let k=0;k<9;k++){
        const u=x-2.83+.727*k,v=y+.26+Math.sin(k*1.43)*.28;
        m.oval(u,v,-.79,.542,.484,.516,j%2?mix(petal,c,.45):lagoon,6);
        m.oval(u,v+.492,-.919,.237,.26,.217,k%3?petal:pearl,5);
      }
    }else if(j%3===0||urban&&j%2===1){
      m.box(x,y+1.042,.26,4.285,2.147,1.89,bronze);
      for(let k=0;k<5;k++){
        const u=x-1.554+.778*k;
        m.box(u,y+1.12,-.693,.621,1.12,.09,k%3===0?c:gold);
        m.box(u,y+.926,-.743,.642,.052,.044,dark);
      }
      canopy(m,x,h-.052,.13,roof);
      for(const s of [-1,1]){
        m.beam([x+2.207*s,y,-1.21],[x+2.207*s,h,-1.21],.098,bronze,.08,5);
        lamp(m,x+2.523*s,h,-1.33,day);
      }
    }else{
      const a=h+.37*r,b=h-.38;
      m.beam([left,y,-.46],[left,a,-.46],.097,bronze,.063,5);
      m.beam([left,a,-.46],[x,b,-.46],.033,brass,.033,4);
      m.beam([x,b,-.46],[right,h,-.46],.033,brass,.033,4);
      for(const side of [-1,1]){
        lamp(m,x+side*1.729,b+.193,-.461,side<0?c:day);
        const u=x+.847*side;
        m.kind=6;m.weight=.24;
        m.tri([u-.55,b,-.48],[u+.54,b+.04,-.48],[u,b-1.084,-.62],side<0?petal:c,pearl);
        m.kind=1;m.weight=0;
      }
    }
  }
  return m;
}

export function quays(a:Prism,stage:Stage,mat:Paint){
  const {pitch,center}=a.court,c=tint(stage.theme.accent),petal=tint(stage.theme.petal);
  if(!stage.field)for(let i=0;i<4;i++){
    const angle=i*tau/4;
    for(const outer of [true,false]){
      const r=pitch*(outer?4.71:1.618);
      const m=bank(a.leg.station,pitch,outer,stage.low,a.leg.seed+977*i,c,petal);
      const mesh=m.flush('回廊 · '+i,mat);
      mesh.position.set(center.x+r*Math.sin(angle),0,-center.z-r*Math.cos(angle));
      mesh.rotation.y=-angle+(outer?0:Math.PI);
      mesh.freezeWorldMatrix();
    }
  }
  if(a.leg.station===3){
    const m=new Ink();
    m.lathe(0,0,0,[[stage.field?-1.52:waterline,stage.field?0:2.38,coal],[.127,2.67,lagoon],[.39,2.88,brass],[.495,0,jade]],12);
    for(const s of [-1,1]){
      m.beam([2.261*s,.176,0],[2.261*s,5.49,0],.19,bronze,.127,8);
      lamp(m,3.04*s,5.81,0,day);
      m.beam([2.261*s,5.41,0],[3.341*s,5.81,0],.072,gold);
    }
    m.beam([0,4.89,1.49],[0,4.89,1.199],3.38,dark,3.38,32);
    crest(m,0,4.89,1.08,3.41,night,true);
    m.box(0,.683,0,4.77,.51,2.11,bronze);
    const clock=m.flush('四点十七分',mat);
    clock.position.set(a.leg.choice===2?12:-12,0,-pitch*1.54);
  }
}
