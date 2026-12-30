import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {isDeepStrictEqual} from 'node:util';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import '@babylonjs/core/Animations/animatable.js';
import '@babylonjs/loaders/glTF/index.js';
import {characterModel,characters,starOrder} from '../src/characters.ts';
import type {Valley} from '../src/world.ts';

const hook=registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
}});
const {Footing,soleClearance}=await import('../src/footing.ts');
const {HairInertia}=await import('../src/hairInertia.ts');
hook.deregister();

test('转身越过 ±π、掉帧和重复绘制保持同一发尾响应',()=>{
  const node={rotationQuaternion:Quaternion.Identity()} as TransformNode;
  const hair=new HairInertia('verna',new Map([['Hair4.C',node]]));
  function sample(steps:number,sign:number){
    hair.reset();
    hair.advance(3.1,5.25,.016,false);
    for(let i=1;i<=steps;i++){
      const yaw=3.1+sign*1.7*i/steps;
      hair.advance(Math.atan2(Math.sin(yaw),Math.cos(yaw)),5.25,.1/steps,false);
    }
    hair.apply();
    const q=node.rotationQuaternion!.clone();
    hair.restore();
    hair.advance(0,0,0,false);hair.apply();
    assert.deepEqual(node.rotationQuaternion!.asArray(),q.asArray());
    hair.restore();
    return q.z;
  }
  const peak=sample(6,1);
  assert.ok(peak>.02);
  for(const sign of [-1,1])for(const steps of [1,3,6,12]){
    assert.ok(Math.abs(sample(steps,sign)-sign*peak)<1e-7);
  }
  hair.advance(0,5.25,.3,false);hair.apply();
  assert.ok(node.rotationQuaternion!.equals(Quaternion.Identity()));
});

test('同行者独立取向，交给席位或切动作时不沿用主角的偏转',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const actors=[1,-1].map(sign=>{
      const hero=new TransformNode('guest'+sign,scene),foot=new Footing();
      const tip=new TransformNode('Hair4.C',scene);
      tip.rotationQuaternion=Quaternion.Identity();
      foot.stride.hair=new HairInertia('verna',new Map([[tip.name,tip]]));
      foot.watch(hero,{ground:()=>0} as Valley);foot.active=true;
      return {foot,tip,sign};
    });
    for(const {foot,sign} of actors){
      for(let k=0;k<8;k++)foot.stride.facing('verna',sign*k*.21,true,1/60);
    }
    scene.onAfterAnimationsObservable.notifyObservers(scene);
    for(const {tip,sign} of actors)assert.ok(sign*tip.rotationQuaternion!.z>.015);
    scene.onAfterRenderObservable.notifyObservers(scene);
    actors[0].foot.active=false;
    actors[1].foot.stride.facing('verna',0,false,1/60);
    for(let i=0;i<2;i++){
      scene.onAfterAnimationsObservable.notifyObservers(scene);
      for(const {tip} of actors)assert.ok(tip.rotationQuaternion!.equals(Quaternion.Identity()));
      scene.onAfterRenderObservable.notifyObservers(scene);
      actors[0].foot.active=true;
    }
  }finally{scene.dispose();engine.dispose();}
});

test('九套真实骨架只改发梢，前辫与后发转向相反，收步后复原',async t=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  t.after(()=>{scene.dispose();engine.dispose();});
  scene.useRightHandedSystem=true;
  const hero=new TransformNode('leader',scene),foot=new Footing(),stride=foot.stride;
  const floor={ground:()=>0} as Valley;
  foot.watch(hero,floor);foot.active=true;
  const tips={sunny:'Curl2.L',eve:'Braid4.R',verna:'Hair4.C',peach:'Hair3.C',aster:'Curl2.R',
    shiori:'Hair4.L',mio:'Braid4.L',milu:'Braid2.R',serenna:'Hair3.C'};
  for(const id of starOrder){
    const bytes=await readFile(new URL('../../game/'+characterModel(id),import.meta.url));
    const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
    asset.addAllToScene();
    for(const root of asset.rootNodes)root.parent=hero;
    for(const g of asset.animationGroups)g.stop();
    hero.scaling.setAll(characters[id].scale);
    foot.bind(id,asset);
    const tip=asset.transformNodes.find(n=>n.name===tips[id])!;
    const saved=tip.rotationQuaternion!.clone();
    const sign=tips[id].startsWith('Braid')?-1:1;
    const dt=1/60;
    let z=0;
    function frame(yaw:number,run=true,leap=0){
      z+=(run?dt*5.25:0)+leap;
      hero.position.set(0,soleClearance,z);
      stride.update(id,0,-z,run,dt,0,true);
      hero.rotation.y=stride.facing(id,yaw,true,dt);
      scene.onAfterAnimationsObservable.notifyObservers(scene);
      const correction=saved.conjugate().multiply(tip.rotationQuaternion!);
      scene.onAfterRenderObservable.notifyObservers(scene);
      assert.deepEqual(tip.rotationQuaternion!.asArray(),saved.asArray(),id);
      assert.equal(hero.position.y,soleClearance);
      return correction;
    }
    assert.ok(Math.abs(frame(0).z)<1e-7,id+' bind');
    for(let i=0;i<52;i++)frame(0);
    let last=0;
    for(let i=0;i<11;i++){
      const q=frame(Math.PI);
      assert.ok(sign*q.z>0&&Math.abs(q.z-last)<.013,id+' reversal');
      last=q.z;
    }
    assert.ok(Math.abs(last)>.017,id+' lag');
    for(let i=0;i<60;i++)frame(Math.PI);
    for(let i=0;i<3;i++)assert.ok(frame(Math.PI,false).x<0,id+' braking');
    for(let i=0;i<50;i++)frame(Math.PI,false);
    assert.ok(frame(Math.PI,false).equalsWithEpsilon(Quaternion.Identity(),1e-6),id+' settled');
    for(let i=0;i<9;i++)frame(0);
    assert.ok(frame(0,true,12).equalsWithEpsilon(Quaternion.Identity(),1e-6),id+' warp');
    // Isolate hair from the leg solve and check every other local rotation.
    for(let i=0;i<8;i++)frame(-Math.PI);
    const snapshot=()=>asset.transformNodes.map(n=>n.rotationQuaternion?.asArray());
    const before=snapshot();
    stride.hair!.apply();
    const after=snapshot();
    const changed=asset.transformNodes.filter((_,i)=>!isDeepStrictEqual(after[i],before[i]));
    assert.ok(changed.includes(tip));
    assert.ok(changed.every(n=>/^(Hair|Braid|Curl)[234]\.[LRC]$/.test(n.name)));
    foot.bind(id,asset);
    assert.deepEqual(snapshot(),before);
    asset.dispose();
  }
});
