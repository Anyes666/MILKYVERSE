import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {limit,tau,type Canvas,type Mode,type Stage} from '../base.ts';
import {driftingLight} from '../weather.ts';
import {studio,Ink,cream,brass,star} from './studio.ts';
import {handles} from './handles.ts';
import {landscape} from './land.ts';
import {action,create,type Carry} from './rules.ts';
import {shift,width} from './road.ts';

const colors={free:'#ffdeeb',lift:'#ffd568',brace:'#72ffeb',turn:'#ffa89d'};
const deep='#112643';
function signals(a:Carry,stage:Stage,{ctx:c,w,h,top,touch}:Canvas){
  const d=a.door,l=a.target;
  const showSign=d?.kind==='街'&&!a.lane&&!a.lostSign&&a.stop!=='head';
  const m=stage.camera.getTransformationMatrix();
  const project=(x:number,y:number,z:number)=>{
    const ndc=Vector3.TransformCoordinates(new Vector3(x,y,-z),m);
    return {x:(1+ndc.x)*w*.5,y:(1-ndc.y)*h*.5,z:ndc.z};
  };
  const scale=limit(h/648,.78,1.28);
  const from=a.drop?.z??d?.from??a.road.finish/1000;
  const x=showSign?a.road.centre(from):a.guideX;
  const tint=a.drop?'#ffe07c':colors[l?.grip??'free'];
  const reach=Math.ceil(Math.max(0,from-a.z));
  const need=a.drop?'brace':l?.grip;
  const choosing=d?.kind==='岔'&&!a.lane&&!a.raised&&!a.pressed;
  const key=!touch&&!choosing&&need&&need!=='free'&&!(need==='turn'&&a.turn===1)?
    (need==='brace'?'J':need==='lift'?'E':'K')+' ':'';
  const ready=need&&a.ready(need)&&!a.drop;
  const title=showSign?'找正立的星':a.drop?'接回来':!l?a.road.plan.landing:
    a.stop==='rear'?'后手卡住':choosing?'选一边':need==='turn'&&a.turn===1?'朝家走':
    l.grip==='free'?'对齐':ready&&a.lane?'别松手':action[l.grip];
  const dir=a.direction&&!showSign&&!choosing?(x<a.x?'← ':' →'):'';
  const text=(dir==='← '?dir:'')+key+title+(reach?'  '+reach+' m':'')+(dir===' →'?dir:'');
  const halo=(x:number,y:number,r:number,color:string,alpha:number)=>{
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,color+'ad');glow.addColorStop(.38,color+'64');glow.addColorStop(1,color+'00');
    c.globalAlpha=alpha;c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r);c.globalAlpha=1;
  };
  // The camera looks over the right shoulder. Keep the command strip in
  // input space and show the corresponding bend on the ground. Never trace
  // the answer to a pair of mirrored signs before the player tries a side.
  c.save();
  if(d&&!a.lane&&!a.drop&&!showSign&&from-a.z>2.3){
    for(const lane of choosing?d.lanes:[l!]){
      const color=colors[lane.grip],length=from-a.z;
      const n=Math.min(10,Math.ceil(length/1.17));
      const first=project(a.x,a.road.floor(a.x,a.z),a.z);
      for(let j=1;j<n;j++){
        const u=j/n,v=u*u*(3-2*u);
        const b=a.x+(lane.x+shift(d,d.from)-a.x)*v,z=a.z+length*u;
        const pt=project(b,a.road.floor(b,z)+.086,z);
        if(pt.y<top+23||pt.y>first.y-8||pt.z<0||pt.z>=1)continue;
        const r=scale*(3.42-1.5*u)*(1+.18*Math.sin(a.ticks*.075-j*.7));
        halo(pt.x,pt.y,r*4.2,color,.68);
        c.fillStyle=color;c.strokeStyle=deep+'aa';c.lineWidth=.9;
        c.beginPath();c.ellipse(pt.x,pt.y,r*1.4,r,-.15,0,tau);c.fill();c.stroke();
      }
    }
  }
  if(d&&reach<=17){
    for(const lane of d.lanes)for(const side of [-1,1]){
      if(d.kind==='街')continue;
      const x=lane.x+shift(d,d.from)+side*(width(a.road,lane)+.041);
      const pt=project(x,a.road.floor(x,d.from)+2.14,d.from);
      if(pt.y>=top&&pt.z>0&&pt.z<1)halo(pt.x,pt.y,scale*limit(69-reach*3.4,23,63),colors[lane.grip],.56);
    }
  }
  c.restore();
  c.save();c.font='bold '+(16*scale)+'px "Microsoft YaHei",sans-serif';
  c.textAlign='center';c.textBaseline='middle';
  const half=Math.max(57*scale,c.measureText(text).width/2+14*scale);
  const ax=w*(showSign?.224:.5);
  const ay=top+22*scale;
  c.translate(ax,ay);
  c.beginPath();c.roundRect(-half,-15*scale,2*half,30*scale,14*scale);
  c.fillStyle=ready?tint:deep+'ea';c.fill();c.strokeStyle=ready?deep:tint;c.lineWidth=1.5;c.stroke();
  c.fillStyle=ready?deep:tint;c.fillText(text,0,.4*scale);
  if(l&&!showSign&&!a.drop&&!choosing){
    // Two pointers in one horizontal window are the actual front and rear
    // ends of the litter. A narrow stripe in the middle marks a clean carry.
    c.translate(0,21*scale);
    const w=half*.78,k=w/Math.max(3.1,l.room*2.11);
    c.fillStyle=deep;c.beginPath();c.roundRect(-w,-3*scale,w*2,9*scale,4*scale);c.fill();
    c.fillStyle=tint+'98';c.fillRect(-k*l.room,-1.5*scale,k*l.room*2,6*scale);
    c.fillStyle=tint;c.fillRect(-k*a.tolerance,-1.5*scale,k*a.tolerance*2,6*scale);
    for(const rear of [false,true]){
      const centre=l.x+(d?shift(d,rear?a.rearZ:a.z):0);
      const off=limit(((rear?a.tail:a.x)-centre)*k,-w,w),side=rear?1:-1;
      c.beginPath();c.moveTo(off,scale*(1+side));c.lineTo(off-4.2*scale,scale*(1+side*8));
      c.lineTo(off+4.2*scale,scale*(1+side*8));c.closePath();
      c.fillStyle=rear?'#ffe791':'#fff';c.strokeStyle=deep;c.lineWidth=1.35;c.fill();c.stroke();
    }
  }
  c.restore();
  const age=(a.ticks-a.lastAt)/42;
  if(age>=0&&age<1){
    const q=a.object,at=project(q.x,q.y+.33,q.z);
    c.save();
    c.globalAlpha=1-age;
    for(let j=0;j<13;j++){
      const phi=j*tau/13+age*.41,spread=(38+76*age)*scale;
      const dx=at.x+Math.cos(phi)*spread,dy=at.y+Math.sin(phi)*spread*.64-age*scale*22;
      c.beginPath();c.ellipse(dx,dy,scale*2,scale*(5+j%4),phi+1.57,0,tau);
      c.fillStyle=j%2===0?'#fff2be':a.lastGold?'#fbe065':'#9afaea';c.fill();
    }
    c.restore();
  }
}

function paint(a:Carry,stage:Stage){
  const {camera,scene}=stage;
  const pigment=studio(stage,a);
  const road=landscape(a,stage,pigment.mat),actors=handles(a,stage,pigment.mat);
  const weather=stage.field?undefined:driftingLight(stage,a.leg);
  const g=new Ink();
  g.kind=6;g.oval(0,0,0,.226,.288,.217,brass,9);
  star(g,0,.082,-.114,.34,cream,4);g.ring(0,-.33,0,.56,.061,brass);
  const drop=g.flush('落下的一份',pigment.mat);
  const aim=new Vector3();
  // Look further around the side of the two canopies and the half-house
  // so small leaders stay visible above the far handle, even on a descent.
  const wide=[5,19,31].includes(a.leg.station);
  let follow=a.x,eye=a.object.y-.89,clock=0;
  if(!stage.field){scene.fogStart=18;scene.fogEnd=83;}
  return {draw(dt:number,canvas:Canvas){
    const q=a.object,t=a.ticks/60;
    const slim=limit((1.53-canvas.w/canvas.h)*2);
    const track=a.road.centre(q.z);
    const base=a.road.grade(q.z);
    const alpha=dt>0?1-Math.exp(-dt*8.8):1;
    follow+=((q.x*.76+track*.24)-follow)*alpha;
    eye+=(base-eye)*alpha;
    const rise=limit((a.road.grade(q.z+9)-base)*.26,-.47,.58);
    const long=(a.road.plan.between-3.14)*.7;
    const near=limit(1-a.z/7.2)**2;
    const pull=stage.field?1:0;
    camera.fov=.865+slim*.14-.043*near+pull*.092;
    camera.position.set(follow+(wide?6.53:4.925)-.48*near+pull*.71,eye+6.29+long+slim*1.6-1.43*near+pull*.53,
      -q.z+(wide?3.92:5.068)+long+slim-.96*near+pull*.8);
    camera.setTarget(aim.set(follow-.774,eye+.82+rise,-q.z-1.916+.69*near));
    camera.getViewMatrix();camera.getProjectionMatrix();
    clock+=dt;
    pigment.update(clock);weather?.(t);road.update();actors.update();
    drop.setEnabled(!!a.drop);
    if(a.drop){
      const {x,z}=a.drop;
      drop.position.set(x,a.road.floor(x,z)+.463+.065*Math.sin(t*4.24),-z);
      drop.rotation.y=.52*Math.sin(t*2.03);
    }
    signals(a,stage,canvas);
  },dispose(){
    drop.dispose();actors.dispose();road.dispose();pigment.mat.dispose();
  }};
}
export const mode={dimension:3,create,paint} satisfies Mode<Carry>;
