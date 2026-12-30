import type {Scene} from '@babylonjs/core/scene';

// The valley sets actor, effect and scenery groups before camera evaluation.
// Keep the original order and let Babylon handle visibility, layers and LOD.
export function useEnabledMeshCandidates(scene:Scene){
  const source=scene.getActiveMeshCandidates;
  const candidates={data:[] as Scene['meshes'],length:0};
  scene.getActiveMeshCandidates=()=>{
    const {data,length}=source.call(scene);
    let count=0;
    for(let i=0;i<length;i++){
      const mesh=data[i];
      if(mesh.isEnabled())candidates.data[count++]=mesh;
    }
    candidates.length=candidates.data.length=count;
    return candidates;
  };
}
