/** Compare forward ankle travel during weight-bearing intervals.
 * Both measurements use the same shipped rig, distances and clip phases.
 * The first lets the animation play alone. The second plants each foot.
 */
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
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
const {Footing,soleClearance}=await import('../src/footing.ts');
const {stopDuration}=await import('../src/stride.ts');
const {GroupPortrait}=await import('../src/groupPortrait.ts');
const {WalkTransition}=await import('../src/walkTransition.ts');
const engine=new NullEngine(),scene=new Scene(engine);
scene.useRightHandedSystem=true;
const root=new TransformNode('stride',scene);
const flat={ground:()=>0};
const results={units:'mm',method:'flat, seven forward ankle positions centered on each stance, shared cycle phases with and without leg solve',series:[],grade:[],stops:[],transition:[],issues:[]};
const spread=points=>Math.round(1e4*(Math.max(...points)-Math.min(...points)))/10;
const dir=new Vector3();
// A 1:4 grade is still a full-contact slope. Measure distance along its
// tangent instead of the horizontal projection of the stance.
function measureGrade(id,asset,walk){
  const plant=new Footing(),stride=plant.stride;
  const feet=['L','R'].map(side=>asset.transformNodes.find(n=>n.name==='Foot.'+side));
  plant.bind(id,asset);
  root.rotation.y=0;
  const rows=[];
  for(const grade of [-.25,.25]){
    const world={ground:(x,z)=>-z*grade},tangent=new Vector3(0,grade,1).normalize();
    const samples=[];
    for(const slopeClock of [false,true]){
      stride.update(id,0,0,false,1/60,0);
      stride.update(id,0,0,true,1/60,0);
      const start=stride.phase,zs=.0525;
      stride.update(id,0,-zs,true,1/60,slopeClock?zs*grade:0);
      const phasePerHorizontalMetre=(stride.phase-start)/zs;
      const pairs=[];
      for(const [i,node] of feet.entries()){
        const points=[];
        for(let j=-3;j<=3;j++){
          const step=j*(id==='mouse'?.031:.04);
          stride.phase=.25+i*.5+step*phasePerHorizontalMetre;
          walk.goToFrame(walk.from+stride.phase*(walk.to-walk.from));
          root.position.set(0,soleClearance+grade*step,step);
          assert.ok(plant.apply(root,world));
          points.push(Vector3.Dot(node.computeWorldMatrix(true).getTranslation(),tangent));
          plant.restore();
        }
        pairs.push(spread(points));
      }
      samples.push(pairs);
    }
    assert.ok(samples[0].every(n=>n>5)&&samples[1].every(n=>n<=1),JSON.stringify({id,grade,samples}));
    rows.push({id,grade,horizontalClock:samples[0],surfaceClock:samples[1]});
  }
  return rows;
}

// Freeze the root on a release, sampling both ankles. Test the first
// stationary frame, the whole settle and a stalled frame before a wall.
function measureStop(id,asset,walk){
  const idle=asset.animationGroups.find(g=>g.name==='Idle');
  const feet=['L','R'].map(side=>asset.transformNodes.find(n=>n.name==='Foot.'+side));
  let halted=0,wall=0,peak=0,end=0,immediate=0;
  const dt=1/60;
  root.rotation.y=.7;
  root.position.set(0,soleClearance,0);
  const positions=()=>feet.map(f=>f.computeWorldMatrix(true).getTranslation());
  const delta=(a,b)=>Math.max(...a.map((p,i)=>Vector3.Distance(p,b[i])));
  for(const speed of [3.15,5.25]){
    for(const phase of [.035,.16,.26,.385,.52,.67,.76,.89]){
      for(const block of [false,true]){
        const plant=new Footing(),stride=plant.stride;
        plant.bind(id,asset);
        walk.start(true);walk.pause();
        stride.update(id,0,-speed*dt,true,dt);
        stride.update(id,0,0,true,dt);
        stride.phase=phase;
        walk.goToFrame(walk.from+phase*(walk.to-walk.from));
        plant.apply(root,flat);
        let last=positions();
        plant.restore();
        const frames=Math.ceil(stopDuration(id)/dt)+2+(block?7:0);
        let started=false;
        for(let i=0;i<frames;i++){
          stride.update(id,0,0,block,dt,0,true);
          if(!block||stride.blocked){
            if(!started){walk.stop();idle.start(true);idle.pause();started=true;}
            idle.goToFrame(idle.from);
          }
          if(!i&&!block)immediate=Math.max(immediate,delta(last,positions()));
          plant.apply(root,flat);
          const point=positions(),d=delta(point,last);
          if(i===0){if(block)wall=Math.max(wall,d);else halted=Math.max(halted,d);}
          last=point;peak=Math.max(peak,d);
          plant.restore();
        }
        end=Math.max(end,delta(last,positions()));
        idle.stop();walk.stop();
      }
    }
  }
  const mm=d=>Math.round(d*1e5)/100;
  assert.ok(halted<.012&&halted<immediate*.08&&peak<.05&&wall<.0001&&end<.0001,id+' stop drift');
  return {id,noSettling:mm(immediate),releaseFrame:mm(halted),blockedFrame:mm(wall),peakStep:mm(peak),residual:mm(end)};
}
function measureTransitions(id,asset,walk){
  const transition=new WalkTransition(),portrait=new GroupPortrait(asset);
  transition.bind(asset,walk.name);
  const idle=asset.animationGroups.find(a=>a.name==='Idle');
  const dance=asset.animationGroups.find(a=>a.name===characters[id].dance);
  const snap=()=>asset.transformNodes.map(n=>[n.rotationQuaternion?.asArray(),n.position.asArray(),n.scaling.asArray()]);
  const enter=(a,f)=>{a.start(true);a.pause();a.goToFrame(a.from+f*(a.to-a.from));};
  const chest=asset.transformNodes.find(n=>n.name==='Chest');
  const head=asset.transformNodes.find(n=>n.name==='Head');
  const read=()=>chest.rotationQuaternion.clone();
  const error=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.normalizeToNew().dot(b.normalizeToNew()))));
  enter(idle,.36);
  transition.update('Idle',0,1/60);
  const a=read();
  transition.update(walk.name,3.15,1/60);
  idle.stop();enter(walk,.3);
  const b=read(),base=snap();
  transition.apply();
  const first=error(a,read()),raw=error(a,b);
  assert.ok(first<=raw*.11+.0001,id+' should move partway');
  transition.restore();
  assert.deepEqual(snap(),base);
  for(let i=0;i<10;i++){
    transition.update(walk.name,5.25,1/60);
    transition.apply();transition.restore();
    assert.deepEqual(snap(),base);
  }
  transition.apply();
  const lean=error(b,read());
  assert.ok(lean>.09&&lean<.13,id+' sprint '+lean);
  transition.restore();
  transition.update('Idle',0,1/60);
  walk.stop();enter(idle,.14);
  const rest=snap();
  transition.apply();transition.restore();
  assert.deepEqual(snap(),rest);
  transition.update('Knock',0,1/60);transition.apply();
  assert.deepEqual(snap(),rest,'no input latency on actions');
  idle.stop();
  enter(dance,.59);
  const party=snap();
  const center=head.computeWorldMatrix(true).getTranslation();
  const target=center.add(new Vector3(Math.sin(root.rotation.y)*8,4,Math.cos(root.rotation.y)*8));
  const look=new Vector3(0,0,1),front=Vector3.TransformNormal(look,asset.skeletons[0].bones.find(b=>b.name==='Head').getAbsoluteInverseBindMatrix());
  const aim=()=>Vector3.Dot(Vector3.TransformNormal(front,head.computeWorldMatrix(true)).normalize(),target.subtract(center).normalize());
  const original=aim();
  portrait.face(target,1);
  const eased=aim();
  assert.ok(eased>original||eased>.999,id+' photo gaze '+[original,eased]);
  for(const n of asset.transformNodes)if(n.name.startsWith('Blink.'))assert.ok(n.scaling.equalsWithEpsilon(Vector3.One(),1e-6));
  portrait.restore();assert.deepEqual(snap(),party);
  dance.stop();
  return {id,firstFrameChestRadians:first,unblendedChestRadians:raw,sprintLeanRadians:lean,photoCosBefore:original,photoCosAfter:eased};
}
try{
  for(const id of partyOrder){
    if(id==='egg')continue; // rolling shell, no feet
    const bytes=await readFile(new URL('../../game/'+characterModel(id),import.meta.url));
    const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
    try{
      asset.addAllToScene();
      for(const r of asset.rootNodes)r.parent=root;
      const plant=new Footing(),stride=plant.stride;
      root.scaling.setAll(characters[id].scale);
      plant.bind(id,asset);
      asset.animationGroups.forEach(a=>a.stop());
      const group=asset.animationGroups.find(g=>g.name===characters[id].walk);
      group.start(true);group.pause();
      for(const speed of [.72,3.15,5.25,6.38]){
        root.rotation.y=(speed-1)*1.12;dir.set(Math.sin(root.rotation.y),0,Math.cos(root.rotation.y));
        stride.update(id,0,0,false,1/60);
        stride.update(id,0,0,true,1/60);
        stride.update(id,0,speed/60,true,1/60);
        const cycle=stride.length;
        const reach=Math.min(.25*cycle,id==='mouse'?.086:.12);
        for(const [index,side] of ['L','R'].entries()){
          const foot=asset.transformNodes.find(b=>b.name==='Foot.'+side);
          const anchor=()=>Vector3.Dot(dir,foot.computeWorldMatrix(true).getTranslation());
          const before=[],after=[];
          for(let j=-3;j<=3;j++){
            const step=j*reach/3;
            stride.phase=.25+index*.5+step/cycle;
            group.goToFrame(group.from+stride.phase*(group.to-group.from));
            dir.scaleToRef(step,root.position);
            root.position.y=soleClearance;
            before.push(anchor());
            assert.ok(plant.apply(root,flat));
            after.push(anchor());
            plant.restore();
            assert.ok(Math.abs(anchor()-before.at(-1))<.00001);
          }
          const row={id,speed,side,halfWindow:Math.round(1000*reach),cycle:Math.round(1000*cycle),before:spread(before),after:spread(after)};
          if(row.after>4)results.issues.push(row);
          results.series.push(row);
        }
      }
      results.grade.push(...measureGrade(id,asset,group));
      group.stop();
      results.stops.push(measureStop(id,asset,group));
      results.transition.push(measureTransitions(id,asset,group));
    }finally{asset.dispose();}
  }
  if(process.argv.includes('--inspect')){
    console.log(results.stops,results.grade.filter(g=>g.id==='ember'));
  }else await writeFile(new URL('../../verification/valley/lantern/rig/stride.json',import.meta.url),JSON.stringify(results,null,2)+'\n');
  console.log('stance windows',results.series.length,'worst drift (mm)',Math.max(...results.series.map(s=>s.after)));
  assert.equal(results.issues.length,0,JSON.stringify(results.issues.slice(0,3)));
}finally{scene.dispose();engine.dispose();}
