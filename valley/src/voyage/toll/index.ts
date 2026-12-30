import {Vector3,Vector4,Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {Viewport} from '@babylonjs/core/Maths/math.viewport.js';
import {limit,tau,type Canvas,type Mode,type Point,type Stage} from '../base.ts';
import {captain} from './captain.ts';
import {court} from './court.ts';
import {effects,porch} from './effects.ts';
import {cream,glaze,sun} from './kiln.ts';
import {create,type Toll} from './rules.ts';
import {gathering,inSweep,movingPad,type Spot} from './score.ts';

const mint='#78fffe',danger='#ff507a';
type XY={x:number;y:number};
type Project=(p:Spot,y?:number)=>XY;

// Trace the actual route, including the ellipse clamp near the rail.
// The dots ahead disappear as the paw or clock arrives at each point.
function trail(c:CanvasRenderingContext2D,a:Toll,project:Project,k:number){
  const paw=a.stroke.kind==='救';
  if((paw?a.linked:a.stroke.kind!=='针'||a.counter)||a.travel===1)return;
  c.save();
  c.fillStyle=paw?mint:sun;c.strokeStyle='#201d42';c.lineWidth=k*1.4;
  for(let j=12;j>12*a.travel;j--){
    const p=project(movingPad(a.stroke,j/12,paw));
    c.beginPath();c.arc(p.x,p.y,k*(j===12?4:2.8),0,tau);c.stroke();c.fill();
  }
  c.restore();
}

function shelter(c:CanvasRenderingContext2D,a:Toll,project:Project,k:number){
  const rain=a.stroke.kind==='雨'&&a.ready,shield=a.stroke.kind==='盾'&&a.ready;
  if(!rain&&!shield&&!a.steady&&!a.ward&&!a.misled)return;
  const p=project(a.hero,rain?2.12:.94),r=k*37;
  c.save();c.translate(p.x,p.y);c.scale(r,r);c.lineWidth=.054;c.lineCap='round';
  if(a.misled){
    c.strokeStyle=danger;
    c.beginPath();c.ellipse(0,0,.72,.32,-.28,0,tau);c.stroke();
    c.beginPath();c.moveTo(.56,-.49);c.lineTo(.85,-.2);c.moveTo(.85,-.49);c.lineTo(.56,-.2);c.stroke();
  }else if(rain){
    for(let j=0;j<6;j++){
      const x=Math.cos(j*tau/12),u=Math.cos((j+1)*tau/12);
      c.beginPath();c.moveTo(0,-.46);c.quadraticCurveTo(.78*x,-.43,x,.11);
      c.quadraticCurveTo((x+u)*.5,-.08,u,.11);c.quadraticCurveTo(u*.78,-.43,0,-.46);
      c.fillStyle=j%2?'#ffbe43cf':'#fff5d5d6';c.fill();
    }
    c.strokeStyle=cream;c.beginPath();c.arc(0,-.5,.055,0,tau);c.stroke();
  }else if(a.steady){
    c.scale(-a.stroke.sign,1);
    c.strokeStyle=sun;
    for(let j=-1;j<=1;j++){
      c.beginPath();c.moveTo(.42,j*.14);c.quadraticCurveTo(.96,j*.24,1.06-Math.abs(j)*.13,j*.56-.12);c.stroke();
    }
  }else{
    c.strokeStyle=shield?sun:mint;c.fillStyle=shield?'#ffcf4318':'#41fff411';
    c.beginPath();c.moveTo(0,-1.08);
    for(const d of [1,-1]){
      c.lineTo(.87*d,-.65);c.quadraticCurveTo(.82*d,.68,0,1.08);
      if(d===1)c.moveTo(0,-1.08);
    }
    c.fill();c.stroke();
  }
  c.restore();
}

function ink(a:Toll,stage:Stage,canvas:Canvas,flight:{launch:(t:number)=>Point;fraction:number},socket:Point){
  const {ctx:c,w,h,top,bottom}=canvas;
  const matrix=stage.camera.getTransformationMatrix(),id=Matrix.IdentityReadOnly;
  const screen=new Viewport(0,0,w,h);
  const project:Project=(p,y=.09)=>{
    const q=Vector3.Project(new Vector3(p.x,y,-p.z),id,matrix,screen);
    return {x:q.x,y:q.y};
  };
  const k=limit(stage.field?Math.min(h/600,w/483):h/600,.62,1.85),time=a.ticks/60;
  const glow=(p:XY,r:number,tint:string,power:number)=>{
    const light=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    light.addColorStop(0,tint);light.addColorStop(.31,tint+'a6');light.addColorStop(1,tint+'00');
    c.globalAlpha=power;c.fillStyle=light;c.fillRect(p.x-r,p.y-r,r*2,r*2);
    c.globalAlpha=1;
  };
  const star=(p:XY,r:number,color:string,rotation:number)=>{
    c.save();c.translate(p.x,p.y);c.rotate(rotation);
    c.beginPath();
    for(let i=0;i<8;i++){
      const x=Math.cos(tau*i/8)*r,y=Math.sin(tau*i/8)*r;
      c.lineTo(i%2?x*.23:x,i%2?y*.23:y);
    }
    c.closePath();c.fillStyle=color;c.fill();c.restore();
  };
  const label=(p:XY,title:string,dye:string,raise:number)=>{
    c.save();
    const font=Math.max(12,Math.round(k*14));
    c.font='700 '+font+'px "Microsoft YaHei",sans-serif';
    const full=c.measureText(title).width+font*1.13,q=font*1.8;
    const y=limit(p.y-raise*k,top+q*.65,h-bottom+q*.64);
    c.translate(stage.field?limit(p.x,full*.5+3,w-full*.5-3):p.x,y);
    c.beginPath();c.roundRect(-full*.5,-q*.5,full,q,5*k);c.fillStyle='#14152ced';c.fill();
    c.lineWidth=k*1.12;c.strokeStyle=dye;c.stroke();
    c.fillStyle=dye;c.textAlign='center';c.textBaseline='middle';c.fillText(title,0,.3);
    c.restore();
  };
  const blow=(src:XY,age:number,color:string)=>{
    if(age<0||age>29)return;
    const phase=age/29,p=1-(1-phase)**3;
    c.save();c.globalCompositeOperation='lighter';
    glow(src,k*(40+74*p),color,(1-phase)**2*.86);
    c.strokeStyle=color;c.globalAlpha=(1-phase)*.7;c.lineWidth=k*(1-phase)*3.46;
    c.beginPath();c.ellipse(src.x,src.y,k*90*p,k*54*p,0,0,tau);c.stroke();
    for(let j=0;j<(stage.low?12:22);j++){
      const angle=j*2.4+src.x*.01,q=p*k*(39+(j*17)%81);
      const x=src.x+q*Math.sin(angle),y=src.y+q*.67*Math.cos(angle)+18*phase*phase;
      c.globalAlpha=1-phase;
      if(j%2)star({x,y},(3+j%5)*k*(1-phase),cream,angle);
      else{
        c.beginPath();c.moveTo(x,y);c.lineTo(x-16*k*Math.sin(angle),y-16*k*Math.cos(angle));c.stroke();
      }
    }
    c.restore();
  };
  c.save();
  const mouth=project(socket,socket.y);
  if(!stage.field){
    const vignette=c.createRadialGradient(w/2,h*.48,h*.46,w/2,h*.49,w*.59);
    vignette.addColorStop(0,'#170f3100');vignette.addColorStop(1,'#100c32a1');
    c.fillStyle=vignette;c.fillRect(0,0,w,h);
  }
  c.save();c.globalCompositeOperation='lighter';
  glow(mouth,k*(32+6*Math.sin(time*5.76)),sun,.6);
  if(a.finale){
    for(let j=0;j<gathering.length;j++){
      if(j*2>a.progress)break;
      const lamp=porch(j),q=project(lamp,lamp.y);
      const active=a.progress===j*2||a.progress===j*2+1;
      glow(q,k*(active?31:19),sun,active?.76:.58);
      star(q,k*(active?11:5),cream,.3+Math.sin(j+time)*.22);
    }
  }
  // Motes travel up and down on the night route, then fold back into the
  // horizontal traffic of the station bridge.
  for(let j=0;j<(stage.field?12:stage.low?17:48);j++){
    const drift=a.stroke.kind==='火'?a.stroke.sign:0;
    const x=w*((j*.382+.021*Math.sin(time+j)+1+(time*.38*drift)%1)%1);
    const y=h*(1-((j*.618+time*.061)%1));
    c.globalAlpha=.37+.26*Math.sin(time*2+j);
    if(drift||a.stroke.kind==='雨'){
      c.strokeStyle=cream;c.lineWidth=1.17*k;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+drift*31*k,y+(drift?1:-18)*k);c.stroke();
    }else star({x,y},k*(j%4+1.9),j%3?cream:mint,j+.8*time);
  }
  c.globalAlpha=1;
  const {launch,fraction}=flight;
  const comet=launch(fraction),origin=project(comet,comet.y);
  const gold=a.returning?mint:'#ffd741';
  c.lineCap='round';
  for(let j=1;j<=13;j++){
    const f=Math.max(0,fraction-j*(a.returning?.024:.013));
    const p=launch(f),q=project(p,p.y);
    const strength=1-j/14;
    c.globalAlpha=strength*.74;c.strokeStyle=gold;c.lineWidth=k*(1+strength*7);
    c.beginPath();c.moveTo(q.x,q.y);
    const last=launch(Math.min(fraction,f+(a.returning?.024:.013))),other=project(last,last.y);
    c.lineTo(other.x,other.y);c.stroke();
    if(j%2)star({x:q.x+Math.sin(j+time*8)*9*k,y:q.y+Math.cos(time*6+j)*11*k},k*strength*4,cream,j);
  }
  const visible=!a.returning&&['盾','信','针','火','雨'].includes(a.stroke.kind);
  glow(origin,k*39,gold,visible?.29:.7);
  if(!visible)star(origin,k*16,cream,time*3.65);
  c.restore();
  const pad=project(a.pad);
  if(!a.returning){
    const aux=project(a.aux),s=a.stroke.kind;
    trail(c,a,project,k);
    shelter(c,a,project,k);
    if(a.showFalse){
      const q=project(a.falseSpot);
      c.save();c.strokeStyle=danger;c.lineWidth=k*3.9;c.lineCap='round';
      for(const d of [-1,1]){
        c.beginPath();c.moveTo(q.x-10*k,q.y-7*k*d);c.lineTo(q.x+10*k,q.y+7*k*d);c.stroke();
      }
      c.restore();label(q,a.decoy?'代笔':'假哨',danger,35);
    }
    if(a.bonus&&(s==='雨'||s==='班'&&!a.linked))label(aux,s==='雨'?'借晴':'交班卡',mint,43);
    if(a.needsKey){
      const title=s==='门'?a.linked?'守住了':'留影':s==='救'?a.watch?'守哨':a.onDuty?'可换人':'爪星':s==='火'?'取火':'线扣';
      const echo=a.onDuty?a.hero:a.echo();
      const offset=a.linked&&echo?Math.max(82,(aux.y-project(echo,2.75).y)/k+12):42;
      const x=a.linked&&s!=='门'&&!a.watch?project(a.hero):aux;
      c.save();c.strokeStyle=mint;c.lineWidth=k*2.1;c.globalAlpha=.77;
      c.beginPath();c.moveTo(x.x,x.y);c.lineTo(pad.x,pad.y);
      if(s==='线'&&!a.linked){
        c.lineWidth=k*7;c.strokeStyle='#ff75ab';c.stroke();c.strokeStyle=cream;c.lineWidth=k*2.9;
      }
      c.setLineDash([k*5,k*6]);c.lineDashOffset=-time*24;
      c.stroke();c.restore();
      if(!a.linked||s==='门'||a.watch||a.onDuty)label(aux,title,mint,offset);
    }
    const width=Math.abs(pad.x-project({x:a.pad.x+a.radius,z:a.pad.z}).x);
    const ry=(project({x:a.pad.x,z:a.pad.z-a.radius}).y-project({x:a.pad.x,z:a.pad.z+a.radius}).y)/2;
    const cue=a.cue,open=cue==='闪身'||cue==='点叩响';
    c.strokeStyle=open||a.finale&&a.ready&&a.near?mint:cream;
    c.lineWidth=k*(open?5:2.53);c.beginPath();
    const shrink=1+Math.max(0,1-a.travel)*.56;
    c.ellipse(pad.x,pad.y,width*shrink,ry*shrink,0,-Math.PI/2,tau*a.travel-Math.PI/2);
    c.stroke();
    if(open){
      // Paired stars mark the timing window even without colour perception.
      for(const d of [-1,1])star({x:pad.x+d*width*shrink,y:pad.y},12*k,cream,0);
    }
    const title=s==='班'&&!a.linked?'接班':a.charge&&!a.ready?'蓄力':a.finale?a.answer[0]:a.late?'补接':
      a.falseCall?'真哨':a.misled?'先闪身':
      a.near&&a.ready&&a.focused?'合拍':a.needsKey&&!a.linked?'随后':'叩响';
    const clearance=a.near?Math.max(82,(pad.y-project(a.hero,2.23).y)/k+12):41;
    if(cue)label(pad,cue,open?mint:cream,clearance);
    else if(!a.near||!a.focused||!a.ready||a.finale)label(pad,title,sun,clearance);
    if(a.charge&&a.near&&!a.ready){
      c.strokeStyle=mint;c.lineWidth=k*4.5;c.beginPath();
      c.ellipse(pad.x,pad.y,width*.79,ry*.79,0,-Math.PI/2,tau*limit(a.held/24)-Math.PI/2);c.stroke();
    }
    if(a.incoming<a.hitStep&&inSweep(a.stroke,a.hero)&&!a.counter&&!a.ward){
      const p=project(a.hero,1.59);star(p,k*8,danger,time);
    }
  }
  blow(project(a.source,.8),a.ticks-a.lastHit,a.lastPerfect?mint:'#ffbc41');
  const door=a.finale&&a.progress%2?porch(Math.floor(a.progress/2)):socket;
  blow(project(door,door.y),a.ticks-a.lastBell,a.finale?sun:stage.theme.accent);
  if(a.guardUntil>a.ticks){
    const p=project(a.hero,.86);
    c.save();c.strokeStyle=mint;c.globalAlpha=.71;c.lineWidth=k*2;
    c.beginPath();c.ellipse(p.x,p.y,29*k,37*k,0,0,tau);c.stroke();c.restore();
  }
  if(!a.finale||a.streak>=3){
    const size=Math.max(15,Math.round(24*k));
    c.save();c.textAlign='left';c.textBaseline='middle';
    c.font='italic 900 '+size+'px Georgia,serif';c.strokeStyle='#231839';c.fillStyle=cream;c.lineWidth=k*4;
    const x=w*.042,y=top+Math.max(29,h*.092),txt='× '+a.streak;
    if(a.streak>=3){c.strokeText(txt,x,y);c.fillText(txt,x,y);}
    if(!a.finale){
      const font=Math.max(12,Math.round(k*14));
      c.font='700 '+font+'px "Microsoft YaHei",sans-serif';
      c.lineWidth=Math.max(3,k*3.1);
      const line=(title:string,color:string,row:number)=>{
        c.fillStyle=color;
        const top=y+size+font*1.38*row;
        c.strokeText(title,x,top);c.fillText(title,x,top);
      };
      line('合拍 '+a.perfect+(a.perfect>=a.target?' ✓':'/'+a.target),a.perfect>=a.target?mint:sun,0);
      line('失误 '+a.drops+'/3',a.drops>3?danger:cream,1);
      line(a.relays?'协作 ✓':'留影或换人',a.relays?mint:cream,2);
    }
    c.restore();
  }
  c.restore();
}

function paint(a:Toll,stage:Stage){
  const material=glaze(stage);
  const surface=court(a,stage,material);
  const animate=captain(a,stage,material),cast=effects(a,stage,material);
  const aim=new Vector3(),camera=stage.camera,sweep=new Vector4(),lead=new Vector3();
  surface.setFloat('home',a.leg.chapter===12?1:0);
  return {
    draw(_delta:number,canvas:Canvas){
      const time=a.ticks/60,t=a.ticks-a.lastHit;
      const impact=(a.lastPerfect&&!a.finale?1:.45)*Math.exp(-t*.16);
      const aspect=canvas.w/canvas.h;
      const x=a.hero.x*.039;
      const wide=stage.field?Math.max(1,1.35/aspect):1;
      camera.fov=(stage.field?.806:.757+Math.max(0,1.68-aspect)*.45)-impact*.015;
      camera.position.set(x,11.5*wide+.074*impact*Math.sin(t*1.67),14.6*wide-.18*impact);
      if(stage.field)aim.set(x*.72,1.64,-1.83);
      else aim.set(x*.72,1.4,-1.41);
      camera.setTarget(aim);
      camera.getViewMatrix();camera.getProjectionMatrix();
      surface.setFloat('now',time);
      const s=a.stroke;
      const show=!a.returning&&a.incoming-a.hitStep<=11;
      sweep.set(s.origin.x,s.origin.z,s.sign,show?['','行','列','十','斜'].indexOf(s.warning):0);
      surface.setVector4('sweep',sweep);
      surface.setFloat('sweepAt',(a.incoming-a.hitStep)/a.hitStep);
      surface.setVector3('lead',lead.set(a.hero.x,a.ward||a.counter?1:0,a.hero.z));
      const socket=animate(time),f=cast(a,socket);
      ink(a,stage,canvas,f,socket);
    }
  };
}
export const mode={dimension:3,create,paint} satisfies Mode<Toll>;
