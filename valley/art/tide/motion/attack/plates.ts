// Off-line pose inspection only. No gameplay script, storage or simulated combat.
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import {Daylight,PortraitLights} from '../../../../src/light.ts';
import {fitLens} from '../../../../src/acting.ts';
import {dressStar} from '../../../../src/starSilk.ts';
import {frame} from '../../../../src/voyage/dialogueCast.ts';
import {characters,isStar,type CharacterId} from '../../../../src/characters.ts';
import {startReview} from './review.ts';

const canvas=document.createElement('canvas'), tile=232, strip=tile+24;
const engine=new Engine(canvas,true,{alpha:true,preserveDrawingBuffer:true,stencil:false},false);
engine.setSize(tile*2,tile*2);
const scene=new Scene(engine);
scene.useRightHandedSystem=true;
scene.clearColor.set(0,0,0,0);
const day=new Daylight(scene),soft=new PortraitLights(scene);
day.update(.09);
const camera=new FreeCamera('检查镜头',new Vector3(0,1,4),scene);
camera.minZ=.005;
camera.fov=.23;
const names=['第一击','第二击','第三击','蓄力','战技','爆发'];
const labels=['原版 · 主姿','起手','蓄势','主姿','余势','收招','侧面 · 主姿','背面 · 主姿'];
const rows=['light','follow','finish','charged','cast','ultimate'] as const;

async function expose(id:CharacterId){
  const c=characters[id], sheet=document.createElement('canvas'),ctx=sheet.getContext('2d')!;
  sheet.width=tile*labels.length;
  sheet.height=6*strip+72;
  ctx.fillStyle='#102133';
  ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.fillStyle='#f7d59d';
  ctx.font='bold 24px Microsoft YaHei';
  ctx.fillText(c.name+'   /   '+id,12,28);
  ctx.fillStyle='#bbdfea';
  ctx.font='15px Microsoft YaHei';
  ctx.fillText('同一镜头，关闭特效。主姿取原招式配置时刻，起手取第 1 步。蓄力原版沿用旧映射。',370,28);
  ctx.font='bold 18px Microsoft YaHei';
  labels.forEach((t,i)=>ctx.fillText(t,i*tile+14,61));
  const base=frame[id][2];
  const azimuth=['brook','dune','gale','aban','verna','mio','serenna'].includes(id)?-Math.PI/4:Math.PI/4;
  for(const before of [true,false]){
    const model=await LoadAssetContainerAsync('/'+(before?'before':'after')+'/party-'+id+'.glb',scene);
    if(id==='aban')fitLens(model);
    if(isStar(id))dressStar(model,id).setFloat('smile',0).setFloat('lid',0).setFloat('talk',0).setFloat('dusk',.09);
    model.addAllToScene();
    for(const group of model.animationGroups)group.stop();
    await scene.whenReadyAsync();
    for(let i=0;i<rows.length;i++){
      const slot=rows[i];
      const name=slot==='charged'?(before&&!isStar(id)?c.finish.clip:'Charged'):c[slot].clip;
      const length=slot==='charged'?.65:c[slot].frames/24.;
      const h=slot==='charged'?.34:c[slot].hit/24.;
      const group=model.animationGroups.find(a=>a.name===name)!;
      group.start(false,1);group.pause();
      for(const col of before?[0]:[1,2,3,4,5,6,7]){
        const age=[h,1/60,h*.51,h,h+.28*(length-h),h+.77*(length-h),h,h][col];
        group.goToFrame(group.from+(group.to-group.from)*age/length);
        const angle=col===6?Math.sign(azimuth)*1.57:col===7?Math.PI:azimuth;
        const span=({brook:1.78,dune:1.62,egg:1.95,mouse:1.56,mio:1.83,verna:1.61} as Record<string,number>)[id]??1.44;
        const d=base*span/(2*Math.tan(camera.fov/2));
        const level=.52*base;
        camera.position.set(d*Math.sin(angle),level+d*.124,d*Math.cos(angle));
        camera.setTarget(new Vector3(0,level,0));
        soft.update(camera.position,Vector3.Zero(),.09,false);
        scene.render();scene.render();
        const x=col*tile,y=i*strip+72;
        ctx.fillStyle=before?'#546377':col===3?'#316565':'#344d62';
        ctx.fillRect(x+1,y,tile-2,tile);
        ctx.fillStyle='#213b4b';
        ctx.beginPath();ctx.ellipse(x+tile*.5,y+tile*(.5+.52/span),53,7,0,0,Math.PI*2);ctx.fill();
        ctx.drawImage(canvas,x,y,tile,tile);
        ctx.fillStyle=before?'#ccd7e4':'#d5edee';
        ctx.font='14px Microsoft YaHei';
        ctx.fillText(names[i]+'    '+(age*1000).toFixed(0)+' ms',x+12,y+tile+17);
      }
      group.stop();
    }
    model.dispose();
  }
  return sheet.toDataURL('image/webp',.91);
}
if(location.pathname==='/review')startReview(engine,scene,camera,day,soft);
else Object.assign(window,{expose});

