import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {characters,type StarId} from '../../characters.ts';
import type {Interface} from '../../ui.ts';
import type {Actor} from '../../voyage/dialogueActor.ts';
import {frame} from '../../voyage/dialogueCast.ts';
import type {Business} from '../../voyage/stageDirections.ts';
import type {Ground} from './porch.ts';
import home from '../../../art/starfall/home-script.json' with {type:'json'};

export type Answer=1|2;
export const afterwards=(id:StarId,answer:Answer)=>home[id][answer-1];

// Hands and eyes have their own timing. Mio only touches her hair when
// caught napping. Shiori's second note gives her away a beat too late.
function reply(id:StarId,n:Answer):Business{
  const a=n===1;
  const cue:Business={lead:id};
  switch(id){
    case 'sunny':return {...cue,gesture:a?'Greet':'Knock',delay:a?.43:.05,smile:.87};
    case 'eve':return {...cue,gesture:'Offer',delay:a?.69:.3,smile:.42};
    case 'verna':return {...cue,gesture:a?'Offer':'',delay:.12,smile:a?.26:.45};
    case 'peach':return {...cue,gesture:a?'Offer':'Greet',delay:a?.09:.46,smile:.84};
    case 'aster':return {...cue,gesture:a?'Offer':'Knock',delay:a?.76:.28,smile:a?.05:0};
    case 'shiori':return {...cue,gesture:a?'Offer':'Greet',delay:a?.1:.73,smile:a?.33:.19,
      beat:a?undefined:'blush',subdued:a};
    case 'mio':return {...cue,gesture:a?'Greet':'Offer',beat:a?'curl':undefined,delay:.32,smile:a?.56:.51};
    case 'milu':return {...cue,gesture:'Greet',beat:a?'blush':'glow',delay:a?.23:.98,smile:a?.68:.47};
    case 'serenna':return {...cue,gesture:a?'':'Offer',beat:a?'fly':undefined,delay:.52,smile:a?.05:.21,subdued:a};
  }
}

// This is the same rig as the portrait. Release the scene observers at
// every hand-off so that one rig never gets two look-at passes per frame.
export class Neighbour{
  private ui:Interface;
  private id:StarId;
  private actor:Actor;
  private shade:Mesh;
  private time=0;
  private still:boolean;
  private unbind:()=>void;
  private speaking=0;
  private yaw:number;
  private root:Ground;
  constructor(ui:Interface,id:StarId,actor:Actor,root:Ground,still:boolean){
    this.ui=ui;this.id=id;this.actor=actor;this.still=still;
    this.root={...root,y:root.y+.012};this.yaw=root.yaw;
    const v=ui.view,scene=v.scene;
    this.shade=v.shadow('等你 · '+id,characters[id].scale*1.13);
    this.shade.position.set(root.x,root.y+.061,-root.z);
    const before=scene.onAfterAnimationsObservable.add(()=>actor.look());
    const after=scene.onAfterRenderObservable.add(()=>actor.restore());
    this.unbind=()=>{
      scene.onAfterAnimationsObservable.remove(before);scene.onAfterRenderObservable.remove(after);
    };
    this.turn(0);
  }
  frame(show:boolean){
    this.actor.root.setEnabled(show);
    this.shade.setEnabled(show);
  }
  get lip(){return this.actor.lip;}
  wave(){
    const {id,actor,time,still}=this;
    const gentle=id==='serenna'||id==='verna'||id==='eve'||id==='aster';
    const outing:Business={lead:id,gesture:gentle?'Offer':'Greet',smile:gentle?.12:.48,delay:.06};
    actor.direct({who:characters[id].name,text:'',chapter:0,index:1,choosing:false,solo:true,outing},false,time,still);
  }
  turn(n:0|Answer){
    const {id,actor,time,still}=this;
    this.speaking=n;
    const text=n?afterwards(id,n).text:'';
    const outing:Business=n?reply(id,n):{lead:id,gesture:'',smile:id==='aster'?0:.18};
    actor.direct({who:characters[id].name,text,chapter:0,index:1,choosing:false,solo:true,outing},!!n,time,still);
  }
  step(dt:number,n:Answer|0,look?:{x:number;z:number}){
    const {ui:{voices},actor,id,root,yaw,still}=this;
    if(this.speaking!==n)this.turn(n);
    this.time+=dt;
    const wanted=look&&!still?Math.atan2(look.x-root.x,root.z-look.z):yaw;
    // Follow across the back of the stage without flipping at ±π.
    const delta=wanted-root.yaw;
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*4.6));
    root.yaw+=Math.max(-dt*2.7,Math.min(dt*2.7,turn));
    actor.play(this.time,dt,{x:0,eye:frame[id][0],scale:characters[id].scale,lead:true,
      speaking:!!n,facing:.32,incline:0,solo:true,still,ground:root},voices.mouth(id),voices.mouth(id,'curve'));
  }
  leave(){
    this.unbind();this.shade.dispose();this.actor.hide();
  }
}
