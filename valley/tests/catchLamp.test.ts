import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {CatchLamp} from '../src/catchLamp.ts';
import {starOrder,type StarId} from '../src/characters.ts';
import {Adventure} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {Valley} from '../src/world.ts';
import type {ValleyView} from '../src/render.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
function stage(){
  const journal=new MemoryJournal(),g=new Adventure(new Valley(data),structuredClone(journal.state),journal);
  const n=g.rainStage,engine=new NullEngine(),scene=new Scene(engine);
  scene.useRightHandedSystem=true;
  const eye=new Vector3(),v={scene,camera:{position:eye},quality:'high'} as ValleyView;
  const lamp=new CatchLamp(v),frame=()=>lamp.update(g,1/60);
  const mesh=(name:string)=>scene.getMeshByName('接一拍 · '+name)!;
  const counts=()=>[scene.meshes.length,scene.geometries.length,scene.materials.length,scene.transformNodes.length,scene.textures.length];
  function begin(id:StarId,yaw:number){
    g.cameraYaw=yaw;
    assert.ok(n.start(id));frame();
    assert.equal(mesh('双爪碗灯'),null);
    n.practice('bowl');
    const q=n.lesson!,p=q.lamp;
    eye.set(p.x-6*Math.sin(yaw),p.y+5,-p.z+6*Math.cos(yaw));
    frame();return q;
  }
  return {g,n,v,scene,engine,lamp,frame,begin,mesh,counts,dispose(){scene.dispose();engine.dispose();}};
}

test('一碗两响 · 九件信物、转镜、离场和重复进入不积累灯具及监听器',async t=>{
  const {g,n,v,scene,engine,lamp,frame,begin,mesh,counts,dispose}=stage();
  t.after(dispose);
  const empty=counts(),listeners=engine.onContextRestoredObservable.observers.length;
  const shapes=new Set<string>();
  frame();assert.deepEqual(counts(),empty);
  for(const [i,id] of starOrder.entries()){
    v.quality=i%2?'low':'high';
    const angle=i*1.2,q=begin(id,angle),body=mesh('双爪碗灯'),gift=mesh('信物 '+id);
    assert.ok(gift.isEnabled());
    assert.equal(body.position.x,q.lamp.x);assert.equal(body.position.z,-q.lamp.z);
    assert.ok(Math.abs(Math.sin(body.rotation.y)+Math.sin(angle))<1e-6);
    const vertices=gift.getVerticesData('position')!;
    assert.ok(vertices.length&&vertices.every(Number.isFinite));
    shapes.add(vertices.join(','));
    const initial=counts(),paw=mesh('左爪'),y=paw.position.y;
    q.phase='signature';g.now+=.25;frame();
    assert.notEqual(paw.position.y,y);
    assert.ok(gift.isEnabled());assert.deepEqual(counts(),initial);
    for(const m of scene.meshes)assert.equal(m.isPickable,false);
    n.cancel();frame();lamp.clear();
    assert.deepEqual(counts(),empty,id);
    assert.ok(body.isDisposed()&&gift.isDisposed());
  }
  assert.equal(shapes.size,starOrder.length);
  // Babylon defers removing an observable's entries until the next turn.
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(engine.onContextRestoredObservable.observers.length,listeners);
});

test('一碗两响 · 火数、熄灭、重挑、护灯、接碗及场景销毁',async t=>{
  const {scene,engine,lamp,frame,begin,mesh,counts}=stage();
  t.after(()=>engine.dispose());
  const q=begin('milu',-.67),body=mesh('双爪碗灯'),left=mesh('左爪'),right=mesh('右爪');
  const lit=()=>[1,2,3].filter(i=>mesh('灯芯 '+i).isEnabled()).length;
  assert.equal(lit(),0);
  const active=counts();
  q.phase='guard';
  for(const n of [3,2,1,0,3,2,3]){
    q.wicks=n;frame();
    assert.equal(lit(),n);assert.equal(mesh('灯晕').isEnabled(),n>0);
    assert.equal(mesh('信物 milu').isEnabled(),false);
    assert.deepEqual(counts(),active);
  }
  const flame=mesh('灯芯 1'),height=flame.scaling.y;
  q.guardHits++;frame();assert.ok(flame.scaling.y>height);
  for(let i=0;i<50;i++)frame();
  assert.equal(flame.scaling.y,height);
  const spread=right.position.x-left.position.x;
  q.wicks=1;q.phase='home';for(let i=0;i<60;i++)frame();
  assert.equal(lit(),1);assert.ok(right.position.x-left.position.x<spread);
  assert.ok(left.position.z>0&&right.position.z>0);
  scene.dispose();lamp.clear();
  assert.ok(body.isDisposed()&&left.isDisposed()&&right.isDisposed());
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(engine.onContextRestoredObservable.observers.length,0);
});
