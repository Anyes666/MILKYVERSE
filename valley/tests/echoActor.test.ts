import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import '@babylonjs/core/Animations/animatable.js';
import '@babylonjs/loaders/glTF/index.js';
import {partyOrder,characterModel} from '../src/characters.ts';
import {copyEcho} from '../src/echoActor.ts';

for(const id of partyOrder)test('双影舞结束清理独立表情与骨架 · '+id,async t=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  t.after(()=>engine.dispose());
  scene.useRightHandedSystem=true;
  const bytes=await readFile(new URL('../../game/'+characterModel(id),import.meta.url));
  const model=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb',pluginOptions:{gltf:{skipMaterials:true}}});
  model.addAllToScene();
  const group=new TransformNode('player',scene);
  model.rootNodes.forEach(n=>n.parent=group);
  const counts=()=>[scene.meshes.length,scene.transformNodes.length,scene.animationGroups.length,scene.skeletons.length,scene.morphTargetManagers.length];
  const baseline=counts(),originals=new Set(scene.morphTargetManagers);
  const rounds=['egg','mouse'].includes(id)?18:3;
  let extra=0;
  for(let i=0;i<rounds;i++){
    const ghost=copyEcho(model);
    assert.ok(ghost.rootNodes.length&&ghost.animationGroups.length);
    assert.ok(model.rootNodes.every(n=>n.parent===group));
    extra=scene.morphTargetManagers.length-baseline[4];
    if(id==='egg'||id==='mouse')assert.ok(extra>0);
    const clip=ghost.animationGroups[0];
    clip.start(true).pause();
    clip.goToFrame((clip.from+clip.to)/2);
    ghost.dispose();ghost.dispose();
    assert.deepEqual(counts(),baseline);
    assert.deepEqual(new Set(scene.morphTargetManagers),originals);
    for(const m of originals)assert.ok(m.numTargets>0);
  }
  t.diagnostic(JSON.stringify({id,rounds,extra,baseline,end:counts()}));
});
