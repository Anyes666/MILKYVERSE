import type {AssetContainer,InstantiatedEntries} from '@babylonjs/core/assetContainer';
import type {MorphTargetManager} from '@babylonjs/core/Morph/morphTargetManager';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';

export type EchoActor=Pick<InstantiatedEntries,'rootNodes'|'animationGroups'|'dispose'>;

export function copyEcho(source:AssetContainer):EchoActor{
  // Babylon discovers top-level nodes through parentless roots. Assets in
  // the valley are normally attached to the player, even between plays.
  const parents=source.rootNodes.map(n=>n.parent);
  let actor:InstantiatedEntries;
  try{
    for(const n of source.rootNodes)n.parent=null;
    actor=source.instantiateModelsToScene(name=>'影/'+name,false,{doNotInstantiate:true});
  }finally{
    source.rootNodes.forEach((n,i)=>{n.parent=parents[i];});
  }

  // InstantiatedEntries.dispose releases nodes, groups and skeletons. A
  // morph manager is separately registered with the scene, holding all
  // positions, normals and its target texture even after the mesh is gone.
  const shared=new Set(source.meshes.map(m=>m.morphTargetManager));
  const own=new Set<MorphTargetManager>();
  const track=(mesh:AbstractMesh)=>{
    const m=mesh.morphTargetManager;
    if(m&&!shared.has(m))own.add(m);
  };
  for(const node of actor.rootNodes){
    if('morphTargetManager' in node)track(node as AbstractMesh);
    node.getChildMeshes().forEach(track);
  }
  return {rootNodes:actor.rootNodes,animationGroups:actor.animationGroups,dispose(){
    actor.dispose();
    own.forEach(m=>m.dispose());
    own.clear();
  }};
}
