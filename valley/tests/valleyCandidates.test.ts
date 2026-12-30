import assert from 'node:assert/strict';
import test from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import '@babylonjs/core/Meshes/instancedMesh.js';
import '@babylonjs/core/Materials/standardMaterial.js';
import {useEnabledMeshCandidates} from '../src/valleyCandidates.ts';

test('山谷逐次读取启用状态，保留父子关系、实例、顺序与相机判定',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    scene.useRightHandedSystem=true;
    const camera=new FreeCamera('镜头',new Vector3(0,0,6),scene);
    camera.setTarget(Vector3.Zero());camera.layerMask=1;
    const box=(name:string)=>CreateBox(name,{},scene);
    const group=new TransformNode('伙伴',scene),actor=box('成员'),hidden=box('隐身');
    actor.parent=group;hidden.isVisible=false;hidden.checkCollisions=true;
    const source=box('原件'),copy=source.createInstance('分身');
    source.setEnabled(false);
    const distant=box('远景'),forced=box('常驻'),layer=box('异层');
    distant.position.x=forced.position.x=600;forced.alwaysSelectAsActiveMesh=true;
    layer.layerMask=2;
    const collide=scene.getCollidingSubMeshCandidates,intersect=scene.getIntersectingSubMeshCandidates;
    useEnabledMeshCandidates(scene);
    function draw(){
      const {data,length}=scene.getActiveMeshCandidates();
      const names=scene.meshes.filter(m=>m.isEnabled()).map(m=>m.name);
      assert.deepEqual(data.slice(0,length).map(m=>m.name),names);
      scene.render();
      const active=scene.getActiveMeshes();
      return active.data.slice(0,active.length).map(m=>m.name);
    }
    assert.deepEqual(draw(),[actor.name,copy.name,forced.name]);
    group.setEnabled(false);group.position.x=1;hidden.position.x=2;
    assert.deepEqual(draw(),[copy.name,forced.name]);
    assert.equal(hidden.getBoundingInfo().boundingBox.centerWorld.x,2);
    group.setEnabled(true);copy.setEnabled(false);camera.layerMask=3;
    assert.deepEqual(draw(),[actor.name,forced.name,layer.name]);
    assert.equal(actor.getBoundingInfo().boundingBox.centerWorld.x,1);
    group.setEnabled(false);actor.parent=null;forced.dispose();
    const extra=box('新成员');
    assert.deepEqual(draw(),[actor.name,layer.name,extra.name]);
    assert.equal(scene.getCollidingSubMeshCandidates,collide);
    assert.equal(scene.getIntersectingSubMeshCandidates,intersect);
  }finally{scene.dispose();engine.dispose();}
});
