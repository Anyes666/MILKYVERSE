import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup.js';
import '@babylonjs/core/Animations/animatable.js';
import '@babylonjs/loaders/glTF/index.js';
import lengths from '../art/tide/motion/distances.json' with {type:'json'};
import incoming from '../art/tide/party-moves.json' with {type:'json'};
import {characters,type CharacterId} from '../src/characters.ts';
import {GroundStride} from '../src/stride.ts';
import {choosePace,strideLength,type Walker} from '../src/tide/movement.ts';
import type {Valley} from '../src/world.ts';

const hook=registerHooks({resolve(id,context,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,context);
}});
const {Footing,soleClearance}=await import('../src/footing.ts');
const {WalkTransition}=await import('../src/walkTransition.ts');
hook.deregister();
const cast={...characters,...incoming};
const keys=Object.keys(lengths) as Walker[];

test('距离驱动的 25 人走跑冲在 30、60、120 Hz 一致，转档有回差',()=>{
  for(const id of keys){
    for(const speed of [.55,3.15,5.25,6.38]){
      const phases=[30,60,120].map(hz=>{
        const step=new GroundStride();
        step.multi=true;
        for(let i=0;i<=hz*2;i++)step.update(id as CharacterId,0,i*speed/hz,true,1/hz,0,true);
        assert.equal(step.pace,speed<1?'Walk':speed<4?'Run':'Sprint');
        assert.equal(step.length,strideLength(id,step.pace));
        return step.phase;
      });
      assert.ok(Math.max(...phases)-Math.min(...phases)<1e-7,id);
    }
    assert.equal(choosePace(id,3.99,'Sprint'),'Sprint');
    assert.equal(choosePace(id,3.99,'Run'),'Run');
  }
});

test('换人继承刚才的支撑相位，跨场跳转、堵墙、暂停不会补步',()=>{
  const s=new GroundStride();
  s.multi=true;
  const dt=1/60;
  for(let i=0;i<=13;i++)s.update('frog',0,.05*i,true,dt,0,true);
  const p=s.phase;
  s.update('verna',0,.70,true,dt,0,true);
  assert.ok(s.swapped&&Math.abs(s.phase-(p+.05/2.34)%1)<1e-7);
  const before=s.phase;
  for(let i=0;i<9;i++)s.update('verna',0,.70,true,dt,0,true);
  assert.ok(s.blocked&&!s.active&&s.phase===before);
  s.update('verna',0,13,true,dt,0,true);
  assert.ok(s.discontinuity&&s.length===0&&!s.active);
  s.update('verna',0,13.1,true,.6,0,true);
  assert.ok(s.discontinuity&&s.length===0);
});

for(const id of keys)test('交付 GLB · '+id+' 走跑冲、转身、急停、转攻与收招',async ctx=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  ctx.after(()=>{scene.dispose();engine.dispose();});
  scene.useRightHandedSystem=true;
  const raw=await readFile(new URL('../../game/assets/party-'+id+'.glb',import.meta.url));
  const doc=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
  const asset=await LoadAssetContainerAsync(raw,scene,{pluginExtension:'.glb'});
  asset.addAllToScene();
  const actor=id as CharacterId,profile=cast[id],hero=new TransformNode('player',scene);
  hero.scaling.setAll(profile.scale);
  for(const n of asset.rootNodes)n.parent=hero;
  const groups=new Map(asset.animationGroups.map(g=>[g.name,g]));
  for(const g of groups.values())g.stop();
  for(const name of ['Walk','Run','Sprint','Start','Stop','TurnL','TurnR','Charged']){
    const group=groups.get(name);
    assert.ok(group&&group.to>group.from,id+' '+name);
    const motion=doc.animations.find((a:{name:string})=>a.name===name);
    if(name==='Walk'||name==='Run'||name==='Sprint'){
      assert.ok(Math.abs(motion.extras.stride-strideLength(id,name))<.00001);
    }
    if(name!=='Charged'){
      const bones=new Set(group.targetedAnimations.filter(({animation})=>{
        if(animation.targetProperty!=='rotationQuaternion')return false;
        const a=animation.evaluate(group.from);
        return [.19,.37,.68].some(t=>Math.abs(a.dot(animation.evaluate(group.from+(group.to-group.from)*t)))<.9999999);
      }).map(x=>x.target.name));
      for(const joint of id==='egg'?['Root']:['Thigh.L','Thigh.R','Chest']){
        assert.ok(bones.has(joint),name+' must move '+joint);
      }
    }
  }
  const transition=new WalkTransition(),flooring=new Footing(),stride=flooring.stride;
  const valley=id in characters;
  if(valley)flooring.bind(actor,asset);
  transition.bind(asset,profile.walk,actor);
  const nodes=new Map(asset.transformNodes.map(n=>[n.name,n]));
  const head=nodes.get('Head')!,root=nodes.get('Root')!;
  // Re-skin representative low vertices independently of the runtime
  // support probes. One of the sampled frames is inside each transition.
  const measurements=asset.meshes.flatMap(m=>{
    if(!m.skeleton)return [];
    const bones=new Map(m.skeleton.bones.map(b=>[b.getIndex(),b.name]));
    const joints=m.getVerticesData('matricesIndices')!;
    const xyz=m.getVerticesData('position')!;
    const points:number[]=[];
    for(let i=0;i<joints.length;i+=4){
      const v=i/4*3;
      if(id==='egg'||(xyz[v+1]*profile.scale<.075&&/^(Foot|Toe)\./.test(bones.get(joints[i])!)))points.push(v);
    }
    return points.length?[{m,points}]:[];
  });
  assert.ok(measurements.length);
  const floor={ground:(_x:number,z:number)=>-z*grade} as Valley;
  let grade=0,z=0,yaw=0,age=0;
  const dt=1/60;
  let playing:AnimationGroup|undefined;
  const commands=new Set<string>();
  let maxStep=0,oldHead:Vector3|undefined,lowest=Infinity,at='',tick=0;
  function frame(speed:number,attack=false){
    const walking=speed>0;
    if(walking)z+=speed*dt;
    hero.position.set(0,z*grade+soleClearance,z);
    stride.update(actor,0,-z,walking,dt,z*grade,!attack);
    hero.rotation.y=stride.facing(actor,yaw,!attack,dt);
    const name=transition.select(attack?profile.light.clip:walking?profile.walk:'Idle',
      stride,!attack,walking,dt,attack?profile.light.hit/24:undefined);
    commands.add(name);
    if(playing?.name!==name){
      playing?.stop();
      playing=groups.get(name)!;
      playing.start(true);playing.pause();age=0;
    }
    age+=dt;
    const phase=attack?age*24/profile.light.frames:walking?stride.phase:name==='Stop'?transition.stopPhase:age/4;
    playing.goToFrame(playing.from+(playing.to-playing.from)*Math.min(1,phase));
    const raw=head.rotationQuaternion!.clone(),base=root.position.clone();
    transition.apply();
    if(valley&&!attack)flooring.apply(hero,floor);
    const current=head.computeWorldMatrix(true).getTranslation().subtract(hero.position);
    if(!attack&&valley&&tick++%4===1){
      asset.skeletons[0].prepare(true);
      for(const {m,points} of measurements){
        const data=m.getPositionData(true,false)!,mat=m.computeWorldMatrix(true).m;
        for(const i of points){
          const h=data[i]*mat[1]+data[i+1]*mat[5]+data[i+2]*mat[9]+mat[13];
          const worldZ=data[i]*mat[2]+data[i+1]*mat[6]+data[i+2]*mat[10]+mat[14];
          const y=h-grade*worldZ;
          if(y<lowest){lowest=y;at=name+' '+tick+' '+grade;}
        }
      }
    }
    assert.ok(current.asArray().every(Number.isFinite),name);
    if(oldHead)maxStep=Math.max(maxStep,Vector3.Distance(current,oldHead));
    oldHead=current;
    if(attack&&age+1e-8>=profile.light.hit/24){
      assert.ok(head.rotationQuaternion!.equals(raw),'contact frame must be unblended');
    }
    if(valley&&!attack)flooring.restore();
    transition.restore();
    assert.ok(head.rotationQuaternion!.equals(raw)&&root.position.equals(base),'authored pose must be restored');
    return name;
  }
  frame(0);
  for(const speed of [.55,3.15,5.25]){
    for(let i=0;i<36;i++)frame(speed);
  }
  for(const sign of [1,-1]){
    yaw+=1.7*sign;
    for(let j=0;j<19;j++)frame(3.15);
  }
  assert.equal(frame(0),'Stop');
  for(let i=0;i<3;i++)frame(0);
  for(let i=0;i<14;i++)frame(5.25);
  assert.equal(frame(0,true),profile.light.clip);
  for(let i=1;i<Math.ceil(profile.light.frames*60/24);i++)frame(0,true);
  for(let i=0;i<20;i++)frame(3.15);
  for(let i=0;i<32;i++)frame(0);
  assert.equal(playing?.name,'Idle');
  assert.ok(['Walk','Run','Sprint','Stop',profile.light.clip].every(x=>commands.has(x)));
  assert.ok(maxStep<(id==='egg'?.35:.15),'head jump '+maxStep);
  if(valley){
    grade=.34;z=0;
    for(let i=0;i<28;i++)frame(3.15);
    for(let i=0;i<20;i++)frame(0);
  }
  ctx.diagnostic(JSON.stringify({id,peakHeadStepMM:Math.round(maxStep*1000),grade,groundCorrection:valley,
    minMM:Math.round(lowest*10000)/10,at}));
  if(valley)assert.ok(lowest>=-.01,'shoe or shell underground at '+at+' '+lowest);
});

