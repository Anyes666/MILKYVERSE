import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {limit,tau,type Canvas,type Mode,type Point,type Stage} from '../base.ts';
import {create,type Unpick} from './rules.ts';
import {locate,pitch,rise} from './skein.ts';
import {paints} from './paint.ts';
import {silk,berth,slack} from './silk.ts';
import {alleys} from './alleys.ts';

const shell='#1c2342',mint='#75ffe2',paper='#fff4c8',sun='#ffcd6c';
function overlay(a:Unpick,stage:Stage,{ctx:g,w,h,top,bottom,touch}:Canvas){
  const {camera}=stage;
  camera.getViewMatrix();camera.getProjectionMatrix();
  const vp=camera.getTransformationMatrix();
  const screen=(p:Point,dy=0)=>{
    const ndc=Vector3.TransformCoordinates(new Vector3(p.x,p.y+dy,-p.z),vp);
    return {x:(1+ndc.x)*w*.5,y:(1-ndc.y)*h*.5};
  };
  const t=a.ticks/60,k=limit(h/670,.67,1.26),p=a.point,d=a.direction;
  const glow=(x:number,y:number,r:number,c:string)=>{
    const f=g.createRadialGradient(x,y,0,x,y,r);
    f.addColorStop(0,c);f.addColorStop(1,c.slice(0,7)+'00');
    g.fillStyle=f;g.fillRect(x-r,y-r,r*2,r*2);
  };
  const label=(x:number,y:number,text:string,c:string,lit=false)=>{
    g.font='bold '+Math.max(12,Math.round(k*16))+'px "Microsoft YaHei", sans-serif';
    const u=g.measureText(text).width*.5+13*k,r=16*k+1;
    x=limit(x,u+6,w-u-6);y=limit(y,top+r+8,h-bottom*.78-r);
    g.beginPath();g.roundRect(x-u,y-r,u*2,r*2,r);
    g.lineWidth=1.7*k;g.strokeStyle=c;g.fillStyle=lit?c:'#102444ec';g.fill();g.stroke();
    g.fillStyle=lit?shell:c;g.fillText(text,x,y+.55);
  };
  g.save();g.lineCap='round';g.lineJoin='round';g.textAlign='center';g.textBaseline='middle';
  // Keep the current bearing close to the spindle even on a backward
  // bend. No 2D path is substituted for the loop behind it.
  const here=screen(p,.42);
  if(d&&a.status==='playing'){
    const r=Math.max(48,h*.143)+k*2.8*Math.sin(t*5);
    const x=here.x+d.x*r,y=here.y-d.z*r;
    const c=a.offCourse?'#ff9c81':paper;
    glow(x,y,36*k,a.offCourse?'#ff534068':'#ffc85c65');
    g.save();g.translate(x,y);g.rotate(Math.atan2(d.x,d.z));g.scale(k,k);
    g.beginPath();g.moveTo(0,-16);g.lineTo(15,10);g.lineTo(0,4.7);g.lineTo(-15,10);g.closePath();
    g.strokeStyle=shell;g.lineWidth=6;g.stroke();g.fillStyle=c;g.fill();
    g.strokeStyle='#ffffff';g.lineWidth=1.48;g.stroke();g.restore();
  }

  const r=a.joint,e=a.near;
  if(r&&a.remaining<9.5){
    for(const line of r.lines){
      const side=line.side,near=side===r.hand;
      const shifted=rise*a.lift*(1-limit(a.remaining/8));
      const spot=screen(locate(line,3.85),shifted+.55);
      const active=a.answered&&near;
      const age=((a.ticks-a.pluck)/60)%2.32;
      const names=r.shape==='双'?[line.eye?.high?'上穿':'下穿','星珠']:
        a.leg.station===22?['双响','单响']:a.leg.station===30?['猫爪','广播']:
        a.leg.station===25?['收件','退回']:['真线','绕行'];
      const text=a.answered?names[near?0:1]:(side<0?'← 左':'右 →');
      const color=active?mint:a.answered&&a.leg.station===30&&!near&&r.shape==='岔'?'#ff9e9e':paper;
      if(a.hasSignal&&!a.hidden){
        const echo=a.echoPair?2:1;
        for(let j=0;j<echo;j++){
          if(!near&&(!a.echoPair||j))continue;
          const u=limit((age-.315*j)*1.54);
          if(u<=0||u>=1)continue;
          g.globalAlpha=1-u;
          g.beginPath();g.arc(spot.x,spot.y,60*k*u,0,tau);
          g.strokeStyle=near?mint:'#ff6574';g.lineWidth=k*4;g.stroke();
          g.globalAlpha=1;
        }
      }
      label(spot.x,spot.y-20*k,text,color,active);
    }
    if(!a.strand&&!a.hasSignal)label(w*.5,here.y-82*k,touch?'点试绳':'试绳 E',sun,true);
    if(a.hidden)label(w*.5,here.y-103*k,(a.seam!.high?'翻上':'翻下')+(touch?'':' K'),sun,true);
  }else if(e&&a.strand){
    const q=screen(locate(a.strand,e.at),.7+(e.high?rise:0));
    const ok=a.fits(e);
    glow(q.x,q.y,44*k,ok?'#43ffc74d':'#ffbd355a');
    const t=(e.high?'上':'下')+(e.loose?'层星珠':'层')+(ok?' ✓':touch?' · 翻层':' · K');
    const gap=q.x<here.x?-1:1;
    const x=Math.abs(q.x-here.x)<h*.179&&q.y>here.y-h*.21?
      here.x+gap*Math.max(83,h*.198):q.x;
    const y=q.y<here.y-h*.21?q.y-64*k:q.y-36*k;
    label(x,y,t,ok?mint:sun,!ok);
  }
  const spark=(q:Point,f:number)=>{
    const s=screen(q,.8);
    const u=limit(f);
    if(!u||u>=1)return;
    glow(s.x,s.y,91*k,'#ffde6f5a');
    for(let j=0;j<16;j++){
      const a=j*2.4,r=k*(16+u*(53+j%4*13));
      const x=s.x+Math.cos(a)*r,y=s.y+Math.sin(a)*.62*r-u*44*k;
      g.save();g.translate(x,y);g.rotate(a+u*3);
      const w=k*5*Math.sin(Math.PI*u);
      g.fillStyle=j%2?mint:paper;
      g.beginPath();g.moveTo(0,w*2);g.lineTo(-w,0);g.lineTo(0,-w*2);g.lineTo(w,0);g.closePath();g.fill();
      g.restore();
    }
  };
  if(a.strip.release&&a.strand)spark(berth(a.strip),slack(a,a.strip));
  if(a.lastPearl)spark(a.lastPearl,(a.ticks-a.spark)/43);
  g.restore();
}

function paint(a:Unpick,stage:Stage){
  const {camera}=stage,ink=paints(stage,a),street=alleys(stage,a,ink.mat),props=silk(stage,a,ink.mat);
  const focus=new Vector3();
  return {
    draw(_dt:number,c:Canvas){
      const p=a.point;
      const dist=(stage.field?11.46:10.86)+limit(1.65-c.w/c.h)*3.65;
      focus.set(p.x,p.y+.56,-p.z-1.17);
      camera.fov=.883+limit(1.37-c.w/c.h)*.25;
      camera.position.set(focus.x,focus.y+Math.sin(pitch)*dist,focus.z+Math.cos(pitch)*dist);
      camera.setTarget(focus);
      ink.update();street.draw();props.draw();overlay(a,stage,c);
    },
    dispose(){props.dispose();street.dispose();ink.mat.dispose();}
  };
}
export const mode:Mode<Unpick>={dimension:3,create,paint};
