import {Engine} from '@babylonjs/core/Engines/engine';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/loaders/glTF';
import {skyStage} from '../../src/voyage/skylight.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {Riders} from '../../src/voyage/riders.ts';
import {games} from '../../src/voyage/modes.ts';
import type {Art,Activity,Route,Orders} from '../../src/voyage/base.ts';
import {pilot as trail} from './trail.ts';
import {pilot as tide} from './tide.ts';
import {pilot as wind} from './wind.ts';
import {pilot as trace} from './trace.ts';
import {pilot as watch} from './watch.ts';
import {pilot as toll} from './arrival.ts';

const root=document.querySelector<HTMLCanvasElement>('#main')!,overlay=document.querySelector<HTMLCanvasElement>('#overlay')!;
const ctx=overlay.getContext('2d')!;
const query=new URL(location.href).searchParams;
const low=query.has('low'),w=innerWidth,h=innerHeight;
root.width=overlay.width=w;root.height=overlay.height=h;
const engine=new Engine(root,!low,{preserveDrawingBuffer:true,stencil:false,
  disableWebGL2Support:query.has('gl1'),alpha:false},false);
const pilots={trail,tide,wind,trace,watch,toll};
const raf=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));

async function frame(id:number,mode:Exclude<Route,'loom'|'rail'>|'sky',at:number,actors:boolean,repeat=3){
  const route=mode==='sky'?'trail':mode;
  const leg=makeLeg(id,route);
  const {stage,finish,time}=skyStage(engine,leg,low);
  const {scene:s,camera:c}=stage;
  const game=games[route],a=game.create(leg);
  let art:Art|undefined,riders:Riders|undefined;
  if(mode!=='sky'){
    art=game.paint(a,stage);
    if(actors){
      riders=new Riders(stage);await riders.load(a);
    }
    const step=pilots[mode] as (a:Activity)=>Orders;
    for(let i=0;i<at&&a.status==='playing';i++)a.step(step(a));
  }else{
    c.position.set(0,2,0);c.setTarget(new Vector3(.06,2.117,-1));c.fov=.79;
  }
  finish();
  const card={ctx,w,h,top:Math.max(46,Math.min(72,h*.11)),bottom:Math.min(155,Math.max(67,h*.195))};
  function draw(){
    ctx.clearRect(0,0,w,h);ctx.save();art?.draw(1/60,card);ctx.restore();
    time((mode==='sky'?at:a.ticks)/60);
    riders?.draw(a,1/60,()=>0);
    engine._drawCalls.fetchNewFrame();s.render();
  }
  draw();await s.whenReadyAsync();
  draw();await raf();
  const stamps=[performance.now()];
  for(let i=0;i<repeat;i++){draw();await raf();stamps.push(performance.now());}
  const pos=c.position.asArray();
  const f=c.getTarget().subtract(c.position).normalize().asArray();
  const r={id,chapter:leg.chapter,mode,at,frames:a.ticks,pose:a.pose?.(),
    triangles:Math.round(s.getActiveIndices()/3),draws:engine._drawCalls.current,
    geometry:s.meshes.length,materials:s.materials.length,gl:engine.webGLVersion,
    camera:pos,look:f,field:c.fov,skyRatio:Math.max(0,.5+f[1]/(2*Math.tan(c.fov/2)*Math.sqrt(1-f[1]*f[1]))),
    frameGaps:stamps.slice(1).map((t,i)=>Math.round((t-stamps[i])*10)/10)};
  art?.dispose?.();
  s.dispose();
  if(engine.scenes.length)throw Error('航段卸载后仍有场景');
  return r;
}
Object.assign(window,{frame});
