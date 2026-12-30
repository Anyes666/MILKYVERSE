import type {StarId} from '../characters.ts';
import {arrivalArt} from '../arrivalArt.ts';
import {crossing,voyageSeconds,type Reply} from './crossing.ts';
import {paperSeal} from '../paperSeals.ts';
export {prepareLake} from './lake.ts';

export function sailing(canvas:HTMLCanvasElement,focus:StarId,items:readonly Reply[],done:()=>void,effect?:(time:number)=>void){
  const paint=crossing(canvas,focus,items);
  let frame=0,now=0,last=0,previous=0;
  const tick=(ms:number)=>{
    if(!canvas.isConnected)return;
    if(document.hidden){previous=0;frame=requestAnimationFrame(tick);return;}
    const dt=previous?Math.min(.125,(ms-previous)/1000):0;
    now+=dt;previous=ms;
    if(!last||ms-last>=15){
      last=ms;
      paint(now);
      effect?.(now);
    }
    if(now<voyageSeconds)frame=requestAnimationFrame(tick);
    else done();
  };
  frame=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(frame);
}

/** A frame for the same live 3D model as in the dressing room. */
export function bloom(host:HTMLElement,id:StarId,still:boolean){
  const canvas=host.querySelector<HTMLCanvasElement>('.sf-ornament')!;
  const c=canvas.getContext('2d');
  if(!c)return ()=>{};
  const paint=arrivalArt(id);
  const mark=host.querySelector<HTMLElement>('.sf-enamel');
  if(mark)mark.append(paperSeal(id,184));
  let frame=0,began=0,painted=0;
  const tick=(ms:number)=>{
    if(!canvas.isConnected)return;
    frame=requestAnimationFrame(tick);
    if(document.hidden||ms-painted<(still?300:31))return;
    const side=canvas.clientWidth,size=Math.min(1336,Math.round(side*Math.min(devicePixelRatio||1,2)));
    if(!side||!size)return;
    const changed=canvas.width!==size;
    if(changed)canvas.width=canvas.height=size;
    else if(painted&&still)return;
    if(!began)began=ms;
    painted=ms;
    c.setTransform(size/side,0,0,size/side,0,0);
    c.clearRect(0,0,side,side);
    c.save();
    paint(c,side,(ms-began)*.001,still);
    c.restore();
  };
  frame=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(frame);
}
