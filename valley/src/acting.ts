import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Vector3,Quaternion} from '@babylonjs/core/Maths/math.vector';
import type {Adventure} from './simulation.ts';
import type {ValleyView} from './render.ts';
import {clipName,type CharacterId} from './characters.ts';
import {rollCall,tableTime} from './homecoming.ts';
import {GroupPortrait} from './groupPortrait.ts';
import {clamp,distance,deltaAngle,facing} from './world.ts';

// All four lens pieces are rigid children of Hand.R. The original handle
// starts .44 model units beyond the palm. Rotate around the grip in bind
// space, then express that transform in the wrist's axes. The eye and all
// skeleton tracks keep their original transforms, including in ghost clones.
export function fitLens(asset:AssetContainer){
  for(const m of asset.meshes){
    if(!['手镜握柄','黄铜镜圈','折光镜片','镜片高光'].includes(m.name)||m.parent?.name!=='Hand.R')continue;
    m.position.set(.034784313,.004392711,.469977773);
    m.rotationQuaternion=new Quaternion(.17395885,.02218632,-.1238076,.97668714);
  }
}

const length={Knock:.65,Offer:1.15,Greet:1.35,GreetEar:1.35,Taste:2};
type Gesture=keyof typeof length;
interface Hands {left?:TransformNode;right?:TransformNode;head?:TransformNode;dish:Mesh}
export class Acting {
  v:ValleyView;
  g:Adventure;
  private started=-10;
  private name:Gesture='Knock';
  private member:CharacterId='frog';
  private hands=new Map<CharacterId,Hands>();
  private portraits=new Map<CharacterId,GroupPortrait>();
  private facingCamera=false;
  private fruit:Mesh;
  private shell:Mesh;
  private lip=new Vector3(0,-.037,.471);
  private left=Vector3.Zero();
  private right=Vector3.Zero();
  private meal=Vector3.Zero();
  private flight=Vector3.Zero();
  private endpoint=Vector3.Zero();
  private holding=false;
  private focus?:{x:number,y:number,z:number};
  private opened=0;
  private bearing=0;
  private swivel=0;
  private arc=0;
  private turnTo(p:{x:number,y:number,z:number}){
    const g=this.g,h=g.hero,d=distance(p,h);
    if(d<.5||d>5)return;
    this.bearing=this.v.yaw;
    this.opened=g.now;
    this.focus=p;
    const angle=deltaAngle(this.bearing,facing(p.x-h.x,p.z-h.z));
    const side=angle>0?1:-1;
    this.arc=angle-side*clamp(Math.abs(angle),1.15,Math.PI-1.15);
  }
  shot(dt:number){
    const v=this.v,g=this.g,h=g.hero;
    // A slight sidestep keeps both faces visible. Never change input yaw.
    // Release the shot as soon as the player moves or touches the camera.
    if(!this.focus||h.speed>.08||g.busy||h.mode!=='ground'||g.cart.active||g.inBattle||
       g.activity||g.now-this.opened>2.45||Math.abs(deltaAngle(v.yaw,this.bearing))>.07)this.focus=undefined;
    this.swivel+=((this.focus?this.arc:0)-this.swivel)*(1-Math.exp(-dt*(this.focus?6:9)));
    return {yaw:v.yaw+this.swivel,p:this.focus};
  }
  report(){
    const bowls=[...this.hands].filter(([,h])=>h.dish?.isEnabled()).map(([id,h])=>[id,h.dish!.position.asArray()]);
    return {bowls,fruit:this.fruit?.isEnabled()?this.fruit.position.asArray():null};
  }
  register(id:CharacterId,a:AssetContainer){
      if(this.hands.has(id))return;
      const v=this.v;
      const left=a.transformNodes.find(n=>n.name==='Hand.L'),right=a.transformNodes.find(n=>n.name==='Hand.R');
      const head=a.transformNodes.find(n=>n.name==='Head');
      if(id==='egg'?!head:!left||!right)throw Error('缺少动作挂点 '+id);
      this.hands.set(id,{left,right,head,dish:v.clone('LittleBowl','开饭 · '+id)});
      // The egg's entire shell is its head, so only adjust its seat direction.
      if(id!=='egg')this.portraits.set(id,new GroupPortrait(a));
  }
  constructor(v:ValleyView,g:Adventure){
    this.g=g;this.v=v;
    for(const [id,a] of v.readyActors)this.register(id,a);
    this.fruit=v.clone('HoneyPear','留给你的一口');
    this.shell=v.ring('#ffe799',.084);this.shell.scaling.setAll(.205);this.shell.setEnabled(false);
    // Sample the wrists only after the animation engine has evaluated them.
    v.scene.onAfterAnimationsObservable.add(()=>{
      this.attach();
      if(!g.festival.feast)return;
      const mix=clamp((g.now-g.festival.feastStart-tableTime.dance)/.52,0,1);
      if(!mix)return;
      this.facingCamera=true;
      for(const id of g.party.state.unlocked)this.portraits.get(id)?.face(v.camera.position,mix*mix*(3-2*mix));
    });
    v.scene.onAfterRenderObservable.add(()=>{
      if(!this.facingCamera)return;
      for(const portrait of this.portraits.values())portrait.restore();
      this.facingCamera=false;
    });
  }
  private start(name:Gesture){
    const g=this.g;
    this.name=name;this.started=g.now;this.member=g.character;
  }
  music=false;
  struck=-10;
  clip(){
    const g=this.g,h=g.hero,id=g.character;
    if(this.music)return this.v.clock-this.struck<.525?'Knock':'Idle';
    if(g.festival.ringing)return g.festival.ringAge<2.96?'Knock':'Idle';
    if(g.cart.active)return 'Drive';
    if(g.festival.feast)return g.now-g.festival.feastStart<tableTime.dance?'Taste':clipName(id,'Groove');
    const base=clipName(id,h.clip);
    if(h.clip!=='Idle'||g.busy||h.mode!=='ground'||g.activity&&g.kitchen.phase!=='result'){
      this.started=-10;return base;
    }
    for(const s of g.signals){
      if(s.type==='shareFruit'){
        this.start('Offer');this.holding=false;this.turnTo(s);this.endpoint.set(s.x,s.y+.96,-s.z);
      }else if(g.now-this.started<1.15&&this.name==='Offer')continue;
      else if(s.type==='reply'||s.type==='bowl'||s.type==='listenTone'&&g.near?.kind==='voice')this.start('Knock');
      else if(s.type==='meal')this.start('Taste');
      else if(s.type==='beastPet'||s.type==='join'||s.type==='dialogue'&&distance(s,h)<3.6&&['guide','recruit','stable'].includes(g.near?.kind||'')){
        if(s.type==='beastPet'||s.type==='dialogue'&&g.near?.kind==='guide')this.turnTo(s);
        this.start(id==='mouse'?'GreetEar':'Greet');
      }
    }
    return this.member===id&&g.now-this.started<length[this.name]?this.name:base;
  }
  pose(){
    const v=this.v,g=this.g,c=v.playing;
    if(this.music){
      if(c==='Knock'){
        const clip=v.clips.get(c)!;
        clip.pause();clip.goToFrame(clip.from+(clip.to-clip.from)*clamp((v.clock-this.struck+.125)/.65,0,1));
      }
      return;
    }
    if(g.festival.ringing&&c==='Knock'){
      const clip=v.clips.get(c)!;
      const f=clamp((g.festival.ringAge-rollCall.start+.145)/rollCall.step,0,4);
      clip.pause();clip.goToFrame(clip.from+(clip.to-clip.from)*(f%1));return;
    }
    if(c==='Drive'||c==='Taste'&&g.festival.feast)return;
    if(c!==this.name||this.member!==g.character)return;
    const clip=v.clips.get(c);
    if(!clip)return;
    clip.pause();clip.goToFrame(clip.from+(clip.to-clip.from)*clamp((g.now-this.started)/length[this.name],0,1));
  }
  private palm(id:CharacterId,h:Hands){
    // Egg has no arms. The same shell light that protects a companion
    // keeps a dish level just below its mouth as the head nods.
    if(id==='egg'){
      Vector3.TransformCoordinatesToRef(this.lip,h.head!.computeWorldMatrix(true),this.meal);
      return this.meal;
    }
    if(!h.left||!h.right)return;
    h.left.computeWorldMatrix(true).getTranslationToRef(this.left);
    h.right.computeWorldMatrix(true).getTranslationToRef(this.right);
    Vector3.LerpToRef(this.left,this.right,id==='aban'?0:.5,this.meal);
    return this.meal;
  }
  private attach(){
    const v=this.v,g=this.g;
    this.shell.setEnabled(false);
    // Dishes and fruit live outside the skeleton so they can be passed
    // between actors. Respect a hidden player while the shutter is open.
    if(!g.festival.feast&&!v.hero.isEnabled()){
      for(const hand of this.hands.values())hand.dish.setEnabled(false);
      this.fruit.setEnabled(false);return;
    }
    for(const [id,hand] of this.hands){
      const dish=hand.dish;

      const eating=g.character===id?v.playing==='Taste':g.party.state.unlocked.includes(id)&&g.festival.feast&&g.now-g.festival.feastStart<tableTime.dance;
      const pos=eating?this.palm(id,hand):undefined;
      dish.setEnabled(!!pos);
      if(pos){
        dish.position.copyFrom(pos);dish.position.y+=.085;dish.rotation.y=-g.hero.yaw;
        if(id==='egg'){
          this.shell.setEnabled(true);this.shell.position.copyFrom(dish.position);this.shell.position.y-=.061;
        }
      }
    }
    const fruit=this.fruit;

    const age=g.now-this.started;
    const sharing=v.playing==='Offer'&&age>=.09&&age<1.04;
    fruit.setEnabled(sharing);
    if(!sharing)return;
    const hands=this.palm(g.character,this.hands.get(g.character)!);
    if(age<.57||!this.holding){
      this.holding=true;
      if(hands)this.flight.copyFrom(hands);
      else this.flight.set(g.hero.x+.43*Math.sin(g.hero.yaw),g.hero.y+.52,-g.hero.z-.43*Math.cos(g.hero.yaw));
      this.flight.y+=.085;
    }
    const f=clamp((age-.56)/.47,0,1);
    Vector3.LerpToRef(this.flight,this.endpoint,f,fruit.position);
    fruit.position.y+=Math.sin(f*Math.PI)*.36;
    if(g.character==='egg'&&f<.5){
      this.shell.setEnabled(true);this.shell.position.copyFrom(fruit.position);this.shell.position.y-=.11;
    }
    fruit.rotation.set(f*.97,-g.hero.yaw+f*2,.21*Math.sin(f*4));
    fruit.scaling.setAll(clamp(Math.min((age-.09)*6,(1-f)*4),.01,1));
  }
}
