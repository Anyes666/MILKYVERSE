import {characters,type StarId} from '../../characters.ts';
import type {Interface} from '../../ui.ts';
import {distance} from '../../world.ts';
import {FieldFoley} from './noises.ts';
import {Guest} from './guest.ts';
import {afterwards,Neighbour,type Answer} from './neighbour.ts';
import {porch,Recognition} from './porch.ts';
import {Souvenir} from './souvenir.ts';

// A single visitor can be streamed in. The player or an invited walker
// can stand in for her. The little object remains in all three cases.
export class Street{
  readonly guest:Guest;
  private ui:Interface;
  private motion=matchMedia('(prefers-reduced-motion: reduce)');
  private contact=new Recognition();
  private visitor?:Neighbour;
  private piece?:Souvenir;
  private id?:StarId;
  private at?:ReturnType<typeof porch>;
  private bridge=false;
  private near=0;
  private clock=0;
  private waved?:StarId;
  private foley=new FieldFoley();
  private speaking=0;
  private key='';
  private wait=0;
  constructor(ui:Interface){
    this.ui=ui;this.guest=new Guest(ui.view.scene);
  }
  get status(){
    const {id,visitor,piece,contact,at,ui:{voices}}=this;
    return {id,actor:!!visitor,clue:piece?.choice===0,wave:this.waved===id&&!!id,choice:piece?.choice??0,age:contact.age,
      voice:this.key&&this.key===voices.playing?this.key:'',talk:this.speaking>0,
      lip:visitor?.lip??0,person:at?.actor,object:at?.item};
  }
  private hush(){
    if(this.key&&this.ui.voices.cue===this.key)this.ui.voices.stopAside();
    this.key='';this.speaking=0;
  }
  private remove(){
    this.ui.sim.visitors.length=0;
    this.visitor?.leave();this.visitor=undefined;
    this.piece?.dispose();this.piece=undefined;
    this.hush();this.near=0;
  }
  pause(){
    if(this.id)this.remove();
    this.at=undefined;this.id=undefined;
  }
  // After a deliberate look the outdoor performance has already happened.
  watched(id:StarId,n:Answer){
    this.contact.mark(id,n);
  }
  private clear(){
    this.waved=undefined;this.pause();this.guest.release();this.contact.reset();this.clock=this.wait=0;
  }
  step(id:StarId|undefined,n:Answer|0,dt:number,canSpeak:boolean){
    const {ui,guest,contact}=this,{view:v,sim:s,voices}=ui,h=s.hero;
    if(!id){if(this.id||guest.id||contact.age>=0)this.clear();return;}
    if(!this.at||this.id!==id||this.bridge!==s.save.groveBridge){
      this.pause();this.bridge=s.save.groveBridge;
      this.id=id;this.at=porch(s.world,id,this.bridge);this.wait=0;
    }
    const {actor:q,item:r,anchor}=this.at;
    const d=distance(h,anchor),low=v.quality==='low',still=this.motion.matches;
    if(d>(guest.id||this.piece?29:23)){this.clear();return;}
    this.clock+=dt;
    const absent=id==='milu'&&!s.wildlife.rescues.includes(0);
    const choice=absent?0:n||undefined;
    if(this.piece?.choice!==choice||this.piece&&this.piece.low!==low){
      if(this.piece?.choice!==choice)this.hush();
      this.piece?.dispose();this.piece=undefined;
      if(choice!==undefined)this.piece=new Souvenir(v.scene,id,choice,r,low).stand(v);
    }
    if(d>14)this.waved=undefined;
    const player=s.character===id||v.walk.walkingAs(id);
    const lens=v.camera.position;
    const clear=distance(h,q)>.73||Math.abs(q.y-h.y)>2.7;
    const inLens=Math.hypot(lens.x-q.x,lens.z+q.z)<.76&&lens.y>q.y-.1&&lens.y<q.y+2.5;
    const show=!absent&&!player&&clear&&!inLens;
    if(!show&&this.visitor){this.visitor.leave();this.visitor=undefined;}
    if(!absent&&!player&&guest.id!==id&&this.clock>=this.wait){
      void guest.ask(id).catch(()=>{this.wait=this.clock+8;});
    }
    if(show&&!this.visitor&&guest.id===id&&guest.actor)
      this.visitor=new Neighbour(ui,id,guest.actor,q,still);
    s.visitors.length=0;
    if(!s.festival.race&&!s.inBattle&&s.wildlife.guiding<0&&!s.drum.encore&&!s.festival.feast){
      if(this.visitor)s.visitors.push(q);
      if(this.piece)s.visitors.push(r);
    }
    if(!n&&this.visitor&&this.waved!==id&&distance(h,q)<5.8&&Math.abs(h.y-q.y)<1.58&&canSpeak){
      this.waved=id;this.visitor.wave();
    }
    const waiting=!!this.key&&voices.cue===this.key&&!voices.playing;
    const fired=contact.step(id,n,h,r,waiting?0:dt,canSpeak&&ui.roomForVoice&&h.speed<.46&&!voices.speaking&&
      (player||!!this.visitor||this.wait>this.clock||!clear||inLens));
    if(fired&&n){
      const who=characters[id].name,{text}=afterwards(id,n);
      this.speaking=Math.max(4.3,text.length*.185);
      ui.meetAside(who,text);this.foley.reset();
      if(ui.audio.enabled&&ui.audio.mix.speech){
        this.key=voices.key(who,text);
        if(this.key)void voices.say(who,text,false,true);
      }
    }
    const away=distance(h,r),queued=!!this.key&&voices.cue===this.key&&!voices.playing;
    if(this.speaking>0){
      if(away>12||ui.readingStory)this.hush();
      else if(!queued&&(!this.key||voices.cue!==this.key||this.speaking>.15))this.speaking=Math.max(0,this.speaking-dt);
    }
    if(this.piece){
      const strength=Math.max(0,Math.min(1,(5.9-away)*.3));
      this.near+=(strength-this.near)*(still?1:1-Math.exp(-dt*5));
      const age=queued?-1:contact.age;
      this.piece.animate({age,time:this.clock,near:this.near,still});
      if(n)this.foley.step(ui.audio,id,n,age);
    }
    this.visitor?.step(dt,!queued&&this.speaking>0?n:0,distance(h,q)<5.8?h:undefined);
  }
}
