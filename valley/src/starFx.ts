import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {characters,comboSlot,isStar,isStrike,starOrder,type CharacterId,type StarId} from './characters.ts';
import type {Beam,Position} from './combat.ts';
import type {Adventure,Signal} from './simulation.ts';
import {SpellMesh} from './spellMesh.ts';
import {bursts,vernaSkillArc,mioSkillArc,serennaSkillArc,trackHalfWidth} from './starCombat.ts';

/** Babylon world coordinates. All geometry below uses rule coordinates (+Z north). */
export interface StarAnchors {
  id:CharacterId;handR?:Vector3;gripR?:Vector3;handL?:Vector3;head?:Vector3;prop?:Vector3;
  /** Seconds used for the interpolated pose, before the next fixed simulation step. */
  poseAge?:number;
}
type Hero=Position&{yaw:number};
const lifetime={light:.26,follow:.28,finish:.38,charged:.43,skill:.52,burst:.81,
  bounce:.39,rain:.76,orbit:.86,echo:.37,heal:.65,thorn:.42,weave:.83,pounce:.44,
  ink:.54,kite:.55,train:.69,acorn:.79,winter:.76};
type EventName=keyof typeof lifetime;
type Event=Hero&{name:EventName;owner:StarId;age:number;radius:number;target:boolean};
const tau=Math.PI*2;
const unit=(t:number)=>Math.max(0,Math.min(1,t));
const out=(t:number)=>1-(1-unit(t))**3;
const silk=0xfffcdf,gold=0xffbe44,honey=0xf18833,mint=0x86ffdf;
const cloud=0xefffff,pool=0x48d9ff,surf=0x208aea;
const ink=0x5116b6,iris=0xb968ff,flame=0xfc92ff,pearl=0xffefff;
const rose=0xff6c9b,ribbon=0xffb9d4,berry=0xbe3877;
const blue=0x464be0,comet=0x9398ff;
const apricot=0xff9350,letter=0xffe2ad,seal=0xce4031,rail=0x199e91,sage=0xabdf65;
const ice=0xa8edff,glacier=0x548dee;
const bands=[0xff8d93,0xffd74d,0x67f6ca,0x6ab7ff,0xb493ff];
const owners=new Map(starOrder.map(id=>[characters[id].color,id]));

/** A bounded set of impact snapshots. Ribbons, petals, blades and glints all
 * use the original transparent batch, no textures/emitters or GPU objects. */
export class StarFx {
  private readonly draw:SpellMesh;
  private readonly events:Event[]=[];
  private terrain?:Pick<Adventure,'world'|'save'>;
  private readonly launches=new WeakMap<Beam,Position>();
  private nozzle?:Position;
  private performer?:StarId;
  private eye!:Vector3;
  private low=false;
  private clock=0;
  private sx=1;
  private sz=0;
  constructor(draw:SpellMesh){this.draw=draw;}

  signal(s:Signal,sim:Adventure){
    if(!s.source||!isStar(s.source)||!Object.hasOwn(lifetime,s.label))return false;
    if(this.events.length===12)this.events.shift();
    this.events.push({name:s.label as EventName,owner:s.source,age:0,x:s.x,y:s.y,z:s.z,
      yaw:s.yaw??sim.hero.yaw,radius:s.value,target:!!s.target});
    return true;
  }

  private floor(p:Position,x:number,z:number){
    const sim=this.terrain;
    return sim?sim.world.floor(x,z,p.y,sim.save.groveBridge)+.12:p.y+.045;
  }

  private star(x:number,y:number,z:number,s:number,c:number,a:number){
    this.draw.glint(x,y,z,s*.54,s*1.6,c,a);
    this.draw.glint(x,y,z,s,s*.32,c,a);
    this.draw.glint(x,y,z,s*.30,s*.90,0xffffff,a);
  }

  /** Two tones on the folded edges of a drifting petal. */
  private petal(x:number,y:number,z:number,r:number,angle:number,alpha:number){
    const u=Math.sin(angle)*r,v=Math.cos(angle)*r,w=.50+.23*Math.cos(2*angle+this.clock*6);
    for(let side=-1;side<=1;side+=2){
      const k=u*.31+v*w*side;
      this.draw.facet(x-u*this.sx,y-v,z-u*this.sz,x+k*this.sx,y+v*.31-u*w*side,z+k*this.sz,
        x+u*this.sx,y+v,z+u*this.sz,side===1?0xffb36f:silk,alpha);
    }
  }

  /** A teardrop with a round base, a pointed crown and a travelling highlight. */
  private drop(x:number,y:number,z:number,r:number,a:number){
    const count=this.low?5:8;
    for(let i=0;i<=count;i++){
      const angle=tau*i/count,lateral=r*Math.sin(angle),dy=Math.cos(angle);
      const height=r*dy*(dy>0?1.65:.88);
      this.draw.point(x+lateral*this.sx,y+height,z+lateral*this.sz);
    }
    this.draw.stroke(r*.57,surf,a,.84,.84,pool);
    this.draw.glint(x,y+r*.19,z,r*1.32,r*1.4,pool,a*.93);
    this.draw.glint(x+r*.38*this.sx,y+r*.44,z+r*.38*this.sz,r*.33,r*.54,cloud,a);
  }

  /** Boundary samples use the same floor as gameplay. Skip sections between
   * the arcs, so the enemy's warning colour remains visible underneath. */
  private rim(p:Position,r:number,start:number,n:number,color:number,alpha:number,width=.085){
    const steps=this.low?4:8;
    for(let i=0;i<n;i++){
      for(let j=0;j<=steps;j++){
        const t=start+tau*(i+.94*j/steps)/n,x=p.x+r*Math.sin(t),z=p.z+r*Math.cos(t);
        this.draw.point(x,this.floor(p,x,z),z);
      }
      this.draw.stroke(width,color,alpha,.46,.25,silk);
    }
  }

  private dial(x:number,y:number,z:number,r:number,turn:number,a:number){
    const n=this.low?16:28;
    // The four longer ticks are the hour points on a gilded hoop.
    for(let i=0;i<=n;i++){
      const t=turn+tau*i/n;
      this.draw.point(x+r*Math.cos(t)*this.sx,y+r*Math.sin(t),z+r*Math.cos(t)*this.sz);
    }
    this.draw.stroke(r*.105,gold,a,.94,.94,silk);
    for(let i=0;i<12;i++){
      const t=turn+tau*i/12,u=r*Math.cos(t),v=r*Math.sin(t),major=i%3===0;
      const k=major?.70:.86;
      this.draw.point(x+k*u*this.sx,y+k*v,z+k*u*this.sz);
      this.draw.point(x+u*this.sx,y+v,z+u*this.sz);
      this.draw.stroke(r*(major?.075:.044),gold,a,.38,1,silk);
      if(major)this.star(x+u*this.sx,y+v,z+u*this.sz,r*.145,silk,a);
    }
    for(let i=0;i<2;i++){
      const t=turn*(i?-1:2)+i*1.73,k=r*(i?.58:.87),u=k*Math.sin(t),v=k*Math.cos(t);
      this.draw.point(x-u*.20*this.sx,y-v*.20,z-u*.20*this.sz);
      this.draw.point(x+u*.30*this.sx,y+v*.30,z+u*.30*this.sz);
      this.draw.point(x+u*this.sx,y+v,z+u*this.sz);
      this.draw.stroke(r*.14,honey,a,.22,.05,silk);
    }
    this.star(x,y,z,r*.32,mint,a);
  }

  /** Draw a full sword from the grip, including a pommel, swept guard and
   * two facets meeting along the ridge. The bright edge stays legible head-on. */
  private blade(x:number,y:number,z:number,yaw:number,pitch:number,len:number,a:number,ghost=false){
    const dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch);
    const ex=this.eye.x-x,ey=this.eye.y-y,ez=-this.eye.z-z;
    const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
    const s=len/(Math.hypot(nx,ny,nz)||1);
    const ux=nx*s,uy=ny*s,uz=nz*s;
    const point=(t:number,w=0)=>this.draw.point(x+dx*len*t+ux*w,y+dy*len*t+uy*w,z+dz*len*t+uz*w);
    const bx=x+dx*len*.12,by=y+dy*len*.12,bz=z+dz*len*.12;
    const tx=x+dx*len,ty=y+dy*len,tz=z+dz*len;
    point(-.15);point(.2);point(.77);point(1.055);
    this.draw.stroke(len*.205,ink,.49*a,.23,.02,flame);
    point(-.15);point(.12);this.draw.stroke(len*.045,ink,a,.85,1,iris);
    for(let side=-1;side<=1;side+=2){
      const w=side*.047;
      this.draw.facet(bx+ux*w,by+uy*w,bz+uz*w,bx,by,bz,tx,ty,tz,side<0?ink:flame,a);
      point(.13,w);point(.54,w*.57);point(1);
      this.draw.stroke(len*.029,side>0?pearl:iris,a,1,.04,pearl);
      point(.19,side*.145);point(.105,side*.08);point(.12);
      this.draw.stroke(len*.038,ghost?iris:gold,a,.09,.73,pearl);
    }
    point(.14);point(.52);point(1);
    this.draw.stroke(len*.038,iris,a,.60,.09,pearl);
    this.star(bx,by,bz,len*.061,flame,a);
    this.draw.glint(x-.15*dx*len,y-.15*dy*len,z-.15*dz*len,len*.044,len*.06,pearl,a);
    if(!ghost)this.star(tx,ty,tz,.078,pearl,a);
  }

  private pose(h:Hero,id:StarId,act:string,age:number,duration:number,hit:number,anchors?:StarAnchors){
    const before=unit(age/hit),after=unit((age-hit)/(duration-hit));
    const alpha=Math.min(1,before*4,4*(1-after));
    const burst=act==='Burst',cast=act==='Slam',heavy=burst||cast||act==='Charged';
    const left=id!=='verna'&&id!=='serenna'&&act==='JabL',side=left?-1:1;
    const hand=left?anchors?.handL:anchors?.gripR??anchors?.handR;
    const x=hand?.x??h.x+.43*side*Math.cos(h.yaw),y=hand?.y??h.y+.92;
    const z=hand?-hand.z:h.z-.43*side*Math.sin(h.yaw);
    const prop=anchors?.prop;
    if(id==='mio'||id==='milu'){
      const px=prop?.x??x,py=prop?.y??y,pz=prop?-prop.z:z;
      this.nozzle={x:px,y:py,z:pz};
      if(id==='milu')this.lantern(px,py,pz,(heavy?.24:.17)*(.65+.35*before),alpha);
      else{
        this.star(px,py,pz,heavy?.19:.117,mint,alpha);
        for(let i=0;i<3;i++){
          const t=tau*i/3+before*3+after*4,k=.06+.16*(1-after);
          this.draw.glint(px+Math.cos(t)*k,py+.023+i*.06,pz+Math.sin(t)*k,.047,.073,i===0?gold:mint,alpha);
        }
      }
      return;
    }
    if(id==='serenna'){
      // Keep the frost sceptre outside both palms and away from the robin.
      const dx=Math.cos(h.yaw),dz=-Math.sin(h.yaw);
      const gap=prop?(x-prop.x)*dx+(z+prop.z)*dz:0;
      const offset=Math.max(.28,.48-gap);
      const px=x+offset*dx,pz=z+offset*dz;
      const crown=y+.59+.12*before-.11*after;
      this.nozzle={x:px,y:crown,z:pz};
      this.staff(px,crown,pz,before,after,alpha);
      if(prop)this.star(prop.x,prop.y+.088,-prop.z,.052,gold,alpha*.86);
      return;
    }
    if(id==='shiori'){
      const dx=Math.cos(h.yaw),dz=-Math.sin(h.yaw),k=side*(.24+.19*before);
      this.nozzle={x:x+k*dx,y:y+.13,z:z+k*dz};
      if(before<1)this.envelope(x+k*dx,y+.13,z+k*dz,(heavy?.23:.15)*out(before*2),alpha,.27*side);
      return;
    }
    if(id==='verna'){
      // The grip is animated by the skeleton. Swing from upper right to
      // lower left, reverse on the second beat, then cut horizontally.
      const sweep=out(after)-1+before**2,reverse=act==='JabR'?-1:1;
      const swing=act==='Charged'?Math.PI:act==='Bash'?2.25:1.55;
      const yaw=h.yaw+(burst?.23*(1-before):cast?-.73*(1-before):-reverse*sweep*swing);
      const pitch=burst?1.46-1.78*before**3-.15*after:cast?.15-.21*after:
        act==='JabL'||act==='JabR'?.07-reverse*sweep*.64:.09+sweep*.13;
      const len=(heavy?1.87:1.55)*(.48+.52*out(before*2))*(1-.45*after**4);
      // The tip trail is reconstructed in pose time. It also works on a
      // single scrubbed frame or at a low rendering rate without frame history.
      if(!cast&&age>hit*.41){
        const n=this.low?4:8;
        for(let j=0;j<=n;j++){
          const dt=(1-j/n)*.09,t=age-dt,b=unit(t/hit),f=unit((t-hit)/(duration-hit));
          const s=out(f)-1+b*b;
          const az=h.yaw+(burst?.23*(1-b):-reverse*s*swing);
          const el=burst?1.46-1.78*b**3-.15*f:act==='JabL'||act==='JabR'?.07-reverse*s*.64:.09+s*.13;
          this.draw.point(x+Math.sin(az)*Math.cos(el)*len,y+Math.sin(el)*len,z+Math.cos(az)*Math.cos(el)*len);
        }
        this.draw.stroke(.115,iris,alpha*.86,.03,.83,pearl);
      }
      this.blade(x,y,z,yaw,pitch,len,alpha);
      if(burst&&before<1){
        for(let i=0;i<3;i++){
          const t=h.yaw+i*tau/3+before*1.75;
          this.blade(h.x+Math.sin(t)*1.48,h.y+1.43+before*.98,h.z+Math.cos(t)*1.48,
            t+Math.PI,-1.19,1.22,alpha*.79,true);
        }
      }
      return;
    }
    if(before>=1)return;
    const sun=id==='sunny',r=(heavy?.24:.155)*(.42+.58*before);
    if(sun)this.drop(x,y+.13,z,r,alpha);
    else if(id==='peach')this.bow(x,y+.13,z,r*1.32,alpha);
    else if(id==='aster')this.badge(x,y+.13,z,r,alpha);
    else this.star(x,y+.13,z,r*1.2,gold,alpha);
    if(heavy&&this.terrain){
      const lift=(anchors?.head?.y??h.y+characters[id].scale)+.31+.36*before;
      if(id==='eve')this.dial(h.x,lift,h.z,(burst?.75:.47)*out(before),2*before,alpha);
      if(id==='aster')this.cat(h.x,lift,h.z,.31*out(before),alpha);
      if(id==='peach')this.bow(h.x,lift,h.z,.51*out(before),alpha);
      const n=this.low?4:7;
      for(let i=0;i<n;i++){
        const t=i*tau/n+before*2.2,rr=(1.3-before*.67)*(burst?1.28:1);
        const px=h.x+Math.sin(t)*rr,pz=h.z+Math.cos(t)*rr,py=h.y+.2+before*(1.18+.24*(i%3));
        if(sun)this.draw.glint(px,py,pz,.078,.15,i%2?cloud:pool,alpha);
        else if(id==='eve')this.petal(px,py,pz,.14,t,alpha);
        else this.star(px,py,pz,.11,id==='peach'?rose:comet,alpha);
      }
    }
  }

  private slash(p:Event,u:number,a:number){
    const name=p.name,r=p.radius,yaw=p.yaw;
    const skill=name==='skill',full=name==='burst'||name==='echo'||name==='charged';
    const arc=full?Math.PI:skill?vernaSkillArc:characters.verna[name==='light'||name==='follow'?name:'finish'].arc;
    const reverse=name==='follow'?-1:1,diagonal=name==='light'||name==='follow';
    const n=full?(this.low?18:32):(this.low?10:18);
    // The outer line is the hit limit on the ground. A second ribbon above
    // it carries the motion and flashes silver as the leading edge passes.
    for(let layer=0;layer<(this.low?2:3);layer++){
      for(let j=0;j<=n;j++){
        const q=j/n,t=yaw+arc*reverse*(1-2*q),d=Math.sin(q*Math.PI);
        const radial=r-(layer===0?0:layer===1?.15+.37*d:.09+.19*d);
        const x=p.x+Math.sin(t)*radial,z=p.z+Math.cos(t)*radial;
        const height=diagonal?.77+.56*(1-2*q)*reverse:full?.72+.46*Math.cos(t-yaw+u*2):.64;
        this.draw.point(x,layer?this.floor(p,x,z)+height+.19*u:this.floor(p,x,z),z);
      }
      const width=layer===0?.10:layer===1?(full?.65:.46)*(1-u*.65):.078;
      this.draw.stroke(width,layer===0?iris:layer===1?ink:flame,a*(layer===1?.87:1),.06,.22,layer===1?iris:pearl);
    }
    if(!this.low){
      // A travelling white edge retreats into the violet afterimage.
      const progress=out(u*1.46);
      for(let i=0;i<=10;i++){
        const q=progress*(.62+.38*i/10),t=yaw+arc*reverse*(1-2*q),d=r-.16-.34*Math.sin(Math.PI*q);
        const x=p.x+Math.sin(t)*d,z=p.z+Math.cos(t)*d;
        const y=this.floor(p,x,z)+(diagonal?.77+.56*(1-2*q)*reverse:full?.72+.46*Math.cos(t-yaw+u*2):.64)+.19*u;
        this.draw.point(x,y,z);
        if(i===10)this.star(x,y,z,.21,pearl,a);
      }
      this.draw.stroke(.17,flame,a,.05,.62,pearl);
    }
    if(skill||name==='burst'){
      const dx=Math.sin(yaw),dz=Math.cos(yaw);
      for(let i=-1;i<=1;i++){
        const d=r*(i?.74:1),side=i*.51;
        this.draw.point(p.x+side*dz,p.y+(skill?.93:2.96),p.z-side*dx);
        this.draw.point(p.x+d*.6*dx+side*dz,p.y+(skill?.93:1.5),p.z+d*.6*dz-side*dx);
        this.draw.point(p.x+d*dx,p.y+.61,p.z+d*dz);
        this.draw.stroke(i?.23:.165,i?iris:pearl,a,.035,.035,i?flame:pearl);
      }
    }
    const nSplinters=this.low?5:10;
    for(let i=0;i<nSplinters;i++){
      const t=yaw+arc*(2*(i+.5)/nSplinters-1),dx=Math.sin(t),dz=Math.cos(t);
      const d=r*(.72+.23*u),x=p.x+d*dx,z=p.z+d*dz;
      const y=this.floor(p,x,z)+.16+Math.sin(Math.PI*u)*(.73+.24*(i%4));
      const w=(i%2?.086:.054)*a;
      this.draw.facet(x+w*dz,y,z-w*dx,x-w*dz,y+.07,z+w*dx,x+dx*.18,y+.39,z+dz*.18,
        i%2?iris:pearl,a);
    }
    if(name==='burst'||name==='echo'){
      const n=this.low?3:5;
      for(let i=0;i<n;i++){
        const t=yaw+i*tau/n+(name==='burst'?.48:-.30)+.43*u,k=r*(.61+.21*u);
        const x=p.x+Math.sin(t)*k,z=p.z+Math.cos(t)*k;
        this.blade(x,this.floor(p,x,z)+2.4-out(u*2)*.97,z,t,-1.16,1.54,a,true);
      }
    }
  }

  private rainbow(p:Event,u:number,a:number){
    const r=(1.42+.66*out(u*4)),y=p.y+1.47+.31*u,n=this.low?10:18;
    for(let i=0;i<5;i+=this.low?2:1){
      const k=r-i*.12;
      for(let j=0;j<=n;j++){
        const t=.13+(Math.PI-.26)*j/n;
        this.draw.point(p.x+k*this.sx*Math.cos(t),y+k*Math.sin(t),p.z+k*this.sz*Math.cos(t));
      }
      this.draw.stroke(this.low?.20:.14,bands[i],a*.86,.22,.22);
    }
    // The little sun peeks out from the cloud on Sunny's cape clasp.
    const sy=y+r-.89,st=.31+.04*Math.sin(8*u);
    for(let i=0;i<10;i++){
      const t=tau*i/10+u*.77,dx=st*Math.cos(t)*this.sx,dz=st*Math.cos(t)*this.sz,dy=st*Math.sin(t);
      const k=t+tau/10;
      this.draw.facet(p.x+dx,sy+dy,p.z+dz,p.x+st*this.sx*Math.cos(k),sy+st*Math.sin(k),
        p.z+st*this.sz*Math.cos(k),p.x,sy,p.z,gold,a);
      this.draw.point(p.x+dx*1.13,sy+dy*1.13,p.z+dz*1.13);
      this.draw.point(p.x+dx*1.53,sy+dy*1.53,p.z+dz*1.53);
      this.draw.stroke(.057,silk,a,1,.23,gold);
    }
    for(let i=-1;i<=1;i++){
      const x=p.x+this.sx*i*.23,z=p.z+this.sz*i*.23;
      this.draw.glint(x,sy-.20,z,.37,i?.24:.35,cloud,a);
    }
    for(let sign=-1;sign<=1;sign+=2){
      const dx=sign*this.sx*(r-.17),dz=sign*this.sz*(r-.17);
      this.star(p.x+dx,y+.32,p.z+dz,.25,silk,a);
    }
  }

  private shower(p:Event,u:number,a:number){
    const rain=p.name==='rain',r=p.radius;
    this.rim(p,r,this.clock*.85,4,pool,a,rain?.135:.068);
    const n=rain?(this.low?10:20):(this.low?4:7);
    for(let i=0;i<n;i++){
      const t=i*2.4+p.yaw,dx=Math.sin(t),dz=Math.cos(t);
      const k=rain?r*(.31+.64*((i*7)%13)/12):r*(.18+.78*out(u));
      const x=p.x+k*dx,z=p.z+k*dz,base=this.floor(p,x,z);
      if(rain){
        const progress=unit(u*1.71-(i%5)*.15);
        if(progress===0)continue;
        const y=base+3.5*(1-progress*progress);
        if(progress<1){
          this.draw.point(x-.16,y+1.07,z);
          this.draw.point(x-.04,y+.26,z);
          this.draw.point(x,y,z);
          this.draw.stroke(.073,surf,a,.04,.81,cloud);
          this.draw.glint(x,y,z,.069,.13,pool,a);
        }else this.star(x,base+.13,z,.15,i%3?pool:silk,a);
      }else{
        const y=base+.19+(.71+(i%3)*.22)*Math.sin(Math.PI*u);
        this.draw.point(x-.32*dx,y-.27,z-.32*dz);
        this.draw.point(x-.11*dx,y+.01,z-.11*dz);
        this.draw.point(x,y,z);
        this.draw.stroke(.12,surf,a,.15,.97,cloud);
        this.draw.glint(x,y,z,.09,.14,pool,a);
      }
    }
    if(!rain)this.drop(p.x,p.y+1.3+.44*Math.sin(u*Math.PI),p.z,.32*a,a);
  }

  flowerMark(x:number,y:number,z:number){
    for(let i=0;i<4;i++) {
      const t=this.clock*1.6+i*Math.PI/2;
      this.petal(x+.17*this.sx*Math.sin(t),y+.17*Math.cos(t),z+.17*this.sz*Math.sin(t),.13,t,.95);
    }
    this.star(x,y,z,.129,mint,1);
  }

  private orbit(p:Event,u:number,a:number){
    const r=p.radius,turn=this.clock+1.38*out(u),skill=p.name==='skill',heal=p.name==='heal';
    this.rim(p,r,turn,heal?3:6,heal?mint:gold,a,.104);
    if(!heal&&!this.low){
      for(let i=0;i<24;i++){
        const t=turn+tau*i/24,dx=Math.sin(t),dz=Math.cos(t),major=i%2===0;
        const x=p.x+dx*r,z=p.z+dz*r,y=this.floor(p,x,z)+.06;
        const k=major?.43:.22;
        this.draw.point(x-dx*k,y,z-dz*k);this.draw.point(x,y,z);
        this.draw.stroke(major?.081:.06,gold,a,.32,1,silk);
        if(i%6===0)this.star(x,y+.08,z,.19,mint,a);
      }
    }
    if(skill)this.dial(p.x,p.y+1.85+u*.51,p.z,.75+.21*out(u),-2.34*u,a);
    const n=heal?3:this.low?4:6;
    for(let i=0;i<n;i++){
      const t=turn+i*tau/n,rr=r*(.67+.24*Math.sin(Math.PI*u));
      const x=p.x+rr*Math.sin(t),z=p.z+rr*Math.cos(t),y=this.floor(p,x,z)+.25+u*(heal?1.58:.72);
      this.petal(x,y,z,.19+.08*(i%2),t+u*3,a);
      this.star(x,y+.22,z,.11,heal?mint:silk,a);
      const steps=this.low?4:7;
      for(let j=0;j<=steps;j++){
        const q=j/steps,theta=t-q*.86,k=rr*(1-q*.52);
        this.draw.point(p.x+k*Math.sin(theta),y+Math.sin(q*Math.PI)*.47-q*.30,p.z+k*Math.cos(theta));
      }
      this.draw.stroke(.075,heal?mint:gold,a,.92,.07,silk);
    }
  }

  private bow(x:number,y:number,z:number,r:number,a:number){
    for(let sign=-1;sign<=1;sign+=2){
      const dx=sign*r*this.sx,dz=sign*r*this.sz;
      this.draw.facet(x+dx,y+.57*r,z+dz,x+dx*.86,y-.37*r,z+dz*.86,x,y,z,rose,a);
      this.draw.point(x,y,z);
      this.draw.point(x+dx*.75,y+.49*r,z+dz*.75);
      this.draw.point(x+dx,y+.41*r,z+dz);
      this.draw.point(x+dx*.88,y-.31*r,z+dz*.88);
      this.draw.point(x,y,z);
      this.draw.stroke(r*.17,ribbon,a,.77,.87,silk);
      this.draw.point(x,y,z);
      this.draw.point(x+dx*.32,y-.67*r,z+dz*.32);
      this.draw.point(x+dx*.64,y-r,z+dz*.64);
      this.draw.stroke(r*.32,berry,a,.52,.54,ribbon);
    }
    this.star(x,y,z,.32*r,gold,a);
  }

  private thread(p:Position,r:number,y:number,turn:number,height:number,a:number){
    const n=this.low?12:22;
    for(let side=-1;side<=1;side+=2){
      for(let i=0;i<=n;i++){
        const q=i/n,t=turn+tau*q;
        this.draw.point(p.x+r*Math.sin(t),y+Math.sin(q*tau*3)*height*side,p.z+r*Math.cos(t));
      }
      this.draw.stroke(.087,side===1?rose:ribbon,a,.57,.53,side===1?silk:berry);
    }
  }

  bind(p:Position){
    this.thread(p,.66,p.y+.64,this.clock,.19,1);
    this.bow(p.x-this.sz*.64,p.y+.68,p.z+this.sx*.64,.24,1);
  }

  guard(h:Hero,life:number,hp:number){
    const a=unit(life*3),turn=this.clock*1.57;
    this.thread(h,.95,.84+h.y,turn,hp>10?.24:.11,a);
    const n=this.low?3:5;
    for(let i=0;i<n;i++){
      const t=turn+i*tau/n,dx=Math.sin(t),dz=Math.cos(t);
      this.draw.point(h.x+dx*.43,h.y+.11,h.z+dz*.43);
      this.draw.point(h.x+dx*.84,h.y+.41,h.z+dz*.84);
      this.draw.point(h.x+dx,h.y+.84,h.z+dz);
      this.draw.point(h.x+dx*.77,h.y+1.41,h.z+dz*.77);
      this.draw.point(h.x+dx*.34,h.y+1.69,h.z+dz*.34);
      this.draw.stroke(.042,rose,.72*a,.11,.12,silk);
      const x=h.x+dx*.96,z=h.z+dz*.96;
      if(!i)this.bow(x,h.y+.84,z,.25,a);
      else this.star(x,h.y+.84,z,.105,gold,a);
    }
  }

  private weave(p:Event,u:number,a:number){
    if(p.name==='burst'||p.name==='skill'&&!p.target){
      this.bow(p.x,p.y+1.86+.72*out(u),p.z,.67+.13*Math.sin(u*Math.PI),a);
      return;
    }
    if(p.name!=='skill'&&p.name!=='weave'&&p.name!=='thorn'){
      if(p.name==='charged'||p.name==='finish')this.thread(p,.57+.66*u,p.y+.74,p.yaw+u,.15,a);
      return;
    }
    const r=p.radius,retaliate=p.name==='thorn',turn=this.clock*1.15;
    this.rim(p,r,turn,5,rose,a,.117);
    const n=this.low?5:8;
    for(let i=0;i<n;i++){
      const t=turn+i*tau/n,dx=Math.sin(t),dz=Math.cos(t),rr=r*(.24+.73*out(u*1.51));
      const x=p.x+rr*dx,z=p.z+rr*dz,y=this.floor(p,x,z)+.25+Math.sin(u*Math.PI)*.58;
      if(retaliate){
        this.draw.facet(x-.15*dz,y,z+.15*dx,x+.15*dz,y,z-.15*dx,
          x+.38*dx,y+.72,z+.38*dz,rose,a);
      }else if(i%2===0)this.bow(x,y,z,.31,a);
      else this.star(x,y,z,.20,silk,a);
      const steps=this.low?6:11;
      for(let j=0;j<=steps;j++){
        const q=j/steps,k=rr*(1-q*.77),angle=t+.86*q+.16*Math.sin(tau*q);
        this.draw.point(p.x+k*Math.sin(angle),y+.21*Math.sin(q*tau),p.z+k*Math.cos(angle));
      }
      this.draw.stroke(.112,rose,a,.81,.15,silk);
    }
  }

  private badge(x:number,y:number,z:number,r:number,a:number){
    for(let i=0;i<5;i++){
      const t=tau*i/5+.22,dx=Math.sin(t)*r,dz=Math.cos(t)*r;
      const v=.44*dz,w=.44*dx;
      this.draw.facet(x+v*this.sx,y-w,z+v*this.sz,x-v*this.sx,y+w,z-v*this.sz,
        x+dx*this.sx,y+dz,z+dx*this.sz,i%2?gold:0xffe261,a);
    }
    this.star(x,y,z,r*.37,silk,a);
  }

  /** Small pocket cat silhouette, with two dark eyes and two swept ears. */
  private cat(x:number,y:number,z:number,r:number,a:number){
    const dx=r*this.sx,dz=r*this.sz;
    for(let i=0;i<8;i++){
      const t=tau*i/8,v=t+tau/8;
      this.draw.facet(x+Math.sin(t)*dx,y+.78*r*Math.cos(t),z+Math.sin(t)*dz,
        x+Math.sin(v)*dx,y+.78*r*Math.cos(v),z+Math.sin(v)*dz,x,y,z,cloud,a);
    }
    for(let s=-1;s<=1;s+=2){
      this.draw.facet(x+s*dx*.16,y+.52*r,z+s*dz*.16,x+s*dx,y+.12*r,z+s*dz,
        x+s*dx*.86,y+1.1*r,z+s*dz*.86,cloud,a);
      this.draw.glint(x+s*.36*dx,y+.06*r,z+s*.36*dz,.14*r,.24*r,blue,a);
      this.draw.glint(x+s*.6*dx,y-.20*r,z+s*.6*dz,.19*r,.081*r,rose,a);
    }
    this.draw.glint(x,y-.13*r,z,.145*r,.094*r,blue,a);
    this.badge(x+dx*.83,y+.76*r,z+dz*.83,.39*r,a);
  }

  hunted(x:number,y:number,z:number){
    this.badge(x,y,z,.24+.033*Math.cos(this.clock*6),1);
    for(let i=-1;i<=1;i+=2)this.draw.glint(x+i*.25*this.sx,y+.14,z+i*.25*this.sz,.067,.13,comet,1);
  }

  private hunt(p:Event,u:number,a:number){
    if(p.name==='burst'||p.name==='skill'&&!p.target){
      this.cat(p.x,p.y+2.01+.32*Math.sin(u*Math.PI),p.z,.47,a);
      const n=this.low?5:8;
      for(let i=0;i<n;i++){
        const t=i*tau/n+u*1.7,r=.82+1.04*out(u);
        this.badge(p.x+Math.sin(t)*r,p.y+1.03+u+.28*Math.cos(t*2),p.z+Math.cos(t)*r,.186,a);
      }
      return;
    }
    const targeted=p.name==='pounce'||p.name==='skill';
    const arc=targeted?1.1:p.name==='charged'?Math.PI:characters.aster[p.name==='light'||p.name==='follow'?p.name:'finish'].arc;
    const n=this.low?10:18,sign=p.name==='follow'?-1:1;
    for(let i=-1;i<=1;i++){
      for(let j=0;j<=n;j++){
        const q=j/n,t=p.yaw+arc*(1-q*2)*sign;
        const r=(p.radius-.19*(i+1))*(.84+.16*out(u));
        this.draw.point(p.x+Math.sin(t)*r,p.y+.91+.24*i+(q-.5)*.81*sign,p.z+Math.cos(t)*r);
      }
      this.draw.stroke(.166,i===0?blue:comet,a,.03,.08,i===0?gold:cloud);
    }
    if(targeted)this.cat(p.x,p.y+1.48+.46*out(u),p.z,.29,a);
    else this.badge(p.x+Math.sin(p.yaw)*p.radius,p.y+1.04+u*.32,p.z+Math.cos(p.yaw)*p.radius,.29,a);
  }

  /** Shiori's folded flap, sealed in red. The crease rotates with the paper. */
  private envelope(x:number,y:number,z:number,r:number,a:number,tilt:number){
    const u=Math.cos(tilt)*r,v=Math.sin(tilt)*r;
    const lx=-u-.61*v,ly=-v+.61*u,rx=u-.61*v,ry=v+.61*u;
    const ax=x+lx*this.sx,az=z+lx*this.sz,bx=x+rx*this.sx,bz=z+rx*this.sz;
    const cx=x-lx*this.sx,cz=z-lx*this.sz,dx=x-rx*this.sx,dz=z-rx*this.sz;
    this.draw.facet(ax,y+ly,az,bx,y+ry,bz,cx,y-ly,cz,letter,a);
    this.draw.facet(cx,y-ly,cz,dx,y-ry,dz,ax,y+ly,az,apricot,a);
    this.draw.facet(ax,y+ly,az,bx,y+ry,bz,x,y-.16*r,z,silk,a);
    this.draw.point(ax,y+ly,az);this.draw.point(x,y-.16*r,z);this.draw.point(bx,y+ry,bz);
    this.draw.stroke(.16*r,apricot,a,.54,.54,honey);
    this.draw.glint(x,y-.106*r,z,r*.25,r*.25,seal,a);
    this.draw.glint(x,y-.06*r,z,r*.053,r*.067,silk,a);
  }

  sealed(x:number,y:number,z:number){
    this.envelope(x,y+.048*Math.sin(this.clock*4),z,.24,1,.15);
    this.star(x+.24*this.sx,y+.14,z+.24*this.sz,.076,gold,.9);
  }

  private paper(p:Event,u:number,a:number){
    const burst=p.name==='burst',sealHit=p.name==='skill',open=p.name==='ink'||p.name==='kite';
    const count=burst?5:open?6:sealHit?3:2;
    if(open)this.rim(p,p.radius,p.yaw+u,4,apricot,a);
    for(let i=0;i<count;i++){
      const t=p.yaw+i*tau/count+u*1.79;
      const r=open?p.radius*(.14+.76*out(u)):burst?.83+.58*out(u):.43+.55*u;
      const x=p.x+Math.sin(t)*r,z=p.z+Math.cos(t)*r;
      const y=p.y+(open?.31:.72)+(.33+i%3*.22)*Math.sin(u*Math.PI)+(burst?u*1.25:.38*u);
      this.envelope(x,y,z,(open?.20:.155)*(i%2?.81:1),a,.61*Math.sin(i+u*5.7));
      const n=this.low?3:6;
      for(let j=0;j<=n;j++){
        const q=j/n,k=r*(1-.72*q);
        this.draw.point(p.x+k*Math.sin(t-.84*q),y-.32*q+.14*Math.sin(q*tau),p.z+k*Math.cos(t-.84*q));
      }
      this.draw.stroke(.07,apricot,a,.86,.04,silk);
    }
  }

  private lantern(x:number,y:number,z:number,r:number,a:number){
    this.draw.glint(x,y,z,1.58*r,1.74*r,gold,a*.5);
    this.star(x,y,z,r,silk,a);
    const n=this.low?4:7;
    for(let i=0;i<n;i++){
      const t=tau*i/n+this.clock*1.92,q=r*(.95+.28*Math.cos(i+this.clock*3));
      this.draw.glint(x+q*Math.cos(t),y+r*.74*Math.sin(t*2),z+q*Math.sin(t),.031,.054,i%2?gold:silk,a);
    }
  }

  /** Split translucent seed coat around the party. Stronger shields have
   * more ribs, but the middle stays open for the character silhouette. */
  lampShield(p:Position,strength:number,life:number){
    const a=unit(life*3),n=(this.low?4:6)+Math.round(2*strength);
    for(let i=0;i<n;i++){
      const t=tau*i/n+this.clock*.78,dx=Math.sin(t),dz=Math.cos(t);
      if(!this.terrain&&Math.abs(dx*this.sx+dz*this.sz)<.51)continue;
      for(let j=0;j<=7;j++){
        const q=j/7,r=.33+.58*Math.sin(q*Math.PI)**.75;
        this.draw.point(p.x+r*dx,p.y+.10+1.49*q,p.z+r*dz);
      }
      this.draw.stroke(.051+strength*.025,sage,.73*a,.15,.13,gold);
      this.star(p.x+.905*dx,p.y+.77+.14*Math.sin(t*2),p.z+.905*dz,.071+.042*strength,gold,a);
    }
    this.rim(p,.66,this.clock,3,sage,.83*a,.071);
  }

  private seedLight(p:Event,u:number,a:number){
    if(p.name==='burst'){
      this.lantern(p.x,p.y+1.73+.46*out(u),p.z,.42,a);
      return;
    }
    const wide=p.name==='acorn'||p.name==='skill',heal=p.name==='heal';
    const n=wide?(this.low?5:9):3,r=wide?p.radius:heal?.86:.61;
    if(wide)this.rim(p,r,this.clock*.49,5,sage,a,.108);
    for(let i=0;i<n;i++){
      const t=i*tau/n+u*.78,d=r*(wide?.61+.33*out(u):.56+.32*u);
      const x=p.x+d*Math.sin(t),z=p.z+d*Math.cos(t);
      const y=this.floor(p,x,z)+.21+u*(.84+i%3*.31);
      this.star(x,y,z,.15,heal?mint:gold,a);
      if(wide){
        for(let j=0;j<=5;j++){
          const q=j/5,k=d*(.87+.13*q);
          this.draw.point(p.x+k*Math.sin(t-.28*(1-q)),y-.7*(1-q),p.z+k*Math.cos(t-.28*(1-q)));
        }
        this.draw.stroke(.127,sage,a,.12,.64,silk);
        this.draw.glint(x+.14*this.sx,y+.29,z+.14*this.sz,.081,.141,gold,a);
      }
    }
  }

  private crystal(x:number,y:number,z:number,r:number,h:number,a:number){
    const dx=r*this.sx,dz=r*this.sz;
    for(let s=-1;s<=1;s+=2){
      this.draw.facet(x,y,z,x+dx*s,y+h*.61,z+dz*s,x,y+h,z,s===1?ice:glacier,a);
      this.draw.point(x+dx*s,y+h*.61,z+dz*s);this.draw.point(x,y+h,z);
      this.draw.stroke(.026,cloud,a,.82,.29);
    }
  }

  private staff(x:number,y:number,z:number,before:number,after:number,a:number){
    const k=(.45+.55*out(before*1.64))*(1-.35*after**4);
    this.draw.point(x,y-1.39*k,z);this.draw.point(x,y-.74*k,z);this.draw.point(x,y,z);
    this.draw.stroke(.081,glacier,a,.33,.96,ice);
    this.draw.point(x,y-1.39*k,z);this.draw.point(x,y,z);
    this.draw.stroke(.021,cloud,a,.18,1);
    for(let sign=-1;sign<=1;sign+=2){
      for(let j=0;j<=12;j++){
        const q=j/12,offset=.19*sign*k*Math.sin(q*Math.PI)*(.48+.52*q);
        this.draw.point(x+this.sx*offset,y+k*(.24-q*.51),z+this.sz*offset);
      }
      this.draw.stroke(.042,ice,a,.10,.62,gold);
    }
    this.crystal(x,y-.16*k,z,.09*k,.41*k,a);
    this.star(x,y+.14*k,z,.106,silk,a);
    this.star(x,y-1.39*k,z,.063,ice,a);
  }

  frozen(p:Position){
    const n=this.low?3:5;
    for(let i=0;i<n;i++){
      const t=i*tau/n;
      this.crystal(p.x+.61*Math.sin(t),p.y+.046,p.z+.61*Math.cos(t),.132,.48+(i%3)*.17,.87);
    }
  }

  wings(p:Hero,a:number,k=1){
    const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw),n=this.low?4:7;
    for(let s=-1;s<=1;s+=2){
      const x=p.x-.27*k*dx,z=p.z-.27*k*dz;
      for(let i=0;i<n;i++){
        const q=i/(n-1),span=s*k*(1.41-.64*q);
        const px=x+span*dz-.31*dx*k,pz=z-span*dx-.31*dz*k;
        const y=p.y+1.08+k*(.82-q*1.56+.11*Math.sin(this.clock*3-q*2));
        const w=s*.24*k;
        this.draw.facet(x+w*dz,p.y+1.02,z-w*dx,px-.15*s*k*dz,y-.22*k,pz+.15*s*k*dx,px,y,pz,
          i%2?glacier:ice,a*.81);
        this.draw.point(x+w*dz,p.y+1.02,z-w*dx);
        this.draw.point((px+x)*.5,p.y+1.12+.35*(y-p.y-1), (pz+z)*.5);
        this.draw.point(px,y,pz);
        this.draw.stroke(.062,ice,a,.49,.03,cloud);
      }
    }
  }

  /** Parallel rails on the actual contact rectangle. The lighted carriage is
   * a short afterimage; the two boundary lines appear on the very first beat. */
  private train(p:Event,u:number,a:number){
    const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw),w=trackHalfWidth,d=p.radius,n=this.low?6:11;
    for(let i=-2;i<=2;i++){
      if(i===0)continue;
      const side=i*.5*w;
      for(let j=0;j<=n;j++){
        const x=p.x+d*j/n*dx+side*dz,z=p.z+d*j/n*dz-side*dx;
        this.draw.point(x,this.floor(p,x,z),z);
      }
      this.draw.stroke(Math.abs(i)===2?.075:.145,Math.abs(i)===2?mint:rail,a,.71,.93,silk);
    }
    for(let j=0;j<=n;j++){
      const x=p.x+dx*d*j/n,z=p.z+dz*d*j/n,k=j===0||j===n?w:w*.59;
      this.draw.point(x-k*dz,this.floor(p,x-k*dz,z+k*dx),z+k*dx);
      this.draw.point(x,this.floor(p,x,z),z);
      this.draw.point(x+k*dz,this.floor(p,x+k*dz,z-k*dx),z-k*dx);
      this.draw.stroke(.055,mint,a*.64,.62,.62);
    }
    const front=d*out(u),x=p.x+front*dx,z=p.z+front*dz,y=this.floor(p,x,z);
    for(let s=-1;s<=1;s+=2){
      const k=s*w*.48,px=x+dz*k,pz=z-dx*k;
      this.star(px,y+.61,pz,.23,gold,a);
      this.draw.point(x,y+1.23,z);this.draw.point(px,y+1.13,pz);
      this.draw.point(px,y+.46,pz);this.draw.point(x,y+.34,z);
      this.draw.stroke(.115,mint,a,.52,.47,silk);
      for(let i=0;i<3;i++){
        const back=Math.max(0,front-1.36*i),v=p.x+dx*back+k*dz,b=p.z+dz*back-k*dx;
        if(!back)continue;
        const top=this.floor(p,v,b)+1.07,len=Math.min(back,1);
        this.draw.point(v-dx*len,top-.32,b-dz*len);this.draw.point(v-dx*len,top,b-dz*len);
        this.draw.point(v,top,b);this.draw.point(v,top-.32,b);
        this.draw.stroke(.079,rail,a,.27,.24,mint);
      }
    }
  }

  private fan(p:Event,u:number,a:number){
    const frost=p.owner==='serenna',skill=p.name==='skill',r=p.radius;
    const c=characters.mio,arc=frost?serennaSkillArc:skill?mioSkillArc:
      p.name==='charged'?Math.PI:c[p.name==='light'||p.name==='follow'?p.name:'finish'].arc;
    const sign=p.name==='follow'?-1:1,n=this.low?12:23;
    for(let layer=0;layer<2;layer++){
      const radius=layer===0?r:r*(skill?.36+.60*out(u):.92);
      for(let j=0;j<=n;j++){
        const q=j/n,t=p.yaw+sign*arc*(1-q*2);
        const x=p.x+radius*Math.sin(t),z=p.z+radius*Math.cos(t);
        const dy=!layer?0:skill?.38:.69+.36*Math.cos(Math.PI*q);
        this.draw.point(x,this.floor(p,x,z)+dy,z);
      }
      this.draw.stroke(layer?.18:.087,frost?glacier:rail,a,.24,.31,frost?ice:mint);
    }
    const count=this.low?6:10;
    for(let i=0;i<=count;i++){
      const t=p.yaw+arc*(2*i/count-1),dx=Math.sin(t),dz=Math.cos(t);
      const k=r*(skill?.16+.82*out(u):.96),x=p.x+k*dx,z=p.z+k*dz,y=this.floor(p,x,z);
      if(frost)this.crystal(x,y,z,.17,.5+.47*Math.sin(Math.PI*u)+.16*(i%3),a);
      else this.star(x,y+.31,z,i%2?.10:.16,i%2?mint:gold,a);
      if(skill){
        const full=i===0||i===count;
        for(let j=0;j<=5;j++){
          const d=full?r*j/5:k*(.58+.42*j/5),px=p.x+dx*d,pz=p.z+dz*d;
          this.draw.point(px,this.floor(p,px,pz)+.09*Math.sin(j*.64),pz);
        }
        this.draw.stroke(.073,frost?glacier:rail,a,.09,.88,frost?cloud:mint);
      }
    }
  }

  private frost(p:Event,u:number,a:number){
    if(p.name==='skill')return this.fan(p,u,a);
    const storm=p.name==='winter',crown=p.name==='burst';
    if(storm)this.rim(p,p.radius,p.yaw+u*.34,6,ice,a,.112);
    const n=storm?(this.low?6:12):crown?6:3;
    for(let i=0;i<n;i++){
      const t=p.yaw+tau*i/n+u*.71,r=storm?p.radius*(.64+.31*(i%2)):.58+u*.52;
      const x=p.x+r*Math.sin(t),z=p.z+r*Math.cos(t),base=this.floor(p,x,z);
      if(storm)this.crystal(x,base,z,.17,(.79+.34*(i%3))*Math.sin(u*Math.PI),a);
      const y=base+(storm?2.8-u*2.2:.69+u*(crown?1.63:.72));
      this.star(x,y,z,.13,ice,a);
      this.draw.facet(x,y,z,x-.12*this.sx,y+.18,z-.12*this.sz,x+.11*this.sx,y+.29,z+.11*this.sz,cloud,a);
    }
  }

  private event(p:Event){
    const u=unit(p.age/lifetime[p.name]),a=unit((1-u)*1.81);
    if(p.owner==='shiori')return this.paper(p,u,a);
    if(p.owner==='milu')return this.seedLight(p,u,a);
    if(p.owner==='serenna')return this.frost(p,u,a);
    if(p.owner==='mio'){
      if(p.name==='train')return this.train(p,u,a);
      if(p.name==='burst')return this.rim(p,.54+u,p.yaw+u*2,3,mint,a,.108);
      return this.fan(p,u,a);
    }
    if(p.owner==='peach')return this.weave(p,u,a);
    if(p.owner==='aster')return this.hunt(p,u,a);
    if(p.owner==='verna'){
      if(p.name==='echo'&&p.target){
        const t=p.yaw-.78,d=1.39-.72*out(u*2);
        this.blade(p.x-Math.sin(t)*d,p.y+1.96-.86*out(u*2),p.z-Math.cos(t)*d,t,-.89,1.96,a,true);
      }else this.slash(p,u,a);
      return;
    }
    const sun=p.owner==='sunny';
    if(p.name==='burst'){
      if(sun)this.rainbow(p,u,a);
      else this.dial(p.x,p.y+2.22+.62*u,p.z,.79+out(u)*.34,u*2,a);
    }else if(p.name==='skill'&&!p.target){
      const x=p.x+.68*Math.sin(p.yaw),z=p.z+.68*Math.cos(p.yaw);
      if(sun)this.drop(x,p.y+1.13+.64*u,z,.33,a);
      else this.dial(x,p.y+1.41+.44*u,z,.54,u*3,a);
    }else if(p.name==='skill'||p.name==='rain'||p.name==='bounce'||p.name==='orbit'||p.name==='heal'){
      if(sun)this.shower(p,u,a);else this.orbit(p,u,a);
    }else{
      const strong=p.name==='charged'||p.name==='finish';
      if(sun)this.rim(p,(strong?1.47:.82)*out(u),p.yaw,3,pool,a,.103);
      else if(strong)this.dial(p.x,p.y+1.91+u*.45,p.z,.43,u*3,a);
    }
  }

  contact(p:Position,id:CharacterId,power:number,u:number,a:number){
    if(!isStar(id))return false;
    if(id==='mio'||id==='milu'||id==='shiori'||id==='serenna'){
      const color=id==='mio'?mint:id==='milu'?gold:id==='shiori'?apricot:ice;
      this.star(p.x,p.y,p.z,.29*power*a,color,a);
      for(let i=0;i<4;i++){
        const t=tau*i/4+.48+u,d=(.13+.53*out(u))*power;
        const x=p.x+d*Math.sin(t)*this.sx,y=p.y+d*Math.cos(t),z=p.z+d*Math.sin(t)*this.sz;
        if(id==='shiori')this.draw.facet(x,y,z,x-.08*this.sx,y+.14,z-.08*this.sz,x+.12*this.sx,y+.11,z+.12*this.sz,letter,a);
        else this.draw.glint(x,y,z,.072,.146,color,a);
      }
    }else if(id==='aster'||id==='peach'){
      if(id==='peach')this.bow(p.x,p.y+u*.42,p.z,.32*power,a);
      else this.badge(p.x,p.y+u*.36,p.z,.34*power,a);
      for(let i=0;i<4;i++){
        const t=i*tau/4+u,k=(.19+.57*out(u))*power;
        this.star(p.x+k*Math.sin(t)*this.sx,p.y+k*Math.cos(t),p.z+k*Math.sin(t)*this.sz,
          .091,id==='peach'?ribbon:comet,a);
      }
    }else if(id==='verna'){
      for(let i=0;i<2;i++){
        const v=i===0?.72:-.44,d=power*(i===0?1:.66)*(.53+.53*out(u));
        this.draw.point(p.x-d*this.sx,p.y-d*v,p.z-d*this.sz);
        this.draw.point(p.x,p.y,p.z);
        this.draw.point(p.x+d*this.sx,p.y+d*v,p.z+d*this.sz);
        this.draw.stroke(.146*a,i?iris:flame,a,.04,.03,pearl);
      }
      this.star(p.x,p.y,p.z,.29*a,pearl,a);
    }else{
      const sun=id==='sunny',n=this.low?3:5;
      for(let i=0;i<n;i++){
        const t=i*tau/n+.52+u*.42,k=(.19+out(u)*.68)*power;
        const x=p.x+k*Math.sin(t)*this.sx,y=p.y+k*Math.cos(t)+u*.34,z=p.z+k*Math.sin(t)*this.sz;
        if(sun)this.draw.glint(x,y,z,.081,.13,i%2?pool:cloud,a);
        else this.petal(x,y,z,.15,t+u,a);
      }
      this.star(p.x,p.y,p.z,.32*a,sun?cloud:silk,a);
    }
    return true;
  }

  beam(b:Beam){
    const id=owners.get(b.color);
    if(!id)return false;
    const {to:q,life,initialLife=.20}=b;
    // Lock the emitter once. A thrown letter cannot snap back to the palm
    // on the next frame or to a different actor when the party is switched.
    if(!this.launches.has(b)&&id===this.performer&&this.nozzle)
      this.launches.set(b,this.nozzle);
    const p=this.launches.get(b)??b.from;
    const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,length=Math.hypot(dx,dz)||1;
    const age=unit(1-life/initialLife),a=unit(life*9),t=out(age),sun=id==='sunny';
    // Beam endpoints are the committed hits, not the actor's subsequently
    // interpolated location. Only the travelling accent leaves the centerline.
    const bend=sun?Math.min(length*.28,initialLife>.21?1.42:.67):id==='aster'||id==='shiori'?.77:.19;
    const color=id==='peach'?rose:id==='aster'?blue:id==='shiori'?apricot:id==='serenna'?glacier:sun?surf:gold;
    const trim=id==='peach'?ribbon:id==='eve'?mint:id==='serenna'?ice:id==='milu'?sage:gold;
    const n=this.low?7:12;
    for(let pass=0;pass<(this.low?1:2);pass++){
      for(let j=0;j<=n;j++){
        const u=j/n,lobe=Math.sin(Math.PI*u),side=id==='peach'?
          lobe*Math.sin(u*tau*2+age*2)*(pass?-.23:.23):pass?lobe*Math.sin(u*tau+age)*.35:0;
        this.draw.point(p.x+dx*u+dz*side/length,p.y+dy*u+lobe*bend*(pass?.70:1),p.z+dz*u-dx*side/length);
      }
      this.draw.stroke(pass?.06:.14,pass?trim:color,a,.12,.42,sun?cloud:silk);
    }
    const x=p.x+dx*t,y=p.y+dy*t+bend*Math.sin(t*Math.PI),z=p.z+dz*t;
    if(sun)this.drop(x,y,z,initialLife>.21?.24:.16,a);
    else if(id==='shiori')this.envelope(x,y,z,.215,a,.56*Math.sin(t*tau));
    else if(id==='milu')this.lantern(x,y,z,.155,a);
    else if(id==='serenna')this.crystal(x,y-.15,z,.127,.37,a);
    else if(id==='peach')this.bow(x,y,z,.232,a);
    else if(id==='aster')this.badge(x,y,z,.25,a);
    else this.star(x,y,z,.23,silk,a);
    return true;
  }

  private frame(h:Hero,eye:Vector3,clock:number,low:boolean,id?:StarId){
    this.eye=eye;this.clock=clock;this.low=low;this.performer=id;this.nozzle=undefined;
    const dx=eye.x-h.x,dz=-eye.z-h.z,n=Math.hypot(dx,dz);
    this.sx=n>1e-4?dz/n:1;this.sz=n>1e-4?-dx/n:0;
  }

  update(sim:Adventure,h:Hero,eye:Vector3,dt:number,low:boolean,anchors?:StarAnchors){
    this.terrain=sim;
    // Reduce ornament density during a relay before approaching the shared
    // 4096-vertex batch limit. The hit boundaries and timing remain intact.
    const id=isStar(sim.character)?sim.character:undefined,act=sim.busy;
    this.frame(h,eye,this.clock+dt,low||this.events.length>=3||sim.combat.beams.length>4,id);
    if(id&&act&&act!=='Evade'&&act!=='Hurt'){
      const rig=anchors?.id===id?anchors:undefined,[duration,hit]=sim.timing(act);
      this.pose(h,id,act,rig?.poseAge??sim.actionAge,duration,hit,rig);
    }
    const star=sim.combat.star;
    if(star.wings)this.wings(h,.88);
    for(let i=0;i<star.swords;i++){
      const t=this.clock*1.8+tau*i/3;
      this.blade(h.x+.98*Math.sin(t),h.y+1.29+.13*Math.cos(t*2),h.z+.98*Math.cos(t),t,-1.1,.68,.91,true);
    }
    for(let i=this.events.length-1;i>=0;i--){
      const p=this.events[i];
      if(Math.hypot(p.x-h.x,p.z-h.z)<30)this.event(p);
      p.age+=dt;
      if(p.age>=lifetime[p.name])this.events.splice(i,1);
    }
  }

  /** Close-up choreography: share the weapons and motifs, but keep impact
   * ornaments on either side of the face rather than painting an arena. */
  showcase(h:Hero,id:StarId,clip:string,age:number,eye:Vector3,low:boolean,rig?:StarAnchors){
    if(!isStrike(clip)&&clip!=='Charged'&&clip!=='Slam'&&clip!=='Burst')return;
    const c=characters[id],burst=clip==='Burst',charged=clip==='Charged',skill=clip==='Slam';
    const move=burst?c.ultimate:skill?c.cast:isStrike(clip)?c[comboSlot[clip]]:c.finish;
    const duration=charged?.65:move.frames/24,hit=charged?.34:move.hit/24;
    if(!Number.isFinite(age)||age<0||age>duration)return;
    this.frame(h,eye,age,low,id);
    this.pose(h,id,clip,age,duration,hit,rig?.id===id?rig:undefined);
    const t=unit((age-hit)/(duration-hit)),wind=unit(age/hit),alpha=Math.min(wind*2,(1-t)*3,1);
    const phase=burst?t*bursts[id].count:t;
    const k=(burst?1:skill||charged?.89:.66)*(.8+.2*wind);
    const r=k*(.75+.13*Math.sin(Math.PI*phase)),n=low?4:6;
    if(id==='serenna'&&burst)this.wings(h,alpha,.69);
    if(id==='peach'&&skill)this.thread(h,.65,h.y+.48,age*3,.176,alpha);
    if(id==='milu'&&(skill||burst))this.lampShield(h,.68,alpha/3);
    const color=parseInt(c.color.slice(1),16);
    this.rim(h,r,age*2,3,color,alpha,.044);
    if(skill||burst||charged){
      // The upper band of a full-size burst would be outside a portrait crop.
      // Keep two distinct side emblems and a trail sweeping behind each one.
      for(let s=-1;s<=1;s+=2){
        const theta=age*2.1+s*.64,spread=.69+.089*Math.sin(theta*2);
        const x=h.x+this.sx*spread*s,z=h.z+this.sz*spread*s,y=h.y+c.scale*(.77+.13*Math.sin(theta));
        if(id==='sunny'&&s===1){
          for(let i=0;i<5;i++){
            for(let j=0;j<=10;j++){
              const angle=Math.PI*j/10,b=(.26-.029*i);
              this.draw.point(x+Math.cos(angle)*b*this.sx,y+Math.sin(angle)*b,z+Math.cos(angle)*b*this.sz);
            }
            this.draw.stroke(.035,bands[i],alpha,.2,.2);
          }
          this.star(x,y,z,.12,gold,alpha);
        }else if(id==='eve'&&s===-1)this.dial(x,y,z,.258,age*2.3,alpha);
        else if(id==='aster'&&s===1)this.cat(x,y,z,.215,alpha);
        else if(id==='shiori')this.envelope(x,y,z,.172,alpha,s*.4);
        else if(id==='peach')this.bow(x,y,z,.173,alpha);
        else if(id==='verna')this.star(x,y,z,.136,flame,alpha);
        else if(id==='milu')this.lantern(x,y,z,.088,alpha);
        else if(id==='mio')this.star(x,y,z,.134,mint,alpha);
        else if(id==='sunny')this.drop(x,y,z,.124,alpha);
        else if(id==='serenna')this.star(x,y,z,.12,ice,alpha);
        else this.star(x,y,z,.124,gold,alpha);
        const n=low?6:12;
        for(let j=0;j<=n;j++){
          const q=j/n,d=s*(spread+Math.sin(q*Math.PI)*(.17+.08*Math.cos(theta*3)));
          this.draw.point(h.x+this.sx*d,y-q*(y-h.y-.22),h.z+this.sz*d);
        }
        this.draw.stroke(.035,color,.81*alpha,.93,.03,silk);
      }
    }
    for(let i=0;i<n;i++){
      const theta=i*tau/n+age*2.14,side=Math.sin(theta),v=Math.cos(theta);
      const x=h.x+side*r*this.sx-v*r*this.sz,z=h.z+side*r*this.sz+v*r*this.sx;
      const y=h.y+.28+(.38+.67*(burst?1:.4))*Math.abs(side)*(.6+.37*Math.sin(phase*3+i));
      const size=(burst?.14:.115)*(.8+.23*Math.sin(theta*3));
      if(id==='shiori')this.envelope(x,y,z,size,alpha,theta*.48);
      else if(id==='serenna')this.crystal(x,y,z,size*.56,size*2,alpha);
      else if(id==='milu')this.star(x,y,z,size,gold,alpha);
      else if(id==='mio'){
        for(let j=0;j<2;j++){
          const d=r+j*.065;
          this.draw.point(h.x+side*d*this.sx-v*d*this.sz,y,h.z+side*d*this.sz+v*d*this.sx);
          this.draw.point(h.x+side*d*.81*this.sx-v*d*.81*this.sz,y-.16,h.z+side*d*.81*this.sz+v*d*.81*this.sx);
          this.draw.stroke(.022,mint,alpha,.87,.97,gold);
        }
        this.star(x,y,z,size*.7,gold,alpha);
      }else if(id==='sunny')this.drop(x,y,z,size*.6,alpha);
      else if(id==='eve')this.petal(x,y,z,size,theta,alpha);
      else if(id==='peach')this.bow(x,y,z,size,alpha);
      else if(id==='aster')this.badge(x,y,z,size,alpha);
      else if(i%2===0&&(burst||skill))this.blade(x,y+.34,z,theta,-1.22,.47,alpha,true);
      else this.star(x,y,z,size,flame,alpha);
    }
  }
}

/** A separate single-batch preview. No Adventure, save, input, or simulation
 * clock is needed. Pass the same clip time and Babylon anchors as the rig. */
export class StarPreview {
  private readonly draw:SpellMesh;
  private readonly fx:StarFx;
  constructor(scene:Scene){
    this.draw=new SpellMesh(scene);
    this.draw.mesh.name='角色预览 · 战技';
    this.fx=new StarFx(this.draw);
  }
  update(id:StarId,clip:string,age:number,eye:Vector3,anchors?:StarAnchors,origin?:Vector3,yaw=0,low=false){
    this.draw.begin(eye);
    this.fx.showcase({x:origin?.x??0,y:origin?.y??0,z:-(origin?.z??0),yaw},id,clip,age,eye,low,anchors);
    this.draw.finish();
  }
  clear(){this.draw.mesh.setEnabled(false);}
  dispose(){this.draw.mesh.dispose(false,true);}
}
