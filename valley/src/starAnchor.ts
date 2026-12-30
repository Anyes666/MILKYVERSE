import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {StarId} from './characters.ts';
import type {StarAnchors} from './starFx.ts';

// Offsets are measured from the GLB joints in unscaled model metres. Compute
// after sampling the pose, so the same keyframe drives both mesh and light.
const handle=new Vector3(-.003,-.041,.013);
const mounts={
  milu:['Lantern',new Vector3(0,-.117,.003)],
  mio:['Umbrella',new Vector3(.0007,-.649,.003)],
  serenna:['Robin',Vector3.Zero()]
} as const;
export function bindStarAnchors(asset:AssetContainer,id:StarId){
  const joint=(name:string)=>asset.transformNodes.find(n=>n.name===name)!;
  const right=joint('Hand.R'),left=joint('Hand.L'),head=joint('Head');
  const mount=id==='milu'||id==='mio'||id==='serenna'?mounts[id]:undefined;
  const prop=mount&&joint(mount[0]);
  const out:StarAnchors={id,handR:Vector3.Zero(),handL:Vector3.Zero(),head:Vector3.Zero(),gripR:Vector3.Zero(),
    prop:prop?Vector3.Zero():undefined};
  return (age?:number)=>{
    const hand=right.computeWorldMatrix(true);
    hand.getTranslationToRef(out.handR!);
    Vector3.TransformCoordinatesToRef(handle,hand,out.gripR!);
    left.computeWorldMatrix(true).getTranslationToRef(out.handL!);
    head.computeWorldMatrix(true).getTranslationToRef(out.head!);
    if(prop)Vector3.TransformCoordinatesToRef(mount![1],prop.computeWorldMatrix(true),out.prop!);
    out.poseAge=age;
    return out;
  };
}
