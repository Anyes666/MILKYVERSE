import assert from 'node:assert/strict';
import test from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3,Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {Viewport} from '@babylonjs/core/Maths/math.viewport.js';
import {Scene} from '@babylonjs/core/scene.js';
import type {Canvas,Stage} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {themeFor} from '../../src/voyage/themes.ts';
import {mode as watch} from '../../src/voyage/watch/index.ts';
import {mode as toll} from '../../src/voyage/toll/index.ts';
import {lane} from '../../src/voyage/watch/route.ts';
import {forwardReach} from '../../src/voyage/watch/pursuit.ts';
import {spanX,spanZ} from '../../src/voyage/toll/score.ts';

const ctx=new Proxy({} as CanvasRenderingContext2D,{get:()=>()=>({width:42,addColorStop(){}})});
function fixture(chapter:number,w:number,h:number,field?:boolean){
  const engine=new NullEngine({renderWidth:w,renderHeight:h,textureSize:256,deterministicLockstep:false,lockstepMaxSteps:4});
  const scene=new Scene(engine);scene.useRightHandedSystem=true;
  const camera=new FreeCamera('测试镜头',new Vector3(0,5,12),scene);
  const stage:Stage={field,camera,scene,low:h<480,theme:themeFor(chapter)};
  const canvas:Canvas={w,h,top:h<480?62:84,bottom:h<480?40:56,touch:w<900,ctx};
  const transform=scene.getTransformMatrix().clone();
  function visible(x:number,z:number){
    const p=Vector3.Project(new Vector3(x,0,-z),Matrix.IdentityReadOnly,camera.getTransformationMatrix(),new Viewport(0,0,w,h));
    assert.ok(p.x>0&&p.x<w&&p.y>canvas.top&&p.y<h,`${w}×${h} (${x},${z}) → (${p.x},${p.y})`);
  }
  function inspect(){
    assert.equal(scene.cameras.length,1);
    assert.ok(scene.getTransformMatrix().equals(transform));
    for(const mesh of scene.meshes){
      const {minimum,maximum}=mesh.getBoundingInfo().boundingBox;
      if(field)assert.ok(minimum.x>-15&&maximum.x<15,mesh.name);
      assert.ok(!mesh.isPickable,mesh.name);
    }
  }
  return {stage,canvas,visible,inspect,finish(){scene.dispose();engine.dispose();}};
}
test('现场守灯、叩门 · 各章露出谷地，移动边缘在镜头内，绘制不改规则和全局视图',()=>{
  const screens=[[1360,760],[844,390],[866,308],[390,844]];
  for(let i=1;i<=12;i++){
    for(const route of ['watch','toll'] as const){
      const [w,h]=screens[(i-1)%screens.length];
      const {stage,canvas,visible,inspect,finish}=fixture(i,w,h,true);
      try{
        const leg=makeLeg(i*4,route);
        if(route==='watch'){
          const a=watch.create(leg),before=a.probe();
          watch.paint(a,stage).draw(0,canvas);
          assert.deepEqual(a.probe(),before);
          const path=stage.scene.getMeshByName('守灯 · 路上金线');
          assert.ok(path?.material?.needAlphaBlending());
          for(const x of [-lane,lane])for(const z of [-2.65,forwardReach])visible(x,z);
        }else{
          const a=toll.create(leg),before=a.probe();
          toll.paint(a,stage).draw(0,canvas);
          assert.deepEqual(a.probe(),before);
          assert.ok(!stage.scene.getMeshByName('夜渡 · 候灯长桥'));
          const skin=stage.scene.getMeshByName('叩门 · 透光鼓面');
          assert.ok(skin?.material?.needAlphaBlending());
          for(let j=0;j<24;j++)visible(spanX*Math.cos(j*Math.PI/12),spanZ*Math.sin(j*Math.PI/12));
        }
        inspect();
      }finally{finish();}
    }
  }
});
test('原有夜渡 · 未设置现场模式时仍保留亲水台和候灯长桥',()=>{
  const {stage,finish}=fixture(1,1360,760);
  try{
    watch.paint(watch.create(makeLeg(4,'watch')),stage);
    toll.paint(toll.create(makeLeg(4,'toll')),stage);
    assert.ok(stage.scene.meshes.some(m=>m.name.endsWith('亲水台')));
    assert.ok(stage.scene.getMeshByName('夜渡 · 候灯长桥'));
    assert.ok(!stage.scene.getMeshByName('守灯 · 路上金线'));
  }finally{finish();}
});
