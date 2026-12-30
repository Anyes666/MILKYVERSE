import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {characters,clipName,partyOrder,type CharacterId} from './characters.ts';
import {portraitSpot,type PortraitSpot} from './portraitSpot.ts';

export const poses=['站好','挥手','起舞'] as const;
export const pictureClip=(id:CharacterId,pose:number)=>clipName(id,pose===2?'Groove':pose===1?id==='mouse'?'GreetEar':'Greet':'Idle');

// Borrow a resting party member, using the same model, rig and eye lights.
// No character copy, equipment change or party edit is needed for a picture.
export class PicturePair{
  private stand:TransformNode;
  private shadow:Mesh;
  private guest?:CharacterId;
  private lead?:CharacterId;
  private leadClip?:AnimationGroup;
  private guestClip?:AnimationGroup;
  private saved?:AnimationGroup;
  private poseIndex=0;
  private mark?:PortraitSpot;
  private yaw=0;
  get hasFriend(){return !!this.guest;}
  get spot(){return this.mark;}
  get pose(){return poses[this.poseIndex];}
  get name(){return this.guest?characters[this.guest].name:'';}
  get label(){return this.guest&&this.lead?characters[this.lead].name+'与'+this.name+' · '+this.pose:'';}
  get state(){return {member:this.guest,pose:this.pose,foot:this.mark,visible:this.stand.isEnabled(),
    guestClip:this.guestClip?.name,leadClip:this.leadClip?.name};}
  constructor(private v:ValleyView,private g:Adventure){
    this.stand=new TransformNode('留影 · 站位',v.scene);
    this.shadow=v.shadow('同框的家人',2.36);
    this.stand.setEnabled(false);this.shadow.setEnabled(false);
  }
  private options(){
    const g=this.g;
    const list=partyOrder.filter(id=>id!==g.character&&g.party.state.unlocked.includes(id)&&this.v.readyActors.has(id));
    const guest=this.v.walk?.book.partner;
    if(guest&&list.includes(guest))return [guest,...list.filter(id=>id!==guest)];
    return list;
  }
  get allowed(){
    return this.g.hero.mode==='ground'&&!this.g.cart.active&&!this.g.busy&&!this.g.activity;
  }
  get available(){return this.allowed&&this.options().length>0;}
  cycle(angle:number,direction=1){
    if(!this.available)return;
    const choices=this.options();
    const i=this.guest?choices.indexOf(this.guest)+1:0;
    const next=choices[(i+direction+choices.length+1)%(choices.length+1)-1];
    if(!next){this.close();return;}
    const {g,v}=this,h=g.hero;
    const busy=[...g.places.filter(p=>p.kind==='guide'||p.kind==='recruit'&&!g.party.state.unlocked.includes(p.id as CharacterId)),
      ...g.foes.filter(e=>g.targetable(e)),...g.wildlife.kits];
    const mark=this.mark??portraitSpot(v.world,h,angle,g.save.groveBridge,busy);
    if(!mark)return '地方有点挤，去平坦的空地合影吧。';
    this.returnGuest();
    this.guest=next;this.lead=g.character;this.mark=mark;
    this.stand.position.set(mark.x,mark.y+.02,-mark.z);
    this.stand.scaling.setAll(characters[next].scale);
    this.shadow.position.set(mark.x,mark.y+.026,-mark.z);
    for(const root of v.readyActors.get(next)!.rootNodes){root.parent=this.stand;root.setEnabled(true);}
    this.stand.setEnabled(true);this.shadow.setEnabled(true);
    this.play();
  }
  changePose(){
    if(!this.guest)return;
    this.poseIndex=(this.poseIndex+1)%poses.length;
    this.play();
  }
  private play(){
    const id=this.guest;if(!id)return;
    const v=this.v,hero=this.g.character;
    this.guestClip?.stop();
    this.guestClip=v.readyActors.get(id)!.animationGroups.find(a=>a.name===pictureClip(id,this.poseIndex))!;
    this.guestClip.start(true,1);
    const desired=this.poseIndex===0?undefined:v.clips.get(pictureClip(hero,this.poseIndex));
    if(desired===this.leadClip)return;
    this.leadClip?.stop();this.leadClip=undefined;
    if(desired&&desired!==v.clips.get(v.playing)){
      if(!this.saved){
        const prior=v.clips.get(v.playing);
        if(prior?.isPlaying){this.saved=prior;prior.pause();}
      }
      this.leadClip=desired;desired.start(true,1);
    }else this.resume();
  }
  private resume(){
    if(this.g.character===this.lead&&this.saved===this.v.clips.get(this.v.playing))this.saved?.restart();
    this.saved=undefined;
  }
  private returnGuest(){
    const id=this.guest;
    if(!id)return;
    this.guestClip?.stop();this.guestClip=undefined;
    for(const root of this.v.readyActors.get(id)!.rootNodes){
      if(root.parent!==this.stand)continue;
      root.parent=this.v.hero;root.setEnabled(id===this.g.character);
    }
    this.stand.setEnabled(false);this.shadow.setEnabled(false);
    this.guest=undefined;
  }
  poseForFrame(){
    if(!this.guest)return;
    if(this.g.character!==this.lead||!this.g.party.state.unlocked.includes(this.guest)){
      this.close();return;
    }
    const v=this.v,lens=v.camera.position;
    const look=(p:TransformNode)=>Math.atan2(lens.x-p.position.x,lens.z-p.position.z);
    this.yaw=v.hero.rotation.y;
    v.hero.rotation.y=look(v.hero);
    this.stand.rotation.y=look(this.stand);
  }
  restoreFrame(){
    if(this.guest)this.v.hero.rotation.y=this.yaw;
  }
  close(){
    this.returnGuest();
    this.leadClip?.stop();this.leadClip=undefined;this.resume();
    this.poseIndex=0;this.lead=undefined;this.mark=undefined;
  }
}

