import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Vector3,Quaternion,Matrix} from '@babylonjs/core/Maths/math.vector';
import {ease} from './stageDirections.ts';

const align=(from:Vector3,to:Vector3)=>
  Quaternion.FromUnitVectorsToRef(from.normalizeToNew(),to.normalizeToNew(),Quaternion.Identity());

/** A two-bone contact, evaluated only in the release shot. Milu keeps both hands
 * on the little handle. The empty glove moves underneath them. Store only the three local rotations we borrow. */
export class Palms {
  private arm:TransformNode[];
  private original=[Quaternion.Identity(),Quaternion.Identity(),Quaternion.Identity()];
  private used=false;
  constructor(asset:AssetContainer){
    this.arm=['UpperArm.R','Forearm.R','Hand.R'].map(name=>asset.transformNodes.find(j=>j.name===name)!);
  }
  reach(t:number){
    const [upper,fore,hand]=this.arm;
    if(!upper?.rotationQuaternion||!fore?.rotationQuaternion||!hand?.rotationQuaternion)return;
    // First bring the glove forward. The small hand hovers, then descends.
    const gain=ease((t-1.84)/1.61);
    if(gain<=0)return;
    const target=new Vector3(-.026,.379,.19);
    const space=Matrix.Invert(upper.parent!.computeWorldMatrix(true));
    const end=Vector3.TransformCoordinates(target,space).subtractInPlace(upper.position);
    const a=fore.position.length(),b=hand.position.length();
    const length=Math.min(a+b-.00065,Math.max(Math.abs(a-b)+.00065,end.length()));
    const axis=end.normalizeToNew();
    const down=Vector3.TransformNormal(new Vector3(-.22,-1,.52),space).normalize();
    const plane=down.subtract(axis.scale(Vector3.Dot(axis,down))).normalize();
    const x=(a*a-b*b+length*length)/(2*length);
    const elbow=axis.scale(x).add(plane.scale(Math.sqrt(Math.max(0,a*a-x*x))));
    const q=align(fore.position,elbow);
    const r=align(hand.position,axis.scale(length).subtract(elbow));
    const turn=Quaternion.RotationYawPitchRoll(-.2,.18,.047);
    const pose=[q,q.conjugate().multiply(r),r.conjugate().multiply(turn)];
    this.arm.forEach((bone,i)=>{
      const local=bone.rotationQuaternion!;
      this.original[i].copyFrom(local);
      Quaternion.SlerpToRef(local,pose[i],gain,local);
    });
    this.used=true;
  }
  restore(){
    if(this.used)this.arm.forEach((bone,i)=>bone.rotationQuaternion!.copyFrom(this.original[i]));
    this.used=false;
  }
}
