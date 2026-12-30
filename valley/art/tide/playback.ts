// Fixed scale and distance. A cut only changes clips or the turntable heading.
// Evaluation is by absolute time so GPU cost cannot shorten a contact pose.
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import {Daylight} from '../../src/light.ts';
import {dressStar} from '../../src/starSilk.ts';
import {portraits} from '../../src/starSilkFace.ts';
import moves from './party-moves.json' with {type:'json'};

const W=1440,H=440;
const canvas=document.createElement('canvas');
const engine=new Engine(canvas,true,{alpha:true,preserveDrawingBuffer:true,stencil:false},false);
engine.setSize(W,H);
const scene=new Scene(engine);
scene.useRightHandedSystem=true;
scene.clearColor.set(0,0,0,0);new Daylight(scene);
const rim=new DirectionalLight('Hair',new Vector3(-.68,-.42,1),scene);
rim.diffuse.set(.76,.84,1);rim.intensity=1.05;
const key=new DirectionalLight('Soft box',new Vector3(-.3,-.28,-1),scene);
key.diffuse.set(1,.94,.92);key.intensity=.66;key.specular.set(.1,.1,.1);
const cam=new FreeCamera('Front',new Vector3(0,.912,4),scene);
cam.minZ=.005;cam.setTarget(new Vector3(0,.912,0));
cam.mode=1;cam.orthoTop=1.1;cam.orthoBottom=-1.1;
cam.orthoLeft=-3.6;cam.orthoRight=3.6;
const panel=document.createElement('canvas');
panel.width=W;panel.height=H+76;
const ctx=panel.getContext('2d')!;
const names=Object.keys(moves) as (keyof typeof moves)[];
async function actor(id:keyof typeof moves,i:number){
  const asset=await LoadAssetContainerAsync('/game/party-'+id+'.glb',scene);
  const body=new TransformNode(id,scene);
  body.position.x=(i-1.5)*1.8;
  body.scaling.setAll(moves[id].scale);
  const mat=Object.hasOwn(portraits,id)?dressStar(asset,id as keyof typeof portraits):undefined;
  mat?.setFloat('lid',0).setFloat('smile',0);
  asset.addAllToScene();
  for(const node of asset.rootNodes)node.parent=body;
  for(const a of asset.animationGroups)a.stop();
  return {body,asset,mat};
}
const players:Awaited<ReturnType<typeof actor>>[]=[];
async function setup(){
  for(const id of names)players.push(await actor(id,players.length));
  await scene.whenReadyAsync();
  return players.map(p=>({bones:p.asset.skeletons[0].bones.length,
    meshes:p.asset.meshes.filter(m=>m.getTotalVertices()>0).length,
    shader:!!p.mat,clips:p.asset.animationGroups.map(a=>a.name)}));
}
function frame({title,clip,angle,t,loop,slow=false}:{title:string,clip:string,angle:number,t:number,loop:boolean,slow:boolean}){
  for(const {body,asset} of players){
    const g=asset.animationGroups.find(a=>a.name===clip);
    if(!g)throw Error('Missing performance '+clip);
    if(!g.isStarted){
      for(const a of asset.animationGroups)a.stop();
      g.start(false,1);g.pause();
    }
    const fps=g.targetedAnimations[0].animation.framePerSecond;
    const len=g.to-g.from;
    g.goToFrame(g.from+(loop?(t*fps)%len:Math.min(t*fps,len)));
    body.rotation.y=-angle*Math.PI/180;
  }
  scene.render();
  const wash=ctx.createLinearGradient(0,0,0,H+76);
  wash.addColorStop(0,'#e7e3dc');wash.addColorStop(.73,'#faf7ef');wash.addColorStop(1,'#ddd4ca');
  ctx.fillStyle=wash;ctx.fillRect(0,0,W,H+76);
  ctx.fillStyle='#20384a';ctx.fillRect(0,0,W,46);
  ctx.fillStyle='#ffefd4';ctx.font='600 21px "Microsoft YaHei"';ctx.textAlign='left';
  ctx.fillText(title,25,31);
  ctx.textAlign='right';ctx.font='18px "Microsoft YaHei"';
  ctx.fillText('固定机位   '+angle+'°    /    '+(slow?'四分之一速':'原速')+'    /    '+clip,1416,31);
  ctx.textAlign='center';
  for(let i=0;i<names.length;i++){
    const x=(i+.5)*W/4;
    ctx.fillStyle='#23374719';ctx.beginPath();ctx.ellipse(x,448,85,10,0,0,2*Math.PI);ctx.fill();
    ctx.fillStyle='#20384a';ctx.font='600 19px "Microsoft YaHei"';
    ctx.fillText(moves[names[i]].name,x,H+57);
  }
  ctx.strokeStyle='#58472f4a';ctx.beginPath();ctx.moveTo(0,448.5);ctx.lineTo(W,448.5);ctx.stroke();
  ctx.drawImage(canvas,0,46);
  return panel.toDataURL('image/jpeg',.947);
}
Object.assign(window,{frame,setup,loaded:true});
