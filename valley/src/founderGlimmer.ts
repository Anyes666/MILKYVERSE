import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {characters,isLantern,isStar,type CharacterId} from './characters.ts';
import type {Position} from './combat.ts';
import type {SpellMesh} from './spellMesh.ts';

const {PI,cos,sin}=Math,tau=2*PI;
const ease=(x:number)=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
const pearl=0xfffadd,white=0xeeffff,gold=0xffc139,copper=0xe56821;
const pool=0x0c83b7,foam=0x42ffe2,leaf=0xa2ff74,jade=0x0abb8a;
const spectrum=[0x3edaff,0xfd79c4,0xffcb59,0x41efd7,0xb681ff,0xff89a0];

/** Short ornaments around the performer. Combat starts on the button press,
 * while the animated accent lands on the clip's hit frame. No simulated
 * attacks, persistence or independent clock here. Leave the middle open. */
export class FounderGlimmer {
  private readonly draw:SpellMesh;
  private h!:Position;
  private sx=1;
  private sz=0;
  private low=false;
  private alpha=0;
  private open=0;
  private release=0;
  private t=0;

  constructor(draw:SpellMesh){this.draw=draw;}

  paint(id:CharacterId,action:'Slam'|'Burst',age:number,h:Position,eye:Pick<Vector3,'x'|'z'>,low:boolean){
    if(isLantern(id)||isStar(id))return;
    const burst=action==='Burst',{frames,hit}=burst?characters[id].ultimate:characters[id].cast;
    const f=age*24;
    // WhiskerDash coasts to a stop long before the recovery pose finishes.
    const end=id==='mouse'&&!burst?Math.min(frames,11):frames;
    if(!(f>0&&f<end))return;
    this.t=f/end;
    this.open=.36*ease(f/2.5)+.64*ease(f/hit);
    this.release=ease((f-hit)/(end-hit));
    this.alpha=ease(f/1.9)*(1-ease((this.t-.56)/.44));
    if(this.alpha<.012)return;
    this.h=h;this.low=low;
    const x=eye.x-h.x,z=-eye.z-h.z,d=Math.hypot(x,z);
    this.sx=d>.001?-z/d:1;this.sz=d>.001?x/d:0;
    for(let s=-1;s<=1;s+=2){
      switch(id){
        case 'frog':burst?this.thunder(s):this.spray(s);break;
        case 'mouse':burst?this.courier(s):this.dart(s);break;
        case 'egg':burst?this.tread(s):this.crest(s);break;
        case 'aban':burst?this.iris(s):this.prism(s);break;
      }
    }
  }

  // Horizontal coordinates relative to the camera. Positive depth recedes.
  private x(u:number,d:number){return this.h.x+this.sx*u-this.sz*d;}
  private z(u:number,d:number){return this.h.z+this.sz*u+this.sx*d;}
  private point(u:number,y:number,d:number){this.draw.point(this.x(u,d),this.h.y+y,this.z(u,d));}
  private line(w:number,c:number,end=c,alpha=1,tip=.09){
    this.draw.stroke(w,c,alpha*this.alpha,tip,tip,end);
  }
  private spark(u:number,y:number,d:number,w:number,h:number,c:number,a=1){
    this.draw.glint(this.x(u,d),this.h.y+y,this.z(u,d),w,h,c,a*this.alpha);
  }
  private tri(x:number,y:number,z:number,b:number,v:number,d:number,k:number,w:number,l:number,c:number,a=1){
    this.draw.facet(this.x(x,z),this.h.y+y,this.z(x,z),this.x(b,d),this.h.y+v,this.z(b,d),
      this.x(k,l),this.h.y+w,this.z(k,l),c,a*this.alpha);
  }

  // Two hollow splashes curl below the departing bubble. The beads detach
  // at different speeds, break the surface and fall under gravity.
  private spray(s:number){
    const g=this.open,t=this.t,n=this.low?6:10;
    for(let j=0;j<(this.low?1:2);j++){
      for(let i=0;i<=n;i++){
        const u=i/n,r=.52+g*(.81+.13*s)*u+.48*t,a=u*PI;
        this.point(s*r,.23+(.1+.68*g)*sin(a*.57)+.38*sin(a)-(.14+.57*u)*t*t+.06*j,
          .4-.84*u+.42*t+.15*sin(2*a));
      }
      this.line(j?.042:.183,j?white:pool,j?white:foam);
    }
    for(let i=0;i<(this.low?2:3);i++){
      const x=s*(.73+g*(.28+i*.32)+t*.46),y=.4+(.72+.25*sin(2*i+s))*g+1.7*t-2.38*t*t;
      const d=.3-.24*i+.22*sin(t*5+i+s),r=(i===1?.182:.086)*g*(1-.43*t),k=this.low?5:9;
      for(let j=0;j<=k;j++){
        const a=tau*j/k;
        this.point(x+r*cos(a),y+r*sin(a),d-.08*s*cos(a));
      }
      this.line(r*.38,pool,foam,1,.95);
      this.spark(x,y,d,r,r,0x2bdeff,.63);
      this.spark(x-.34*r,y+.46*r,d-.05,r*.26,r*.42,white);
    }
  }

  // Two tilted water drums. A gold bolt runs across each skin, the outer
  // wave follows the beat, then the drums tip back and drain away.
  private thunder(s:number){
    const g=this.open,t=this.t,e=this.release,beat=sin((t-.34)*PI*5);
    const x=s*(.81+.46*g+.29*e),y=.56+(.49+.1*s)*g+.12*beat-.19*e,d=.18+.15*s+.41*e;
    const r=(.16+.29*g)*(1+.08*beat-.42*e),tilt=s*(.36+.21*sin(6*t)),n=this.low?8:10;
    for(let i=0;i<=n;i++){
      const a=i*tau/n,b=(i+1)*tau/n,u=r*cos(a),v=r*sin(a),k=r*cos(b),w=r*sin(b);
      this.point(x+u,y+v,d+u*tilt);
      if(i===n)break;
      this.tri(x+u,y+v,d+u*tilt,x+k,y+w,d+k*tilt,x,y,d-.12,i<n/2?pool:0x0acdbd,.84);
    }
    this.line(.072,foam,foam,1,.96);
    for(let i=0;i<n;i+=2){
      const a=i*tau/n,u=r*cos(a);
      this.spark(x+u,y+r*sin(a),d+u*tilt,.054,.063,pearl);
    }
    // Join both halves along the same gold crease.
    const w=r*s;
    this.tri(x+.36*w,y+.8*r,d,x-.54*w,y-.14*r,d,x-.04*w,y+.14*r,d-.16,gold);
    this.tri(x-.54*w,y-.14*r,d,x+.04*w,y-.14*r,d-.16,x-.04*w,y+.14*r,d-.16,pearl);
    this.tri(x+.54*w,y+.14*r,d,x+.04*w,y-.14*r,d-.16,x-.04*w,y+.14*r,d-.16,pearl);
    this.tri(x-.36*w,y-.8*r,d,x+.54*w,y+.14*r,d,x+.04*w,y-.14*r,d-.16,gold);
    for(let j=0;j<(this.low?1:2);j++){
      const k=r+.17+.18*j+.095*beat;
      for(let i=0;i<=n;i++){
        const a=(i/n-.5)*(3.82-.51*j);
        this.point(x+s*k*cos(a),y+k*sin(a),d+.43*cos(a)+.36*sin(a));
      }
      this.line(j?.062:.149,j?white:pool,foam);
    }
    for(let i=0;i<(this.low?2:5);i++){
      const u=(i+1)*.17,a=u*3.8-1.73+.36*sin(t*9+i),k=r+.37+.24*u;
      this.spark(x+s*k*cos(a),y+k*sin(a),d+.28*cos(a),.055,.095+i*.011,i%2?foam:pearl);
    }
  }

  // Folded wings and a thin trailing edge. The crease sits in front of
  // both panels as the planes bank into the charge.
  private dart(s:number){
    const g=this.open,t=this.t,x=s*(.78+.38*g+.25*t),y=.39+(.55+.15*s)*g-.28*t,d=.46-.6*t;
    const r=.37*g,bank=.49+.19*sin(t*6+s),u=s*r;
    const tip=x+u,top=y+bank*r;
    this.tri(tip,top,d-.21,x-u,y+.58*r,d+.19,x-.44*u,y-.06*r,d,pearl);
    this.tri(tip,top,d-.21,x-.44*u,y-.06*r,d,x-.45*u,y-.71*r,d+.11,jade);
    this.tri(tip,top,d-.21,x-.25*u,y-.25*r,d-.04,x-.79*u,y-.5*r,d+.21,leaf);
    for(let j=0;j<(this.low?1:3);j++){
      for(let i=0;i<=6;i++){
        const v=i/6;
        this.point(x-u*(.85-j*.13)+s*v*.18,y+(.44-j*.42)*r-.16*v+.12*sin(4*v),
          d+.18+v*(.9+g*1.05));
      }
      this.line(j?.043:.125,j?pearl:leaf,j?leaf:jade,.94,.24);
    }
  }

  // Letters lift on the updraft. The triangular flap and the red wax
  // stamp stay legible as the two envelopes roll in opposite directions.
  private courier(s:number){
    const t=this.t,g=this.open,e=this.release;
    const x=s*(.89+.4*g+.43*e),y=.68+.42*g+.19*s+.22*sin(t*4+s*.4),d=.33+.53*cos(t*5+s);
    const r=(.15+.255*g)*(1-.33*e),turn=s*(.16+.42*sin(t*6+s));
    const u=r*cos(turn),v=r*sin(turn),l=.65*u,k=.65*v,b=.54*s*r*sin(4*t+s);
    const ax=x-u-k,ay=y-v+l,bx=x+u-k,by=y+v+l,cx=x+u+k,cy=y+v-l,dx=x-u+k,dy=y-v-l;
    this.tri(ax,ay,d-b,bx,by,d+b,dx,dy,d-b,0xffc465);
    this.tri(cx,cy,d+b,dx,dy,d-b,bx,by,d+b,0xffe094);
    this.tri(dx,dy,d-b,cx,cy,d+b,x-k*.46,y+l*.46,d-.08,pearl);
    this.tri(ax,ay,d-b,bx,by,d+b,x+.37*k,y-.37*l,d-.17,white);
    this.point(ax,ay,d-b);this.point(x+.37*k,y-.37*l,d-.17);this.point(bx,by,d+b);
    this.line(.037,0xdb6323,gold,1,.78);
    this.spark(x+.19*k,y-.19*l,d-.18,r*.27,r*.29,0xef3218);
    this.spark(x+.19*k,y-.19*l,d-.19,r*.11,r*.11,pearl);
    for(let j=0;j<(this.low?2:3);j++){
      const a=.98-j*.33+.36*sin(t*12),w=r*(1.21-.16*j),h=(1-j)*.095;
      const p=x+s*u,q=y+s*v+h;
      this.tri(p-.12*s,q-.085,d,p+.04*s,q+.09,d-.07,p+s*w*cos(a),q+w*sin(a),d+.28,j?leaf:white);
    }
    const n=this.low?6:11;
    for(let i=0;i<=n;i++){
      const a=3.58*i/n-2.29+.36*sin(t*7),w=r*(1.59+.28*cos(a));
      this.point(x+s*w*cos(a),y+.81*w*sin(a),d+.56*sin(a)+.16);
    }
    this.line(.135,jade,leaf);
    if(!this.low)for(let i=0;i<4;i++){
      const a=2.4*i+5*t;
      this.spark(x+.46*cos(a),y+.44*sin(a),d+.27*sin(a),.054,.083,i%2?leaf:pearl);
    }
  }

  // The halves of the shell rise with the jump, hinge together on landing,
  // and subside into the persistent shield. Gold seams echo the breastplate.
  private crest(s:number){
    const g=this.open,t=this.t,e=this.release,lift=sin(PI*ease(t/.59));
    const x=s*(.94+.36*lift+.16*g-.16*e),y=.38+.39*g+.52*lift-.2*e,d=.19+.27*lift;
    const w=s*(.19+.2*g),r=.28+.38*g-.22*e;
    for(let i=-1;i<=1;i+=2){
      const p=x+i*w,q=y+.18*r,b=d+.16;
      this.tri(x,y-r,d,p,q,b,x,y+.28*r,d-.31,i===s?0xff8b21:0xffc13c);
      this.tri(x,y+.28*r,d-.31,p,q,b,x,y+r,d+.06,i===s?0xffcc52:pearl);
      this.point(x,y-r,d);this.point(p,q,b);this.point(x,y+r,d+.06);
      this.line(.081,copper,pearl,1,.75);
      this.point(x,y-.44*r,d-.21);this.point(x+i*w*.65,y+.21*r,d-.06);this.point(x,y+.61*r,d-.16);
      this.line(.081,0x116e78,0x29938a,1,.92);
    }
    this.spark(x,y+.12*r,d-.35,.131,.213,white);
    for(let i=0;i<(this.low?2:5);i++){
      const p=x+s*(.35+.48*i/5),q=.25+(1.26-.18*i)*lift+.11*sin(9*t+i);
      const w=.065+.029*(i%2);
      this.tri(p-w,q,d,p+w,q+.053,d-.21,p,q+.22,d+.13,i%2?gold:pearl);
      this.spark(p,q+.21,d,w*.62,w,pearl);
    }
  }

  // Broken ochre treads run around a tilted axle. Chips peel backwards
  // from the contact patch; the central gap keeps the rolling rig visible.
  private tread(s:number){
    const t=this.t,g=this.open,e=this.release,x=s*(.79+.28*g+.21*e),y=.72-.16*e,d=.16+.16*s;
    const r=.26+.405*g-.19*e,n=this.low?5:7;
    for(let i=0;i<=2*n;i++){
      const a=i*PI/n-t*8.2;
      this.point(x+s*.35*r*cos(a),y+.71*r*sin(a),d+.52*r*cos(a));
    }
    this.line(.054,0xff9933,pearl,.9,.74);
    for(let i=0;i<n;i++){
      const a=i*tau/n-t*8.2,b=a+tau*.72/n;
      const u=s*.52*r*cos(a),v=r*sin(a),l=.68*r*cos(a),p=s*.52*r*cos(b),q=r*sin(b),k=.68*r*cos(b);
      this.tri(x+u,y+v,d+l,x+p,y+q,d+k,x+u*.64,y+v*.72,d+l*.77,i%2?copper:gold);
      this.tri(x+p*.64,y+q*.72,d+k*.77,x+p,y+q,d+k,x+u*.64,y+v*.72,d+l*.77,i%2?gold:pearl);
      this.point(x+u,y+v,d+l);this.point(x+p,y+q,d+k);this.line(.066,gold,pearl,1,.97);
    }
    for(let i=0;i<(this.low?3:6);i++){
      const f=(t*1.42+i*.38)%1,u=x+s*(.18+f*.78),v=.15+(.36+.16*(i%3))*4*f*(1-f),z=d+1.7*f;
      const w=s*(.06+.045*(i%3))*(1-f);
      this.tri(u-w,v-.075,z,u+w,v+.07,z+.12,u,v+.17,z,copper);
      this.tri(u-w,v-.075,z,u,v+.17,z,u-w,v+.13,z-.16,pearl);
      this.point(u,v,z);this.point(u+w,v+.15,z+.31);this.point(u+2*w,v+.18,z+.63);
      this.line(.065,gold,pearl,1-f);
    }
  }

  private prism(s:number){
    const g=this.open,t=this.t,e=this.release,x=s*(.87+.31*g+.24*e),y=.78+.26*g+.15*s+.22*t,d=.28+.27*s;
    const r=(.13+.25*g)*(1-.54*e),u=s*r,b=.16*sin(5*t+s);
    this.tri(x,y+r,d+b,x-u,y-r*.63,d,x,y-r*.28,d-.26,0x793fea);
    this.tri(x,y+r,d+b,x+u,y-r*.63,d,x,y-r*.28,d-.26,0xec95ff);
    this.tri(x-u,y-r*.63,d,x+u,y-r*.63,d,x,y-r*.28,d-.26,0x3cd9ff);
    this.point(x-u,y-r*.63,d);this.point(x,y+r,d+b);this.point(x+u,y-r*.63,d);this.point(x-u,y-r*.63,d);
    this.line(.053,white,gold,1,.89);
    this.spark(x,y,d-.26,.095,.17,white);
    const n=this.low?3:5;
    for(let i=0;i<n;i++){
      const a=(i/(n-1)-.5)*1.26+.19*s,v=(.36+.59*g)*cos(a),w=(.36+.59*g)*sin(a);
      this.point(x,y,d-.26);this.point(x+s*v*.46,y+w*.46,d-.08);this.point(x+s*v,y+w,d+.22);
      this.line(.071,white,spectrum[i],1,.63);
      this.spark(x+s*v,y+w,d+.22,.056,.114,spectrum[i]);
    }
  }

  // Two turning stained-glass irises. Each folded kite flares from its
  // hinge, leaving air between the mirrored faces and a clear aperture.
  private iris(s:number){
    const t=this.t,g=this.open,e=this.release,x=s*(.9+.53*g+.19*e),y=.69+.28*g+.17*s+.12*sin(5*t);
    const d=.3+.27*cos(4*t+s),r=.18+.53*g-.24*e,tilt=.5*s*sin(5*t+.5);
    for(let i=0;i<6;i++){
      const a=tau*i/6+s*(t*2.84+.19),u=cos(a)*r,v=sin(a)*r,w=.16+.09*g;
      const p=x+.19*u,q=y+.19*v,b=d-.15+tilt*.19*u,c=d+tilt*u;
      for(let j=-1;j<=1;j+=2){
        const k=x+.6*u+j*w*v,l=y+.6*v-j*w*u,z=d+.12+tilt*(k-x);
        this.tri(p,q,b,k,l,z,x+u,y+v,c,j===1?spectrum[i]:0x693fd3);
        if(!this.low)this.tri(p,q,b,k,l,z,x+.67*u,y+.67*v,c-.17,j===1?white:0xf69dff,.73);
      }
      this.point(p,q,b);this.point(x+.67*u,y+.67*v,c-.17);this.point(x+u,y+v,c);
      this.line(.04,0xe7c1ff,white,1,.74);
      this.spark(x+u,y+v,c,.062,.096,spectrum[i]);
    }
    const steps=this.low?4:8;
    for(let j=0;j<2;j++){
      for(let i=0;i<=steps;i++){
        const a=PI*j+t*4+2.53*i/steps,u=r*1.08*cos(a),v=r*1.08*sin(a);
        this.point(x+u,y+v,d+.47*sin(a)+tilt*u);
      }
      this.line(.065,0x783bff,j?0xff75da:0x4bfcff);
    }
    this.spark(x,y,d-.16,r*.21,r*.26,pearl);
    this.spark(x,y,d-.16,r*.32,r*.061,white);
  }
}
