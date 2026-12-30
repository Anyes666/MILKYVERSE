import '@babylonjs/loaders/glTF/index.js';
import {course,JourneyRun} from '../../src/voyage/runner.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {target} from '../../src/voyage/wind/course.ts';
import {pilot} from './wind.ts';

const root=document.querySelector('.vd-screen')!;
let run;
const state=async()=>{
  const a=run.activity;
  a.sounds.length=0;
  for(let i=0;i<3;i++)run.render(.033);
  const scene=run.sky.stage.scene;
  await scene.whenReadyAsync();
  run.render(.033);
  const active=name=>scene.meshes.filter(m=>m.isEnabled()&&m.name.startsWith(name)).length;
  const overflow=['.vd-target','.vd-tip','.vd-notice'].map(q=>{
    const e=root.querySelector(q)!;
    return e.scrollWidth-e.clientWidth;
  });
  return {tick:a.ticks,...a.probe(),status:a.status,slot:a.rider.id,cat:active('小满'),papers:active('风信'),stars:a.meter().stars,overflow};
};
window.depart=async touch=>{
  const leg=makeLeg(1,'wind',[{id:'aster',style:'ember',rank:0},{id:'gale',style:'ember',rank:0},{id:'sunny',style:'haven',rank:0},{id:'milu',style:'haven',rank:0}]);
  root.innerHTML=course(leg,touch);
  run=new JourneyRun(root.querySelector('.vd-course'),leg,{},{mouth:()=>0,stop(){},call(){},say(){}},touch);
  await run.start();run.pause();run.ctl.enabled=true;
  if(!run.ready)throw Error('No stage');
  return state();
};
window.playUntil=async goal=>{
  const a=run.activity,start=a.ticks;
  if(goal==='swap'){a.step(run.ctl.read());return state();}
  while(a.status==='playing'&&a.ticks-start<a.leg.span*2){
    const m=a.mark;
    const o=pilot(a);o.evade=o.dash=false;
    delete o.slot;
    if(m&&goal==='catch'&&a.next===0){
      const dx=target(m,a.ticks+4).x-a.x-a.vx*.043-m.side*(a.spread+.66);
      o.x=Math.abs(dx)>.14?Math.sign(dx)*Math.SQRT1_2:0;
      o.z=o.x?Math.SQRT1_2:1;
    }
    if(goal==='cover'&&(m?.kind==='hurdle'||m?.kind==='swoop'))o.press=o.act=!m.high;
    a.step(o);
    if(goal==='catch'&&a.pounce===34||goal==='fold'&&a.fold||
      goal==='letters'&&a.mail===2||goal==='cover'&&a.saves&&a.ticks-a.shieldAt===15)break;
  }
  return state();
};
window.finish=()=>run.dispose();
