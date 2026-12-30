import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {characters,isLantern,type CharacterId} from './characters.ts';
import type {Position} from './combat.ts';
import type {SpellMesh} from './spellMesh.ts';

const {cos,sin,PI}=Math;
const ease=(t:number)=>{
  t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);
};
const pearl=0xfff9db,gold=0xffc03d,white=0xeaffff;
type Batch=Pick<SpellMesh,'point'|'stroke'|'facet'|'glint'>;

/** The caster's gesture, independent of the combat zones and their repeated hits.
 * Local X spans the two sides of the silhouette. Positive depth goes away from
 * the camera. All paths are rebuilt from pose time, including during hit stop. */
export class LanternGlimmer {
  private readonly draw:Batch;
  private h!:Position;
  private sx=1;
  private sz=0;
  private low=false;
  private alpha=1;
  private open=0;
  private echo=0;
  private end=0;
  private t=0;
  constructor(draw:Batch){this.draw=draw;}

  paint(id:CharacterId,age:number,h:Position,eye:Pick<Vector3,'x'|'z'>,low:boolean){
    if(!isLantern(id))return;
    const {hit,frames}=characters[id].ultimate,f=age*24;
    if(f<=0||f>=frames)return;
    this.h=h;this.low=low;
    const x=eye.x-h.x,z=-eye.z-h.z,len=Math.hypot(x,z);
    this.sx=len>.001?-z/len:1;this.sz=len>.001?x/len:0;
    // The hands gather by frame 7, open at hit, hold the echo at 24–31 and rest at 38.
    this.t=f/frames;
    this.open=.3*ease(f/7)+.7*ease((f-7)/(hit-7));
    this.echo=ease((f-hit)/(24-hit));
    this.end=ease((f-25)/(frames-25));
    this.alpha=ease(f/6)*(1-ease((f-24)/(frames-24)));
    switch(id){
      case 'ember':this.lights();break;
      case 'brook':this.tide();break;
      case 'gale':this.feathers();break;
      case 'moss':this.garden();break;
      case 'volt':this.chord();break;
      case 'frost':this.snow();break;
      case 'dune':this.ridge();break;
      case 'luna':this.moon();break;
    }
  }

  private x(u:number,d:number){return this.h.x+this.sx*u-this.sz*d;}
  private z(u:number,d:number){return this.h.z+this.sz*u+this.sx*d;}
  private point(u:number,y:number,d:number){this.draw.point(this.x(u,d),this.h.y+y,this.z(u,d));}
  private spark(u:number,y:number,d:number,r:number,h:number,c:number,a=1){
    this.draw.glint(this.x(u,d),this.h.y+y,this.z(u,d),r,h,c,this.alpha*a);
  }
  private tri(u:number,v:number,d:number,b:number,y:number,e:number,k:number,w:number,l:number,c:number,a=1){
    this.draw.facet(this.x(u,d),this.h.y+v,this.z(u,d),this.x(b,e),this.h.y+y,this.z(b,e),
      this.x(k,l),this.h.y+w,this.z(k,l),c,this.alpha*a);
  }
  // Three folded paper shades. Hang the third lower, with its own swaying tassel.
  private lights(){
    const g=this.open,e=this.echo,t=this.t;
    for(let i=0;i<3;i++){
      const s=i===1?1:-1,k=i===2?.68:1;
      const x=s*(.77+(.53+.33*i+(i===2?.4:0))*g+.15*e+.07*sin(8*t+i));
      const y=.27+g*(i===0?.75:i===1?1.22:.31)+.45*t+.25*this.end,d=.14+i*.28+.19*cos(6*t+i);
      const r=k*(.07+.245*g-.04*e),n=this.low?4:6;
      this.spark(x,y,d,r*1.8,r*2.12,0xff852b,.44);
      for(let j=0;j<n;j++){
        const a=PI*(j/n-.5),b=PI*((j+1)/n-.5);
        const u=r*sin(a),v=r*sin(b),p=d-r*cos(a),q=d-r*cos(b);
        const c=j===0||j===n-1?0xe52324:j<n/2?0xff5120:0xff8435;
        this.tri(x+u,y,p,x+v,y,q,x+v*.59,y+r,q,c);
        this.tri(x+u*.59,y+r,p,x+v*.59,y+r,q,x+u,y,p,c);
        this.tri(x+u,y,p,x+v,y,q,x+u*.59,y-r,p,c);
        this.tri(x+u*.59,y-r,p,x+v*.59,y-r,q,x+v,y,q,c);
      }
      for(let j=-1;j<=1;j+=2){
        this.point(x-r*.7,y+j*r,d);this.point(x,y+j*r*.97,d-r);this.point(x+r*.7,y+j*r,d);
        this.draw.stroke(.06,gold,this.alpha,1,1,pearl);
      }
      this.spark(x,y,d-r,r*.42,r*.79,pearl);
      this.spark(x,y,d-r,r*.64,r*.19,gold);
      const dx=r*.43*sin(t*12+i);
      this.point(x,y-r,d);this.point(x+dx*.42,y-r*1.52,d);this.point(x+dx,y-r*2,d);
      this.draw.stroke(.073,gold,this.alpha,.25,.82,0xff4422);
      if(!this.low)for(let j=0;j<4;j++)
        this.spark(x+.46*sin(i+j*2.4+t*3),y+.38*cos(i+j*3)+.32*t,d,.038,.094,gold);
    }
  }

  // The crest folds back towards the boat. A second path catches just the lip.
  private tide(){
    const g=this.open,e=this.echo,n=this.low?10:16;
    for(let s=-1;s<=1;s+=2){
      const x=.8+g*.78+.19*e,h=.18+g*(.85+.12*s)-.32*this.end;
      for(let j=0;j<(this.low?2:3);j++){
        for(let i=0;i<=n;i++){
          const u=i/n,a=u*(5.2+.67*e),lip=(j===2?-.26:j*.13)*sin(PI*u),r=.96-.69*u+lip;
          this.point(s*(x-r*cos(a)*g),.18+h*(.92*ease(u*2.3)+r*sin(a)),
            .38-.47*cos(a)+.13*sin(a));
        }
        this.draw.stroke(j===2?.064:j?.099:.37,j?white:0x1176ed,this.alpha*(j?1:.86),.08,.06,j?white:0x3de7ff);
      }
      for(let j=0;j<(this.low?3:7);j++){
        const v=(j+1)/8;
        this.spark(s*(x+(.18+v*.63)*g),.42+h*(.48+.83*sin(v*3+e))-.28*e,.64-v,
          .052,.105,j%2?0x64eeff:white);
      }
    }
  }

  // The six flights fan out in pairs and then tip down. Leave notches between barbs.
  private feathers(){
    const g=this.open,e=this.echo;
    for(let s=-1;s<=1;s+=2)for(let i=0;i<3;i++){
      const x=s*(.67+g*.31+i*.14+e*.4),y=.4+.38*g+.22*i-.34*this.end,d=.15+i*.27;
      const a=.24+i*.45+.34*g-.65*e+.1*s,k=(.36+.92*g-.13*i)*(1-.53*this.end);
      const u=s*k*cos(a),v=k*sin(a),w=s*.19*v,h=-.19*s*u;
      const n=this.low?2:4;
      for(let j=0;j<n;j++){
        const p=.12+j*.64/n,q=p+.68/n,r=sin(PI*q),b=q+.22;
        for(let l=-1;l<=1;l+=2){
          const dx=l*r*w,dy=l*r*h;
          this.tri(x+p*u,y+p*v,d+p*.32,x+b*u+dx,y+b*v+dy,d+.32*b+.13,
            x+(q+.1)*u,y+(q+.1)*v,d+.32*q,l===1?0x17cfab:0xa6ffdb);
        }
      }
      this.point(x-.24*u,y-.24*v,d-.13);this.point(x+.38*u,y+.38*v,d+.12);this.point(x+u,y+v,d+.32);
      this.draw.stroke(.065,gold,this.alpha,.06,.34,white);
      if(!this.low){
        this.point(x-.38*u,y-.38*v,d);this.point(x+.36*u+w*1.4,y+.36*v+h*1.4,d+.18);
        this.point(x+1.27*u,y+1.27*v,d+.7);this.draw.stroke(.051,0x20e3bc,this.alpha,.05,.03,white);
      }
    }
  }
  private garden(){
    const g=this.open,e=this.echo;
    for(let s=-1;s<=1;s+=2)for(let i=0;i<(this.low?2:3);i++){
      const k=.85+g*(.24+.57*i)+.17*e,x=s*k+.085*sin(this.t*7+i);
      const y=.26+g*(.44+(i===1?.56+.16*s:.08*s))+.2*e,d=.21+i*.23+.26*s;
      const r=(.12+.18*g+(i===1?.09:0))*(1-.58*this.end);
      this.point(s*(k-.32),.08,d-.39);this.point(x-s*.08,y*.62,d-.08);this.point(x,y,d);
      this.draw.stroke(.067,0x51b632,this.alpha,.52,.54,0xe3ff6a);
      for(let j=-1;j<=1;j+=2){
        const u=x-s*.12,v=.48*y;
        const b=u+j*.45*g,w=v+(.35+.16*s*j)*g;
        this.tri(u,v,d,b,w,d+.1,u+j*.19*g,v+.39*g,d-.05,0x8ce130);
        this.tri(u,v,d,b,w,d+.1,u+j*.37*g,v+.04*g,d+.07,0x47b740);
      }
      for(let j=0;j<5;j++){
        const a=j*2*PI/5+.38*s+this.t,b=r*sin(a),w=r*cos(a);
        this.tri(x,y,d,x+b+w*.5,y+w-b*.5,d+.09,x+b-w*.5,y+w+b*.5,d+.09,
          i===1?pearl:0xff9861);
      }
      this.spark(x,y,d-.02,.49*r,.51*r,gold);
      if(!this.low)this.spark(x+r*cos(3*i+5*this.t),y+.38+.18*e,d,.05,.09,pearl);
    }
  }

  // Two resonators sit on opposing axes. The bolt plucks each string at a different height.
  private chord(){
    const g=this.open,e=this.echo,n=this.low?14:22;
    for(let s=-1;s<=1;s+=2){
      const x=s*(.83+.76*g+.26*e),y=.74+.33*g+.1*s,d=.33+.22*s;
      const r=.21+.56*g-.23*this.end,w=.64+.17*sin(7*this.t);
      for(let i=0;i<=n;i++){
        const a=2*PI*i/n+this.t*3,u=cos(a)*r,v=sin(a)*r;
        this.point(x+u*w+.37*s*v,y+v,d+s*.63*u);
      }
      this.draw.stroke(.095,0x842cff,this.alpha,.97,.97,0xffc7ff);
      for(let i=-1;i<=1;i++){
        const u=i*r*.37,v=r*(i?.84:1);
        this.point(x+u-.37*s*v,y-v,d+s*.63*u);
        this.point(x+u+.08*sin(this.t*28+i),y,d+s*.63*u-.09);
        this.point(x+u+.37*s*v,y+v,d+s*.63*u);
        this.draw.stroke(.032,i?gold:pearl,this.alpha,.7,.7);
      }
      for(let j=0;j<2;j++){
        this.point(x+s*.89*r,y+1.26*r,d+.48);this.point(x-s*.2*r,y+.13*r,d);
        this.point(x+s*.24*r,y+.14*r,d-.18);this.point(x-s*.88*r,y-r*1.3,d-.61);
        this.draw.stroke(j?.059:.19,j?white:0xb875ff,this.alpha,.08,.04);
      }
      if(!this.low)for(let i=0;i<4;i++){
        const a=.7+PI*.5*i+this.t*4;
        this.spark(x+r*(cos(a)*w+.37*s*sin(a)),y+sin(a)*r,d+s*.63*cos(a)*r,.09,.17,pearl);
      }
    }
  }

  private snow(){
    const g=this.open,e=this.echo;
    for(let s=-1;s<=1;s+=2){
      const x=s*(.92+.7*g+.47*e),y=.73+.36*g+.15*s+.23*e,d=.4+.28*s;
      const r=.16+.53*g-.2*this.end;
      for(let i=0;i<6;i++){
        const a=i*PI/3+s*this.t*1.85,u=r*cos(a),v=r*sin(a),z=.46*u*s;
        for(let j=-1;j<=1;j+=2){
          this.tri(x,y,d,x+.34*u+j*.17*v,y+.34*v-j*.17*u,d+.34*z+.14,
            x+u,y+v,d+z,j>0?0x3e9dff:white);
          this.point(x+u*.52,y+v*.52,d+z*.52);
          this.point(x+u*.73+v*j*.19,y+v*.73-u*j*.19,d+z*.73);
          this.draw.stroke(.071,0x69d7ff,this.alpha,1,.84,white);
        }
        if(!this.low){
          const k=1.15+.5*e;
          this.spark(x+k*u,y+k*v,d+z-.26,.047,.088,white);
        }
      }
      this.spark(x,y,d,.14,.18,white);
    }
  }
  // Each peak has a front ridge and two planes. The tops split with the downbeat.
  private ridge(){
    const g=this.open,e=this.echo;
    for(let s=-1;s<=1;s+=2)for(let i=0;i<3;i++){
      const x=s*(.86+.47*i+.28*e),d=.28+(i===1?.42:-.1)+.18*s;
      const h=.13+g*(i===1?1.56:.74+.15*i)*(1-.47*e-.42*this.end);
      const u=x+s*(.22+.22*e),r=.34*g;
      this.tri(x-.42,.06,d,x,.16,d-r,u,h,d+.09,0xa64925,.89);
      this.tri(x+.42,.06,d,x,.16,d-r,u,h,d+.09,0xff9a26,.91);
      this.point(x-.42,.06,d);this.point(u,h,d+.09);this.point(x+.42,.06,d);
      this.draw.stroke(.1,gold,this.alpha,.29,.29,pearl);
      this.point(x,.12,d-r);this.point(u,h,d+.09);
      this.draw.stroke(.051,0xff9d33,this.alpha,.9,.84,pearl);
      const y=h+.19+.32*e,w=.16*g;
      this.tri(u-w,y,d,u,y+w,d+.16,u+.6*w,y-.52*w,d,gold);
      if(!this.low){
        this.tri(u+w,y,d,u,y+w,d+.16,u+.6*w,y-.52*w,d,0xeb6316);
        this.spark(u-.23,y+.16,d,.04,.11,pearl);
      }
    }
  }

  private moon(){
    const g=this.open,e=this.echo,t=this.t,n=this.low?10:18;
    const x=.94+.61*g+.12*e,y=.85+.45*g+.22*t,d=.37,r=.25+.5*g;
    // Two arcs share their tips; the inside edge is raised away from the viewer.
    for(let i=0;i<n;i++){
      const a=PI*(i/n-.5),b=PI*((i+1)/n-.5);
      const u=r*cos(a),v=r*cos(b),p=y+r*sin(a),q=y+r*sin(b);
      const k=x+.13*(p-y),l=x+.13*(q-y);
      this.tri(k+u,p,d,l+v,q,d,l+.4*v,q,d+.24*v,pearl);
      this.tri(k+u,p,d,k+.4*u,p,d+.24*u,l+.4*v,q,d+.24*v,0xffeeb0);
      this.point(k+u,p,d);
    }
    this.point(x+.13*r,y+r,d);this.draw.stroke(.14,0x876cff,this.alpha*.66,.04,.04,0xdfb2ff);
    // A strand of stars swings up from the opposite wing and turns in depth.
    for(let i=0;i<=n;i++){
      const a=i/n*4.69-.55+t*.77;
      const u=-x+.84*r*cos(a),v=y-.22+r*sin(a),z=.32-.65*cos(a+.44);
      this.point(u,v,z);
      if(i%(this.low?2:3)===0){
        const size=i===(this.low?4:6)?.23:.12;
        this.spark(u,v,z,size,size*.23,pearl);
        this.spark(u,v,z,size*.44,size*1.28,gold);
      }
    }
    this.draw.stroke(.092,0x734aff,this.alpha,.16,.12,0xe1cbff);
    this.spark(x-.13,y,d,.18,.044,white);this.spark(x-.13,y,d,.07,.27,pearl);
    if(!this.low)for(let i=0;i<9;i++){
      const a=i*2.4+t*2;
      this.spark((i%2?x:-x)+r*1.34*cos(a),y+.88*r*sin(a),d+.43*cos(a),.04,.09,0xc5aaff);
    }
  }
}
