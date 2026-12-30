import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from '@babylonjs/core/scene.js';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Valley} from '../src/world.ts';
import {Adventure} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {layOut} from '../src/field/survey.ts';
import type {ValleyView} from '../src/render.ts';
import {planWards} from '../src/field/ward/plan.ts';
import {WardView} from '../src/field/ward/view.ts';
import {shadowMaterial} from '../src/light.ts';

test('各站各级网格合批、顶点有效、移出视距与释放',()=>{
  const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
  const journal=new MemoryJournal(),game=new Adventure(world,journal.state,journal);
  const plan=planWards(world,layOut(world)),engine=new NullEngine(),scene=new Scene(engine);
  scene.useRightHandedSystem=true;
  const camera=new FreeCamera('预览',Vector3.Zero(),scene);
  const view={camera,scene,world,quality:'high',shadowMat:shadowMaterial(scene),skyClock:{stars:0},dusk:0} as ValleyView;
  const wards=new WardView(view,plan);
  try{
    for(const far of [false,true])for(const p of plan.plots){
      camera.position.set(p.x,p.y+(far?64*Math.max(.8,p.scale):2),-p.z);
      const name='沿途 · '+p.name;
      const desired=name+(far?' · 远景':'');
      for(let i=0;i<49;i++){
        wards.update(game,.016);
        if(scene.getMeshByName(desired)?.isEnabled())break;
      }
      const active=scene.meshes.filter(m=>m.name.startsWith(name)&&m.isEnabled());
      assert.equal(active.length,1,p.id);
      assert.equal(active[0].name,desired);
      assert.ok(active[0].getTotalVertices()>60,p.id);
      if(far)assert.ok(active[0].getTotalVertices()<scene.getMeshByName(name)!.getTotalVertices());
    }
    for(const m of scene.meshes){
      assert.ok(m.getVerticesData('position')!.every(Number.isFinite),m.name);
      assert.ok(m.getVerticesData('normal')!.every(Number.isFinite),m.name);
    }
    camera.position.set(0,1000,0);
    wards.update(game,.016);
    assert.ok(scene.meshes.every(m=>!m.isEnabled()));
    wards.dispose();wards.dispose();
    assert.equal(scene.meshes.length,0);
  }finally{scene.dispose();engine.dispose();}
});
