import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {limit,tau,type Canvas,type Mode,type Stage} from '../base.ts';
import {create,type Wind} from './rules.ts';
import {palette} from './brush.ts';
import {landscape} from './scenery.ts';
import {costume,marks} from './objects.ts';
import {postmark} from './airmail.ts';
import {target} from './course.ts';

function slipstream(canvas:Canvas,a:Wind,camera:Stage['camera']){
  const {ctx,w,h,top}=canvas;
  ctx.save();
  const drive=a.stride/300,force=limit((drive-.83)*5)*(a.burst?1:.52);
  if(force){
    ctx.lineCap='round';
    for(let i=0;i<23;i++){
      const phi=tau*i/23,age=(a.ticks*.034+i*.618)%1;
      const x=Math.cos(phi)*w*.57,y=Math.sin(phi)*h*.58,r=.64+.5*age;
      ctx.beginPath();
      ctx.moveTo(w*.5+r*x,h*.41+r*y);
      ctx.lineTo(w*.5+(r+.15)*x,h*.41+(r+.15)*y);
      ctx.strokeStyle=i%2?'#98fff4':'#fff8cb';
      ctx.lineWidth=1.5;
      ctx.globalAlpha=.67*force*Math.sin(Math.PI*age);
      ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  postmark(canvas,a);
  const m=a.mark;
  if(m?.kind==='relay'){
    // A short bearing survives the near-camera crop when a rider is
    // parked on the opposite side from the next lantern.
    const p=target(m,a.ticks);
    const dist=m.z-a.z;
    camera.getViewMatrix();camera.getProjectionMatrix();
    const lamp=new Vector3(a.track.x(m.z)+p.x,a.track.y(m.z)+p.h+(m.high?.88:1.76),-m.z);
    const ndc=Vector3.TransformCoordinates(lamp,camera.getTransformationMatrix());
    const x=limit((1+ndc.x)*w*.5,58,w-58),scale=limit(h/630,.8,1.13);
    const y=top+Math.min(26,h*.055);
    const align=Math.abs(a.x-p.x)<=a.spread&&Math.abs(a.h-p.h)<=1.96+a.mercy*.5;
    ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.fillStyle='rgba(30,27,60,.86)';
    ctx.beginPath();ctx.roundRect(-52,-14,104,28,14);ctx.fill();
    ctx.fillStyle=align?'#87ffe1':'#ffdc87';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 15px "Microsoft YaHei", sans-serif';
    const dir=Math.abs(a.x-p.x)<=a.spread?'':p.x<a.x?'← ':'→ ';
    ctx.fillText(dir+(m.high?'高灯':'低灯')+' '+Math.ceil(dist)+' m',0,0);
  }
  ctx.restore();
}

function paint(a:Wind,stage:Stage){
  const {scene,camera,low}=stage,{track}=a;
  if(!stage.field){
    scene.fogStart=low?23:32;
    scene.fogEnd=low?86:119;
  }
  const colors=palette(stage),land=landscape(stage,colors.mat,a);
  const gates=marks(a,colors.mat),actor=costume(a,stage,colors.mat);
  const focus=new Vector3();
  let thrust=0;
  return {
    draw(dt:number,canvas:Canvas){
      const t=a.ticks/60,z=a.z;
      thrust+=((a.burst?1:a.boost?.46:0)*a.stride/300-thrust)*limit(dt*6.7);
      const lamp=a.mark;
      const rescue=lamp?.kind==='relay'?limit((16-(lamp.z-z))/13)*(1-a.stride/300):0;
      const back=(stage.field?8.28:7.12)+thrust*.49+rescue;
      camera.fov=(stage.field?1.024+limit(1.55-canvas.w/canvas.h)*.43:.872)+.118*thrust+.12*rescue;
      camera.position.set(track.x(z-back)+a.x*(.73-.21*rescue),track.y(z-back*.82)+(stage.field?5.74:3.84)+a.h*.86,-z+back);
      const tilt=lamp?.high?1.58:-.47;
      focus.set(track.x(z+8.1)+a.x*(.34-.21*rescue),track.y(z+8.1)+.93+a.h*.61+tilt*rescue,-z-8.1);
      camera.setTarget(focus);
      colors.update(t);land.update();gates.update();actor.update(t);
      slipstream(canvas,a,camera);
    },
    dispose(){actor.dispose();gates.dispose();land.dispose();colors.mat.dispose();}
  };
}
export const mode={dimension:3,create,paint} satisfies Mode<Wind>;
