import type {Scene} from '@babylonjs/core/scene.js';
import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {characters,isCharacter,lanternOrder,partyOrder,type CharacterId} from './characters.ts';
import type {Adventure,Signal} from './simulation.ts';
import type {Beam,Position} from './combat.ts';
import {SpellMesh} from './spellMesh.ts';
import {LanternGlimmer} from './lanternGlimmer.ts';
import {FounderGlimmer} from './founderGlimmer.ts';
import {StarFx,type StarAnchors} from './starFx.ts';

const ink={
  foam:0xeafff7,water:0x57e2d0,deepWater:0x119eaa,
  lime:0xbef086,wind:0x4daf58,leaf:0xe7ffc3,
  milk:0xfff4cc,shell:0xffce79,crust:0xd2854d,
  prism:0xe4c4ff,plum:0xa671e8,rose:0xfb93cd,sky:0x8ce7ff,sun:0xffe193
};
const spectra=[ink.sky,ink.rose,ink.sun];
const accents=Object.fromEntries(partyOrder.map(id=>[id,parseInt(characters[id].color.slice(1),16)])) as Record<CharacterId,number>;
Object.assign(accents,{frog:ink.water,mouse:ink.lime,egg:ink.shell,aban:ink.prism});
const beamOwner=new Map(lanternOrder.map(id=>[characters[id].color,id]));
const tau=2*Math.PI;
const unit=(x:number)=>Math.max(0,Math.min(1,x));
type Motif='hit'|'water'|'shell'|'swap'|'relay'|'spread'|'refraction'|'shock'|'lantern';
type Pop=Position&{kind:Motif;age:number;life:number;id:CharacterId;yaw:number;power:number};
type Hero=Pick<Adventure['hero'],'x'|'y'|'z'|'yaw'>;

const popLife:Record<Motif,number>={
  hit:.28,water:.46,shell:.4,swap:.25,relay:.55,spread:.68,refraction:.57,shock:.67,lantern:.52
};
const emphasis:Record<Motif,number>={hit:0,water:1,shell:1,swap:1,relay:2,spread:3,refraction:3,shock:3,lantern:2};

export class SpellVisuals {
  private readonly draw:SpellMesh;
  private readonly glimmer:LanternGlimmer;
  private readonly founders:FounderGlimmer;
  private readonly stars:StarFx;
  private readonly pops:Pop[]=Array.from({length:28},()=>(
    {kind:'hit',x:0,y:0,z:0,age:0,life:0,id:'frog',power:0,yaw:0}));
  private low=false;
  private crowded=false;
  private clock=0;
  private eyeX=0;
  private eyeZ=0;
  private sim!:Adventure;

  constructor(scene:Scene){
    this.draw=new SpellMesh(scene);this.stars=new StarFx(this.draw);this.glimmer=new LanternGlimmer(this.draw);
    this.founders=new FounderGlimmer(this.draw);
  }

  private pop(kind:Motif,signal:Signal,id:CharacterId,yaw:number,lift=0,power=1,front=0){
    const slot=this.pops.find(p=>p.life===0)??this.pops.reduce((a,b)=>{
      const rank=emphasis[a.kind]-emphasis[b.kind];
      return rank>0||rank===0&&a.age>b.age?b:a;
    });
    if(slot.life&&emphasis[slot.kind]>emphasis[kind])return;
    slot.kind=kind;slot.age=0;slot.life=popLife[kind];slot.id=id;slot.yaw=yaw;
    const dx=this.eyeX-signal.x,dz=this.eyeZ-signal.z,offset=front/(Math.hypot(dx,dz)||1);
    slot.x=signal.x+dx*offset;slot.y=signal.y+lift;slot.z=signal.z+dz*offset;slot.power=power;
  }

  /** The same render signals still reach the interface and audio. */
  signal(s:Signal,sim:Adventure){
    const h=sim.hero,id=s.source??sim.character;
    switch(s.type){
      case 'star':return this.stars.signal(s,sim);
      case 'hit': {
        const target=sim.combat.opponents.find(f=>f.id===s.target);
        const large=target?.kind==='boss',lift=large?1.48:target?.kind==='wisp'?1.04:.82;
        this.pop('hit',s,id,Math.atan2(s.x-h.x,s.z-h.z),lift,.66+.54*unit(s.value/45),large?1.30:.49);
        return true;
      }
      case 'tide':
        if(s.value===2&&!this.pops.some(p=>p.kind==='spread'&&p.age===0&&p.x===s.x&&p.z===s.z&&p.life>0))
          this.pop('water',s,'frog',h.yaw,.22);
        return s.value>0;
      case 'shellLand':
        this.pop('shell',s,'egg',h.yaw,.1);
        return true;
      case 'block':
        if(s.value>0)this.pop('shell',s,'egg',h.yaw,.1,.83);
        return s.value>0;
      case 'swap':
        this.pop('swap',s,id,h.yaw,.19);
        return true;
      case 'charmStart':
        this.pop('relay',s,sim.relay.owner,h.yaw,.22);
        return true;
      case 'lantern':
        this.pop('lantern',s,id,h.yaw,.12,s.value);
        return true;
      case 'reaction': {
        if(s.label==='连灯'||s.label==='春潮'||s.label==='护月'||s.label==='凝风'){
          this.pop('relay',s,id,h.yaw,.36);
          return true;
        }
        const kind=s.label==='折光共鸣'?'refraction':s.label==='震荡共鸣'?'shock':'spread';
        const boss=sim.drum.boss,large=Math.hypot(boss.x-s.x,boss.z-s.z)<.24&&sim.targetable(boss);
        this.pop(kind,s,id,h.yaw,kind==='refraction'?(large?1.47:1.02):.17,large?1.24:1,
          kind==='refraction'?(large?1.13:.39):0);
        return true;
      }
      case 'burst':
      case 'dashEnd':
        return true;
      case 'quake':
        return sim.pulses.some(p=>p.x===s.x&&p.z===s.z&&p.elapsed<.16);
      case 'swing':
        return isCharacter(s.label); // Contact gets the brief accent. An air swing stays clear.
      default:
        return false;
    }
  }

  private arc(x:number,y:number,z:number,r:number,start:number,sweep:number,width:number,color:number,
    alpha:number,rise=0,flare=0,endColor=color,ground=false){
    const segments=this.low?8:14;
    for(let i=0;i<=segments;i++){
      const u=i/segments,a=start+u*sweep,radius=r+u*flare;
      const px=x+Math.cos(a)*radius,pz=z+Math.sin(a)*radius;
      const level=ground?this.sim.world.floor(px,pz,y,this.sim.save.groveBridge)+.11:y;
      this.draw.point(px,level+u*rise,pz);
    }
    this.draw.stroke(width,color,alpha,.06,.05,endColor);
  }

  private splash(p:Pop,u:number,fade:number){
    const count=this.low?5:8;
    for(let i=0;i<count;i++){
      const a=p.yaw+i*tau/count,dx=Math.sin(a),dz=Math.cos(a);
      const r=(.45+u*(1.1+i%3*.27))*p.power,lift=(.52+i%3*.12)*Math.sin(Math.PI*u);
      for(let j=0;j<=5;j++){
        const f=j/5;
        this.draw.point(p.x+dx*(r-f*.49),p.y+lift+.32*f-.49*f*f,p.z+dz*(r-f*.49));
      }
      this.draw.stroke(.11,i%2?ink.water:ink.foam,fade*.86,.58,.06,ink.deepWater);
    }
    this.arc(p.x,p.y,p.z,.2+u*1.9,p.yaw,tau*.86,.095,ink.water,fade*.65,0,.12,ink.foam,true);
  }

  private shards(p:Pop,u:number,fade:number){
    const count=this.low?4:7;
    for(let i=0;i<count;i++){
      const a=p.yaw+i*2.4+u*.46,dx=Math.cos(a),dz=Math.sin(a);
      const r=(.42+u*(1.15+i%3*.22))*p.power;
      const x=p.x+dx*r,z=p.z+dz*r,y=p.y+Math.sin(Math.PI*u)*(.68+i%3*.12);
      const w=(.13+i%2*.045)*(.8-u*.45);
      this.draw.facet(x+dx*w,y+w,z+dz*w,x-dz*w,y-w,z+dx*w,x+dz*w,y-w*.46,z-dx*w,
        i%2?ink.milk:ink.shell,.84*fade);
    }
  }

  private contact(p:Pop,u:number,fade:number){
    if(this.crowded){
      this.draw.glint(p.x,p.y,p.z,.21*fade,.32*fade,accents[p.id],fade);
      this.draw.glint(p.x,p.y,p.z,.31*fade,.07*fade,ink.foam,fade);
      return;
    }
    if(this.stars.contact(p,p.id,p.power,u,fade))return;
    const n=this.low?3:5;
    for(let i=0;i<n;i++){
      const q=i*2.4+p.yaw;
      const dx=Math.cos(q)*(.72+u)*p.power,dz=Math.sin(q)*(.72+u)*p.power;
      const dy=(.26+(i%3)*.21)*Math.sin(Math.PI*u*1.15);
      const x=p.x+dx*(.19+u*.62),z=p.z+dz*(.19+u*.62),y=p.y+dy;
      if(p.id==='egg'){
        this.draw.facet(x,y+.13,z,x+.17*dx,y-.10,z+.17*dz,x-dz*.12,y-.04,z+dx*.12,
          i%2?ink.shell:ink.milk,fade);
      }else if(p.id==='aban'){
        this.draw.glint(x,y,z,.105*fade,.21*fade,spectra[i%3],fade);
      }else{
        this.draw.point(x-dx*.23,y-.08,z-dz*.23);
        this.draw.point(x,y,z);
        this.draw.point(x+dx*.32,y+.06,z+dz*.32);
        this.draw.stroke(p.id==='mouse'?.12:.16,accents[p.id],fade,.12,.2,ink.foam);
      }
    }
    this.draw.glint(p.x,p.y+.04,p.z,.21*(1-u)*p.power,.36*(1-u)*p.power,
      p.id==='egg'?ink.milk:ink.foam,fade*.92);
  }

  private sparkle(p:Pop,u:number,fade:number){
    const n=this.low?4:7;
    for(let i=0;i<n;i++){
      const a=p.yaw+i*2.4+u*.66,r=(.34+u*1.6)*(1-i*.045)*p.power,h=.45*Math.sin(Math.PI*u*.92);
      const x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r,y=p.y+h+(i%3-1)*.31;
      this.draw.glint(x,y,z,.17*fade,.31*fade,spectra[i%3],fade);
    }
    for(let i=0;i<(this.crowded?1:3);i++){
      const a=p.yaw+i*tau/3+u*.79;
      this.arc(p.x,p.y-.45+i*.23,p.z,.3+u*1.44,a,1.24,.093,spectra[i],fade*.75,.57,.12,ink.foam);
    }
  }

  private lantern(p:Pop,u:number,fade:number){
    const color=accents[p.id],wind=p.id==='gale',tide=p.id==='brook'&&p.power===7;
    const radius=p.power*(wind?1-.84*u:.16+.84*(1-(1-u)**3));
    const spin=p.yaw+u*(wind?4.5:1.4);
    const count=p.id==='frost'?6:this.low?4:7;
    const start=tide?Math.PI/2-p.yaw-1.32:spin,sweep=tide?2.64:tau;
    for(let i=0;i<count;i++){
      const a=start+sweep*i/(tide?count-1:count),dx=Math.cos(a),dz=Math.sin(a);
      const x=p.x+radius*dx,z=p.z+radius*dz;
      const y=p.y+Math.sin(u*Math.PI)*(.43+.12*(i%3));
      if(p.id==='dune'||p.id==='frost'||p.id==='moss'){
        const w=p.id==='moss'?.19:.13,height=p.id==='frost'?.92:p.id==='dune'?.66:.4;
        this.draw.facet(x-dz*w,y-.26,z+dx*w,x+dz*w,y-.26,z-dx*w,
          x+dx*w*2,y+height*fade,z+dz*w*2,color,.87*fade);
        this.draw.glint(x,y-.07,z,w*.58,height*.43,ink.foam,fade);
      }else if(p.id==='ember'){
        this.draw.glint(x,y+u*.6,z,.14,.39,color,fade);
        this.draw.glint(x,y+u*.6-.1,z,.073,.18,ink.sun,fade);
      }else if(p.id==='volt'){
        this.draw.point(p.x,p.y+.62,p.z);
        this.draw.point(x-dx*.47+dz*.21,y+.38,z-dz*.47-dx*.21);
        this.draw.point(x-dx*.51-dz*.06,y+.21,z-dz*.51+dx*.06);
        this.draw.point(x,y,z);
        this.draw.stroke(.12,color,fade,.6,.08,ink.foam);
      }else{
        this.arc(x,y,z,.2+u*.32,a,2.4,.12,color,fade,wind?.62:.26,0,ink.foam);
      }
    }
    const pieces=tide?1:3;
    for(let i=0;i<pieces;i++){
      this.arc(p.x,p.y,p.z,radius,start+i*tau/pieces,sweep/pieces*.95,.136,color,.85*fade,
        wind?.66:.06,0,ink.foam,!wind);
    }
  }

  private transient(p:Pop){
    const u=unit(p.age/p.life),fade=unit((1-u)*(p.kind==='hit'?1.42:1.32));
    switch(p.kind){
      case 'hit':this.contact(p,u,fade);break;
      case 'lantern':this.lantern(p,u,fade);break;
      case 'water':this.splash(p,u,fade);break;
      case 'shell':
        this.shards(p,u,fade);
        this.arc(p.x,p.y,p.z,.43+u*1.27,0,tau*.88,.085,ink.shell,fade*.8,.18,.1,ink.milk);
        break;
      case 'refraction':this.sparkle(p,u,fade);break;
      case 'spread':
        this.splash(p,u,fade*.8);
        for(let i=0;i<2;i++)this.arc(p.x,p.y+.13,p.z,.73+u*3.3,p.yaw+u*2.8+i*Math.PI,2.15,
          .16,ink.wind,fade*.94,.69,.65,ink.foam);
        break;
      case 'shock':
        this.shards(p,u,fade);
        for(let i=0;i<3;i++)this.arc(p.x,p.y,p.z,.63+u*4.68,p.yaw+i*tau/3,1.42,
          .18,ink.shell,fade*.92,0,.47,ink.foam,true);
        break;
      case 'swap':
        this.arc(p.x,p.y,p.z,.46+u*.48,p.yaw+u*1.6,3.35,.1,accents[p.id],fade*.8,.76,.13,ink.foam);
        this.arc(p.x,p.y,p.z,.46+u*.48,p.yaw+Math.PI+u*1.6,2.05,.075,ink.foam,fade*.72,.45,-.07,accents[p.id]);
        break;
      case 'relay':
        for(let i=0;i<2;i++){
          const a=p.yaw+u*3+i*Math.PI;
          this.arc(p.x,p.y+.07,p.z,.58+u*.65,a,2.55,.13,accents[p.id],fade,.82,.57,ink.foam);
          this.draw.glint(p.x+Math.cos(a)*1.04,p.y+.89+u*.38,p.z+Math.sin(a)*1.04,.10,.23,
            accents[p.id],fade);
        }
        break;
    }
  }

  private bubble(p:Adventure['combat']['bubbles'][number]){
    const {x,y,z,dx,dz,remaining}=p;
    const eyeX=this.eyeX-x,eyeZ=this.eyeZ-z,norm=Math.hypot(eyeX,eyeZ)||1;
    const sx=eyeZ/norm,sz=-eyeX/norm;
    const squash=1+.09*Math.sin(remaining*1.55),r=.38;
    const count=this.low?12:18;
    for(let i=0;i<count;i++){
      const a=i*tau/count,b=(i+1)*tau/count;
      const ax=Math.cos(a)*r*squash,ay=Math.sin(a)*r,bx=Math.cos(b)*r*squash,by=Math.sin(b)*r;
      this.draw.facet(x+ax*sx,y+ay,z+ax*sz,x+bx*sx,y+by,z+bx*sz,x,y,z,ink.deepWater,.22);
      this.draw.point(x+ax*sx,y+ay,z+ax*sz);
    }
    this.draw.point(x+r*squash*sx,y,z+r*squash*sz);
    this.draw.stroke(.10,ink.water,.93,.8,.8,ink.deepWater);
    for(let i=0;i<=8;i++){
      const a=.44+i*1.56/8,side=Math.cos(a)*r*.79;
      this.draw.point(x+side*sx+eyeX/norm*.035,y+Math.sin(a)*r*.79,z+side*sz+eyeZ/norm*.035);
    }
    this.draw.stroke(.078,ink.foam,.98,.28,.14);
    for(let i=0;i<=8;i++){
      const a=3.11+i*1.86/8,side=Math.cos(a)*r*.72;
      this.draw.point(x+side*sx+eyeX/norm*.04,y+Math.sin(a)*r*.67,z+side*sz+eyeZ/norm*.04);
    }
    this.draw.stroke(.053,ink.water,.82,.13,.09,ink.foam);
    for(let i=0;i<(this.low?2:3);i++){
      const distance=Math.min(13-remaining,.62+i*.38);
      if(distance<.35+i*.28)continue;
      const drift=.14*Math.sin(i*2.4+remaining*.64);
      this.draw.glint(x-dx*distance+dz*drift,y-.06-i*.065,z-dz*distance-dx*drift,.065-i*.008,.105-i*.008,
        i===0?ink.foam:ink.water,.85-i*.15);
    }
    if(remaining<12){
      for(let i=0;i<=6;i++){
        const u=i/6,rear=.25+u*Math.min(1.3,13-remaining-.25),side=Math.sin(Math.PI*u)*.25;
        this.draw.point(x-dx*rear+dz*side,y-.12-u*.23,z-dz*rear-dx*side);
      }
      this.draw.stroke(.11,ink.water,.86,.9,.03,ink.foam);
    }
  }

  private beam(b:Beam){
    const {from:a,to:e,life}=b;
    const dx=e.x-a.x,dy=e.y-a.y,dz=e.z-a.z,d=Math.hypot(dx,dz)||1;
    if(this.crowded&&b.color==='#eccaff'){
      this.draw.point(a.x,a.y,a.z);
      this.draw.point(a.x+dx*.5,a.y+dy*.5+.25,a.z+dz*.5);
      this.draw.point(e.x,e.y,e.z);
      this.draw.stroke(.13,ink.prism,unit(life*7),.5,.5,ink.foam);
      return;
    }
    const owner=beamOwner.get(b.color);
    if(owner){
      const color=accents[owner],fade=unit(life*6);
      for(let rail=0;rail<(this.low?1:2);rail++){
        for(let i=0;i<=8;i++){
          const u=i/8,curve=Math.sin(u*Math.PI)*(rail?1:-1);
          const offset=curve*(owner==='volt'?(i%2?.25:-.11):owner==='luna'?.47:.14);
          const lift=owner==='moss'||owner==='ember'?Math.abs(curve)*.58:curve*.14;
          this.draw.point(a.x+dx*u+offset*dz/d,a.y+dy*u+lift,a.z+dz*u-offset*dx/d);
        }
        this.draw.stroke((rail?.065:.15)*fade,color,fade,.24,.49,ink.foam);
      }
      this.draw.glint(e.x,e.y,e.z,.17*fade,.27*fade,color,fade);
      return;
    }
    const wind=b.color==='#b5ee98'||b.color==='#bce6a1';
    const water=b.color==='#88eedb',amber=b.color==='#ffc383';
    const relay=water||amber||b.color==='#bce6a1'||b.color==='#d3bcff';
    const main=wind?ink.lime:water?ink.water:amber?ink.shell:ink.prism;
    const strength=unit(life*(wind?6:7));
    // Offset rails and the forward lobe leave the center line thin and aligned to the target.
    const count=this.low?2:3;
    for(let rail=0;rail<count;rail++){
      const tint=wind?ink.wind:water?ink.deepWater:amber?ink.crust:ink.plum;
      const bend=(rail%2===0?1:-1)*(wind?.43:relay?.29:.17)*(rail===2?.55:1);
      for(let i=0;i<=8;i++){
        const u=i/8,s=Math.sin(Math.PI*u)*bend,rise=Math.sin(Math.PI*u)*(wind?.23:.07);
        this.draw.point(a.x+dx*u+dz/d*s,a.y+dy*u+rise+s*.35,a.z+dz*u-dx/d*s);
      }
      this.draw.stroke((wind?.18:.11)*strength,tint,strength*.86,.32,.72,wind?ink.leaf:
        water?ink.foam:amber?ink.milk:spectra[rail]);
    }
    if(!wind&&Math.hypot(dx,dy,dz)>.08){
      this.draw.point(a.x,a.y,a.z);
      this.draw.point(a.x+dx*.35,a.y+dy*.35,a.z+dz*.35);
      this.draw.point(e.x,e.y,e.z);
      this.draw.stroke((relay?.14:.13)*strength,ink.foam,.93*strength,.48,.58,main);
    }
    const u=1-unit(life/(relay?.4:wind?.27:b.color==='#d4acff'?.35:b.color==='#e5c3ff'?.19:.27));
    this.draw.glint(a.x+dx*u,a.y+dy*u+.08,a.z+dz*u,.095*strength,.21*strength,main,strength);
    this.draw.glint(e.x,e.y+.09,e.z,.08*strength,.14*strength,ink.foam,strength);
  }

  private rush(p:Hero,r:Adventure['combat']['remnants'][number],remote=false){
    const egg=r.owner==='egg',direction=r.yaw,dx=Math.sin(direction),dz=Math.cos(direction);
    const u=unit(1-r.remaining/(egg?.82:.43)),a=Math.min(1,4*u+.25,7*(1-u)+.05);
    const trail=Math.min(1.94,(remote?u*3:Math.hypot(p.x-r.x,p.z-r.z))+.38);
    for(let i=0;i<(this.low?2:3);i++){
      const side=(i%2?1:-1)*(i===2?.27:.73),height=egg?.39:.48+i*.19;
      for(let j=0;j<=8;j++){
        const w=j/8,carve=side*(.86+.47*w)+Math.sin(w*Math.PI)*.13;
        this.draw.point(p.x-dx*trail*w+dz*carve,p.y+height+.24*Math.sin(Math.PI*w)-w*.25,
          p.z-dz*trail*w-dx*carve);
      }
      this.draw.stroke(egg?.16:.21,i%2?(egg?ink.shell:ink.lime):(egg?ink.crust:ink.wind),a,.52,.03,
        egg?ink.milk:ink.leaf);
    }
    if(egg||remote){
      const start=egg?this.clock*17:direction+this.clock*8;
      this.arc(p.x,p.y+.33,p.z,egg?.74:.41,start,3.65,.13,egg?ink.shell:ink.lime,a,.67,0,
        egg?ink.milk:ink.leaf);
    }
  }

  private shell(h:Hero,life:number,hp:number){
    const opacity=unit(life*3.5),radius=.96+.029*Math.sin(this.clock*5);
    const yaw=Math.atan2(this.eyeZ-h.z,this.eyeX-h.x);
    for(let j=0;j<5;j++){
      const a=yaw+j*tau/5+.32,steps=this.low?4:6;
      const crown=.57-.33*unit(Math.cos(a+.48-yaw));
      for(let i=0;i<=steps;i++){
        const u=i/steps,t=a+u*.97,r=radius*(.85+.15*Math.sin(Math.PI*u));
        const y=h.y+.42+crown*Math.abs(Math.sin(Math.PI*(u+.48)))+(j%2)*.09;
        this.draw.point(h.x+Math.cos(t)*r,y,h.z+Math.sin(t)*r);
        if(i<steps&&j<3){
          const v=(i+1)/steps,t2=a+v*.97,y2=h.y+.42+crown*Math.abs(Math.sin(Math.PI*(v+.48)))+(j%2)*.09;
          this.draw.facet(h.x+Math.cos(t)*r,y,h.z+Math.sin(t)*r,h.x+Math.cos(t2)*r,y2,h.z+Math.sin(t2)*r,
            h.x+Math.cos(a+.46)*radius*.54,h.y+.17,h.z+Math.sin(a+.46)*radius*.54,ink.shell,.36*opacity);
        }
      }
      this.draw.stroke(.11,ink.shell,.99*opacity,.29,.32,ink.milk);
    }
    const spin=this.clock*.78;
    this.arc(h.x,h.y+.20,h.z,.88,spin,tau*.64,.09,ink.crust,.65*opacity,.07,.04,ink.milk);
    // A smaller, broken seam when the shield has already absorbed a substantial hit.
    if(hp>14)this.arc(h.x,h.y+.58,h.z,1.0,yaw+2.26+.48*Math.sin(spin),1.76,.055,
      ink.milk,.59*opacity,.60,-.45,ink.shell);
  }

  update(sim:Adventure,h:Hero,eye:Vector3,dt:number,low:boolean,anchors?:StarAnchors,poseAge?:number){
    this.sim=sim;this.clock+=dt;this.eyeX=eye.x;this.eyeZ=-eye.z;
    this.draw.begin(eye);
    const combat=sim.combat;
    // One burst can trigger a chain per enemy. Thin the secondary hit sparks
    // before the shared mesh fills; leave the actual hits and their texts alone.
    this.crowded=combat.beams.length>4||this.pops.reduce((sum,p)=>sum+(p.life?1:0),0)>=9;
    this.low=low||this.crowded;
    // A pair of turning husks marks the leading edge, with tapered trails
    // opposite travel. The opaque core in the scene stays visible from above.
    for(const s of sim.seeds){
      const speed=Math.hypot(s.dx,s.dz)||1,dx=s.dx/speed,dz=s.dz/speed;
      const steps=low?4:9;
      for(let side=0;side<2;side++){
        for(let i=0;i<=steps;i++){
          const u=i/steps,a=this.clock*6+side*Math.PI-u*3.73;
          const r=.088+Math.sin(u*Math.PI)*.11,back=u*.97-.095,flank=Math.cos(a)*r;
          this.draw.point(s.x-dx*back+dz*flank,s.y+Math.sin(a)*r,s.z-dz*back-dx*flank);
        }
        this.draw.stroke(.086,ink.milk,.98,.52,.02,side?ink.shell:0xff7951);
      }
      this.draw.glint(s.x,s.y,s.z,.265,.286,ink.sun,.78);
    }
    const light=combat.lantern.pending?sim.character:combat.lantern.ready;
    if(light){
      const count=combat.lantern.pending?3:1;
      for(let i=0;i<count;i++){
        const a=this.clock*3+i*tau/count;
        this.draw.glint(h.x+.91*Math.cos(a),h.y+1.05+.22*Math.sin(a*2),h.z+.91*Math.sin(a),.12,.24,accents[light],1);
        this.arc(h.x,h.y+.84,h.z,.91,a-.87,.87,.066,accents[light],.8,.21+.22*Math.sin(a*2),0,ink.foam);
      }
    }
    this.stars.update(sim,h,eye,dt,this.low,anchors);
    for(const beam of combat.beams)if(!this.stars.beam(beam))this.beam(beam);
    for(const b of combat.bubbles)this.bubble(b);
    if(combat.shieldTime>0&&combat.shieldHp>0){
      if(combat.star.lit)this.stars.lampShield(h,combat.star.miracle,combat.shieldTime);
      else if(combat.star.woven)this.stars.guard(h,combat.shieldTime,combat.shieldHp);
      else this.shell(h,combat.shieldTime,combat.shieldHp);
    }

    if(combat.rush)this.rush(h,combat.rush);
    for(const r of combat.remnants)this.rush(r,r,true);
    for(const p of sim.pulses){
      const fade=unit(1-p.radius/(p.reach+.4))*.83+.12;
      const sections=4;
      for(let j=0;j<sections;j++){
        const a=j*tau/sections+p.elapsed*.74;
        this.arc(p.x,p.y,p.z,Math.max(.12,p.radius),a,1.32,.19,ink.water,fade,.08,.11,ink.foam,true);
        if(!low&&p.radius>.7)this.arc(p.x,p.y,p.z,p.radius-.31,a+.2,.86,.08,ink.deepWater,fade*.71,.14,.14,ink.water,true);
      }
    }
    for(const f of combat.fields){
      if(Math.hypot(f.x-h.x,f.z-h.z)>30)continue;
      const fade=unit(f.remaining*3),turn=this.clock*(f.owner==='mouse'?5:1.4);
      if(f.owner==='mouse'){
        // The wind stays at the cast point. Lower the ribbons while the
        // performer is standing inside, so the turn never cuts across the eyes.
        const rise=unit((Math.hypot(f.x-h.x,f.z-h.z)-.9)/1.3);
        for(let i=0;i<(this.low?2:3);i++)this.arc(f.x,f.y+.19+i*(.095+.19*rise),f.z,.8+i*.18,turn+i*2.26,3.07,
          .12,i===1?ink.lime:ink.wind,fade*.88,.34+.78*rise,-.38,ink.leaf);
        this.draw.glint(f.x+.62*Math.cos(turn),f.y+.56+.66*rise,f.z+.62*Math.sin(turn),.091,.16,ink.leaf,fade*.81);
      }else{
        const y=f.y+1.91+.22*Math.sin(this.clock*2.9);
        for(let i=0;i<3;i++){
          const a=turn+i*tau/3;
          this.arc(f.x,y-.18,f.z,.52,a,1.48,.089,spectra[i],fade*.80,.44,-.27,ink.foam);
          this.draw.glint(f.x+.59*Math.cos(a),y+.09,f.z+.59*Math.sin(a),.11,.19,spectra[i],fade*.85);
        }
        this.draw.glint(f.x,y,f.z,.17,.31,ink.prism,fade*.92);
      }
    }
    // Short accents stay sparse when clustered. Leave nearly all ground and silhouettes exposed.
    for(const e of combat.opponents){
      const bound=combat.star.bound(e),hunted=combat.star.hunted(e),frozen=combat.star.frozen(e),sealed=combat.star.sealed(e);
      if((!bound&&!hunted&&!frozen&&!sealed&&e.wetUntil<=sim.now&&e.markUntil<=sim.now)||!sim.targetable(e)||Math.hypot(e.x-h.x,e.z-h.z)>25)continue;
      if(frozen)this.stars.frozen(e);
      if(sealed)this.stars.sealed(e.x,e.y+(e.kind==='boss'?3.12:1.93)+(hunted?.4:0),e.z);
      if(bound)this.stars.bind(e);
      if(hunted)this.stars.hunted(e.x,e.y+(e.kind==='boss'?3.12:1.93),e.z);
      if(e.wetUntil>sim.now){
        const r=e.kind==='boss'?1.52:.57,t=this.clock*1.9;
        this.arc(e.x,e.y+.12,e.z,r,t,1.31,.093,ink.deepWater,.9,.14,0,ink.foam);
        this.arc(e.x,e.y+.16,e.z,r,t+Math.PI,1.06,.069,ink.water,.96,.05,0,ink.foam);
      }
      if(e.markUntil>sim.now){
        const y=e.y+(e.kind==='boss'?2.64:e.kind==='wisp'?1.55:1.49)+.083*Math.cos(this.clock*4);
        if(combat.star.hasFlower(e)){this.stars.flowerMark(e.x,y,e.z);continue;}
        this.draw.glint(e.x,y,e.z,.20,.28,ink.plum,.88);
        this.draw.glint(e.x,y+.03,e.z,.095,.17,ink.foam,.95);
      }
    }
    for(const p of this.pops){
      if(p.life===0)continue;
      if(p.age<p.life&&Math.hypot(p.x-h.x,p.z-h.z)<30)this.transient(p);
      p.age+=dt;
      if(p.age>=p.life)p.life=0;
    }
    // The optional flourish only uses space left by actual attacks, fields and contacts.
    if(sim.busy==='Burst')this.glimmer.paint(sim.character,poseAge??sim.actionAge,h,eye,this.low);
    if((sim.busy==='Slam'||sim.busy==='Burst')&&
       !(sim.character==='egg'&&sim.busy==='Slam'&&combat.shieldHp<=0))
      this.founders.paint(sim.character,sim.busy,poseAge??sim.actionAge,h,eye,this.low);
    this.draw.finish();
  }
}
