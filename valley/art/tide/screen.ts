// Off-line camera using the same Babylon importer and portrait shader as the game.
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import type {AssetContainer} from '@babylonjs/core/assetContainer';
import '@babylonjs/loaders/glTF';
import {Daylight} from '../../src/light.ts';
import {dressStar} from '../../src/starSilk.ts';
import {portraits} from '../../src/starSilkFace.ts';

const canvas=document.createElement('canvas');
const engine=new Engine(canvas,true,{alpha:true,preserveDrawingBuffer:true,stencil:false},false);
document.body.appendChild(canvas);
const scene=new Scene(engine);
scene.useRightHandedSystem=true;
scene.clearColor.set(0,0,0,0);new Daylight(scene);
const rim=new DirectionalLight('Hair',new Vector3(-.68,-.42,1),scene);
rim.diffuse.set(.76,.84,1);rim.intensity=1.05;
const key=new DirectionalLight('Soft box',new Vector3(-.3,-.28,-1),scene);
key.diffuse.set(1,.94,.92);key.intensity=.66;key.specular.set(.1,.1,.1);
const cam=new FreeCamera('Front',new Vector3(0,.64,3.2),scene);
cam.minZ=.005;cam.setTarget(new Vector3(0,.6,0));
let asset:AssetContainer, current:string, mat:ReturnType<typeof dressStar>|undefined;

type Shot={id:string,base:string,clip?:string,t?:number,width:number,height:number,
  yaw?:number,tilt?:number,level?:number,span?:number,x?:number,lid?:number,smile?:number,dusk?:number,
  ortho?:boolean,plain?:boolean};
export async function draw(opts:Shot){
  const {id,base,clip,t=0,width,height,yaw=0,tilt=.036,level=.57,span=1.26,x=0}=opts;
  if(current!==base+id){
    asset?.dispose();
    asset=await LoadAssetContainerAsync(base+'party-'+id+'.glb',scene);
    mat=base!=='/input/'&&!opts.plain&&Object.hasOwn(portraits,id)?dressStar(asset,id as keyof typeof portraits):undefined;
    asset.addAllToScene();current=base+id;
    for(const a of asset.animationGroups)a.stop();
    await scene.whenReadyAsync();
  }
  mat?.setFloat('lid',opts.lid??0).setFloat('smile',opts.smile??0).setFloat('dusk',opts.dusk??0);
  if(clip){
    const g=asset.animationGroups.find(a=>a.name===clip);
    if(!g)throw Error('unknown clip '+clip);
    if(!g.isStarted){
      for(const a of asset.animationGroups)a.stop();
      g.start(false,1);g.pause();
    }
    g.goToFrame(g.from+(g.to-g.from)*t);
  }
  engine.setSize(width,height);
  cam.fov=span<.5?.17:.30;
  cam.mode=opts.ortho?1:0;
  cam.orthoLeft=-span*.5*width/height;cam.orthoRight=-cam.orthoLeft;
  cam.orthoTop=span*.5;cam.orthoBottom=-cam.orthoTop;
  const d=span/(2*Math.tan(cam.fov/2)),a=yaw*Math.PI/180;
  cam.position.set(x+d*Math.sin(a)*Math.cos(tilt),level+d*Math.sin(tilt),d*Math.cos(a)*Math.cos(tilt));
  cam.setTarget(new Vector3(x,level,0));
  scene.render();
  return canvas;
}
async function grid({cols,shots}:{cols:number,shots:Shot[]}){
  const {width:w,height:h}=shots[0];
  const atlas=document.createElement('canvas');
  atlas.width=w*cols;atlas.height=h*Math.ceil(shots.length/cols);
  const ctx=atlas.getContext('2d')!;
  ctx.fillStyle='#e3dedc';ctx.fillRect(0,0,atlas.width,atlas.height);
  for(let i=0;i<shots.length;i++){
    await draw(shots[i]);ctx.drawImage(canvas,i%cols*w,Math.floor(i/cols)*h);
  }
  return atlas.toDataURL('image/png');
}
Object.assign(window,{grid,draw,loaded:true});
