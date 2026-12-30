/** Verify runtime import, clip payloads, shape controls and moving anchors. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import '@babylonjs/core/Animations/animatable.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import '@babylonjs/loaders/glTF/index.js';
async function read(url){
  const bytes=await readFile(new URL(url,import.meta.url));
  assert.equal(bytes.readUint32LE(8),bytes.length);
  const end=20+bytes.readUint32LE(12);
  return {bytes,json:JSON.parse(bytes.subarray(20,end)),bin:bytes.subarray(end+8)};
}
const original=await read('../base/party-egg.glb');
const game=await read('../../../../game/assets/party-egg.glb');
assert.deepEqual(original.json.skins,game.json.skins);
const tracks=structuredClone(game.json.animations);
function floats(glb,i){
  const ac=glb.json.accessors[i];
  const view=glb.json.bufferViews[ac.bufferView];
  assert.equal(ac.componentType,5126);
  return Array.from({length:view.byteLength/4},(_,k)=>glb.bin.readFloatLE(view.byteOffset+4*k));
}
for(const name of ['ShellRoll','Evade']){
  const a=tracks.find(t=>t.name===name);
  const index=a.channels.find(c=>game.json.nodes[c.target.node].name==='Root'&&c.target.path==='translation').sampler;
  const s=a.samplers[index];
  const os=original.json.animations.find(t=>t.name===name).samplers[index];
  const times=floats(game,s.input),base=floats(original,os.input);
  const xyz=floats(game,s.output),old=floats(original,os.output);
  assert.equal(times.length,16*(base.length-1)+1);
  assert.equal(xyz.length,3*times.length);
  assert.deepEqual(times.filter((_,i)=>i%16===0),base);
  for(const [i,t] of times.entries()){
    const j=Math.min(Math.floor(i/16),base.length-2);
    const u=(t-base[j])/(base[j+1]-base[j]);
    assert(u>=0&&u<=1&&(!i||times[i-1]<t));
    for(const d of [0,2]){
      const pos=old[3*j+d]*(1-u)+old[3*j+3+d]*u;
      assert(Math.abs(pos-xyz[3*i+d])<1e-6);
    }
    assert(Number.isFinite(xyz[3*i+1]));
    if(!i||i===times.length-1||(name==='ShellRoll'&&i===12*16))assert.equal(xyz[3*i+1],old[3*i/16+1]);
  }
  s.input=os.input;s.output=os.output;
}
assert.deepEqual(original.json.animations,tracks);
assert.deepEqual(game.json.nodes.slice(0,9),original.json.nodes.slice(0,9));
assert(game.bin.subarray(0,original.bin.length).equals(original.bin));
for(let i=0;i<3;i++)assert.deepEqual(game.json.meshes[i].extras,original.json.meshes[i].extras);
const engine=new NullEngine(),scene=new Scene(engine);
scene.useRightHandedSystem=true;
const asset=await LoadAssetContainerAsync(new Uint8Array(game.bytes),scene,{pluginExtension:'.glb'});
asset.addAllToScene();
assert.equal(asset.animationGroups.length,20);
assert.equal(asset.skeletons[0].bones.length,6);
const skins=asset.meshes.filter(m=>m.skeleton);
assert.equal(skins.length,6);
const anchors=['Head','Belly','Gaze.L','Gaze.R'].map(name=>asset.transformNodes.find(n=>n.name===name));
assert(anchors.every(n=>n));
for(const group of asset.animationGroups)group.stop();
const peaks={};
for(const group of asset.animationGroups){
  const anim=original.json.animations.find(a=>a.name===group.name);
  assert(anim);
  const duration=Math.max(...anim.samplers.map(s=>original.json.accessors[s.input].max[0]));
  assert(Math.abs((group.to-group.from)/group.targetedAnimations[0].animation.framePerSecond-duration)<.0001);
  group.start(false,1);
  group.pause();
  for(let f=0;f<=Math.ceil(duration*24);f++){
    group.goToFrame(group.from+(group.to-group.from)*f/Math.ceil(duration*24));
    for(const a of anchors)assert(a.computeWorldMatrix(true).asArray().every(Number.isFinite));
    for(const m of skins){
      const manager=m.morphTargetManager;
      if(!manager)continue;
      for(let i=0;i<manager.numTargets;i++){
        const t=manager.getTarget(i);
        peaks[t.name]=Math.max(peaks[t.name]??0,t.influence);
      }
    }
  }
  group.stop();
}
assert.equal(Object.keys(peaks).length,6);
assert(Object.values(peaks).every(x=>x>.4));
console.log('20 clips, 6 bones, 6 skinned meshes, 4 animated anchors, facial peaks',peaks);
asset.dispose();scene.dispose();engine.dispose();

