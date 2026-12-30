import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {Scene} from '@babylonjs/core/scene';
import {isStar,type CharacterId} from './characters.ts';
import {blendRound} from './visemes.ts';
import {dressStar} from './starSilk.ts';
import {familyFace,mouthShapes} from './voyage/dialogueFace.ts';

export type VoicePose=ReturnType<typeof voicePose>;

// One binding per loaded portrait, including actors away from the lead slot.
// A live voice only owns the mouth. Leave blinks, poses and silent frames to
// the artist's clip. The theatre uses the same lips plus acting and eyelines.
export function voicePose(asset:AssetContainer,id:CharacterId,scene:Scene,onStage=false){
  if(isStar(id)){
    const face=dressStar(asset,id,onStage);
    return {path:'portrait' as const,face,set:(amount:number,curve=0)=>{
        face.setFloat('talk',amount).setFloat('lipCurve',curve);
      },
      read:()=>face['_floats'].talk,width:()=>face['_floats'].lipCurve};
  }
  const {open,round,morphs}=mouthShapes(asset);
  if(open&&round){
    let amount=0,curve=0,applied=false,smile=0,oo=0,pose=0;
    const before=scene.onAfterAnimationsObservable.add(()=>{
      pose=0;
      if(amount>0){
        smile=open.influence;oo=round.influence;
        const o=blendRound(curve);
        open.influence=amount*(.92-o);round.influence=amount*o;
        pose=(open.influence+round.influence)/.92;applied=true;
      }
      // Flush dirty influences before binding the first WebGL 1 submesh.
      for(const m of morphs)void m.influences;
    });
    const after=scene.onAfterRenderObservable.add(()=>{
      if(applied){open.influence=smile;round.influence=oo;applied=false;}
    });
    asset.rootNodes[0]?.onDisposeObservable.addOnce(()=>{
      scene.onAfterAnimationsObservable.remove(before);
      scene.onAfterRenderObservable.remove(after);
    });
    return {path:'shape' as const,set:(a:number,c=0)=>{amount=a;curve=c;},read:()=>pose,width:()=>curve};
  }
  const faces=familyFace(asset,id,false);
  return {path:'jaw' as const,set:(amount:number,curve=0)=>{for(const face of faces){face.talk=amount;face.curve=curve;}},
    read:()=>faces[0]?.talk??0,width:()=>faces[0]?.curve??0};
}
