// Fixed-lens turntable for the actual GLB. Only used by atelier.py and the art checks.
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import {Daylight} from '../../src/light.ts';
import {dressStar} from '../../src/starSilk.ts';
import {portraits} from '../../src/starSilkFace.ts';
const doc=document;
const canvas=doc.createElement('canvas');
const e=new Engine(canvas,true,{alpha:true,preserveDrawingBuffer:true,stencil:false},false);
doc.body.appendChild(canvas);
const scene=new Scene(e);scene.useRightHandedSystem=true;
scene.clearColor.set(0,0,0,0);new Daylight(scene);
const rim=new DirectionalLight('Hair',new Vector3(-.68,-.42,1),scene);
rim.diffuse.set(.76,.84,1);rim.intensity=1.05;
const key=new DirectionalLight('Soft box',new Vector3(-.3,-.28,-1),scene);
key.diffuse.set(1,.94,.92);key.intensity=.66;key.specular.set(.1,.1,.1);
const cam=new FreeCamera('Front',new Vector3(0,.64,3.2),scene);
cam.minZ=.005;cam.fov=.33;cam.setTarget(new Vector3(0,.6,0));
let asset:any, current:any;
const draw=(window as any).draw=async(opts:any)=>{
  const {id,base,clip,t,width=400,height=640,yaw=0,tilt=.04,level=.57,span=1.24,x=0,bg=''}=opts;
  if(current!==base+id){
    asset?.dispose();
    asset=await LoadAssetContainerAsync(base+'party-'+id+'.glb',scene);if(!opts.plain&&Object.hasOwn(portraits,id))dressStar(asset,id).setFloat('lid',opts.lid??0).setFloat('smile',opts.smile??0);asset.addAllToScene();
    current=base+id;
    for(const a of asset.animationGroups)a.stop();
    await scene.whenReadyAsync();
  }
  if(clip){
    for(const g of asset.animationGroups)g.stop();
    const g=asset.animationGroups.find((a:any)=>a.name===clip);
    if(!g)throw Error('unknown clip '+clip);
    g.start(false,1);g.pause();g.goToFrame(g.from+(g.to-g.from)*(t||0));
  }
  e.setSize(width,height);
  const d=span/(2*Math.tan(cam.fov/2));
  cam.position.set(x+d*Math.sin(yaw)*Math.cos(tilt),level+d*Math.sin(tilt),d*Math.cos(yaw)*Math.cos(tilt));
  cam.setTarget(new Vector3(x,level,0));
  scene.render();scene.render();
  return canvas.toDataURL('image/png');
};
(window as any).grid=async({cols,shots,bg='#eee7e4'})=>{
  const {width:w,height:h}=shots[0];
  const atlas=document.createElement('canvas');
  atlas.width=w*cols;atlas.height=h*Math.ceil(shots.length/cols);
  const ctx=atlas.getContext('2d')!;
  ctx.fillStyle=bg;ctx.fillRect(0,0,atlas.width,atlas.height);
  for(let i=0;i<shots.length;i++){
    await draw(shots[i]);ctx.drawImage(canvas,i%cols*w,Math.floor(i/cols)*h);
  }
  return atlas.toDataURL('image/png');
};
(window as any).loaded=true;
