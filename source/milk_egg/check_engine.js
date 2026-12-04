// Exercise the binary with the same Babylon.js packages and handedness as Echo Valley.
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/core/Animations/animatable";
import "@babylonjs/loaders/glTF";

const app = new Engine(document.querySelector("canvas"), true, {preserveDrawingBuffer:true, stencil:true});
const scene = new Scene(app);
scene.useRightHandedSystem = true;
scene.clearColor.set(.92,.90,.83,1);
const camera = new FreeCamera("camera",new Vector3(.26,.65,2.60),scene);
camera.setTarget(new Vector3(0,.53,0));camera.minZ=.02;camera.fov=.51;
const skylight = new HemisphericLight("sky",Vector3.Up(),scene);
skylight.intensity=.93;skylight.groundColor.set(.55,.47,.35);
const key = new DirectionalLight("sun",new Vector3(.44,-.83,-.52),scene);key.intensity=1.8;

function cloud(mesh) {
    const p=mesh.getPositionData(true,true);
    const world=mesh.computeWorldMatrix(true).m;
    const out=new Float32Array(p.length);
    for(let i=0;i<p.length;i+=3) {
        for(let k=0;k<3;k++) out[i+k]=p[i]*world[k]+p[i+1]*world[4+k]+p[i+2]*world[8+k]+world[12+k];
    }
    return out;
}
function maxDiff(a,b) {
    let n=0;
    for(let i=0;i<a.length;i+=3) n=Math.max(n,Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2]));
    return n;
}

window.testEgg=async function() {
    const container=await LoadAssetContainerAsync("/egg.glb",scene,{pluginOptions:{gltf:{animationStartMode:0}}});
    container.addAllToScene();scene.stopAllAnimations();await scene.whenReadyAsync();
    const meshes=container.meshes.filter(m=>m.getTotalVertices()>0);
    const shell=meshes.find(m=>m.name==="MilkEgg_Shell");
    const skel=container.skeletons[0];
    if(!shell || !skel)throw Error("Missing shell or skeleton");
    const reports={};
    for(const group of container.animationGroups) {
        group.start(false);group.pause();
        const clip={minFoot:Infinity,maxFoot:-Infinity,maxVertexDelta:0,endpointDelta:0,maxBlend:{},durationSeconds:0};
        const fps=group.targetedAnimations[0].animation.framePerSecond;
        clip.durationSeconds=(group.to-group.from)/fps;
        const ticks=Math.round(clip.durationSeconds*24);
        let baseline;
        for(let f=0;f<=ticks;f++) {
            group.goToFrame(group.from+(group.to-group.from)*f/ticks);scene.render();skel.prepare(true);
            const current=cloud(shell);
            if(!baseline)baseline=current;
            let bottom=Infinity;
            for(let i=1;i<current.length;i+=3)bottom=Math.min(bottom,current[i]);
            const delta=maxDiff(current,baseline);
            if(!Number.isFinite(delta+bottom))throw Error("Non-finite skinned vertex");
            clip.minFoot=Math.min(clip.minFoot,bottom);clip.maxFoot=Math.max(clip.maxFoot,bottom);
            clip.maxVertexDelta=Math.max(clip.maxVertexDelta,delta);
            if(f===ticks)clip.endpointDelta=delta;
            for(const m of meshes) {
                const targets=m.morphTargetManager;
                if(!targets)continue;
                for(let j=0;j<targets.numTargets;j++) {
                    const b=targets.getTarget(j);
                    clip.maxBlend[b.name]=Math.max(clip.maxBlend[b.name]??0,b.influence);
                }
            }
        }
        group.stop();reports[group.name]=clip;
    }
    window.eggPose=(name,time)=>{
        for(const a of container.animationGroups)a.stop();
        const g=container.animationGroups.find(a=>a.name===name);
        g.start(false);g.pause();g.goToFrame(g.from+(g.to-g.from)*time);
        scene.render();
    };
    window.eggPose("Idle",0);
    return {version:Engine.Version,skeletonCount:container.skeletons.length,bones:skel.bones.map(b=>b.name),
        meshes:meshes.map(m=>({name:m.name,triangles:m.getTotalIndices()/3,vertices:m.getTotalVertices(),
            hasSkin:!!m.skeleton,material:m.material?.name})),clips:reports,webGL:app.webGLVersion};
};
