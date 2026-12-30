import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import '@babylonjs/core/Animations/animatable.js';
import '@babylonjs/loaders/glTF/index.js';
import {Valley} from '../src/world.ts';
import {characterModel,characters,partyOrder,isStar} from '../src/characters.ts';
import {dressStar} from '../src/starSilk.ts';
import type {ValleyView} from '../src/render.ts';
import type {Adventure} from '../src/simulation.ts';

const hook=registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
}});
const {CatchView}=await import('../src/catchView.ts');
const {shadowMaterial,castShadow}=await import('../src/light.ts');
hook.deregister();

test('接拍 · 21 位伙伴独立出手、换回与水色退场，不改动原角色和材质',async t=>{
  const world=new Valley(JSON.parse(await readFile(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
  const engine=new NullEngine(),scene=new Scene(engine);
  t.after(()=>{scene.dispose();engine.dispose();});
  scene.useRightHandedSystem=true;
  const lead=new TransformNode('原演员',scene);
  const hero={x:61,y:world.ground(61,155),z:155};
  const enemy={x:61,y:world.ground(61,158),z:158};
  const eye=new Vector3(hero.x,hero.y+2.4,-hero.z+5);
  const soft=shadowMaterial(scene);
  const view={world,scene,camera:{position:eye},readyActors:new Map(),quality:'high',
    shadow:(s:string,k:number)=>castShadow(s,k,soft,world)} as unknown as ValleyView;
  const crowd=[enemy];
  const g={hero,save:{groveBridge:true,rift:true},combat:{enemies:()=>crowd}} as unknown as Adventure;
  const fx=new CatchView(view);
  const listeners=async()=>{
    // Flush Babylon's one-shot asset cleanup and deferred observer removals.
    scene.onBeforeRenderObservable.notifyObservers(scene);
    await new Promise(resolve=>setTimeout(resolve,0));
    return [scene.onBeforeRenderObservable.observers.length,engine.onContextRestoredObservable.observers.length];
  };
  const counts=()=>[scene.meshes.length,scene.transformNodes.length,scene.materials.length,scene.skeletons.length,
    scene.animationGroups.length,scene.morphTargetManagers.length,scene.textures.length,scene.animatables.length];
  fx.show(g,'milu',enemy);
  assert.equal(fx.active,false);
  for(const who of partyOrder){
    const bytes=await readFile(new URL('../../game/'+characterModel(who),import.meta.url));
    const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
    asset.animationGroups.forEach(a=>a.stop());
    if(isStar(who))dressStar(asset,who);
    asset.addAllToScene();
    asset.rootNodes.forEach(r=>{r.parent=lead;r.setEnabled(false);});
    view.readyActors.set(who,asset);
    const beforeListeners=await listeners(),colours=asset.meshes.map(m=>m.material),base=counts();
    const pose=()=>asset.transformNodes.map(n=>[n.name,n.position.asArray(),n.rotationQuaternion?.asArray()]);
    const original=pose(),leader=who==='serenna'?'milu':'serenna';
    g.character=leader;
    view.quality=partyOrder.indexOf(who)%2?'high':'low';
    fx.show(g,who,enemy);
    assert.ok(fx.active,who);
    const stage=scene.getTransformNodeByName('接拍 · '+who)!;
    assert.equal(stage.scaling.x,characters[who].scale);
    const head=stage.getChildTransformNodes().find(n=>n.name==='影/Head')!;
    fx.update(g,.13);
    const start=head.computeWorldMatrix(true).getTranslation();
    fx.update(g,.17);
    assert.ok(Vector3.Distance(start,head.computeWorldMatrix(true).getTranslation())>.001,who);
    assert.ok(stage.getChildMeshes().some(m=>m.getTotalVertices()&&colours.includes(m.material)));
    fx.update(g,.565);
    assert.ok(fx.active);
    assert.ok(stage.getChildMeshes().some(m=>m.material?.name==='接拍 · 水色'));
    fx.update(g,.2);
    assert.equal(fx.active,false);
    assert.deepEqual(counts(),base,who);
    if(who==='milu'){
      // A live companion or performer may be using the same asset.
      asset.rootNodes.forEach(r=>r.setEnabled(true));
      fx.show(g,who,enemy);assert.ok(!fx.active);
      asset.rootNodes.forEach(r=>r.setEnabled(false));
      fx.show(g,who,{...enemy,y:Infinity});assert.ok(!fx.active);
      const saved={...hero};
      hero.y+=2;fx.show(g,who,enemy);assert.ok(!fx.active);
      Object.assign(hero,saved);
      crowd.push({x:hero.x+1.6,y:hero.y,z:hero.z});
      fx.show(g,who,enemy);
      const other=scene.getTransformNodeByName('接拍 · milu')!;
      assert.ok(other.position.x<hero.x);
      for(let i=0;i<8;i++)crowd.push({x:hero.x+1.6*Math.cos(i*.785),y:hero.y,z:hero.z+1.6*Math.sin(i*.785)});
      fx.show(g,who,enemy);assert.ok(!fx.active);
      crowd.length=1;
      fx.show(g,who,enemy);assert.ok(fx.active);
      view.takingPhoto=true;fx.update(g,.01);assert.ok(!fx.active);
      view.takingPhoto=false;
    }
    if(['mouse','egg','serenna','milu'].includes(who)){
      for(let i=0;i<3;i++)fx.show(g,who,enemy);
      g.character=who;fx.update(g,.01);
      assert.ok(!fx.active);
      g.character=leader;fx.show(g,who,enemy);
      const p=scene.getTransformNodeByName('接拍 · '+who)!.position;
      const before=eye.clone();
      eye.set(p.x,p.y+1,p.z);
      fx.update(g,.02);assert.ok(!fx.active);
      eye.copyFrom(before);
      fx.show(g,who,enemy);fx.update(g,NaN);assert.ok(!fx.active);
      fx.clear();fx.clear();
    }
    for(const root of asset.rootNodes){assert.equal(root.parent,lead);assert.ok(!root.isEnabled());}
    assert.deepEqual(pose(),original,who);
    asset.meshes.forEach((m,i)=>assert.equal(m.material,colours[i]));
    assert.deepEqual(counts(),base,who);
    assert.deepEqual(await listeners(),beforeListeners,who);
    view.readyActors.delete(who);asset.dispose();
  }
});
