import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {FieldContext} from '../../field/live.ts';
import type {FieldMachine} from '../../field/machine.ts';
import {themeFor} from '../themes.ts';
import {limit,type Canvas,type Theme} from '../base.ts';
import {ferryX,forkX,islandY,platform,pointsX,slowKey,trackY} from './chart.ts';
import {helpKey,inner,locked,type Dispatch} from './rules.ts';
import {box,gleam,label,line,local,oval,type Ink} from './sea.ts';
import {amber,aqua,call,crest,guest,navy,paper,recollection} from './stock.ts';
import {controls,feedback,switchLamp} from './index.ts';
import {railway} from './fieldModel.ts';
import {carriage,fork,framing,height,nearest,node,point,station,stop,type Hit} from './fieldTrack.ts';

type Frame=ReturnType<typeof framing>;
function platforms(c:Ink,a:Dispatch,t:Theme,{project,ui}:Frame){
  for(const [i,name] of platform.entries()){
    const lit=i===a.run.berth,{x,y}=project(station(i),.18);
    local(c,x,y,ui,()=>{
      if(lit){
        gleam(c,0,-12,86,t.gold+'ab');
        oval(c,0,-37,20,20,navy,amber,2);
        local(c,0,-37,.66,()=>crest(c,a.leg.chapter,t));
      }
      box(c,-22,-15,44,32,9,lit?amber:navy,lit?paper:'#77a6b4',2);
      label(c,name,0,0,24,lit?navy:'#a3d6dd');
    });
  }
}
function signals(canvas:Canvas,a:Dispatch,t:Theme,frame:Frame,hits:Hit[]){
  const {ctx:c,w,h,touch}=canvas,{project,ui,keyScale,keyX,keyY}=frame;
  const time=a.ticks/60,run=a.next?.run??a.run;
  platforms(c,a,t,frame);
  for(const car of a.cars){
    const side=car.side,outer=a.switches[side];
    const human=side===a.run.human,color=human?amber:aqua;
    const passenger=side===run.human,tint=passenger?amber:aqua;
    const tag=project(node(side,.075,.306),.17);
    const badge=limit(ui,.59,1.1);
    const tagY=w<540&&h>w?project(fork(side)).y-2.15*frame.scale:tag.y;
    local(c,side?Math.min(w-70*badge,tag.x):Math.max(70*badge,tag.x),tagY,badge,()=>{
      box(c,-67,-19,134,38,12,navy,tint,2);
      box(c,-62,-14,33,28,8,tint);
      label(c,passenger?'客':'忆',-45,0,22,navy);
      label(c,outer.speed===6?'快车':'慢车',3,0,21,paper);
      local(c,43,0,1,()=>{
        if(side)c.scale(-1,1);
        line(c,outer.speed===6?'M-6 -6L0 0L-6 6 M4 -6L10 0L4 6':'M-2 -6L4 0L-2 6',tint,3);
      });
      if(a.bonus.id==='mio'&&!locked(car)){
        box(c,-67,-55,134,32,10,navy,'#93d4d4',1.5);
        label(c,'内岔→'+platform[car.exit+car.second]+'台',0,-39,21,paper);
      }
    });
    if(!outer.aboard){
      const {x,y}=project(stop(side,outer.lane),.09);
      local(c,x,y,ui,()=>call(c,t,passenger?run.person:run.memory,passenger,outer.lane?1:-1,time,Math.max(1,.6/ui)));
    }
    const {p,angle}=carriage(car),train=project(p,.46);
    if(car.aboard)local(c,train.x,train.y,ui*.8,()=>{
      oval(c,0,0,23,23,navy,color,2);
      local(c,0,1,.88,()=>human?guest(c,t,a.run.person):recollection(c));
    });
    const d=car.back?-1:1;
    const lamp=project([p[0]+d*Math.cos(angle)*.35,p[1]+.21,p[2]+d*Math.sin(angle)*.35]);
    gleam(c,lamp.x,lamp.y,ui*32,car.back?'#ff5034f0':'#fff1a6af');
    if(a.next&&outer.first===outer.lane){
      for(let k=0;k<4;k++){
        const u=(a.ticks-outer.switched-k*2)/24;
        if(u<=0||u>=1)continue;
        const {x,y}=project(carriage(outer,outer.fork+u*(outer.pickup-outer.fork)).p,.08);
        gleam(c,x,y,19*ui,tint+'bb');
        oval(c,x,y,(6-k)*ui,(6-k)*ui,paper);
      }
    }
    for(const second of [false,true]){
      const who=second?car:outer;
      const {x,y}=project(second?point(side,car.exit):fork(side),.055);
      const active=!locked(who)&&inner(who)===second;
      local(c,x,y,ui,()=>{
        if(side)c.scale(-1,1);
        switchLamp(c,who,a,second?color:tint,second,time);
        if(active&&!touch){
          if(side)c.scale(-1,1);
          const off=second?0:(side?1:-1)*(a.next?55:44),dy=second?(car.exit?-51:51):30;
          oval(c,off,dy,14,14,navy,paper,1.5);
          label(c,side?'D':'A',off,dy,18,paper);
        }
      });
      if(locked(who)||(!second&&inner(who)))continue;
      const radius=Math.max(touch?24:18,ui*(active?43:34));
      hits.push({x,y,rx:radius,ry:radius,command:{u:ferryX(side,second?pointsX:forkX),v:second?trackY[car.exit]:islandY[1]}});
    }
    feedback(c,car,a,w,h,ui,color,(u,v)=>{
      const {x,y}=project(node(side,u,v),.16);return [x,y];
    });
  }
  controls(c,a,w,h,keyScale,!!touch,frame);
  const key={rx:keyScale*85,ry:Math.max(23,keyScale*31),y:keyY};
  if(a.leg.chapter>1)hits.push({...key,x:keyX,command:helpKey});
  hits.push({...key,x:w-keyX,command:slowKey});
}

export function railMachine(ctx:FieldContext,a:Dispatch):FieldMachine{
  const {site}=ctx,theme=themeFor(a.leg.chapter);
  const origin=new Vector3(site.x,site.y+height,-site.z);
  const model=railway(ctx.ui.view.scene,origin,a,theme);
  const hits:Hit[]=[];
  let width=0,screenHeight=0;
  return {
    draw(_dt,canvas){
      const {ctx:c,w,h}=canvas;
      width=w;screenHeight=h;hits.length=0;
      const frame=framing(canvas),{sin,cos,distance,lift,fov}=frame;
      const target=origin.add(new Vector3(0,cos*lift,-sin*lift));
      const eye=target.add(new Vector3(0,sin*distance,cos*distance));
      model.update(frame.spread,frame.depth);
      c.save();c.lineCap=c.lineJoin='round';
      signals(canvas,a,theme,frame,hits);
      c.restore();
      return {target,eye,fov,hideHero:true};
    },
    read(input){
      if(!input.tap)return input;
      const tap=nearest(hits,input.tap.u*width,input.tap.v*screenHeight);
      return {...input,tap};
    },
    dispose(){hits.length=0;model.dispose()},
  };
}
