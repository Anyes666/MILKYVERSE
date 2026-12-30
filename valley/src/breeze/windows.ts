import {windowX,type Choice,type Round} from './route.ts';
import {wall,bound,type Point,type Curve} from './arc.ts';
import type {Afternoon,Lens,Display} from './stage.ts';
import type {WindGame,Event} from './game.ts';

type Pen=CanvasRenderingContext2D;
const tau=Math.PI*2;
const {sin,cos}=Math;
const star=(p:Pen,x:number,y:number,r:number,c:string)=>{
  p.beginPath();p.moveTo(x,y-r);
  for(let i=0;i<4;i++){
    const a=i*tau*.25;
    p.quadraticCurveTo(x+r*(cos(a)+sin(a))*.146,y+r*(sin(a)-cos(a))*.146,x+r*cos(a),y+r*sin(a));
  }
  p.fillStyle=c;p.fill();
};
function disk(p:Pen,x:number,y:number,r:number,c:string){
  p.fillStyle=c;p.beginPath();p.arc(x,y,r,0,tau);p.fill();
}
function rim(p:Pen,x:number,y:number,r:number,w:number,c:string,a=0,b=tau){
  p.beginPath();p.arc(x,y,r,a,b);p.lineWidth=w;p.strokeStyle=c;p.stroke();
}
function halo(p:Pen,x:number,y:number,r:number,c:string){
  const h=p.createRadialGradient(x,y,.02*r,x,y,r);
  h.addColorStop(0,c);h.addColorStop(1,c.slice(0,7)+'00');
  p.fillStyle=h;p.fillRect(x-r,y-r,2*r,2*r);
}
function line(p:Pen,x:number,y:number,u:number,v:number,c:string,w:number){
  p.lineWidth=w;p.strokeStyle=c;p.beginPath();p.moveTo(x,y);p.lineTo(u,v);p.stroke();
}
function petal(p:Pen,x:number,y:number,r:number,ink:string){
  for(let i=0;i<5;i++){const a=i*tau*.2;disk(p,x+cos(a)*r*.62,y+sin(a)*r*.62,.47*r,ink);}
  disk(p,x,y,.34*r,'#ffcf74');
}
// The inner gold rim is the collision radius. A forecast that crosses it
// lights the aperture, but the player still chooses when to let go.
function rosette(p:Pen,x:number,y:number,r:number,t:number,lit:boolean,warm:boolean,used:boolean){
  const ink=warm?'#823938':'#104e60',tile=warm?'#e46348':'#23828b',glow=warm?'#ffb367':'#69ffe3';
  p.save();p.translate(x,y);p.scale(r,r);
  halo(p,0,0,lit?1.9:1.41,glow+(lit?'dc':'77'));
  // Brass, petals and pendant are solid meshes in the valley. This
  // transparent layer carries only the forecast and centre marker.
  disk(p,0,0,.93,lit?'#fffbd14a':ink+'78');
  rim(p,0,0,.987,.018,'#fff7c5');
  if(lit){
    for(let i=0;i<4;i++){
      const a=t*1.02+i*tau/4;
      star(p,cos(a)*1.25,sin(a)*1.25,.135,'#fffbe1');
    }
  }
  p.save();p.rotate(t*.48);p.setLineDash([.068,.138]);rim(p,0,0,.635,.022,'#fff7ccae');p.restore();
  const size=lit?.53:.36;
  star(p,0,0,size+.062,ink);star(p,0,0,size,'#ffefae');
  star(p,0,0,size*.56,lit?'white':tile);
  if(used)rim(p,0,0,.48,.035,'#fffbba');
  p.restore();
}

function frame(p:Pen,l:Lens,g:WindGame,t:number){
  const u=l.unit(3);
  for(const side of [-1,1]){
    const a=l.point(side*wall,1.42),b=l.point(side*wall,5.21);
    const lineWeight=Math.max(1,u*.019);
    p.save();p.globalAlpha=.75;
    line(p,a.x,a.y,b.x,b.y,'#683a332f',lineWeight*5);
    line(p,a.x,a.y,b.x,b.y,'#ffe185',lineWeight*2.05);
    line(p,a.x,a.y,b.x,b.y,'#fffdd3',lineWeight*.82);
    for(const f of [0,.28,.72,1]){
      const x=a.x*(1-f)+b.x*f,y=a.y*(1-f)+b.y*f,s=f===0||f===1?.17:.086;
      star(p,x,y,u*s*1.19,'#854c38');star(p,x,y,u*s,'#fff5a8');
    }
    p.restore();
  }
  if(Math.abs(g.round.wind)>.1){
    p.save();p.globalAlpha=.56;
    for(let i=0;i<7;i++){
      const y=1.82+.48*i+.096*sin(i+t),x=((i*4.731+10000+g.round.wind*t*1.072)%10.2)-5.1;
      const a=l.point(x,y),size=u*(.39+i%3*.144)*Math.sign(g.round.wind);
      p.beginPath();p.moveTo(a.x-size,a.y);p.quadraticCurveTo(a.x,a.y-.17*size,a.x+.08*size,a.y);
      p.lineWidth=.022*u;p.strokeStyle='#fffad6';p.stroke();
      p.beginPath();p.ellipse(a.x,a.y,.103*u,.041*u,.54,0,tau);p.fillStyle=i%2?'#ffc98c':'#fffcc8';p.fill();
    }
    p.restore();
  }
}

function bough(p:Pen,l:Lens,r:Round,t:number){
  const b=r.branch;if(!b)return;
  const outer=l.point(b.x-b.width*.5,b.y),u=l.unit(b.y);
  p.save();p.translate(outer.x,outer.y);p.scale(u,u);
  const end=b.width;
  for(const [c,w] of [['#552d30',.152],['#a25339',.104],['#ffb174',.032]] as const){
    line(p,0,0,end,0,c,w);
    for(let i=0;i<end-.2;i+=.54){
      line(p,i,0,i+.23,-.19,c,w*.598);
      if(i+.4<end)line(p,i+.12,.01,i+.357,.136,c,w*.36);
    }
  }
  for(let i=0;i<end-.2;i+=.54){
    const x=i+.24;
    p.beginPath();p.ellipse(x-.094,-.198,.113,.062,.78,0,tau);p.fillStyle='#407083';p.fill();
    petal(p,x,-.191+.012*cos(t*2+i),.136,i===0?'#ffb791':'#ffeee2');
    if(i+.4<end)petal(p,x+.123,.121,.078,'#ffd0ab');
  }
  disk(p,0,0,.077,'#ffe084');disk(p,end,0,.077,'#ffe084');p.restore();
}
function dots(p:Pen,l:Lens,c:Curve,mist:boolean){
  const a=c.dots,u=l.unit(2);
  for(let i=1;i<a.length;i++){
    const spot=a[i],d=l.point(spot.x,spot.y);
    if(mist&&i/a.length>.26&&i/a.length<.64&&!spot.bounce)continue;
    const w=Math.max(1.86,u*(spot.bounce?.108:i===a.length-1?.087:.049));
    disk(p,d.x,d.y,w+1.22,'#243b4bb0');
    disk(p,d.x,d.y,w,spot.bounce?'#ff8d50':c.pick?'#fff9a8':'#fcf9f2');
    if(spot.bounce)star(p,d.x,d.y,w*2.3,'#fff7b5');
  }
  if(c.pick){
    const v=a[a.length-1],d=l.point(v.x,v.y);
    star(p,d.x,d.y,u*.176,'#fffee1');
  }
}
function glint(p:Pen,l:Lens,x:number,y:number,t:number){
  const d=l.point(x,y),r=l.unit(y)*.342;
  halo(p,d.x,d.y,r*1.7,'#ffd9786c');
  rim(p,d.x,d.y,r,r*.084,'#98492c69');
  rim(p,d.x,d.y,r,r*.039,'#fff6ab');
  rim(p,d.x,d.y,r*.92,r*.07,'#ffffffdf',3.6,4.647);
  star(p,d.x+r*cos(t),d.y+r*sin(t),r*.259,'#fffaca');
}


function link(stage:Afternoon,p:Pen,g:WindGame){
  const l=stage.lens,u=l.unit(1);
  for(let i=0;i<2;i++){
    const hand=stage.anchor(i);if(!hand)continue;
    const end=l.point(g.center+(i===0?-1:1)*g.half,g.rim);
    const x=(hand.x+end.x)/2,y=Math.max(hand.y,end.y)+u*.072;
    p.beginPath();p.moveTo(hand.x,hand.y);p.quadraticCurveTo(x,y,end.x,end.y);
    p.strokeStyle='#b0522f9e';p.lineWidth=Math.max(1,u*.035);p.stroke();
    p.strokeStyle='#ffe999';p.lineWidth=Math.max(1,u*.019);p.stroke();
    star(p,end.x,end.y,u*.086,'#fff491');
    disk(p,hand.x,hand.y,Math.max(1.3,u*.03),'#fff8bf');
  }
}
function landing(p:Pen,l:Lens,g:WindGame,x:number,t:number){
  const u=l.unit(0),q=l.point(x,.029),safe=Math.abs(x-g.center)<g.half;
  const c=safe?'#86ffdf':'#ffe26f';
  p.save();p.translate(q.x,q.y);p.scale(u,u);
  p.beginPath();p.ellipse(0,0,.652,.115,0,0,tau);p.fillStyle='#201b37bc';p.fill();
  p.lineWidth=.029;p.strokeStyle=c;p.stroke();
  p.beginPath();p.ellipse(0,0,.38,.072,0,0,tau);p.fillStyle=c;p.fill();
  p.translate(0,-.24+.04*sin(6*t));
  p.beginPath();p.moveTo(-.23,-.26);p.lineTo(0,-.021);p.lineTo(.23,-.26);
  p.lineTo(0,-.17);p.closePath();p.fillStyle=c;p.fill();p.lineWidth=.031;p.strokeStyle='#514038';p.stroke();
  p.restore();
}
const flares:Partial<Record<Event['kind'],string>>={
  brush:'碰到花枝',bank:'借力',miss:'再接一次',centre:'稳稳接住',perfect:'正中',gift:'送达'
};
function spark(p:Pen,l:Lens,g:WindGame,e:Event,still:boolean){
  const age=(g.ticks-e.frame)/53,c=flaring(e);
  if(age<0||age>=1)return;
  const q=l.point(e.x,e.y),u=l.unit(e.y),f=1-(1-age)**2;
  p.save();p.globalAlpha=bound((1-age)*2.43,0,1);
  if(!still)for(let i=0;i<13;i++){
    const a=i*tau/13,v=(i%3*.174+.66)*u*f;
    star(p,q.x+v*cos(a),q.y+v*sin(a)+f*f*u*.36,(i%3*.029+.06)*u*(1-f*.6),i%3?c:'#fffbe8');
  }
  const label=flares[e.kind],h=bound(u*.285,12,29);
  if(label){
    p.font='bold '+h+'px "Microsoft Yahei",sans-serif';p.lineWidth=h*.27;p.strokeStyle='#293547ce';
    p.fillStyle='#fffad2';p.textAlign='center';
    const y=q.y-u*(.48+f*.43);
    p.strokeText(label,q.x,y);p.fillText(label,q.x,y);
  }
  p.restore();
}
function flaring(e:Event){return e.kind==='miss'||e.kind==='brush'?'#ff9763':e.kind==='centre'?'#8bfbe3':'#ffe692';}

export type Pull={start:Point;end:Point};
export class Windows{
  private p:Pen;
  private sparks:Event[]=[];
  private streak:Point[]=[];
  private last=0;
  constructor(plane:HTMLCanvasElement){this.p=plane.getContext('2d')!;}
  clear(){this.sparks=[];this.streak=[];this.last=0;}
  resize(w:number,h:number,dpr:number){
    const p=this.p;
    p.canvas.width=Math.round(w*dpr);p.canvas.height=Math.round(h*dpr);p.setTransform(dpr,0,0,dpr,0,0);
  }
  add(e:Event){if(flares[e.kind])this.sparks.push(e);}
  draw(stage:Afternoon,d:Display,drag?:Pull){
    const {game:g,still}=d,p=this.p,l=stage.lens,r=g.round,t=still?0:d.time;
    p.clearRect(0,0,l.w,l.h);
    if(d.page!=='game')return;
    const pred=g.forecast,land=g.landing;
    p.lineJoin='round';p.lineCap='round';
    frame(p,l,g,t);
    link(stage,p,g);
    if(land!==undefined)landing(p,l,g,land,t);
    bough(p,l,r,t);
    for(let i=1;i<=(g.last?2:1);i++){
      const c=i as Choice,win=windowX(r,c,g.time),at=l.point(win,r.y),s=g.radius*l.unit(r.y);
      const lit=pred?.pick===c;
      rosette(p,at.x,at.y,s,t,lit,c===1,g.heldAim===c);
      if(r.sway&&pred){
        const soon=windowX(r,c,g.time+pred.seconds);
        const dx=l.point(soon,r.y).x;
        if(Math.abs(dx-at.x)>s*.9){
          p.setLineDash([s*.104,s*.129]);rim(p,dx,at.y,s*.96,s*.034,'#fffbd6ec');p.setLineDash([]);
          star(p,dx,at.y,s*.186,'#fffbd6');
        }
      }
    }
    if(pred)dots(p,l,pred,g.n===5);
    const {x,y}=g.parcel;
    if(!g.airborne||g.ticks<this.last||still)this.streak=[];
    else if(g.ticks!==this.last){
      this.streak.push({x,y});if(this.streak.length>9)this.streak.shift();
    }
    this.last=g.ticks;
    for(const [i,s] of this.streak.entries()){
      const a=l.point(s.x,s.y);disk(p,a.x,a.y,l.unit(s.y)*(.039+i*.009),'#fff1a98c');
    }
    if(g.airborne||g.loaded)glint(p,l,x,y,t*2);
    this.sparks=this.sparks.filter(e=>g.ticks-e.frame<53);
    for(const e of this.sparks)spark(p,l,g,e,still);
    if(drag){
      const {start:a,end:b}=drag;
      line(p,a.x,a.y,b.x,b.y,'#343443aa',5);line(p,a.x,a.y,b.x,b.y,'#fff4bf',2);
      rim(p,a.x,a.y,6,1.5,'white');rim(p,b.x,b.y,13,2,'white');
      disk(p,b.x,b.y,6,'#ffcf75');
    }
    return {prediction:pred,landing:land};
  }
}
