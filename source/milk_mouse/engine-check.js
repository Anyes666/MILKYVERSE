// Exercise the actor with the same Babylon.js loader used by Echo Valley.
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import '@babylonjs/core/Animations/animatable';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';

async function run() {
    const canvas=document.querySelector('canvas');
    const engine=new Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true},false);
    const scene=new Scene(engine);
    scene.useRightHandedSystem=true;
    scene.clearColor=new Color4(.84,.87,.80,1);
    const camera=new FreeCamera('Review',new Vector3(1.14,1.07,3.2),scene);
    camera.setTarget(new Vector3(.006,.49,-.015));camera.minZ=.02;
    camera.mode=Camera.ORTHOGRAPHIC_CAMERA;
    camera.orthoLeft=-.65;camera.orthoRight=.65;camera.orthoTop=.65;camera.orthoBottom=-.65;
    const fill=new HemisphericLight('Sky',new Vector3(.1,1,.2),scene);
    fill.intensity=.87;fill.diffuse=new Color3(1,.97,.90);fill.groundColor=new Color3(.70,.73,.67);
    const key=new DirectionalLight('Window',new Vector3(.47,-.92,-.62),scene);
    key.position=new Vector3(-1.6,2.9,1.9);key.intensity=1.39;
    key.diffuse=new Color3(1,.96,.87);key.shadowMinZ=.03;key.shadowMaxZ=8;
    const light=new DirectionalLight('Fill',new Vector3(-.6,-.5,.65),scene);
    light.intensity=.39;light.diffuse=new Color3(1,.93,.76);
    const shadow=new ShadowGenerator(1024,key);shadow.useBlurExponentialShadowMap=true;
    shadow.blurKernel=32;shadow.bias=.00018;shadow.normalBias=.001;shadow.darkness=.30;
    const ground=CreateGround('Foot contact',{width:100,height:100},scene);ground.receiveShadows=true;
    const paint=new StandardMaterial('Porcelain',scene);
    paint.diffuseColor=new Color3(.60,.69,.64);paint.specularColor=Color3.Black();ground.material=paint;
    const container=await LoadAssetContainerAsync('/MilkMouse.glb',scene);
    container.addAllToScene();
    const groups=new Map(container.animationGroups.map(a=>[a.name,a]));
    for(const g of groups.values())g.stop();
    const actors=container.meshes.filter(m=>m.skeleton);
    for(const m of actors)shadow.addShadowCaster(m);
    await scene.whenReadyAsync();
    scene.render();
    const transforms=container.transformNodes.map(n=>[n,n.position.clone(),n.rotationQuaternion?.clone(),n.scaling.clone()]);
    const morphs=actors.flatMap(m=>m.morphTargetManager?Array.from({length:m.morphTargetManager.numTargets},(_,i)=>m.morphTargetManager.getTarget(i)):[]);
    let current=null;
    function frame(name,ratio){
        const group=groups.get(name);
        if(current!==group){
            for(const g of groups.values())g.stop();
            for(const [n,p,q,s] of transforms){
                n.position.copyFrom(p);n.scaling.copyFrom(s);
                if(q&&n.rotationQuaternion)n.rotationQuaternion.copyFrom(q);
            }
            for(const t of morphs)t.influence=0;
            group.start(true);group.pause();current=group;
        }
        group.goToFrame(group.from+(group.to-group.from)*ratio);
        scene.render();
        const skeleton=actors[0].skeleton;
        const matrix=Array.from(skeleton.getTransformMatrices(actors[0]));
        return {bones:matrix,morph:Object.fromEntries(morphs.map(t=>[t.name,t.influence]))};
    }
    const results={};
    for(const [name,g] of groups){
        const first=frame(name,0);
        const middle=frame(name,name==='Idle'?61/96:name==='Walk'?.25:.45);
        const last=frame(name,1);
        const difference=(p,q)=>Math.max(...p.map((x,i)=>Math.abs(x-q[i])));
        results[name]={seconds:(g.to-g.from)/g.targetedAnimations[0].animation.framePerSecond,
            matrixMotion:difference(first.bones,middle.bones),matrixLoopDifference:difference(first.bones,last.bones),
            sampleMorph:middle.morph,targets:g.targetedAnimations.length};
    }
    window.actorFrame=(name,t)=>{frame(name,t);return canvas.toDataURL('image/png').split(',')[1];};
    window.actorReport={engine:Engine.Version,webGL:engine.webGLVersion,
        renderer:engine.getGlInfo().renderer,skinnedMeshes:actors.length,materials:container.materials.map(m=>m.name),
        texturesReady:container.textures.every(t=>t.isReady()),bones:container.skeletons.map(s=>s.bones.length),clips:results};
}
run().catch(e=>{window.actorError=String(e.stack||e);});
