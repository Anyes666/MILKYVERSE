/** Inspect the two creek banks where rotating the whole rig stretched the waist. */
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
registerHooks({resolve(specifier,context,next){
  return next(specifier.startsWith('@babylonjs/core/')&&!specifier.endsWith('.js')?specifier+'.js':specifier,context);
}});
const {starOrder,characters,characterModel}=await import('../src/characters.ts');
const {Footing,soleClearance}=await import('../src/footing.ts');
const {Valley}=await import('../src/world.ts');
const world=new Valley(JSON.parse(await readFile(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const engine=new NullEngine(),scene=new Scene(engine);
scene.useRightHandedSystem=true;
const hero=new TransformNode('hero',scene),plant=new Footing();
const sites=[[-5.954,-19.964],[1.46,-58]];
const stats=sites.map(()=>({poses:0,waistMm:0,bendDegrees:0,lowestClothMm:Infinity}));
let turnPeak=0,turnSamples=0;
const mm=n=>Math.round(n*10000)/10;
const vertex=Vector3.Zero();

function clothSamples(asset){
  const names=new Map(asset.skeletons[0].bones.map(b=>[b.getIndex(),b.name]));
  const parts=[];
  for(const mesh of asset.meshes){
    if(!mesh.skeleton)continue;
    const joints=mesh.getVerticesData('matricesIndices'),indices=[];
    for(let i=0;i<joints.length;i+=4){
      if(/^(Skirt|Cape)\d\./.test(names.get(joints[i])))indices.push(i/4*3);
    }
    if(indices.length)parts.push({mesh,indices});
  }
  assert(parts.length);
  return ()=>{
    asset.skeletons[0].prepare(true);
    let min=Infinity;
    for(const {mesh,indices} of parts){
      const xyz=mesh.getPositionData(true,false),matrix=mesh.computeWorldMatrix(true);
      for(const i of indices){
        Vector3.TransformCoordinatesFromFloatsToRef(xyz[i],xyz[i+1],xyz[i+2],matrix,vertex);
        min=Math.min(min,vertex.y-world.ground(vertex.x,-vertex.z));
      }
    }
    return min;
  };
}
try{
  for(const id of starOrder){
    const bytes=await readFile(new URL('../../game/'+characterModel(id),import.meta.url));
    const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
    try{
      asset.addAllToScene();
      for(const root of asset.rootNodes)root.parent=hero;
      hero.scaling.setAll(characters[id].scale);
      asset.animationGroups.forEach(g=>g.stop());
      plant.bind(id,asset);
      const spine=asset.transformNodes.find(n=>n.name==='Spine');
      const pose=()=>asset.transformNodes.map(n=>[n.rotationQuaternion?.asArray(),n.position.asArray(),n.scaling.asArray()]);
      const cloth=id==='serenna'||id==='verna'?clothSamples(asset):null;
      for(const walking of [false,true]){
        const stride=plant.stride;
        stride.update(id,0,0,false,1/60);
        if(walking){
          stride.update(id,0,0,true,1/60);
          stride.update(id,0,3.15/60,true,1/60);
        }
        const group=asset.animationGroups.find(g=>g.name===(walking?characters[id].walk:'Idle'));
        group.start(true);group.pause();
        for(const [i,[x,z]] of sites.entries()){
          const y=world.ground(x,z)+soleClearance,s=stats[i];
          hero.position.set(x,y,-z);
          for(let k=0;k<8;k++){
            hero.rotation.y=k*Math.PI/4;
            for(const phase of walking?[.25,.75]:[.30]){
              stride.phase=phase;
              group.goToFrame(group.from+phase*(group.to-group.from));
              const raw=pose(),local=spine.position.clone(),angle=spine.rotationQuaternion.clone();
              const label=[id,x,z,k,group.name,phase].join(' ');
              assert(plant.apply(hero,world),label);
              s.poses++;
              s.waistMm=Math.max(s.waistMm,mm(Vector3.Distance(local,spine.position)*characters[id].scale));
              const cos=Math.min(1,Math.abs(angle.dot(spine.rotationQuaternion)));
              s.bendDegrees=Math.max(s.bendDegrees,Math.round(Math.acos(cos)*3600/Math.PI)/10);
              assert.equal(s.waistMm,0,label);
              assert(s.bendDegrees<16,label);
              if(cloth&&k%2===0){
                const gap=cloth();
                assert(gap>-.012,label+' cloth '+mm(gap)+' mm');
                s.lowestClothMm=Math.min(s.lowestClothMm,mm(gap));
              }
              plant.restore();
              assert.equal(hero.position.y,y);
              assert.deepEqual(pose(),raw,label+' restore all transforms');
            }
          }
        }
        // Turning through 360 degrees can change the sign chosen by matrix
        // decomposition. A sign flip must not kick the front of the dress.
        const front=asset.transformNodes.find(n=>n.name==='Skirt1.F');
        if(front){
          const phase=stride.phase=walking?.25:.30;
          group.goToFrame(group.from+phase*(group.to-group.from));
          let previous;
          for(let degree=0;degree<=360;degree++){
            hero.rotation.y=degree*Math.PI/180;
            assert(plant.apply(hero,world));
            const angle=front.rotationQuaternion.clone();
            plant.restore();
            if(previous){
              const change=Math.acos(Math.min(1,Math.abs(angle.dot(previous))))*360/Math.PI;
              assert(change<2,id+' turning at '+degree+' produced a '+change+' degree fold');
              turnPeak=Math.max(turnPeak,change);
              turnSamples++;
            }
            previous=angle;
          }
        }
        group.stop();
      }
    }finally{asset.dispose();}
  }
  console.log(JSON.stringify({stats,turnSamples,turnPeak}));
}finally{scene.dispose();engine.dispose();}
