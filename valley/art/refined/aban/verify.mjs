/** Verify bind transforms, exact animation payloads and the live Babylon wrist fitting path. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import '@babylonjs/core/Animations/animatable.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import '@babylonjs/loaders/glTF/index.js';
registerHooks({resolve(spec,context,next) {
  return next(spec.startsWith('@babylonjs/core/')&&!spec.endsWith('.js')?spec+'.js':spec,context);
}});
const {fitLens}=await import('../../../src/acting.ts');
async function load(file) {
  const bytes=await readFile(new URL(file,import.meta.url));
  const length=bytes.readUInt32LE(12);
  const json=JSON.parse(bytes.subarray(20,20+length).toString('utf8'));
  function accessor(i) {
    const attr=json.accessors[i],view=json.bufferViews[attr.bufferView];
    let start=28+length+(view.byteOffset||0);
    return bytes.subarray(start,start+view.byteLength);
  }
  return {bytes,json,accessor};
}
const original=await load('../base/party-aban.glb');
const game=await load('../../../../game/assets/party-aban.glb');
const bones=game.json.skins[0].joints;
assert.deepEqual(bones,original.json.skins[0].joints);
assert.deepEqual(original.accessor(original.json.skins[0].inverseBindMatrices),game.accessor(game.json.skins[0].inverseBindMatrices));
for(const i of bones){
  for(const k of ['name','translation','rotation','scale'])assert.deepEqual(original.json.nodes[i][k],game.json.nodes[i][k]);
}
assert.equal(game.json.animations.length,original.json.animations.length);
let channels=0;
for(const [i,anim] of game.json.animations.entries()) {
  const prev=original.json.animations[i];
  assert.equal(anim.name,prev.name);
  assert.deepEqual(anim.channels,prev.channels);
  for(const [j,s] of anim.samplers.entries()){
    assert.equal(s.interpolation,prev.samplers[j].interpolation);
    for(const field of ['input','output'])assert.deepEqual(original.accessor(prev.samplers[j][field]),game.accessor(s[field]));
    channels++;
  }
}
const engine=new NullEngine();
const scene=new Scene(engine);
scene.useRightHandedSystem=true;
const model=await LoadAssetContainerAsync(new Uint8Array(game.bytes),scene,{pluginExtension:'.glb'});
model.addAllToScene();
fitLens(model);
const lens=['手镜握柄','黄铜镜圈','折光镜片','镜片高光'].map(name=>model.meshes.find(m=>m.name===name));
for(const m of lens){
  assert.equal(m.parent.name,'Hand.R');
  assert(Math.abs(m.position.z-.469977773)<1e-6);
  assert(Math.abs(m.rotationQuaternion.w-.97668714)<1e-6);
}
for(const m of model.meshes.filter(m=>m.getTotalVertices())){
  for(const kind of m.getVerticesDataKinds())assert(m.getVerticesData(kind).every(Number.isFinite),m.name+' '+kind);
  const idx=m.getIndices();
  assert(idx.every(j=>j>=0&&j<m.getTotalVertices()));
}
assert(model.meshes.find(m=>m.name==='GEO-body_arms_feet').material.albedoTexture);
assert.equal(model.skeletons[0].bones.length,23);
assert.equal(model.animationGroups.length,25);
for(const group of model.animationGroups)group.stop();
let poses=0;
for(const group of model.animationGroups){
  group.start(false,1);
  group.pause();
  for(const fraction of [0,.25,.5,.75,1]){
    group.goToFrame(group.from+(group.to-group.from)*fraction);
    for(const node of [...model.transformNodes,...model.meshes])assert(node.computeWorldMatrix(true).asArray().every(Number.isFinite));
    poses++;
  }
  group.stop();
}
const triangles=model.meshes.reduce((n,m)=>n+m.getTotalIndices()/3,0);
assert(triangles<85000&&game.bytes.length<9000000);
console.log({bones:bones.length,channels,poses,triangles,bytes:game.bytes.length});
model.dispose();scene.dispose();engine.dispose();

