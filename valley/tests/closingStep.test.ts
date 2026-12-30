import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Vector3,type Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup.js';
import '@babylonjs/core/Animations/animatable.js';
import '@babylonjs/loaders/glTF/index.js';
import {starOrder,characters,characterModel} from '../src/characters.ts';
import type {Valley} from '../src/world.ts';

const hook=registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
}});
const {Footing,soleClearance}=await import('../src/footing.ts');
const {WalkTransition}=await import('../src/walkTransition.ts');
hook.deregister();

// Sprint for these many 60 Hz samples to reach a split stance, then
// freeze the gameplay point. Keep measuring past the second touchdown.
const runs={mio:30,verna:33,shiori:29,serenna:28,eve:31,peach:27,sunny:27,milu:27,aster:27};
const mm=(n:number)=>Math.round(n*1e4)/10;

// The boot is visible below the hem, but may not show through a panel.
// Compare the rear-most shin and fabric vertices in overlapping 5 mm
// cells of the rear projection. Use the real skin, including the tip sway.
function trainDepth(index:ArrayLike<number>,weight:ArrayLike<number>,bones:Map<number,string>){
  const layers=[{points:[] as number[],z:new Map<number,number>()},{points:[] as number[],z:new Map<number,number>()}];
  for(let i=0;i<index.length;i+=4){
    const name=bones.get(index[i])!;
    if(/^Skirt[1-4]\.[LR]$/.test(name)&&weight[i]>.45)layers[0].points.push(i/4*3);
    if(/^(Shin|Foot)\.[LR]$/.test(name)&&weight[i]>.75)layers[1].points.push(i/4*3);
  }
  const p=Vector3.Zero();
  return (xyz:ArrayLike<number>,m:Matrix)=>{
    for(const {points,z} of layers){
      z.clear();
      for(const i of points){
        Vector3.TransformCoordinatesFromFloatsToRef(xyz[i],xyz[i+1],xyz[i+2],m,p);
        if(p.y<.15||p.y>1.05||Math.abs(p.x)>.61)continue;
        const cell=Math.floor(p.x/.005)+250*Math.floor((p.y-.15)/.005);
        z.set(cell,Math.min(p.z,z.get(cell)??Infinity));
      }
    }
    let gap=Infinity;
    for(const [cell,shin] of layers[1].z){
      const skirt=layers[0].z.get(cell);
      if(skirt!==undefined)gap=Math.min(gap,shin-skirt);
    }
    return gap;
  };
}

for(const id of starOrder)test('真实鞋底逐点检查 · '+id+' 收步交替承重、低帧率和中途重启',async t=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  scene.useRightHandedSystem=true;
  t.after(()=>{scene.dispose();engine.dispose();});
  const bytes=await readFile(new URL('../../game/'+characterModel(id),import.meta.url));
  const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
  asset.addAllToScene();
  const hero=new TransformNode('walker',scene);
  for(const node of asset.rootNodes)node.parent=hero;
  hero.scaling.setAll(characters[id].scale);
  for(const group of asset.animationGroups)group.stop();
  const foot=new Footing(),stride=foot.stride,transition=new WalkTransition();
  const ankles=['L','R'].map(side=>asset.transformNodes.find(n=>n.name==='Foot.'+side)!);
  const umbrella=asset.transformNodes.find(n=>n.name==='Umbrella');
  const mesh=asset.meshes.find(m=>m.skeleton)!;
  const bones=new Map(mesh.skeleton!.bones.map(b=>[b.getIndex(),b.name]));
  const index=mesh.getVerticesData('matricesIndices')!,weight=mesh.getVerticesData('matricesWeights')!;
  const train=id==='verna'?trainDepth(index,weight,bones):undefined;
  const points:{offset:number;leg:number;contact?:Vector3}[]=[];
  for(let i=0;i<index.length;i+=4){
    const bone=bones.get(index[i])!;
    if(/^(Foot|Toe)\.[LR]$/.test(bone)&&weight[i]>.75){
      points.push({offset:i/4*3,leg:bone.endsWith('L')?0:1});
    }
  }
  assert.ok(points.length>100);
  let playing:AnimationGroup|undefined,z=0,grade=0;
  const floor={ground:(_x:number,z:number)=>-grade*z} as Valley;
  function frame(run:boolean,dt:number,age=0,yaw=0){
    if(run)z+=5.25*dt;
    hero.position.set(0,soleClearance+z*grade,z);
    stride.update(id,0,-z,run,dt,z*grade,true);
    hero.rotation.y=stride.facing(id,yaw,true,dt);
    const clip=run?characters[id].walk:'Idle';
    transition.update(clip,stride.speed,dt);
    if(playing?.name!==clip){
      playing?.stop();
      playing=asset.animationGroups.find(g=>g.name===clip)!;
      playing.start(true);playing.pause();
    }
    playing.goToFrame(playing.from+(playing.to-playing.from)*(run?stride.phase:age/5.6));
    transition.apply();foot.apply(hero,floor);
    const origin=new Vector3(0,grade*z,z);
    return ankles.map(n=>n.computeWorldMatrix(true).getTranslation().subtract(origin));
  }
  function restore(){
    foot.restore();transition.restore();
    assert.equal(hero.position.y,soleClearance+z*grade);
  }
  function sprint(){
    z=0;foot.bind(id,asset);transition.bind(asset,characters[id].walk);
    stride.update(id,0,0,false,.2);
    frame(false,1/60);restore();
    for(let i=1;i<runs[id];i++){frame(true,1/60);restore();}
    return frame(true,1/60);
  }
  const results=[];
  let rear=Infinity;
  for(const hz of [60,20]){
    let last=sprint(),slide=0,low=Infinity,hover=0,peak=0;
    const held=[false,false],p=Vector3.Zero();
    for(const v of points)v.contact=undefined;
    for(let j=0;j<=Math.ceil(.72*hz);j++){
      if(j){
        const next=frame(false,1/hz,(j-1)/hz);
        for(const side of [0,1])peak=Math.max(peak,Vector3.Distance(next[side],last[side]));
        last=next;
      }
      // Follow the same skinned vertices in world space. Neither the
      // controller's sole probes nor the ankle alone can prove contact.
      mesh.skeleton!.prepare(true);
      const xyz=mesh.getPositionData(true,false)!,m=mesh.computeWorldMatrix(true);
      if(train)rear=Math.min(rear,train(xyz,m));
      const height=[Infinity,Infinity];
      for(const v of points){
        const i=v.offset;
        Vector3.TransformCoordinatesFromFloatsToRef(xyz[i],xyz[i+1],xyz[i+2],m,p);
        height[v.leg]=Math.min(height[v.leg],p.y);
        if(p.y>.015){v.contact=undefined;continue;}
        v.contact??=p.clone();
        slide=Math.max(slide,Math.hypot(p.x-v.contact.x,p.z-v.contact.z));
      }
      low=Math.min(low,...height);
      if(j/hz>=.08)hover=Math.max(hover,Math.min(...height));
      for(const side of [0,1])if(height[side]<=.015&&height[1-side]>.024)held[side]=true;
      restore();
    }
    results.push({hz,slide:mm(slide),low:mm(low),hover:mm(hover),peak:mm(peak),held});
  }
  // Interrupt before and after the original body blend has expired.
  let restart=0,slow=0,tipTurn=0;
  for(grade of [0,1.29])for(const wait of [1,5,13,17,19,26])for(const hz of [60,20]){
    let last=sprint();restore();
    let tip;
    for(let j=0;j<wait;j++){
      last=frame(false,1/60,j/60);
      tip=umbrella?.rotationQuaternion?.clone();
      restore();
    }
    const next=frame(true,1/hz);
    for(const side of [0,1]){
      const d=Vector3.Distance(next[side],last[side]);
      if(hz===60)restart=Math.max(restart,d);
      else slow=Math.max(slow,d);
    }
    if(tip)tipTurn=Math.max(tipTurn,Math.acos(Math.min(1,Math.abs(tip.dot(umbrella!.rotationQuaternion!))))*360/Math.PI);
    restore();
  }
  t.diagnostic(JSON.stringify({id,points:points.length,results,restart:mm(restart),slow:mm(slow),tipTurn,
    trainGap:train?mm(rear):undefined}));
  for(const r of results){
    assert.ok(r.slide<20,'grounded vertex slid '+r.slide+' mm at '+r.hz+' Hz');
    assert.ok(r.low>=0&&r.hover<20,'support height '+r.low+' to '+r.hover+' mm');
    assert.ok(r.held.every(Boolean),'each shoe must support the return of the other');
    assert.ok(r.peak<3000/r.hz,'ankle step '+r.peak+' mm at '+r.hz+' Hz');
  }
  assert.ok(restart<.02&&slow<.02,'first restart frame '+mm(restart)+' / '+mm(slow)+' mm');
  assert.ok(tipTurn<10,'umbrella flipped '+tipTurn+' degrees at restart');
  if(train)assert.ok(Number.isFinite(rear)&&rear>0,'shin broke through the train by '+mm(-rear)+' mm');
});
