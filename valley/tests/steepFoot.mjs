/** Measure soles on both snow banks and trace each knee through a full stride. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/core/Animations/animatable.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import '@babylonjs/loaders/glTF/index.js';
registerHooks({resolve(specifier, context, next){
  return next(specifier.startsWith('@babylonjs/core/')&&!specifier.endsWith('.js')?specifier+'.js':specifier,context);
}});
const {characterModel,characters,partyOrder}=await import('../src/characters.ts');
const {Footing,groundNormal,soleClearance}=await import('../src/footing.ts');
const {Valley}=await import('../src/world.ts');
const world=new Valley(JSON.parse(await readFile(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const engine=new NullEngine(),scene=new Scene(engine);
scene.useRightHandedSystem=true;
const hero=new TransformNode('player',scene),plant=new Footing();
const sites=[-20,25],z=445.56;
const stats={before:[],idle:[],running:[],seams:[],jointStep:0,kneeStep:0,ankleStep:0,bend:1};
const point=new Vector3(),normal=Vector3.Up();
// A continuous bank must not switch off at the old 0.96 cutoff. Also
// traverse the actual triangles where the ridge meets the plateau.
for(const seam of [-24,14]){
  let last;
  for(let i=-32;i<=32;i++){
    const x=seam+i/100;
    assert(groundNormal(world,x,z,world.ground(x,z),normal));
    if(last)assert(Vector3.Dot(normal,last)>.9995);
    last=normal.clone();
  }
}
function soles(asset,shell){
  // Keep a stable anatomical side even when the boot crosses the body centre.
  const names=new Map(asset.skeletons[0].bones.map(b=>[b.getIndex(),b.name]));
  const samples=[];
  for(const mesh of asset.meshes){
    if(!mesh.skeleton)continue;
    const bones=mesh.getVerticesData('matricesIndices'),indices=[];
    for(let i=0;i<bones.length;i+=4){
      const name=names.get(bones[i]);
      if(shell||/^(Foot|Toe)\.[LR]$/.test(name))indices.push([i/4*3,shell||name.endsWith('.L')?0:1]);
    }
    if(indices.length)samples.push({mesh,indices});
  }
  return ()=>{
    asset.skeletons[0].prepare(true);
    const gap=shell?[Infinity]:[Infinity,Infinity];
    for(const {mesh,indices} of samples){
      const xyz=mesh.getPositionData(true,false),matrix=mesh.computeWorldMatrix(true);
      for(const [i,leg] of indices){
        Vector3.TransformCoordinatesFromFloatsToRef(xyz[i],xyz[i+1],xyz[i+2],matrix,point);
        gap[leg]=Math.min(gap[leg],point.y-world.ground(point.x,-point.z));
      }
    }
    assert(gap.every(Number.isFinite));
    return gap;
  };
}
function trace(asset,walk){
  const joints=['.L','.R'].map(side=>['Thigh','Shin','Foot'].map(name=>asset.transformNodes.find(n=>n.name===name+side)));
  for(let k=0;k<8;k++){
    const yaw=hero.rotation.y=k*Math.PI/4;
    const forward=new Vector3(Math.sin(yaw),0,Math.cos(yaw));
    forward.y=-Vector3.Dot(forward,normal)/normal.y;
    const side=Vector3.Cross(normal,forward.normalize());
    let previous,angles;
    for(let frame=0;frame<=96;frame++){
      const phase=plant.stride.phase=frame/96;
      walk.goToFrame(walk.from+phase*(walk.to-walk.from));
      assert(plant.apply(hero,world));
      const positions=joints.map(row=>row.map(b=>b.computeWorldMatrix(true).getTranslation()));
      const rotations=joints.map(row=>row.map(b=>b.rotationQuaternion.clone()));
      for(let i=0;i<2;i++){
        const [h,knee,a]=positions[i];
        const cross=Vector3.Cross(knee.subtract(h).normalize(),a.subtract(knee).normalize());
        stats.bend=Math.min(stats.bend,Vector3.Dot(cross,side));
        if(!previous)continue;
        stats.kneeStep=Math.max(stats.kneeStep,Vector3.Distance(knee,previous[i][1]));
        stats.ankleStep=Math.max(stats.ankleStep,Vector3.Distance(a,previous[i][2]));
        for(let b=0;b<3;b++){
          const d=2*Math.acos(Math.min(1,Math.abs(rotations[i][b].dot(angles[i][b]))));
          stats.jointStep=Math.max(stats.jointStep,d);
        }
      }
      previous=positions;angles=rotations;
      plant.restore();
    }
  }
}
try{
  for(const id of partyOrder){
    const bytes=await readFile(new URL('../../game/'+characterModel(id),import.meta.url));
    const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
    try{
      asset.addAllToScene();
      for(const root of asset.rootNodes)root.parent=hero;
      hero.scaling.setAll(characters[id].scale);plant.bind(id,asset);
      asset.animationGroups.forEach(a=>a.stop());
      const measure=soles(asset,id==='egg');
      for(const x of [...sites,-24,14]){
        const seam=!sites.includes(x);
        const y=world.ground(x,z);
        hero.position.set(x,y+soleClearance,-z);
        assert(groundNormal(world,x,z,y,normal));
        for(const running of [false,true]){
          const stride=plant.stride;
          stride.update(id,0,0,false,1/60);
          if(running){
            stride.update(id,0,0,true,1/60);
            stride.update(id,0,5.25/60,true,1/60);
          }
          const group=asset.animationGroups.find(g=>g.name===(running?characters[id].walk:'Idle'));
          group.start(true);group.pause();
          for(let k=0;k<8;k+=seam?2:1){
            hero.rotation.y=k*Math.PI/4;
            for(const phase of running?[.25,.75]:[.3,.67]){
              stride.phase=phase;
              group.goToFrame(group.from+phase*(group.to-group.from));
              if(!running&&!seam)stats.before.push(...measure());
              assert(plant.apply(hero,world));
              const gap=measure();
              plant.restore();
              assert.equal(hero.position.y,y+soleClearance);
              const planted=running&&id!=='egg'?[gap[phase===.25?0:1]]:gap;
              assert(Math.min(...gap)>-.012&&Math.max(...planted)<.035,JSON.stringify({id,x,k,running,phase,gap}));
              stats[seam?'seams':running?'running':'idle'].push(...planted);
            }
          }
          if(running&&!seam&&id!=='egg')trace(asset,group);
          group.stop();
        }
      }
    }finally{asset.dispose();}
  }
  const mm=n=>Math.round(n*10000)/10;
  for(const key of ['before','idle','running','seams']){
    const a=stats[key];
    console.log(key,a.length,'vertical gaps (mm)',mm(Math.min(...a)),mm(Math.max(...a)));
  }
  console.log('1/96 cycle peak knee and ankle step (mm)',mm(stats.kneeStep),mm(stats.ankleStep),
    'peak local turn (rad)',stats.jointStep,'min signed knee bend (sine)',stats.bend);
  assert(stats.kneeStep<.03&&stats.ankleStep<.03&&stats.bend>.05&&stats.jointStep<.32);
}finally{scene.dispose();engine.dispose();}
