import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {PaperFish} from '../src/knot/fish.ts';
import type {ValleyView} from '../src/render.ts';

test('袖结 · 纸鱼转向、命中收放和反复进场，尾鳍不穿水镜',t=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  t.after(()=>engine.dispose());
  scene.useRightHandedSystem=true;
  const fish=new PaperFish({scene} as ValleyView),body=scene.getMeshByName('纸鱼 · 镂金锦鳞')!;
  const meshes=scene.meshes.slice(),feet={x:7,y:2,z:-4};
  assert.ok(meshes.every(m=>!m.isEnabled()&&!m.isPickable));
  assert.ok(meshes.reduce((n,m)=>n+m.subMeshes.length,0)<=15);
  assert.ok(meshes.reduce((n,m)=>n+m.getTotalIndices(),0)<=60000);
  const phases=['strike','cover','free','won'] as const,point=new Vector3();
  for(const [i,phase] of phases.entries()){
    const yaw=i*Math.PI/2;
    for(let j=0;j<=11;j++){
      fish.update(feet,yaw,i*1.27+j/60,Math.max(0,1-j/10.8),phase);
      const dir=Vector3.TransformNormal(new Vector3(0,0,1),body.computeWorldMatrix(true));
      const angle=Math.atan2(dir.x,-dir.z)-yaw;
      assert.ok(Math.cos(angle)>.985);
      assert.equal(body.position.x,feet.x);assert.equal(body.position.z,-feet.z);
      for(const mesh of meshes){
        assert.ok(mesh.isEnabled());
        const pos=mesh.getVerticesData('position')!,world=mesh.computeWorldMatrix(true);
        for(let k=0;k<pos.length;k+=3){
          Vector3.TransformCoordinatesFromFloatsToRef(pos[k],pos[k+1],pos[k+2],world,point);
          assert.ok(point.y>feet.y+.054);
        }
      }
    }
    fish.hide();
    assert.ok(meshes.every(m=>!m.isEnabled()));
    assert.equal(scene.meshes.length,meshes.length);
  }
});
