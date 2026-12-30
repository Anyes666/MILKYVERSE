import {random,tau,type Theme} from '../base.ts';

export type Ink=CanvasRenderingContext2D;
export type Dye=string|CanvasGradient;
export function gradient(c:Ink,y:number,end:number,...stops:string[]){
  const g=c.createLinearGradient(0,y,0,end);
  stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));return g;
}
export function line(c:Ink,d:string,stroke:Dye,size=1){
  c.strokeStyle=stroke;c.lineWidth=size;c.stroke(new Path2D(d));
}
export function shape(c:Ink,d:string,fill:Dye,edge?:Dye,size=1){
  const p=new Path2D(d);c.fillStyle=fill;c.fill(p);
  if(edge){c.lineWidth=size;c.strokeStyle=edge;c.stroke(p)}
}
export function box(c:Ink,x:number,y:number,w:number,h:number,r:number,fill:Dye,edge?:Dye,size=1){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=size;c.strokeStyle=edge;c.stroke()}
}
export function oval(c:Ink,x:number,y:number,rx:number,ry:number,fill:Dye,edge?:Dye,size=1){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=size;c.strokeStyle=edge;c.stroke()}
}
export function gleam(c:Ink,x:number,y:number,r:number,tint:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,tint);g.addColorStop(1,tint.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
export function label(c:Ink,text:string,x:number,y:number,size:number,color:string,weight=700){
  c.font=weight+' '+size+'px "Microsoft YaHei","PingFang SC",system-ui,sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(text,x,y);
}
export function local(c:Ink,x:number,y:number,s:number,draw:()=>void){
  c.save();c.translate(x,y);c.scale(s,s);draw();c.restore();
}

function tower(c:Ink,x:number,y:number,s:number,family:number,t:Theme,p:()=>number){
  local(c,x,y,s,()=>{
    const shade='#0c2e49',metal='#286075';
    const height=180+p()*185;
    box(c,-38,0,76,height,7,shade);
    box(c,-34,2,19,height,3,metal);
    box(c,-43,-6,86,12,3,shade);
    if(family===0){
      shape(c,'M-49 -6 Q-7 -38 0 -73 Q7 -38 49 -6 Z',metal,shade,4);
      line(c,'M0 -69V-102',shade,4);
      shape(c,'M1 -102 L26 -93 L1 -89Z',t.petal);
    }else if(family===1){
      box(c,-24,-48,48,46,7,shade);
      line(c,'M-16 -48V-79 M-5 -48V-62 M12 -48V-89',shade,4);
      for(let i=0;i<3;i++)box(c,-16,-39+11*i,32,3,2,t.accent);
      oval(c,12,-89,4,4,t.gold);
    }else if(family===2){
      shape(c,'M-39 -6 A39 46 0 0 1 39 -6Z',metal,shade,6);
      line(c,'M-19 -8 Q-19 -37 0 -52 Q19 -37 19 -8 M0 -5V-70',shade,4);
      oval(c,0,-68,6,6,t.gold);
    }else{
      shape(c,'M-42 -6 L-51 -53 L-28 -35 L-12 -103 L7 -42 L25 -68 L36 -6 Z',metal,shade,4);
      line(c,'M-12 -94 L-3 -12 M25 -63L16 -9',t.accent,3);
    }
    for(let r=0;r<6;r++)for(let i=0;i<4;i++){
      if(p()>.46)box(c,-29+16*i,14+26*r,8,16,3,p()>.66?t.gold:t.accent);
    }
  });
}

function reef(c:Ink,x:number,y:number,s:number,dir:number,t:Theme,p:()=>number){
  local(c,x,y,s,()=>{
    c.scale(dir,1);
    for(let i=0;i<20;i++){
      c.save();c.translate(110*p()-55,-17*p());c.rotate(p()*2.4-1.2);
      const h=40+155*p(),bend=20+45*p();
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-bend,-h*.5,bend,-h*.64,4,-h);
      c.bezierCurveTo(4,-h*.64,bend*1.2,-h*.27,8,0);
      c.fillStyle=i%4===0?'#31858a':i%3===0?'#155e6c':'#0d4158';c.fill();
      c.restore();
    }
    for(let i=0;i<4;i++)local(c,40+i*16,-30,.44+p()*.58,()=>{
      c.rotate(i*.36-.5);
      line(c,'M0 0 Q-26 -41 0 -55 Q16 -71 7 -118 M-7 -49 Q-40 -50 -36 -83 M8 -84 Q36 -85 40 -112',t.petal,8);
      for(const [x,y] of [[7,-118],[-36,-83],[40,-112]]){
        gleam(c,x,y,22,t.petal+'8c');oval(c,x,y,5,5,'#fff0c6');
      }
    });
    for(let i=0;i<8;i++)oval(c,220*p()-100,12-24*p(),35+p()*42,35+p()*34,i%2?'#082137':'#0b3045');
  });
}

// Cached watercolor layers. The action, moving animals and signal lights are
// drawn separately to avoid rebuilding all of the submerged town each frame.
export function seabed(c:Ink,w:number,h:number,s:number,t:Theme,seed:number,chapter:number){
  const p=random(seed);
  c.lineJoin=c.lineCap='round';
  c.fillStyle=gradient(c,0,h,t.water,'#1a5e75','#0f3652','#08182e');c.fillRect(0,0,w,h);
  c.fillStyle=gradient(c,0,h,t.top+'58',t.water+'50',t.ink+'97');c.fillRect(0,0,w,h);
  gleam(c,w*.5,h*.04,w*.51,t.accent+'99');
  for(let i=0;i<45;i++){
    const x=w*p(),r=2+p()*49;
    c.beginPath();c.moveTo(x,0);c.lineTo(x+r,0);c.lineTo(x-h*.48+r*2,h);c.lineTo(x-h*.5,h);
    c.fillStyle=gradient(c,0,h,'#ccfffb1a','#79fff100');c.fill();
  }
  for(let i=0;i<70;i++){
    const x=p()*w,y=p()*.18*h;
    oval(c,x,y,(40+90*p())*s,(2+2*p())*s,'#afffeb0e');
  }
  const family=[0,2,2,0,0,1,2,1,3,3,1,0][chapter-1];
  for(let layer=0;layer<3;layer++){
    c.globalAlpha=.13+layer*.094;
    for(let x=-90*s;x<w+70*s;x+=s*(42+34*p())){
      const rim=Math.abs(x/w-.5);
      const y=h*(.51+p()*.24+layer*.112-rim*.43);
      tower(c,x,y,s*(.7+layer*.3),p()>.23?family:chapter%4,t,p);
    }
  }
  c.globalAlpha=1;
  for(let i=0;i<400;i++){
    const r=(.6+2.6*p())*s;
    oval(c,p()*w,p()*h,r,r,p()>.9?t.gold+'a1':'#adfbff40');
  }
  for(let i=0;i<3;i++)for(const side of [0,1]){
    reef(c,(side?w:0)+(side?-1:1)*s*(i*72),h+(i*41-15)*s,(1.38-i*.25)*s,side?-1:1,t,p);
  }
  const shade=c.createLinearGradient(0,0,w,0);
  shade.addColorStop(0,'#020c2580');shade.addColorStop(.19,'#0a183700');
  shade.addColorStop(.81,'#0a183700');shade.addColorStop(1,'#020c2580');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
}

export function current(c:Ink,w:number,h:number,s:number,t:Theme,time:number){
  c.save();
  for(let i=0;i<35;i++){
    const d=(time*(.028+.005*(i%4))+i*.237)%1;
    const x=((.614*i)%1)*w+13*s*Math.sin(time+d*7+i),y=h*(1-d),r=s*(1.4+(i%6));
    oval(c,x,y,r,r,'#97fffc09','#bbfff948',.9*s);
    oval(c,x-r*.4,y-r*.42,r*.22,r*.18,'#d1fffc9e');
  }
  for(let group=0;group<3;group++){
    const v=group===1?-1:1;
    const dx=((time*(.014+.004*group)+.38*group+.05)%1)*1.26-.13;
    c.globalAlpha=.4;
    for(let i=0;i<8;i++){
      const x=(v>0?dx:1-dx)*w+Math.sin(i*11)*s*80,y=h*(.213+group*.30)+s*(Math.sin(time*2+i)*5+Math.cos(i*2)*22);
      local(c,x,y,s*(.45+.36*Math.sin(i*1.3)),()=>{
        c.scale(v,1);
        shape(c,'M-13 0 Q-1 -13 16 0 Q3 12 -13 0 L-24 7 Q-21 0 -24 -7Z',group===1?t.accent:'#092638');
        oval(c,9,-2,1.4,1.4,t.gold);
      });
    }
  }
  c.restore();
}
