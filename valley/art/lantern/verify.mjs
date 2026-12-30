/** Babylon smoke test. Uses game GLBs and the repository's own runtime modules. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import '@babylonjs/core/Animations/animatable.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import '@babylonjs/loaders/glTF/index.js';

const engine=new NullEngine();
const scene=new Scene(engine);
scene.useRightHandedSystem=true;
const stage=process.env.LANTERN_STAGE;
const audit=JSON.parse(await readFile(stage?resolve(stage,'audit.json'):new URL('./audit.json',import.meta.url),'utf8'));
for(const id of Object.keys(audit.results)){
  const name='party-'+id+'.glb';
  const bytes=await readFile(stage?resolve(stage,name):new URL('../../../game/assets/'+name,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),audit.results[id].glb);
  const asset=await LoadAssetContainerAsync(new Uint8Array(bytes),scene,{pluginExtension:'.glb'});
  asset.addAllToScene();
  const head=asset.transformNodes.find(n=>n.name==='Head');
  const wrist=asset.transformNodes.find(n=>n.name==='Hand.R');
  assert(head && wrist && asset.transformNodes.some(n=>n.name==='Chest'));
  assert.equal(asset.skeletons[0].bones.length,audit.results[id].bones);
  assert.equal(asset.animationGroups.length,19);
  const skin=asset.meshes.filter(m=>m.skeleton);
  assert.equal(skin.length,4);
  assert.equal(skin.reduce((n,s)=>n+s.getTotalIndices(),0),3*audit.results[id].triangles);
  assert(skin.every(m=>m.isVerticesDataPresent('color')&&m.material));
  const cloth=skin.find(m=>m.material.name==='Brushed nap');
  assert(cloth?.isVerticesDataPresent('uv'));
  assert.equal(cloth.material.albedoTexture.uScale,12);
  for(const group of asset.animationGroups)group.stop();
  for(const group of asset.animationGroups){
    assert(Math.abs((group.to-group.from)/group.targetedAnimations[0].animation.framePerSecond-audit.seconds[group.name])<1e-5);
    group.start(false,1);
    group.pause();
    for(const t of [0,.36,.72,1]){
      group.goToFrame(group.from+(group.to-group.from)*t);
      for(const node of asset.transformNodes){
        const mat=node.computeWorldMatrix(true);
        assert(mat.asArray().every(Number.isFinite));
      }
    }
    group.stop();
  }
  console.log(id,asset.animationGroups.length,'groups',skin.length,'skinned meshes',asset.skeletons[0].bones.length,'bones');
  asset.dispose();
}
scene.dispose();engine.dispose();
