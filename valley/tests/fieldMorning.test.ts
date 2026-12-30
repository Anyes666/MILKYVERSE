import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {DoorSet} from '../src/morning/door.ts';
import {CoachSet} from '../src/morning/coach.ts';
import {Morning} from '../src/morning/tale.ts';
import {neutralSampler} from '../src/textureFallback.ts';

function location(){
  const engine=new NullEngine(),scene=new Scene(engine);
  scene.useRightHandedSystem=true;
  const tree=new Mesh('原来的树',scene),root=new TransformNode('营地',scene);
  root.position.set(32,4.5,15.5);
  neutralSampler(scene);
  const count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length];
  const baseline=count();
  const attached=()=>{
    assert.ok(root.getChildMeshes().length>=10);
    assert.equal(scene.meshes.length,root.getChildMeshes().length+1);
    assert.equal(tree.parent,null);
  };
  const clean=()=>{
    assert.deepEqual(count(),baseline);
    assert.equal(scene.meshes[0],tree);
    assert.ok(!scene.isDisposed&&!tree.isDisposed());
  };
  return {engine,scene,root,attached,clean};
}

test('两次到门口，木板和厨房跟随地点，收起时不碰主世界',()=>{
  const {engine,scene,root,attached,clean}=location();
  try{
    for(const early of [true,false,true]){
      const door=new DoorSet(scene,early,true,root);
      const g=new Morning(early?'well':'key',1);
      attached();
      const leaf=scene.getMeshByName('厨房的旧蓝门')!;
      assert.equal(leaf.parent,root);
      assert.equal(scene.getMeshByName('四把旧钥匙')!.parent,leaf);
      if(early){
        const plank=scene.getMeshByName('木路 · 1')!;
        assert.ok(Vector3.Distance(plank.computeWorldMatrix(true).getTranslation(),
          root.position.add(new Vector3(0,.002,.34)))<.00001);
        g.door.bridge=0;door.update(g.door);
        assert.ok(plank.rotation.x>1);
      }else{
        const pot=scene.getMeshByName('清晨的厨房')!;
        assert.ok(!pot.isEnabled());
        g.door.open=1;door.update(g.door);
        assert.ok(pot.isEnabled()&&leaf.rotation.y>1.8);
      }
      door.dispose();clean();
    }
  }finally{engine.dispose();}
});

test('车窗保留山谷远景，换座及三种票根不残留网格或贴图',()=>{
  const {engine,scene,root,attached,clean}=location();
  // Only the painted atlas needs a DOM. Geometry, transforms and disposal
  // here are the production Babylon implementation under NullEngine.
  const pen=new Proxy({},{get:()=>()=>{}});
  engine.createCanvas=()=>({getContext:()=>pen} as unknown as HTMLCanvasElement);
  const path=Object.getOwnPropertyDescriptor(globalThis,'Path2D');
  Object.defineProperty(globalThis,'Path2D',{configurable:true,value:class{}});
  root.position.set(133.75,6.7,97);root.rotation.y=Math.PI/2;root.scaling.setAll(.82);
  try{
    for(const seat of [0,1,2] as const){
      const car=new CoachSet(scene,true,seat,root),g=new Morning('train',1);
      attached();
      assert.equal(scene.getMeshByName('头班车 · 云上远山'),null);
      assert.equal(!!scene.getMeshByName('头班车 · 小晚画的灯线图'),seat===1);
      assert.equal(!!scene.getMeshByName('头班车 · 打盹的小满'),seat===2);
      for(const n of [1,2,3] as const){
        g.train.distance=g.train.stamp=n;car.update(g.train);
        const subject=scene.getMeshByName('头班车 · '+['','白鹅','最矮的小被子','炊烟人家'][n])!;
        assert.ok(subject.isEnabled());
        const center=subject.computeWorldMatrix(true).getTranslation();
        assert.ok(Math.abs(center.z-root.position.z)<.001&&center.x<root.position.x-4*root.scaling.x);
      }
      car.dispose();clean();
    }
  }finally{
    if(path)Object.defineProperty(globalThis,'Path2D',path);
    else Reflect.deleteProperty(globalThis,'Path2D');
    engine.dispose();
  }
});
