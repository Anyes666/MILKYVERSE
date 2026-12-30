import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import {localAsset} from './assets.ts';
import {sceneryAsset,preparePaintColors} from './scenery.ts';
import {flowerGarden} from './flowerGarden.ts';
import {stoneGarden} from './stoneGarden.ts';
import {meadowCluster} from './meadowClusters.ts';

import {gather,type Cargo} from './landfall.ts';

import {filterBackdrop,type KitGraph} from './kitRoots.ts';
export {filterBackdrop};

export async function loadGarden(scene:Scene,count?:Cargo){
  const sources=await gather([
    LoadAssetContainerAsync(sceneryAsset,scene,{pluginOptions:{
      gltf:{onParsed:({json})=>filterBackdrop(json as KitGraph)}
    }}),
    ...['valley-homes.glb','valley-monuments.glb','valley-canopy.glb','valley-camp.glb','valley-highworks.glb','valley-siller.glb','valley-whale.glb','valley-skiff.glb','valley-milktree.glb','valley-breezewing.glb','valley-relics.glb']
        .map(file=>LoadAssetContainerAsync(localAsset(file),scene))
  ],count);
  const meshes=new Map<string,Mesh>();
  for(const lib of sources){
    lib.addAllToScene();
    for(const m of lib.meshes)if(m instanceof Mesh&&m.getTotalVertices()){
      if(!m.name.startsWith('TreeFar'))preparePaintColors(m);
      m.parent=null;m.setEnabled(false);
      const old=meshes.get(m.name);
      if(old)meshes.set('Wide/'+m.name,old);
      meshes.set(m.name,m);
    }
  }
  // These meshes already carry display colours, like the other procedural grass.
  for(const kind of [0,1,2] as const){
    const mesh=meadowCluster(scene,kind);
    meshes.set(mesh.name,mesh);
  }
  for(const mesh of [...stoneGarden(scene),...flowerGarden(scene)])meshes.set(mesh.name,mesh);
  if(!meshes.has('TreeMid0')||meshes.has('Spire1')||meshes.has('Wide/Tree0'))
    throw Error('山谷场景版本不匹配，请刷新本地资源。');
  return meshes;
}
