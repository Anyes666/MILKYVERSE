// Headless engine check for GLB import, named clips, finite skin output and actual movement.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/loaders/glTF/index.js';
import '@babylonjs/core/Animations/animatable.js';
const path=new URL('../../../../game/assets/tide/catalog/',import.meta.url);
const out=new URL('../../../../verification/valley/tide/catalog/',import.meta.url);
const engine=new NullEngine({renderHeight:144,renderWidth:256});
const scene=new Scene(engine);
scene.useRightHandedSystem=true;
scene.activeCamera=new FreeCamera('check',new Vector3(0,0,10),scene);
scene.activeCamera.setTarget(Vector3.Zero());
const ids=process.argv.slice(2);
const rows=[];
for(const file of ids.length ? ids.map(k=>k+'.glb') : readdirSync(path).filter(k=>k.endsWith('.glb')).sort()){
 const asset=await LoadAssetContainerAsync(new Uint8Array(readFileSync(new URL(file,path))),scene,{pluginExtension:'.glb'});
 asset.addAllToScene();
 const meshes=asset.meshes.filter(m=>m.skeleton);
 if(meshes.length!==1||asset.skeletons.length!==1||!asset.materials.length)throw Error(file+' mesh/skeleton/material count');
 const mesh=meshes[0];
 const clips=Object.fromEntries(asset.animationGroups.map(a=>[a.name,a]));
 const result={file,clips:{},vertices:mesh.getTotalVertices(),triangles:mesh.getTotalIndices()/3};
 for(const name of ['idle','work','respond','yield']){
    if(!clips[name])throw Error(file+' missing '+name);
 }
 for(const group of asset.animationGroups){
   const phase=({strike:.35,stagger:.24,windup:.9})[group.name] ?? .44;
   group.start(false);group.pause();
   const samples=[];
   for (const u of [0,phase]){
     group.goToFrame(group.from+u*(group.to-group.from));
     scene.render();
     mesh.computeWorldMatrix(true);
     mesh.skeleton.prepare(true);
     const p=mesh.getPositionData(true), wm=mesh.getWorldMatrix();
     for(let i=0;i<p.length;i+=3)Vector3.TransformCoordinates(Vector3.FromArray(p,i),wm).toArray(p,i);
     let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
     for(let i=0;i<p.length;i++){
       if(!Number.isFinite(p[i])) throw Error(file+' invalid skin result');
       min[i%3]=Math.min(min[i%3],p[i]);max[i%3]=Math.max(max[i%3],p[i]);
     }
     samples.push({p:p.slice(),min,max});
   }
   group.stop();
   let motion=0;
   for(let i=0;i<samples[0].p.length;i++)motion=Math.max(motion,Math.abs(samples[0].p[i]-samples[1].p[i]));
   if(group.name==='idle'){
    result.bounds=[samples[0].min,samples[0].max].map(r=>r.map(x=>+x.toFixed(4)));
   }
   if (motion < 1e-6) throw Error(file+' static '+group.name);
   result.clips[group.name]=+motion.toFixed(6);
 }
 console.log(file,JSON.stringify(result.bounds),JSON.stringify(result.clips));
 asset.dispose();
 rows.push(result);
}
if(!ids.length) {
 if(rows.length!==75)throw Error('Missing models');
 writeFileSync(new URL('babylon.json',out),JSON.stringify(rows,null,2));
}
scene.dispose();engine.dispose();


