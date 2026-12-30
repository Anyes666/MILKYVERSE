import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import type {StarId} from '../characters.ts';
import {duration,inflection,followThrough,type Accent} from './cadence.ts';

// 0..1 follows decoded audio, 'waiting' holds the silent lead-in while the
// file loads. If muted we can still show the performance with a local clock.
export type Reading=()=>number|'waiting'|undefined;
export class ReadingClock{
  id:StarId;
  private read:Reading;
  seconds=0;
  constructor(id:StarId,read:Reading){
    this.id=id;this.read=read;
  }
  step(dt:number){
    const head=this.read();
    const length=duration[this.id];
    if(typeof head==='number')this.seconds=Math.min(1,Math.max(0,head))*length;
    else if(head!=='waiting')this.seconds+=Math.max(0,Math.min(.15,dt));
    return this.seconds<length;
  }
  get near(){return this.seconds>duration[this.id]*.505;}
  get action(){
    if(this.seconds<2.55)return {name:'Welcome',phase:this.seconds/2.55};
    return followThrough(this.id,this.seconds);
  }
}

function joint(asset:AssetContainer,name:string){
  const target=asset.transformNodes.find(n=>n.name===name);
  const rest=new Quaternion(),move=new Quaternion();
  let changed=false;
  return {
    turn(yaw:number,pitch:number,roll:number){
      const q=target?.rotationQuaternion;
      if(!q)return;
      rest.copyFrom(q);changed=true;
      Quaternion.RotationYawPitchRollToRef(yaw,pitch,roll,move);
      move.multiplyToRef(q,q);
    },
    reset(){
      if(changed)target!.rotationQuaternion!.copyFrom(rest);
      changed=false;
    }
  };
}

/** Add accents over the GLB clip for one draw only. In particular, a paused
 * welcome cannot accumulate rotations between frames or on a replay. */
export class WelcomeRig{
  private head:ReturnType<typeof joint>;
  private hands:ReturnType<typeof joint>[];
  private face:ShaderMaterial;
  accent?:Accent;
  constructor(asset:AssetContainer,id:StarId,face:ShaderMaterial){
    this.face=face;
    this.head=joint(asset,'Head');
    this.hands=id==='peach'?['Forearm.L','Forearm.R','Hand.L','Hand.R'].map(name=>joint(asset,name)):[];
  }
  cue(reading?:ReadingClock){
    if(!reading&&!this.accent)return;
    const a=this.accent=reading?inflection(reading.id,reading.seconds):undefined;
    this.face.setFloat('lookX',a?.x??0).setFloat('lookY',a?.y??0)
      .setFloat('flush',a?.blush??0).setFloat('lampLight',a?.warmth??0)
      .setFloat('lid',a?.lid?a.lid:-1).setFloat('smile',a?.smile?a.smile:-1);
  }
  apply(){
    const a=this.accent;
    if(!a)return;
    this.head.turn(a.yaw,a.pitch,a.roll);
    if(this.hands.length&&a.measure>0){
      const span=.085*a.measure+.102*a.lift;
      this.hands[0].turn(span,-.071*a.lift,0);
      this.hands[1].turn(-span,.071*a.lift,0);
      this.hands[2].turn(-span*.6,-.12*a.measure,-.148*a.lift);
      this.hands[3].turn(span*.6,-.12*a.measure,.148*a.lift);
    }
  }
  restore(){
    if(!this.accent)return;
    this.head.reset();
    for(const hand of this.hands)hand.reset();
  }
}
