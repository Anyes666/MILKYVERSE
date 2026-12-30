import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import '@babylonjs/core/Animations/animatable.js';
import '@babylonjs/loaders/glTF/index.js';
import {characterModel,characters,type CharacterId} from '../../src/characters.ts';
import {getLeg} from '../../src/voyage/levels.ts';
import {themeFor} from '../../src/voyage/themes.ts';
import type {Activity,Pose} from '../../src/voyage/base.ts';

const hook=registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
}});
const {Riders}=await import('../../src/voyage/riders.ts');
hook.deregister();

const file=(url:string)=>new URL('../../../game/'+url,import.meta.url);
const ordinary=getLeg(2,0,(['frog','mouse','egg','aban'] as CharacterId[]).map(id=>({id,rank:0,style:'haven'})));
const opening=getLeg(1,0);
const pose:Pose={slot:0,x:1,y:2,z:3,yaw:0,clip:'Idle'};

test('同一谷地 · 四槽换人、实伴和镜像复用，退场保留原演员和观察者',async t=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  t.after(()=>engine.dispose());
  scene.useRightHandedSystem=true;
  const camera=new FreeCamera('谷地',new Vector3(0,3,-8),scene);
  const stage={scene,camera,low:false,field:true,theme:themeFor(1)};
  const resident=await LoadAssetContainerAsync(await readFile(file(characterModel('mouse'))),scene,{pluginExtension:'.glb'});
  resident.addAllToScene();
  resident.animationGroups.forEach(g=>g.stop());
  const counts=async()=>{
    // Babylon defers active-array cleanup to the next frame, then removes observers.
    scene.onBeforeRenderObservable.notifyObservers(scene);
    await delay(0);
    return [scene.meshes,scene.transformNodes,scene.rootNodes,scene.geometries,scene.materials,
      scene.skeletons,scene.animationGroups,scene.morphTargetManagers,scene.textures,scene.animatables,
      scene.onBeforeRenderObservable.observers,scene.onAfterAnimationsObservable.observers,
      scene.onAfterRenderObservable.observers,scene.onDisposeObservable.observers,
      engine.onContextRestoredObservable.observers].map(items=>items.length);
  };
  const baseline=await counts();
  t.mock.method(globalThis,'fetch',async(url:string,{signal}:{signal:AbortSignal})=>
    new Response(await readFile(file(url),{signal})));
  for(const leg of [opening,ordinary,opening]){
    const p={...pose},r={...pose,x:-1,solid:false};
    const activity={leg,ticks:0,pose:()=>p,echo:()=>r} as Activity;
    const owned=new Set();
    let calls=0;
    const crew=new Riders(stage,make=>{
      const start=scene.meshes.length;
      calls++;make();
      for(const mesh of scene.meshes.slice(start))owned.add(mesh);
    });
    await crew.load(activity);
    assert.equal(calls,5);
    for(let slot=0;slot<4;slot++){
      const id=leg.party[slot].id;
      p.slot=r.slot=slot;r.solid=false;
      for(const clip of ['Idle','Run','Slam','Greet']){
        p.clip=r.clip=clip;
        crew.draw(activity,1/60,()=>.42);
        scene.onAfterAnimationsObservable.notifyObservers(scene);
        scene.onAfterRenderObservable.notifyObservers(scene);
        const leader=crew['current']!,mirror=crew['reflection']!;
        assert.equal(leader.id,id);
        assert.ok(Math.abs(leader.mouth!.read()-.42)<.001);
        assert.ok(mirror.active&&mirror.active!==leader.active);
        assert.equal(mirror.active.name,leader.active?.name);
        assert.ok(scene.getTransformNodeByName('同路 · '+characters[id].name)?.isEnabled());
      }
      r.solid=true;r.slot=(slot+1)%4;
      crew.draw(activity,1/60,()=>.1);
      assert.equal(crew['reflection'],crew['models'][r.slot]);
    }
    assert.equal(calls,9);
    assert.deepEqual(owned,new Set(scene.meshes.filter(m=>!resident.meshes.includes(m))));
    crew.dispose();crew.dispose();
    crew.draw(activity,1/60,()=>0);
    assert.deepEqual(await counts(),baseline);
    assert.ok(resident.meshes.every(m=>scene.meshes.includes(m)&&!m.isDisposed()));
    assert.equal(scene.activeCamera,camera);
  }
});

test('同一谷地 · 首段和常规加载都能中断，部分入场失败也会回收',async t=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  t.after(()=>engine.dispose());
  const camera=new FreeCamera('谷地',new Vector3(0,3,-8),scene);
  const stage={scene,camera,low:true,field:true,theme:themeFor(1)};
  let aborted=0;
  const fetcher=t.mock.method(globalThis,'fetch',async(_url:string,{signal}:{signal:AbortSignal})=>
    new Promise<Response>((_,reject)=>signal.addEventListener('abort',()=>{
      aborted++;reject(signal.reason);
    },{once:true})));
  for(const leg of [opening,ordinary]){
    const crew=new Riders(stage);
    const loading=crew.load({leg} as Activity);
    crew.dispose();
    await loading;
  }
  assert.equal(aborted,6);
  fetcher.mock.mockImplementation(async(url:string,{signal}:{signal:AbortSignal})=>
    new Response(await readFile(file(url),{signal})));
  const late=new Riders(stage);
  let cancelled=false;
  scene.onDataLoadedObservable.addOnce(()=>{cancelled=true;late.dispose();});
  await late.load({leg:ordinary} as Activity);
  assert.ok(cancelled);
  assert.equal(scene.meshes.length,0);
  let calls=0;
  const broken=new Riders(stage,make=>{
    make();
    if(++calls===3)throw Error('入场中断');
  });
  await assert.rejects(broken.load({leg:ordinary} as Activity),/入场中断/);
  for(let i=0;scene.isLoading&&i<1000;i++)await delay(1);
  assert.equal(scene.isLoading,false);
  scene.onBeforeRenderObservable.notifyObservers(scene);
  await delay(0);
  for(const list of [scene.meshes,scene.transformNodes,scene.geometries,scene.materials,scene.skeletons,
    scene.animationGroups,scene.morphTargetManagers,scene.onAfterAnimationsObservable.observers,
    scene.onAfterRenderObservable.observers])assert.equal(list.length,0);
  assert.deepEqual(scene.rootNodes,[camera]);
});

test('同一谷地 · glTF 头可读但网格引用损坏，不能遗留容器的回调',async t=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  t.after(()=>engine.dispose());
  const camera=new FreeCamera('谷地',new Vector3(0,3,-8),scene);
  const listeners=()=>[scene.onDisposeObservable.observers.length,engine.onContextRestoredObservable.observers.length];
  const baseline=listeners();
  const json=JSON.stringify({asset:{version:'2.0'},nodes:[{mesh:9}],scenes:[{nodes:[0]}]});
  const size=Math.ceil(json.length/4)*4;
  const glb=Buffer.alloc(20+size,32);
  [0x46546c67,2,20+size,size,0x4e4f534a].forEach((n,i)=>glb.writeUInt32LE(n,i*4));
  glb.write(json,20);
  t.mock.method(globalThis,'fetch',async()=>new Response(glb));
  const crew=new Riders({scene,camera,low:true,theme:themeFor(1)});
  await assert.rejects(crew.load({leg:opening} as Activity),/Failed to find index/);
  await delay(0);
  assert.deepEqual(listeners(),baseline);
});
