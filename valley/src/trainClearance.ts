import {Quaternion} from '@babylonjs/core/Maths/math.vector';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {clamp} from './world.ts';

function pitch(node:TransformNode){
  const q=node.rotationQuaternion!;
  return 2*Math.asin(clamp(q.w<0?-q.x:q.x,-1,1));
}

// Verna's two tails share the seam at the belt. The authored run keeps
// them clear of the shin (art/starfall/verna.py). The support leg may now
// stay far behind that clip, so use the solved thigh and calf pitches.
export class TrainClearance {
  private panels:{thigh:TransformNode;shin:TransformNode;sweep:number;
    joints:{node:TransformNode;saved:Quaternion;share:number}[]}[]=[];
  private turn=Quaternion.Identity();
  private applied=false;
  constructor(nodes:Map<string,TransformNode>){
    for(const side of ['.L','.R']){
      const thigh=nodes.get('Thigh'+side),shin=nodes.get('Shin'+side);
      const belt=nodes.get('Skirt1'+side),fold=nodes.get('Skirt2'+side);
      if(!thigh||!shin||!belt||!fold)continue;
      this.panels.push({thigh,shin,sweep:0,joints:[
        {node:belt,saved:Quaternion.Identity(),share:.59},
        {node:fold,saved:Quaternion.Identity(),share:.41}
      ]});
    }
  }
  apply(weight:number){
    if(!weight||this.applied)return;
    this.applied=true;
    let shared=0;
    for(const panel of this.panels){
      const thigh=pitch(panel.thigh),calf=thigh+pitch(panel.shin);
      panel.sweep=clamp(Math.max(1.42*thigh,.85*(calf-.157)),0,1.18);
      shared=Math.max(shared,.52*panel.sweep);
    }
    // Only open the two waist hinges. Preserve any larger authored lift,
    // the free tips' inertia and the terrain correction below the knee.
    for(const panel of this.panels)for(const {node,saved,share} of panel.joints){
      const q=node.rotationQuaternion!;
      saved.copyFrom(q);
      const extra=Math.max(0,Math.max(shared,panel.sweep)*share-pitch(node));
      Quaternion.RotationYawPitchRollToRef(0,extra*weight,0,this.turn);
      saved.multiplyToRef(this.turn,q);
    }
  }
  restore(){
    if(!this.applied)return;
    for(const panel of this.panels)for(const {node,saved} of panel.joints)node.rotationQuaternion!.copyFrom(saved);
    this.applied=false;
  }
}
