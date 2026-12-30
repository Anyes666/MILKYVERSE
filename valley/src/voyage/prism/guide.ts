import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector';
import {Viewport} from '@babylonjs/core/Maths/math.viewport';
import {limit,tau,type Canvas,type Point,type Stage} from '../base.ts';
import {lensY} from './glass.ts';
import {bearing,distance,type Site} from './rooms.ts';
import type {Prism} from './rules.ts';

const ink='#101d36',white='#fff4d0',pink='#ff91b8',sun='#ffcf67',moon='#70eaff';
const tone=(day:boolean)=>day?sun:moon;
type C=CanvasRenderingContext2D;
function circle(c:C,x:number,y:number,r:number,fill:string,border?:string){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill();
  if(border){c.lineWidth=1.2;c.strokeStyle=border;c.stroke();}
}
function star(c:C,x:number,y:number,r:number,color:string){
  c.beginPath();
  for(let j=0;j<8;j++){
    const a=tau*j/8,d=r*(j%2?.297:1);
    c.lineTo(x+Math.sin(a)*d,y+Math.cos(a)*d);
  }
  c.closePath();c.fillStyle=color;c.fill();c.lineWidth=1;c.strokeStyle=ink;c.stroke();
}
function arrow(c:C,x:number,y:number,a:number,s:number,color:string){
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(a);
  c.beginPath();c.moveTo(0,-10);c.lineTo(7,8);c.lineTo(0,4);c.lineTo(-7,8);c.closePath();
  c.fillStyle=color;c.strokeStyle=ink;c.lineWidth=1.7;c.fill();c.stroke();c.restore();
}
const radius=(h:number,w:number)=>limit(Math.min(h*.126,w*.089),37,77);
export function field(a:Prism){
  const room=a.room,list=[room.entry,...room.lamps,room.exit];
  const xs=list.map(p=>p.x),zs=list.map(p=>p.z);
  const left=Math.min(...xs),right=Math.max(...xs),south=Math.min(...zs),north=Math.max(...zs);
  return {x:(left+right)/2,z:(south+north)/2,dx:right-left,dz:north-south,list};
}

function map(a:Prism,{ctx:c,w,h,top}:Canvas,onRight:boolean){
  const r=radius(h,w),u=onRight?w-12-r:12+r,v=top+6+r;
  const box=field(a),k=r*1.47/Math.max(box.dx,box.dz),small=h<480;
  c.save();c.translate(u,v);
  const pt=(p:Site)=>[(p.x-box.x)*k,(box.z-p.z)*k] as const;
  circle(c,0,0,r,'#091833de','#fac277bb');
  c.setLineDash([1.4,4]);
  c.lineWidth=1;c.strokeStyle='#ffde8b9e';c.beginPath();c.arc(0,0,r-3.6,0,tau);c.stroke();c.setLineDash([]);
  for(const t of a.traces)if(box.list.includes(t.a)&&box.list.includes(t.b)){
    c.beginPath();c.moveTo(...pt(t.a));c.lineTo(...pt(t.b));c.lineWidth=1.66;c.strokeStyle='#95dad3a8';c.stroke();
  }
  for(const p of a.sockets){
    const chosen=p===a.target;
    c.setLineDash(chosen&&a.road?[]:[2,3]);
    c.beginPath();c.moveTo(...pt(a.source));c.lineTo(...pt(p));
    c.lineWidth=chosen?2.1:1.04;c.strokeStyle=chosen?(a.road?tone(p.day):pink):'#d4eaff70';c.stroke();
  }
  c.setLineDash([]);
  for(const p of box.list){
    const [x,y]=pt(p),active=p===a.source,done=a.visited.has(p.id)&&p!==a.room.exit;
    const color=tone(p.day);
    if(p===a.target)circle(c,x,y,small?7:8,'#ffffff22',white);
    if(p===a.star&&!a.sparks.has(a.roomIndex))star(c,x,y,small?7.5:10,pink);
    const locked=!!a.blocked(p)||p===a.room.exit&&a.remaining.length>0;
    if(p.corner)star(c,x,y,small?5.5:8.1,active?white:locked?'#8893a1':sun);
    else circle(c,x,y,small?3.26:4.52,active?white:done?'#648997':locked?ink:color,done?'#c0fff3':color);
  }
  arrow(c,...pt(a),a.yaw,small?.61:.77,white);
  const source=a.atLens?a.day:a.hand;
  const x=r*.772,y=-r*.676,d=small?9:13;
  circle(c,x,y,d,ink,tone(source));
  if(source){
    circle(c,x,y,d*.421,sun);
    for(let i=0;i<8;i++)circle(c,x+d*.69*Math.cos(tau*i/8),y+d*.69*Math.sin(tau*i/8),d*.083,white);
  }else{
    circle(c,x,y,d*.632,moon);circle(c,x+d*.216,y-d*.179,d*.531,ink);
  }
  for(let i=0;i<4;i++)star(c,(i-1.5)*(small?12:15),r+(small?8:11),small?6:7.54,a.sparks.has(i)?pink:'#536176');
  c.restore();
}

function tag(c:C,x:number,y:number,k:number,label:string,color:string,solid=false){
  c.save();c.translate(x,y);c.scale(k,k);
  c.font='600 15px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
  const d=c.measureText(label).width*.5+11;
  c.fillStyle=solid?color:'#0d1e39ed';c.lineWidth=1.55;c.strokeStyle=solid?ink:color;
  c.beginPath();c.roundRect(-d,-13,d*2,26,10);c.fill();c.stroke();
  c.fillStyle=solid?ink:white;c.fillText(label,0,.83);
  c.restore();
}
function halo(c:C,x:number,y:number,r:number,color:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+'92');g.addColorStop(.31,color+'46');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}

export function guide(a:Prism,stage:Stage,canvas:Canvas,wide:number){
  const {ctx:c,w,h,top,bottom}=canvas,k=limit(h/625,.78,1.23);
  const transform=stage.camera.getTransformationMatrix(),viewport=new Viewport(0,0,w,h);
  const project=(p:Point,dy=0)=>Vector3.Project(new Vector3(p.x,p.y+dy,-p.z),Matrix.IdentityReadOnly,transform,viewport);
  const hot=(p:Vector3)=>p.z>=0&&p.z<1&&p.x>-32&&p.y>0&&p.x<w+32&&p.y<h;
  const t=a.ticks/60,r=a.road;
  c.save();c.lineCap='round';c.lineJoin='round';
  if(wide>.75){
    // Align names in two outside columns. Closely spaced pairs can be
    // less than 40 CSS pixels apart in a 308px-high touch viewport.
    const marks=field(a).list.map(p=>{
      const q=project(p,lensY);
      const mine=p===a.source,locked=a.blocked(p),exit=p===a.room.exit;
      const color=mine?white:locked?pink:tone(p.day);
      const collected=a.visited.has(p.id)&&!exit&&!mine;
      const label=mine?'起镜 · '+p.name:exit?(a.remaining.length?'待点亮':'出口')+' · '+p.name:
        collected?'已照 · '+p.name:(p.day?'日':'月')+' · '+p.name;
      return {p,q,locked,mine,color,collected,label};
    }).sort((a,b)=>a.q.x-b.q.x);
    c.fillStyle='#08162f42';c.fillRect(0,0,w,h);
    for(const {q,p,locked} of marks)if(locked){
      const n=project(locked,lensY);
      c.beginPath();c.moveTo(n.x,n.y);c.lineTo(q.x,q.y);c.strokeStyle='#ff96b5d9';c.setLineDash([3,4]);c.lineWidth=1.7;c.stroke();c.setLineDash([]);
      arrow(c,(q.x+n.x)/2,(q.y+n.y)/2,bearing(locked,p),k*.77,pink);
    }
    const firstHalf=Math.ceil(marks.length/2),padding=84*k;
    const y0=top+20*k,y1=h-bottom-14*k;
    for(const side of [-1,1]){
      const list=(side<0?marks.slice(0,firstHalf):marks.slice(firstHalf)).sort((a,b)=>a.q.y-b.q.y);
      const edge=side<0?marks[0].q.x:marks.at(-1)!.q.x;
      const x=limit(edge+side*(padding+25*k),padding,w-padding);
      const gap=Math.min(39*k,(y1-y0)/Math.max(1,list.length-1));
      let prev=y0-gap;
      for(const [i,{q,p,mine,collected,label,color}] of list.entries()){
        const y=limit(q.y,prev+gap,y1-gap*(list.length-i-1));prev=y;
        c.globalAlpha=collected?.69:1;
        c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.x+side*11*k,q.y);c.lineTo(x-side*padding*.71,y);c.lineTo(x,y);
        c.lineWidth=k*1.47;c.strokeStyle=color+'d0';c.stroke();
        circle(c,q.x,q.y,k*5.6,color,ink);
        if(p===a.target)circle(c,q.x,q.y,k*10.3,'#00000006',white);
        tag(c,x,y,k,label,color,p===a.target||mine);
        if(p===a.star&&!a.sparks.has(a.roomIndex))star(c,x+side*48*k,y-8*k,10*k,pink);
        c.globalAlpha=1;
      }
    }
    const place=project(a.pose(),1.6);
    arrow(c,place.x,place.y,a.yaw,k*1.22,white);
    c.restore();return;
  }
  if(wide>.21){c.restore();return;}
  const src=project(a.source,lensY);
  if(hot(src))halo(c,src.x,src.y,53*k,tone(a.day));
  // Keep the map opposite the room's first approach. Anchor it for the
  // whole room so that changing mirrors cannot move a control or a tag.
  const onRight=!!stage.field&&field(a).x<a.room.entry.x;
  const p=a.target??a.sockets[0];
  if(p&&a.status==='playing'){
    const pos=project(p,lensY+.92),d=distance(a,p),angle=bearing(a,p);
    const active=r&&r.b===p,locked=a.blocked(p);
    const color=locked?pink:tone(p.day);
    const label=(locked?'锁 · ':a.atLens&&a.target?(p.day?'日 · ':'月 · '):'')+p.name+(d>6?' '+Math.ceil(d)+'m':'');
    const cap=82*k,radar=2*radius(h,w)+20;
    const visible=hot(pos)&&pos.x>cap&&pos.x<w-cap&&pos.y>top+34*k&&pos.y<h-bottom-19*k;
    const near=visible&&d<12;
    let x=visible?pos.x:w*.5+Math.sin(angle)*(w*.39-cap*.38);
    let y=visible?pos.y-19*k:h*.47-Math.cos(angle)*h*.236;
    y=limit(y,top+22*k,h-bottom-21*k);
    const inset=y<top+radar+25*k?Math.min(radar,Math.max(0,w-2*cap)):0;
    x=limit(x,cap+(onRight?0:inset),w-cap-(onRight?inset:0));
    if(!visible&&Math.abs(x-w*.5)<71*k&&Math.cos(angle)<-.3)x=w*.5+96*k;
    if(visible)halo(c,pos.x,pos.y+19*k,near?32*k:20*k,color);
    if((d>3.6||!active)&&!a.nearGate&&!a.nearRelay){
      tag(c,x,y,k,label,color,!!active&&d<7);
      const direction=visible?Math.PI:angle;
      const dx=Math.sin(direction),dz=Math.cos(direction);
      const off=visible?25*k:1/Math.hypot(dx/(67*k),dz/(25*k));
      arrow(c,x+dx*off,y-dz*off,direction,k*.84,color);
    }
  }
  if(r){
    const prize=a.prize;
    if(prize!==undefined&&(!a.relay||a.relay.s>prize||a.relay.day===a.hand)){
      const p=project(r.at(prize,0,1.98+.134*Math.sin(t*3.8)));
      if(hot(p))halo(c,p.x,p.y,33*k,pink);
    }
    const gate=a.nearGate;
    if(gate){
      const gap=r.crest-r.along(a);
      const q=project(r.at(r.crest,r.b.trial==='fork'?a.gateSide*.78:0,.34));
      if(hot(q)&&gap>1.47&&r.b.trial==='fork')arrow(c,q.x,q.y-3*k,bearing(r.a,r.b),k,tone(a.hand));
    }
  }
  const pulse=a.ticks-Math.max(a.lastCatch,a.lastSpark);
  if(pulse>=0&&pulse<37){
    const k0=pulse/37,head=project(a.pose(),.84);
    c.globalAlpha=1-k0;
    for(let i=0;i<14;i++){
      const z=i*2.41,radius=(22+39*k0)*k*(1+.31*Math.sin(i*5.1));
      star(c,head.x+Math.cos(z)*radius,head.y+Math.sin(z)*radius-23*k*k0,k*(3+2.9*(i%2)),i%2?white:tone(a.day));
    }
  }
  c.restore();map(a,canvas,onRight);
}
