import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {clamp} from './world.ts';

// Preserve each dancer's roll and neck movement. Rotate only part of the
// remaining angle to the photographer, never beyond the rig's comfortable arc.
const unit=Quaternion.Identity(),forward=new Vector3(0,0,1),open=Vector3.One();
export class GroupPortrait {
  private head:TransformNode;
  private eyes:{node:TransformNode,saved:Vector3}[];
  private rest=Vector3.Zero();
  private center=Vector3.Zero();
  private gaze=Vector3.Zero();
  private ray=Vector3.Zero();
  private saved=Quaternion.Identity();
  private parent=Quaternion.Identity();
  private world=Quaternion.Identity();
  private delta=Quaternion.Identity();
  private applied=false;
  constructor(asset:AssetContainer){
    this.head=asset.transformNodes.find(n=>n.name==='Head')!;
    const bind=asset.skeletons[0].bones.find(b=>b.name==='Head')!.getAbsoluteInverseBindMatrix();
    Vector3.TransformNormalToRef(forward,bind,this.rest);
    this.eyes=asset.transformNodes.filter(n=>n.name.startsWith('Blink.')).map(node=>({node,saved:Vector3.One()}));
  }
  face(eye:Vector3,mix:number){
    const {head,world,parent,center,ray,delta,gaze}=this;
    if(!head.rotationQuaternion||!head.parent||!mix)return;
    this.saved.copyFrom(head.rotationQuaternion);
    const matrix=head.computeWorldMatrix(true);
    matrix.decompose(undefined,world,center);
    Vector3.TransformNormalToRef(this.rest,matrix,gaze);
    eye.subtractToRef(center,ray);
    Quaternion.FromUnitVectorsToRef(gaze.normalize(),ray.normalize(),delta);
    const angle=2*Math.acos(clamp(delta.w,-1,1));
    Quaternion.SlerpToRef(unit,delta,mix*Math.min(.81,.406/Math.max(.01,angle)),delta);
    (head.parent as TransformNode).getWorldMatrix().decompose(undefined,parent);
    delta.multiplyToRef(world,world);
    parent.conjugateInPlace().multiplyToRef(world,head.rotationQuaternion);
    head.rotationQuaternion.normalize();
    for(const {node,saved} of this.eyes){
      saved.copyFrom(node.scaling);
      Vector3.LerpToRef(saved,open,mix,node.scaling);
    }
    this.applied=true;
  }
  restore(){
    if(!this.applied)return;
    this.head.rotationQuaternion!.copyFrom(this.saved);
    for(const {node,saved} of this.eyes)node.scaling.copyFrom(saved);
    this.applied=false;
  }
}
