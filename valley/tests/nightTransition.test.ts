import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import type {AssetContainer} from '@babylonjs/core/assetContainer.js';
import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup.js';
import '@babylonjs/core/Animations/animatable.js';
import '@babylonjs/loaders/glTF/index.js';
import {characterModel,characters,starOrder,rainOrder} from '../src/characters.ts';
import type {Valley} from '../src/world.ts';

const hook=registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
}});
const {Footing,soleClearance}=await import('../src/footing.ts');
const {WalkTransition}=await import('../src/walkTransition.ts');
hook.deregister();

// Sample actual skinned boot and umbrella geometry independently of the
// sparse floor probes. The zero plane is also used in the visual review.
function clearance(asset:AssetContainer,filter=/^(Foot\.[LR]|Toe\.[LR]|Umbrella)$/){
  const mesh=asset.meshes.find(m=>m.skeleton)!;
  const bones=new Map(mesh.skeleton!.bones.map(b=>[b.getIndex(),b.name]));
  const joints=mesh.getVerticesData('matricesIndices')!;
  const samples:number[]=[];
  for(let i=0;i<joints.length;i+=4){
    if(filter.test(bones.get(joints[i])!))samples.push(i/4*3);
  }
  assert.ok(samples.length>100);
  return (gx=0)=>{
    mesh.skeleton!.prepare(true);
    const xyz=mesh.getPositionData(true,false)!,m=mesh.computeWorldMatrix(true).m;
    let low=Infinity;
    for(const i of samples){
      const x=xyz[i]*m[0]+xyz[i+1]*m[4]+xyz[i+2]*m[8]+m[12];
      const y=xyz[i]*m[1]+xyz[i+1]*m[5]+xyz[i+2]*m[9]+m[13];
      low=Math.min(low,y-gx*x);
    }
    return low;
  };
}

for(const id of starOrder)test('真实 GLB · '+id+' 起步、支撑、收步和动作打断',async t=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  t.after(()=>{scene.dispose();engine.dispose();});
  scene.useRightHandedSystem=true;
  const bytes=await readFile(new URL('../../game/'+characterModel(id),import.meta.url));
  const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
  asset.addAllToScene();
  const hero=new TransformNode('walker',scene);
  hero.scaling.setAll(characters[id].scale);
  for(const r of asset.rootNodes)r.parent=hero;
  for(const group of asset.animationGroups)group.stop();
  let gx=0,gz=0;
  const floor={ground:(x:number,z:number)=>gx*x-gz*z} as Valley;
  const footing=new Footing(),stride=footing.stride,transition=new WalkTransition();
  footing.bind(id,asset);transition.bind(asset,characters[id].walk);
  footing.watch(hero,floor);transition.watch(scene);
  footing.active=true;
  const feet=['L','R'].map(side=>asset.transformNodes.find(n=>n.name==='Foot.'+side)!);
  const snap=()=>asset.transformNodes.map(n=>[n.position.asArray(),n.rotationQuaternion?.asArray(),n.scaling.asArray()]);
  const lowest=clearance(asset),dt=1/60;
  let playing:AnimationGroup|undefined,z=0;
  function seek(speed:number,time=0,action?:string){
    const run=speed>0,clip=action??(run?characters[id].walk:'Idle');
    z+=speed*dt;
    hero.position.set(0,soleClearance+gz*z,z);
    stride.update(id,0,-z,run,dt,gz*z,!action);
    transition.update(clip,stride.speed,dt);
    if(playing?.name!==clip){
      playing?.stop();
      playing=asset.animationGroups.find(g=>g.name===clip)!;
      playing.start(true);playing.pause();
    }
    const phase=run?stride.phase:time;
    playing.goToFrame(playing.from+(playing.to-playing.from)*phase);
    return phase;
  }
  const plant=[NaN,NaN];
  let previous:Vector3[]=[],windows=0,first=0,drift=0,low=Infinity,stop=0;
  const ramp=(i:number)=>i<10?0:i<58?5.25*(i-9)/48:i<115?5.25:i<163?5.25*(163-i)/48:0;
  for(let i=0;i<183;i++){
    const phase=seek(ramp(i),(i<10?i:i-163)*dt/5.6);
    const source=i===11||i===165?snap():undefined;
    scene.onAfterAnimationsObservable.notifyObservers(scene);
    if(i>=9&&i<=17||i>=162)low=Math.min(low,lowest());
    const pos=feet.map(f=>f.computeWorldMatrix(true).getTranslation());
    for(const [side,p] of pos.entries()){
      if(stride.active&&Math.abs(phase-(.25+side*.5))<=.075){
        if(Number.isNaN(plant[side])){plant[side]=p.z;windows++;}
        drift=Math.max(drift,Math.abs(p.z-plant[side]));
      }else plant[side]=NaN;
      p.z-=z;
      if(i===10)first=Math.max(first,Vector3.Distance(p,previous[side]));
      if(i>=163)stop=Math.max(stop,Vector3.Distance(p,previous[side]));
    }
    previous=pos;
    scene.onAfterRenderObservable.notifyObservers(scene);
    if(source)assert.deepEqual(snap(),source,'render must restore authored keys');
    assert.equal(hero.position.y,soleClearance);
  }
  assert.ok(windows>=7&&drift<.004,'stance drift '+drift);
  assert.ok(stop<.05,'stop ankle step '+stop);
  assert.ok(first<.02,'entry ankle step '+first);
  assert.ok(Number.isFinite(low)&&low>=0,'boot or umbrella below ground '+low);
  assert.equal(stride.settling,0);
  if(rainOrder.some(key=>key===id))await t.test(id+' · 上身和随身物件同步起步',()=>{
    const tracked=asset.transformNodes.filter(n=>/^(Head|Hand|Scabbard|Hilt|Ribbon\d|Kitten|Braid\d)(\.|$)/.test(n.name));
    assert.ok(tracked.length>3);
    const points=()=>tracked.map(n=>n.computeWorldMatrix(true).getTranslation().subtract(hero.position));
    const before=points();
    seek(5.25);
    scene.onAfterAnimationsObservable.notifyObservers(scene);
    points().forEach((p,j)=>assert.ok(Vector3.Distance(p,before[j])<.035,tracked[j].name));
    scene.onAfterRenderObservable.notifyObservers(scene);
  });
  // Release at speed, then interrupt the return to idle with movement,
  // an attack or an evade. No command should wait for the remaining ease.
  for(const action of [undefined,'JabL','Evade']){
    for(let i=0;i<19;i++){
      seek(i<16?5.25:0);
      scene.onAfterAnimationsObservable.notifyObservers(scene);
      scene.onAfterRenderObservable.notifyObservers(scene);
    }
    assert.ok(stride.settling>0);
    const phase=stride.phase;
    seek(action?0:5.25,.25,action);
    assert.equal(stride.settling,0);
    if(!action)assert.equal(stride.phase,phase,'resume the unfinished step');
    const raw=snap();
    transition.apply();
    if(action)assert.deepEqual(snap(),raw,action+' must take over immediately');
    transition.restore();
  }
  // Sprint up a bank, releasing for one to five frames between strides.
  // The distance clock is inactive on the first frame after each restart.
  gz=1.29;
  const bursts=[[10,14],[15,21],[24,30],[31,55],[56,79],[81,97],[102,126],[128,133],[134,141]];
  for(let i=0;i<142;i++){
    seek(bursts.some(([a,b])=>a<=i&&i<b)?5.25:0);
    scene.onAfterAnimationsObservable.notifyObservers(scene);
    const origin=new Vector3(0,gz*z,z);
    const current=feet.map(f=>f.computeWorldMatrix(true).getTranslation().subtract(origin));
    if(bursts.some(([a])=>i===a))for(const side of [0,1]){
      assert.ok(Vector3.Distance(current[side],previous[side])<.02,'restart at '+i);
    }
    previous=current;
    scene.onAfterRenderObservable.notifyObservers(scene);
  }
  if(id==='mio'){
    const tip=clearance(asset,/^Umbrella$/);
    gx=-1.29;gz=0;
    for(let i=0;i<183;i++){
      seek(ramp(i),(i<10?i:i-163)*dt/5.6);
      scene.onAfterAnimationsObservable.notifyObservers(scene);
      assert.ok(tip(gx)>=0,'umbrella on a cross slope at '+i);
      scene.onAfterRenderObservable.notifyObservers(scene);
    }
  }
});
