import {limit,tau,type Canvas,type Mode,type Stage} from '../base.ts';
import {stationCall,manifest} from '../stationCalls.ts';
import {flip,forkX,islandY,length,platform,pointsX,quayX,slowKey,stopX,trackY,type Bit} from './chart.ts';
import {aligned,create,helpKey,inner,locked,proximity,type Dispatch,type Train} from './rules.ts';
import {box,current,gleam,gradient,label,line,local,oval,seabed,shape,type Ink} from './sea.ts';
import {amber,aqua,cab,call,island,navy,paper,umbrella} from './stock.ts';

type Anchor=[number,number];
const spawn:Anchor=[.044,islandY[1]],fork:Anchor=[forkX,islandY[1]];
const stop=(i:Bit):Anchor=>[stopX,trackY[i]];
const point=(i:Bit):Anchor=>[pointsX,trackY[i]];
const quay=(i:number):Anchor=>[quayX,islandY[i]];
const bits=[0,1] as const;
function drawRail(c:Ink,w:number,h:number,s:number,from:Anchor,to:Anchor,light:string|null,time:number){
  const a=from[0]*w,b=from[1]*h,x=to[0]*w,y=to[1]*h;
  const path=new Path2D();
  path.moveTo(a,b);path.bezierCurveTo(a+(x-a)/3,b,x-(x-a)/3,y,x,y);
  function rim(width:number,tone:string){
    c.lineWidth=width*s;c.strokeStyle=tone;c.stroke(path);
  }
  rim(25,'#04172bad');
  rim(19,'#0c2843');
  c.lineCap='butt';
  c.setLineDash([3*s,7*s]);
  rim(21,light?'#b28a69':'#507187');
  c.setLineDash([]);
  rim(14,light?'#ffdb9d':'#6992a2');
  rim(10,'#12293c');
  if(light){
    rim(7,light+'4d');rim(3.6,light);
    c.setLineDash([8*s,40*s]);c.lineDashOffset=(-time*35%48)*s;
    rim(3.7,paper);
    c.setLineDash([]);c.lineDashOffset=0;
  }
  c.lineCap='round';
}
function routes(c:Ink,w:number,h:number,s:number,car:Train,a:Dispatch,tint:string,outerTint:string,time:number){
  const bridge=a.run.bridge[car.side];
  const rail=(from:Anchor,to:Anchor,on:boolean)=>drawRail(c,w,h,s,from,to,on?tint:null,time);
  // The flyover is unlit while the depot and platform serve different trains.
  const outer=a.switches[car.side];
  const lane=outer.back&&!outer.aboard?outer.first:outer.branch??outer.first;
  drawRail(c,w,h,s,[0,islandY[1]],fork,inner(outer)?null:outerTint,time);
  for(const i of [flip(lane),lane])drawRail(c,w,h,s,fork,stop(i),i===lane?outerTint:null,time);
  if(a.next&&lane===outer.lane&&a.ticks-outer.switched<30){
    // A short trail of light follows the very same curve as the incoming cab.
    for(let i=0;i<4;i++){
      const u=(a.ticks-outer.switched-i*2)/24;
      if(u<=0||u>=1)continue;
      const [x,y]=position(outer,w,h,outer.fork+(outer.pickup-outer.fork)*u);
      local(c,x*w,y*h,s*(1-.18*i),()=>{
        gleam(c,0,0,22,outerTint+'bb');
        oval(c,0,0,6,6,'#b5fff6aa',paper,1.8);
        oval(c,-2,-2,2.2,2.2,paper);
      });
    }
  }
  for(const i of [flip(car.exit),car.exit]){
    for(const j of bits)rail(point(i),quay(i+j),i===car.exit&&j===car.second);
  }
  for(let k=0;k<islandY.length;k++)rail(quay(k),[.498,islandY[k]],k===car.exit+car.second);
  // Keep the occupied road on top of the flyover on the schematic.
  for(const i of [flip(lane),lane])rail(stop(i),point(bridge?flip(i):i),!a.next&&i===lane);
  if(bridge){
    for(const j of bits){
      const left=stopX*w+7*s,right=pointsX*w-7*s;
      for(const x of [left,right])oval(c,x,trackY[j]*h,4*s,4*s,navy,'#92b4c4',s*2);
    }
  }
  const inactive=flip(car.exit);
  local(c,pointsX*w,trackY[inactive]*h,s,()=>{
    oval(c,0,0,14,14,navy,'#57798c',2);
    oval(c,0,0,6,6,'#52748b');
  });
}
function position(car:Train,w:number,h:number,distance=car.at){
  function along(from:Anchor,to:Anchor,start:number,end:number){
    const n=limit((distance-start)/(end-start));
    const dx=to[0]-from[0],dy=to[1]-from[1];
    const slope=Math.atan2(6*dy*h*n*(1-n),dx*w);
    return [from[0]+dx*n,from[1]+dy*n*n*(3-2*n),slope*.61] as const;
  }
  if(distance<=car.fork)return along(spawn,fork,0,car.fork);
  if(distance<=car.pickup)return along(fork,stop(car.branch??car.first),car.fork,car.pickup);
  if(distance<=car.points)return along(stop(car.lane),point(car.exit),car.pickup,car.points);
  return along(point(car.exit),quay(car.exit+(car.spur??car.second)),car.points,length);
}
export function switchLamp(c:Ink,car:Train,a:Dispatch,tint:string,second:boolean,time:number){
  const active=!locked(car)&&inner(car)===second,closed=locked(car)||inner(car)&&!second;
  const linked=a.link===(second?2:1);
  const dir=second?car.second:car.first;
  const urgency=active&&proximity(car)<85&&(!a.guided||!aligned(car,a.run));
  const color=urgency?'#ff9376':tint;
  const r=closed?15:active?32:25;
  const pulse=.5+.5*Math.sin(time*7);
  if(active){
    gleam(c,0,0,65,color+(urgency?'db':'7e'));
    oval(c,0,0,r+5+pulse*4,r+5+pulse*4,'#00000000',color+'87',2.3);
  }
  if(!closed&&a.ticks-car.switched<20){
    const p=(a.ticks-car.switched)/20;
    c.save();c.globalAlpha=1-p;
    oval(c,0,0,r+24*p,r+24*p,'#00000000',paper,3);c.restore();
  }
  oval(c,0,2,r+3,r+3,'#041c33');
  oval(c,0,0,r,r,active?gradient(c,-r,r,paper,color):'#143451',closed?'#477c89':active?paper:tint,active?2.8:2.5);
  if(closed){
    line(c,'M-6 -1L-1 5L8 -5','#91cad7',3);
    return;
  }
  local(c,0,0,r/32,()=>{
    c.scale(1,dir?-1:1);
    line(c,'M-16 8 H-9 Q6 8 10 -12 M-2 -8L11 -14L16 -2',active?navy:tint,6);
  });
  if(active&&!a.next){
    c.beginPath();c.arc(0,0,r+5,-Math.PI/2,-Math.PI/2+tau*limit(proximity(car)/140));
    c.lineWidth=4;c.strokeStyle=paper;c.stroke();
  }
  if(a.next&&!second&&dir===car.lane){
    oval(c,-24,24,16,16,'#0b645b','#8effda',2.5);
    line(c,'M-32 23l6 7 11-13',paper,4);
  }
  if(linked)local(c,-24,-24,1,()=>{
    oval(c,0,0,16,16,'#5f3956','#ffc9b5',2);c.rotate(-.75);
    box(c,-12,-5,14,10,5,'#00000000','#ffe6cc',2.4);
    box(c,-2,-5,14,10,5,'#00000000','#ffe6cc',2.4);
  });
}

export function feedback(c:Ink,car:Train,a:Dispatch,w:number,h:number,s:number,color:string,project?:(x:number,y:number)=>Anchor){
  for(const at of [car.picked,car.arrived]){
    const u=(a.ticks-at)/45;
    if(u<0||u>=1)continue;
    const [x,y]=at===car.picked?stop(car.lane):quay(a.run.berth);
    const [px,py]=project?.(x,y)??[x*w,y*h];
    local(c,px,py,s,()=>{
      c.globalAlpha=1-u;
      oval(c,0,0,13+u*58,10+u*31,'#ffffff00',color,3);
      for(let k=0;k<10;k++){
        const theta=tau*k/10;
        local(c,60*u*Math.sin(theta),42*u*Math.cos(theta)-u*43,1-u*.6,()=>{
          shape(c,'M0 -8L3 -2L8 0L3 2L0 8L-3 2L-8 0L-3 -2Z',paper);
        });
      }
    });
  }
}
function board(c:Ink,a:Dispatch,w:number,h:number,s:number,time:number,stage:Stage){
  const t=stage.theme;
  for(const car of a.cars){
    const human=car.side===a.run.human,color=human?amber:aqua;
    const who=human?a.run.person:a.run.memory;
    const outer=a.switches[car.side],run=a.next?.run??a.run;
    const guest=car.side===run.human,tint=guest?amber:aqua;
    local(c,w*(car.side ? .912 : .088),h*.266,s,()=>{
      const fast=outer.speed===6;
      for(const x of [-41,41]){
        line(c,'M'+x+' -18v-86','#93d4d478',1.8);
        oval(c,x,-22,4,4,'#123249',tint);
      }
      box(c,-67,-20,134,40,12,'#08243be6',tint,1.7);
      box(c,-62,-15,35,30,8,tint);
      label(c,guest?'客':'忆',-44,-.5,22,navy);
      label(c,fast?'快车':'慢车',5,-.5,21,paper);
      local(c,43,0,car.side?-1:1,()=>{
        line(c,fast?'M-6 -6L0 0L-6 6 M4 -6L10 0L4 6':'M-2 -6L4 0L-2 6',tint,3);
      });
      if(a.bonus.id==='mio'&&!locked(car)){
        box(c,-67,24,134,33,10,navy,'#93d4d4',1.5);
        label(c,'内岔→'+platform[car.exit+car.second]+'台',0,40,22,paper);
      }
    });
    c.save();
    if(car.side){c.translate(w,0);c.scale(-1,1)}
    routes(c,w,h,s,car,a,color,tint,time);
    const [x,y,angle]=position(car,w,h);
    local(c,x*w,y*h,s,()=>{
      c.rotate(angle);
      if(car.back)c.scale(-1,1);
      cab(c,t,who,human,car.aboard,car.speed===6,car.back,time);
    });
    local(c,forkX*w,islandY[1]*h,s,()=>switchLamp(c,outer,a,tint,false,time));
    local(c,pointsX*w,trackY[car.exit]*h,s,()=>switchLamp(c,car,a,color,true,time));
    if(!outer.aboard)local(c,stopX*w,trackY[outer.lane]*h,s,()=>{
      if(car.side)c.scale(-1,1);
      call(c,t,guest?run.person:run.memory,guest,outer.lane?1:-1,time);
    });
    feedback(c,car,a,w,h,s,color);
    c.restore();
  }
  for(const [i,y] of islandY.entries())local(c,w*.5,h*y,s,()=>{
    island(c,t,a.leg.chapter,platform[i],i===a.run.berth,time);
  });
}

type Keys={keyX:number;keyY:number;textY:number;messageWidth:number};
export function controls(c:Ink,a:Dispatch,w:number,h:number,s:number,touch:boolean,keys?:Keys){
  local(c,w*.5,keys?.textY??h*.872,s,()=>{
    const lineText=stationCall(a);
    const missed=a.cars.every(locked)&&a.overshot;
    const next=a.next?.run;
    const message=missed?'本班折返　/　目标 · '+platform[a.run.berth]+'站台':
      next&&!a.guided?'下一班　'+next.person+' · '+next.memory+'　/　'+platform[next.berth]+'站台'+
        (next.link===2?' · 内岔联动':next.express?' · 右快':' · 左快'):
      lineText||manifest(a);
    const width=Math.min(keys?keys.messageWidth/s:676,Math.max(312,message.length*22+112));
    const accent=a.prepared?'#8effda':amber;
    box(c,-width/2,-23,width,46,23,next?'#12394bfa':'#071f32e6',next?accent:'#71b2ae',next?2.4:1.6);
    if(lineText){
      local(c,-width/2+28,0,.72,()=>umbrella(c));
      label(c,'澪',-width/2+65,0,22,amber);
      line(c,'M'+(-width/2+87)+' -10v20','#74a7a9',1.5);
    }
    label(c,message,lineText?39:0,0,Math.min(23,(width-(lineText?114:42))/message.length),next?accent:paper,650);
  });
  if(a.leg.chapter>1)local(c,keys?.keyX??w*helpKey.u,keys?.keyY??h*helpKey.v,s,()=>{
    box(c,-83,-30,166,60,30,'#061d33ef',a.assisted?aqua:'#93d4d4',2.5);
    if(a.assisted){
      local(c,-51,0,.8,()=>umbrella(c));
      label(c,'引导中',19,0,24,aqua);
    }else{
      oval(c,-50,0,22,22,'#18384c','#436371',2);
      label(c,touch?'?':'K',-50,1,touch?28:22,paper);
      label(c,'问路 ★★',23,0,22,paper);
    }
  });
  local(c,keys?w-keys.keyX:w*slowKey.u,keys?.keyY??h*slowKey.v,s,()=>{
    const color=a.slow?aqua:a.cool?'#a0bbc6':paper;
    box(c,-83,-30,166,60,30,'#061d33ef',a.slow?aqua:a.cool?'#53798a':amber,2.5);
    oval(c,-50,0,22,22,'#18384c','#436371',2);
    c.beginPath();c.arc(-50,0,22,-Math.PI/2,-Math.PI/2+tau*a.charge);
    c.lineWidth=3;c.strokeStyle=amber;c.stroke();
    if(touch){
      c.beginPath();c.moveTo(-50,-13);c.lineTo(-50,0);c.lineTo(-40,5);
      c.lineCap='round';c.lineWidth=3.1;c.strokeStyle=color;c.stroke();
      oval(c,-50,0,3,3,color);
    }else label(c,'E',-50,1,22,color);
    label(c,a.slow?'缓行中':a.cool?Math.ceil(a.cool/60)+' 秒':a.linked?'解联':'缓行',20,0,24,color);
  });
}
function paint(a:Dispatch,stage:Stage){
  let bg:HTMLCanvasElement|undefined,lastW=0,lastH=0;
  return {
    draw(_delta:number,{ctx:c,w,h,touch=false}:Canvas){
      const s=Math.min(w/1120,h/540),time=a.ticks/60;
      if(!bg||lastW!==w||lastH!==h){
        lastW=w;lastH=h;bg=document.createElement('canvas');
        const resolution=Math.min(2,c.canvas.width/w);
        bg.width=Math.round(w*resolution);bg.height=Math.round(h*resolution);
        const layer=bg.getContext('2d')!;
        layer.scale(resolution,resolution);
        seabed(layer,w,h,s,stage.theme,a.leg.seed,a.leg.chapter);
      }
      c.save();c.lineJoin=c.lineCap='round';
      c.drawImage(bg,0,0,w,h);
      current(c,w,h,s,stage.theme,time);
      board(c,a,w,h,s,time,stage);
      controls(c,a,w,h,s,touch);
      c.restore();
    },
    dispose(){bg=undefined},
  };
}
export const mode={dimension:2,create,paint} satisfies Mode<Dispatch>;

