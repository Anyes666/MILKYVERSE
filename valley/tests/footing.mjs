/** Sample all skinned vertices against a real bank or hillside in four orientations. */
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
const {Footing,groundNormal,soleClearance}=await import('../src/footing.ts');
const {Acting}=await import('../src/acting.ts');
const {Valley}=await import('../src/world.ts');
const world=new Valley(JSON.parse(await readFile(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const engine=new NullEngine(),scene=new Scene(engine);
scene.useRightHandedSystem=true;
const hero=new TransformNode('player',scene),plant=new Footing();
const sites={creek:[-5.9,-29],east:[9.1,326.5],west:[.015,174.995]};
const site=process.argv[2]||'creek';
assert(Object.hasOwn(sites,site));
const [x,z]=sites[site],y=world.ground(x,z);
const n=Vector3.Up();
assert(!groundNormal(world,3,-44,world.ground(3,-44),n),'flat camp');
const bridge=world.data.bridge;
assert(!groundNormal(world,bridge.x,bridge.z,bridge.y,n),'bridge');
assert(!groundNormal({ground:(x,z)=>x>0?5:0},0,0,0,n),'edge');
assert(groundNormal(world,x,z,y,n));
assert(!groundNormal(world,x,z,y+.62,n));
const report={position:{x,y,z},normal:n.asArray(),units:'mm',samples:{}};
const v=new Vector3();
const sim={hero:{x,y,z,clip:'Idle',mode:'ground',yaw:Math.PI-.38},festival:{},cart:{},party:{state:{unlocked:[]}},now:0};
const view={hero,readyActors:new Map(),scene,yaw:0,clone:(name)=>new TransformNode(name,scene),ring:()=>new TransformNode('ring',scene)};
// Attach the prop observer first to prove the correction still runs before it.
const acting=new Acting(view,sim);
plant.watch(hero,world);
report.offerErrorMm={};
function checkOffering(id,asset){
  const get=name=>asset.transformNodes.find(n=>n.name===name).computeWorldMatrix(true);
  const group=asset.animationGroups.find(a=>a.name==='Offer');
  hero.rotation.y=.38;
  sim.character=id;sim.signals=[{type:'shareFruit',x:x+1,y,z}];sim.now=1;
  acting.register(id,asset);view.playing=acting.clip();
  assert.equal(view.playing,'Offer');
  group.start(false,1);group.pause();
  group.goToFrame(group.from+(group.to-group.from)*.3);
  sim.now=1.345;
  const before=get('Head').getTranslation().clone();
  plant.active=true;
  scene.onAfterAnimationsObservable.notifyObservers(scene);
  const point=id==='egg'?Vector3.TransformCoordinates(new Vector3(0,-.037,.471),get('Head')):
    Vector3.Lerp(get('Hand.L').getTranslation(),get('Hand.R').getTranslation(),id==='aban'?0:.5);
  point.y+=.085;
  const error=Vector3.Distance(point,Vector3.FromArray(acting.report().fruit))*1000;
  assert(error<.01,id+' fruit anchor '+error);
  report.offerErrorMm[id]=error;
  scene.onAfterRenderObservable.notifyObservers(scene);
  assert(Vector3.Distance(before,get('Head').getTranslation())<.0001);
  plant.active=false;
  scene.onAfterAnimationsObservable.notifyObservers(scene);
  assert(Vector3.Distance(before,get('Head').getTranslation())<.0001);
  group.stop();
}
function measure(asset,shell,warn){
  let low=0,info;
  const mins=shell?[Infinity]:[Infinity,Infinity];
  asset.skeletons[0].prepare(true);
  for(const m of asset.meshes){
    if(!m.skeleton)continue;
    const xyz=m.getPositionData(true,false);
    const transform=m.computeWorldMatrix(true);
    for(let i=0;i<xyz.length;i+=3){
      Vector3.TransformCoordinatesFromFloatsToRef(xyz[i],xyz[i+1],xyz[i+2],transform,v);
      const side=shell||xyz[i]<0?0:1;
      const gap=v.y-world.ground(v.x,-v.z);
      if(warn&&gap<low){
        low=gap;
        const off=i/3*4,j=m.getVerticesData('matricesIndices')[off];
        const bone=asset.skeletons[0].bones.find(b=>b.getIndex()===j)?.name;
        info=[m.name,bone,...v.subtract(hero.position).asArray().map(a=>Math.round(a*1000))];
      }
      mins[side]=Math.min(mins[side],gap);
    }
  }
  if(low<-.012)console.log(warn,Math.round(low*1000),info);
  assert(mins.every(Number.isFinite));
  return mins.map(a=>Math.round(a*10000)/10);
}
const issues=[];
try{
  for(const id of partyOrder){
    const bytes=await readFile(new URL('../../game/'+characterModel(id),import.meta.url));
    const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
    try{
      asset.addAllToScene();
      for(const root of asset.rootNodes)root.parent=hero;
      hero.position.set(x,y+soleClearance,-z);hero.scaling.setAll(characters[id].scale);plant.bind(id,asset);
      asset.animationGroups.forEach(a=>a.stop());
      const points=report.samples[id]=[];
      for(const anim of ['Idle',characters[id].walk]){
        const pace=plant.stride;
        pace.update(id,0,0,false,1/60);
        if(anim!=='Idle'){
          pace.update(id,0,0,true,1/60);
          pace.update(id,0,3.15/60,true,1/60);
        }
        const group=asset.animationGroups.find(a=>a.name===anim);
        group.start(false,1);group.pause();
        for(const angle of (site==='creek'?[.38,Math.PI/2,Math.PI,Math.PI*1.5]:[0,Math.PI/2,Math.PI,Math.PI*1.5])){
          hero.rotation.y=angle;
          for(const phase of (site==='creek'?[0,.37,.69]:[.3,.67])){
            pace.phase=phase;
            group.goToFrame(group.from+(group.to-group.from)*phase);
            const a=measure(asset,id==='egg');
            const old=asset.transformNodes.map(t=>[t.rotationQuaternion?.asArray(),t.position.asArray()]);
            assert(plant.apply(hero,world),id);
            const b=measure(asset,id==='egg',id+' '+anim+' '+phase);
            plant.restore();
            assert.equal(hero.position.y,y+soleClearance);
            assert.deepEqual(asset.transformNodes.map(t=>[t.rotationQuaternion?.asArray(),t.position.asArray()]),old,id);
            const point={anim,angle,phase,original:a,adjusted:b};
            points.push(point);
            assert.deepEqual(measure(asset,id==='egg'),a,id+' restoring pose');
            if(Math.min(...b)<-12||anim==='Idle'&&Math.max(...b)>35)issues.push({id,...point});
          }
        }
        group.stop();
      }
      plant.stride.update(id,0,0,false,1/60);
      checkOffering(id,asset);
      const stat=key=>['Idle',characters[id].walk].map(anim=>{
        const rows=points.filter(p=>p.anim===anim).map(p=>p[key]);
        return [Math.min(...rows.flat()),Math.max(...rows.map(pair=>Math.min(...pair)))];
      });
      console.log(id,stat('original'),'->',stat('adjusted'));
    }finally{asset.dispose();}
  }
  report.issues=issues;
  await writeFile(new URL('../../verification/valley/lantern/rig/footing-'+site+'.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
  assert.equal(issues.length,0,JSON.stringify(issues.slice(0,2)));
}finally{scene.dispose();engine.dispose();}
