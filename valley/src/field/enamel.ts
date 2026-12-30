import {clamp,distance,type Point} from '../world.ts';
import type {Pin,Section} from './catalog.ts';
import {stamp} from './medallions.ts';
import {at,type Paper} from './relief.ts';

type Brush=CanvasRenderingContext2D;
type Rect={x:number;y:number;w:number;h:number};
export type Hit=Rect&{pin:Pin};
type Layer={
  pins:Pin[];hero:Point;heading:number;goal?:string;target?:string;choice?:string;
  highlight?:string;section:Section;visible:Set<string>;marks:Set<string>;
  labels:boolean;roster:Set<string>;trail:Point[];small:boolean;edges?:Rect[];
  selectedMap?:Point;bare:boolean;
};
const titleFont='"STSong","Songti SC","Noto Serif CJK SC","SimSun",serif';
const font='"Microsoft YaHei","PingFang SC",sans-serif';
// Cartouches are in clearings, slightly to one side of gates or towers.
// The exact interaction lives at the enamel pointer, never at the caption.
const names:[string,number,number,number,number,number,number?][]=[
  ['玄月湖',-19,542,1,.32,17,1],['霜冠山麓',-147,539,1,.49,5],['白昼王庭',-61,487,2,1.75,10],
  ['飞燕原',-133,447,2,2.7,14],['回响钟庭',-4,432,1,.72,9],['紫夜关北坡',-317,415,3,2.5,9],
  ['紫夜关',-293,319,1,.44,10],['星灯山',-297,193,1,.45,8],['裁缝山',-283,49,1,.46,9],
  ['花钟东坡',275,126,1,.48,7],['东岭环线',289,283,1,.48,7],['溪边营地',29,-28,1,.55,9],
  ['暖汤埠',31,105,1,.55,12],['水帘林',-72,69,1,.83,7],['听星台',85,295,1,.5,8],
  ['明天街',72,-110,1,.52,15],['南湾',-2,-184,1,.49,15,1],['风口孤台',167,244,2,1.33,15],
  ['奶花苔林',-177,250,1,.86,8],['蓝瓷窑',-193,155,2,1.48,12],['水车磨坊',-174,74,2,1.25,11],
  ['北桥',-20,219,2,1.2,14],['水帘邮局',-48,19,2,1.82,12],['风琴驿',147,146,2,1.45,16],
  ['白花浅坡',-111,-4,2,1.39,6],['南风草甸',112,25,2,1.23,7],['金盏草甸',61,172,2,1.46,7],
  ['花火面包房',42,-52,3,3,17],['飞信花径',-53,-28,2,2.1,14],
  ['苔色门廊',-76,175,2,1.92,12],['北岭松径',-88,349,2,1.33,12],
  ['霜冠雪脊',-221,579,2,1.15,8],['湖岸松岗',115,555,2,1.2,9],['雾溪',-8,125,3,3.3,17,1],
  ['南湾海岸',-136,-154,3,2.1,12],['玄月湖岸',102,506,2,1.34,8]
];
const colors:Record<Section,[string,string,string]>={
  route:['#984522','#dc8c36','#ffe294'],life:['#0e435b','#247f8e','#affbea'],
  friend:['#563369','#a16487','#ffcfcb'],find:['#356345','#609343','#e0ffac'],
  foe:['#793a43','#a7514b','#ffe2c6'],return:['#145078','#1b90ad','#a8f8ff'],
  all:['#1d4050','#336e80','#ebfdf9']
};
const cap='round';
function circle(c:Brush,x:number,y:number,r:number){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
}
const overlaps=(a:Rect,b:Rect)=>!(a.x+a.w<b.x||a.x>b.x+b.w||a.y+a.h<b.y||a.y>b.y+b.h);
const shape='M0 6 Q-2.2 1.3-7.7-1.3C-14-4.3-16-9-16-15C-16-25-8-31 0-31C8-31 16-25 16-15C16-9 14-4.3 7.7-1.3Q2.2 1.3 0 6Z';
const vessel='M-17-17Q-15-31 0-34Q15-31 17-17L14-7L6-3L0 7L-6-3L-14-7Z';
const star='M0-7L1.8-1.9L7 0L1.8 1.7L0 7L-1.8 1.7L-7 0L-1.8-1.9Z';
const pointer='M0-16Q2-10 11 10L0 6L-11 10Q-3-9 0-16Z';
const paths=new Map<string,Path2D>();
function pen(name:string){
  let v=paths.get(name);if(!v){v=new Path2D(name);paths.set(name,v);}return v;
}
function stampPin(c:Brush,pin:Pin,x:number,y:number,s:number,focus:boolean,chosen:boolean,recall:boolean){
  c.save();c.translate(x,y-4.5*s);c.scale(s,s);c.lineJoin=cap;c.lineCap=cap;
  const main=pin.group==='route'||focus,[shade,mid,rim]=colors[main?'route':recall?'return':pin.group];
  const cut=pen(main?vessel:shape);
  if(pin.done&&!focus&&!chosen&&!recall)c.globalAlpha=.85;
  if(focus||chosen){
    const r=c.createRadialGradient(0,-13,8,0,-13,40);
    r.addColorStop(0,main?'#fef1a0cb':'#87e8fa9c');r.addColorStop(1,'#fff7c700');
    c.fillStyle=r;circle(c,0,-13,40);c.fill();
    c.lineWidth=1.4;c.strokeStyle='#f9f6dbaa';
    for(let j=0;j<4;j++){
      c.beginPath();c.arc(0,-16,24,j*Math.PI/2+.19,j*Math.PI/2+1.4);c.stroke();
    }
  }
  c.shadowColor='#051c32af';c.shadowBlur=5*s;c.shadowOffsetY=3*s;
  c.strokeStyle='#172337';c.lineWidth=4.2;c.stroke(cut);c.shadowColor='transparent';
  const glaze=c.createLinearGradient(0,-33,0,0);
  glaze.addColorStop(0,'#fffff5');glaze.addColorStop(.36,rim);glaze.addColorStop(1,'#ebdfbf');
  c.fillStyle=glaze;c.fill(cut);
  const base=c.createLinearGradient(1,-31,-1,-1);
  base.addColorStop(0,mid);base.addColorStop(.88,shade);
  circle(c,0,-15.8,13.3);c.fillStyle=base;c.fill();c.lineWidth=1.1;
  c.strokeStyle='#153648';c.stroke();
  c.beginPath();c.arc(0,-15.8,11.85,3.48,5.57);c.strokeStyle='#fffdcf7d';c.stroke();
  c.save();c.translate(0,-15.6);c.scale(1.03,1.03);c.strokeStyle='#fffef0';
  c.lineWidth=2.03;c.stroke(stamp(pin.icon));c.restore();
  if(pin.lock&&!main||pin.done&&!recall||recall){
    c.translate(11,-5);circle(c,0,0,6.7);c.fillStyle=recall?'#126187':pin.done?'#2e7666':'#313948';c.fill();
    c.lineWidth=1.3;c.strokeStyle='#fff4cf';c.stroke();c.scale(.52,.52);
    c.lineWidth=3;c.stroke(stamp(recall?'return':pin.done?'check':'lock'));
  }else if(main){
    c.translate(0,-33);c.scale(.92,.92);
    c.fillStyle='#fff8ca';c.strokeStyle='#895327';c.lineWidth=.82;c.fill(pen(star));c.stroke(pen(star));
  }
  c.restore();
}
function typeset(c:Brush,s:string,x:number,y:number,size:number,color:string,large=false){
  c.save();c.translate(Math.round(x),Math.round(y));
  c.font='bold '+size+'px '+(large?titleFont:font);
  c.textBaseline='middle';c.textAlign='center';c.lineJoin='round';
  c.strokeStyle=large?'#163441ce':'#132a38e0';c.lineWidth=large?Math.max(2.7,size*.158):3.4;
  c.shadowOffsetY=1.6;c.shadowBlur=5;c.shadowColor='#062538e6';
  c.strokeText(s,0,0);c.shadowColor='transparent';c.fillStyle=color;c.fillText(s,0,0);
  c.restore();
}
export function guideLine(c:Brush,v:Paper,points:Point[],tiny=false){
  if(points.length<2)return;
  c.save();c.beginPath();
  let prev:Point|undefined;
  for(const p of points){
    const q=at(v,p);
    if(!prev)c.moveTo(q.x,q.y);
    else c.lineTo(q.x,q.y);
    prev=p;
  }
  c.lineJoin='round';c.lineCap='round';c.lineWidth=tiny?4:5;
  c.strokeStyle='#63401c88';c.stroke();
  c.lineWidth=tiny?2.5:3.4;c.strokeStyle='#ffea99';
  c.setLineDash(tiny?[1,6]:[1,8]);c.stroke();c.restore();
}
export function arrow(c:Brush,x:number,y:number,angle:number,size:number){
  c.save();c.translate(x,y);c.scale(size,size);
  const q=c.createRadialGradient(0,0,3,0,0,31);
  q.addColorStop(0,'#fffeeddb');q.addColorStop(1,'#c1ffff00');
  c.fillStyle=q;circle(c,0,0,31);c.fill();
  c.rotate(angle);
  c.lineJoin='round';c.strokeStyle='#092c4e';c.lineWidth=5.2;c.stroke(pen(pointer));
  c.strokeStyle='#fffee7';c.lineWidth=2.4;c.stroke(pen(pointer));
  const cyan=c.createLinearGradient(0,-14,0,10);
  cyan.addColorStop(0,'#a2ffff');cyan.addColorStop(.6,'#3ae0f5');cyan.addColorStop(1,'#0a92ca');
  c.fillStyle=cyan;c.fill(pen(pointer));
  c.fillStyle='#ffffff9c';c.fill(pen('M0-14L0 5L-9 8Z'));c.restore();
}


function cartouche(c:Brush,place:string,x:number,y:number,size:number,pool:boolean){
  if(!pool){
    c.save();c.translate(x,y);
    const h=size*.62,dx=Math.min(74,size*place.length*.38);
    const line=c.createLinearGradient(-dx,0,dx,0);
    line.addColorStop(0,'#fff6c800');line.addColorStop(.5,'#ffedb3ed');line.addColorStop(1,'#fff6c800');
    c.lineWidth=1;c.strokeStyle=line;c.beginPath();c.moveTo(-dx,h);c.lineTo(dx,h);c.stroke();
    c.translate(0,h);c.scale(.53,.44);c.fillStyle='#fff2b7';c.fill(pen(star));c.restore();
  }
  typeset(c,place,x,y,size,pool?'#d9fff8':'#ffffef',true);
}
export function drawLayer(c:Brush,v:Paper,layer:Layer):Hit[]{
  const {w,h,zoom}=v,{pins,choice,section,goal,highlight,target,marks,small,roster}=layer;
  const unit=clamp(Math.min(w/1500,h/873),small?.72:.83,1.43);
  const z=zoom/unit;
  const hero=at(v,layer.hero);
  const taken:Rect[]=[...(layer.edges??[])],hits:Hit[]=[];
  const written=new Set<string>();
  if(!layer.bare){
    guideLine(c,v,layer.trail);
    taken.push({x:hero.x-13*unit,y:hero.y-17*unit,w:26*unit,h:31*unit});
  }
  const pending:{p:Pin;x:number;y:number;k:number;hot:boolean;selected:boolean}[]=[];
  const rank=(p:Pin)=>p.id===choice?640:p.id===highlight?580:p.id===goal?490:p.id===target?450:marks.has(p.id)?410:0;
  const threshold=z<1.55?1:z<3.75?2:z<6.6?3:4;
  const visible=pins.filter(p=>!layer.bare&&(
    rank(p)>0||(
      section==='all'?
        p.level<=threshold&&(!p.lock||p.group!=='route'&&z>6.8)&&
        (!p.id.startsWith('shop-')||p.id==='shop-0'||z>5.3)&&
        (p.group!=='foe'||z>=5.8)&&!p.id.startsWith('walk-')&&!p.id.startsWith('mist-'):
        section==='return'?roster.has(p.id):layer.visible.has(p.id)
    )));
  visible.sort((a,b)=>rank(b)-rank(a));
  function place(p:Pin){
    const pos=at(v,p.place),{x,y}=pos,hot=p.id===goal,selected=!!rank(p);
    if(x<-16||x>w+16||y<7||y>h+38)return;
    const k=unit*(hot?1.21:selected?1.17:p.level===1?1.04:section!=='all'?1:.85);
    const r={x:x-18*k,y:y-38*k,w:36*k,h:41*k};
    if(!selected&&taken.some(a=>overlaps(r,a)))return;
    if(selected&&pending.some(q=>q.selected&&Math.hypot(x-q.x,y-q.y)<21*k))return;
    const pad=(selected?3:section!=='all'?5:z<1.45?36:z<2.9?26:z<5?17:8)*unit;
    taken.push({x:r.x-pad,y:r.y-pad*.65,w:r.w+pad*2,h:r.h+pad});
    hits.push({...r,pin:p});
    pending.push({p,x,y,k,hot,selected});
  }
  for(const p of visible)if(rank(p))place(p);
  if(layer.labels)for(const [name,x,z0,tier,min,max,pool]of names){
    if(z<min||z>max)continue;
    const q=at(v,{x,z:z0}),length=name.length;
    const size=Math.round(unit*clamp((tier===1?21.5:tier===2?17.6:16)+Math.log2(Math.max(.6,z))*1.85,15,30));
    const dx=length*size*.55,dy=size*.79;
    if(q.x<dx*.7||q.x>w-dx*.67||q.y<dy||q.y>h-dy)continue;
    const offset=[0,-1.69,1.85].find(shift=>!taken.some(a=>overlaps({x:q.x-dx,y:q.y-dy+shift*size,w:2*dx,h:2*dy},a)));
    if(offset===undefined)continue;
    const y=q.y+offset*size;
    taken.push({x:q.x-dx,y:y-dy,w:dx*2,h:dy*2});
    cartouche(c,name,q.x,y,size,!!pool);
    written.add(name);
  }
  for(const p of visible)if(!rank(p))place(p);
  if(layer.labels&&!layer.bare){
    for(const hit of pending){
      const {p,x,y,k,selected}=hit;
      if(!selected&&section==='all'&&(z<3.65||z<7.4&&p.level>1||z<9.5&&p.level>2))continue;
      if(!selected&&written.has(p.name))continue;
      if(!selected&&section!=='all'&&z<1.2&&visible.length>16)continue;
      const name=p.name,size=Math.round((selected?17:15)*unit),length=name.length;
      const dx=length*size*.523+3,dy=size*.66;
      const options=[[x,y-59*k],[x,y+dy+9*k],[x+dx+23*k,y-19*k],[x-dx-23*k,y-19*k]];
      for(const [u,b]of options){
        const box={x:u-dx,y:b-dy,w:2*dx,h:2*dy};
        if(u<dx+5||u+dx>w-5||b<dy+6||b+dy>h-4||taken.some(a=>overlaps(box,a)))continue;
        taken.push(box);
        typeset(c,name,u,b,size,selected?'#ffe9a7':'#fffdf0');written.add(name);break;
      }
    }
  }
  for(const {p,x,y,k,hot,selected}of pending.reverse())stampPin(c,p,x,y,k,hot||p.id===target,selected,section==='return');
  if(layer.selectedMap){
    const {x,y}=at(v,layer.selectedMap);
    c.save();c.translate(x,y);c.lineWidth=2;c.strokeStyle='#fff5c4';
    c.shadowBlur=4;c.shadowColor='#082a40';circle(c,0,0,15);c.stroke();c.fillStyle='#fff2bd';c.fill(pen(star));c.restore();
  }
  if(!layer.bare)arrow(c,hero.x,hero.y,layer.heading,unit*1.13);
  return hits;
}
export function littleMap(c:Brush,v:Paper,pins:Pin[],h:Point,yaw:number,goal:Point,route:Point[]){
  const center=at(v,h),r=v.w*.44,k=v.w/214;
  guideLine(c,v,route,true);
  const used=[center,at(v,goal)];
  for(const p of pins){
    if(p.lock||p.level>3||p.id.startsWith('walk-')||p.id.startsWith('mist-')||p.done||distance(h,p.place)>r/v.zoom)continue;
    const q=at(v,p.place);
    if(used.some(spot=>Math.hypot(q.x-spot.x,q.y-spot.y)<22*k))continue;
    used.push(q);
    c.save();c.translate(q.x,q.y);c.scale(k*.78,k*.78);
    circle(c,0,0,10.7);c.fillStyle='#1a3746df';c.fill();c.strokeStyle='#fff8d6';c.lineWidth=1.4;c.stroke();
    c.strokeStyle=colors[p.group][2];c.lineWidth=2.35;c.lineJoin='round';c.lineCap='round';c.stroke(stamp(p.icon));c.restore();
  }
  const m=at(v,goal),t=Math.atan2(m.x-center.x,center.y-m.y),d=Math.hypot(m.x-center.x,m.y-center.y);
  const length=Math.min(d,r);
  c.save();c.translate(center.x+Math.sin(t)*length,center.y-Math.cos(t)*length);c.scale(1.55*k,1.55*k);
  if(d>r)c.rotate(t);
  const mark=pen(d>r?'M0-7L6 5L0 3L-6 5Z':star);c.strokeStyle='#734926';c.fillStyle='#ffe67b';c.lineWidth=2.14;c.stroke(mark);c.fill(mark);
  c.restore();arrow(c,center.x,center.y,yaw,k*1.13);
}

