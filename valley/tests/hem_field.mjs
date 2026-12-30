// Run through hem_field.py. Capture world-space vertices from the same GLB and
// input sequence, with and without the additional motion of free panels.
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import '@babylonjs/core/Animations/animatable.js';
import '@babylonjs/loaders/glTF/index.js';
import {starOrder,characters,characterModel} from '../src/characters.ts';
const hook=registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
}});
const {Footing,soleClearance}=await import('../src/footing.ts');
const {WalkTransition}=await import('../src/walkTransition.ts');
hook.deregister();
const runs={mio:30,verna:33,shiori:29,serenna:28,eve:31,peach:27,sunny:27,milu:27,aster:27};
const select=process.argv.slice(2);
const vec=Vector3.Zero();
const encode=v=>Buffer.from(v.buffer).toString('base64');
for(const id of select.length?select:starOrder){
  const engine=new NullEngine(),scene=new Scene(engine);
  scene.useRightHandedSystem=true;
  const bytes=await readFile(new URL('../../game/'+characterModel(id),import.meta.url));
  const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
  asset.addAllToScene();
  const hero=new TransformNode(id,scene);
  hero.scaling.setAll(characters[id].scale);
  for(const root of asset.rootNodes)root.parent=hero;
  for(const g of asset.animationGroups)g.stop();
  const mesh=asset.meshes.find(m=>m.skeleton),sk=mesh.skeleton;
  const names=new Map(sk.bones.map(b=>[b.getIndex(),b.name]));
  const ids=mesh.getVerticesData('matricesIndices'),w=mesh.getVerticesData('matricesWeights');
  const rig=new Footing();
  rig.bind(id,asset);
  const trailing=new Set(rig.stride.cloth.joints.map(j=>j.node.name));
  const tips=new Set(rig.stride.hair.joints.map(j=>j.node.name));
  const parts={hair:[],hem:[],chest:[],leg:[],hand:[],prop:[]};
  for(let i=0;i<ids.length;i+=4){
    let best=i;
    for(let j=1;j<4;j++)if(w[i+j]>w[best])best=i+j;
    const n=names.get(ids[best]);
    const key=tips.has(n)?'hair':trailing.has(n)?'hem':
      /^(Chest|Spine|Shoulder|Hips|Neck)/.test(n)?'chest':
      /^(Thigh|Shin|Foot|Toe|Knee)/.test(n)?'leg':
      /^(Forearm|Hand|UpperArm|Elbow)/.test(n)?'hand':
      /^(Kitten|Scabbard|Umbrella|Hilt|Satchel|Lantern|Robin)/.test(n)?'prop':'';
    if(key&&w[best]>.54)parts[key].push(i/4*3);
  }
  assert.ok(parts.hair.length&&parts.hem.length,id+' no free vertices');
  // The paired volumes remain in memory for one case, written a pose at
  // a time only on the isolated pipe. No raw meshes are saved or exported.
  const world={ground:()=>0};
  for(const action of ['turn-left','turn-right','brake','pivot-stop']){
    const captures=new Map();
    const turn=action==='turn-left'?1:action==='turn-right'||action==='pivot-stop'?-1:0;
    const stopping=action==='brake'||action==='pivot-stop';
    const ticks=[1,3,5,8,10,12,15,18,21,25,30,36,42,54];
    for(const control of [true,false]){
      const foot=new Footing(),transition=new WalkTransition(),dt=1/60;
      foot.bind(id,asset);transition.bind(asset,characters[id].walk);
      const {stride}=foot;
      if(control){stride.hair=undefined;stride.cloth=undefined;}
      let x=0,z=0,group;
      for(let t=-runs[id];t<=ticks.at(-1);t++){
        const run=t>-runs[id]&&(!stopping||t<=0);
        const yaw=turn*Math.min(Math.PI,Math.max(0,t+(action==='pivot-stop'?9:0))*17/60);
        if(run){x+=5.25*dt*Math.sin(yaw);z+=5.25*dt*Math.cos(yaw);}
        hero.position.set(x,soleClearance,z);
        stride.update(id,x,-z,run,dt,0,true);
        hero.rotation.y=stride.facing(id,yaw,true,dt);
        const clip=run?characters[id].walk:'Idle';
        transition.update(clip,stride.speed,dt);
        if(group?.name!==clip){
          group?.stop();group=asset.animationGroups.find(g=>g.name===clip);
          group.start(true);group.pause();
        }
        const phase=run?stride.phase:Math.max(0,t-1)*dt/5.6;
        group.goToFrame(group.from+(group.to-group.from)*phase);
        transition.apply();
        const before=ticks.includes(t)?asset.transformNodes.map(n=>n.rotationQuaternion?.asArray()):null;
        foot.apply(hero,world);
        if(before){
          sk.prepare(true);
          const raw=mesh.getPositionData(true,false),matrix=mesh.computeWorldMatrix(true);
          const selected={};
          for(const [part,offsets] of Object.entries(parts)){
            if(!control&&!['hair','hem'].includes(part))continue;
            const buf=new Float32Array(offsets.length*3);
            let cursor=0;
            for(const i of offsets){
              Vector3.TransformCoordinatesFromFloatsToRef(raw[i],raw[i+1],raw[i+2],matrix,vec);
              buf[cursor++]=(vec.x-x)*1000;buf[cursor++]=vec.y*1000;buf[cursor++]=(vec.z-z)*1000;
            }
            selected[part]=encode(buf);
          }
          if(control)captures.set(t,selected);
          else if(!process.stdout.write(JSON.stringify({id,action,t,before:captures.get(t),after:selected})+'\n'))await once(process.stdout,'drain');
        }
        foot.restore();
        if(before)for(let i=0;i<before.length;i++){
          const now=asset.transformNodes[i].rotationQuaternion?.asArray();
          if(now)assert.ok(now.every((x,j)=>Math.abs(x-before[i][j])<.000001),id+' '+asset.transformNodes[i].name+' residue');
        }
        transition.restore();
      }
      group.stop();
    }
  }
  asset.dispose();scene.dispose();engine.dispose();
}
