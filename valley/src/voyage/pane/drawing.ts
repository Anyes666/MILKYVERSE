import type {CharacterId} from '../../characters.ts';
import type {Drawings,InkColour,InkLine,Motion,Sketch} from './sketch.ts';
import {rainArt} from './rainArt.ts';
import {homeArt} from './homeArt.ts';
import {lightArt} from './lightArt.ts';

const library:Record<CharacterId,Drawings>={...rainArt,...homeArt,...lightArt};
const tinctures:Partial<Record<CharacterId,string>>={
  sunny:'#ffdf8d',eve:'#ffc6d2',verna:'#c3a3ff',peach:'#ffaaa6',aster:'#a2d8ff',shiori:'#ffb977',
  mio:'#97e2be',milu:'#d3e995',serenna:'#c5e6ff',frog:'#ffdf81',egg:'#ffe19e',mouse:'#ffc282',
  aban:'#91d6fa',luna:'#c5a8ff',ember:'#ff9e8e',gale:'#80eedb',brook:'#9bcffb',moss:'#afe481',
  frost:'#bde9fb',volt:'#e8b4fd',dune:'#ffbc8a'
};
export const paintFor=(id:CharacterId)=>tinctures[id]??'#ffc2ad';
const colours:Record<InkColour,string>={milk:'#fff8df',gold:'#ffda81',sky:'#a7e5ff',dye:'#ffc2ad',rose:'#ffacc9',mint:'#94eadb',blue:'#bdc9ff'};
const pigment=(key:InkColour|undefined,id:CharacterId)=>key==='dye'?paintFor(id):colours[key||'milk'];
type Brush=CanvasRenderingContext2D;
const tau=2*Math.PI;
const ratio=(x:number)=>Math.min(1,Math.max(0,x));
export const smooth=(n:number)=>{const v=ratio(n);return v*v*(3-2*v);};
function articulate(c:Brush,kind:Motion,x:number,y:number,time:number){
  const phase=time*tau/3.4,amplitude=Math.sin(phase);
  let size=1;
  c.translate(x,y);
  switch(kind){
    case 'bob':c.translate(0,-5*amplitude);break;
    case 'spark':size=.98+.155*Math.sin(time*tau/2.1);c.globalAlpha*=.72+.28*Math.cos(time*tau/2.1);break;
    case 'swing':c.rotate(.15708*amplitude);break;
    case 'nod':c.rotate(.069813*amplitude);break;
    case 'steam':{
      const u=(time/2.65+.26)%1;
      c.globalAlpha*=.22+.78*Math.sin(Math.PI*u);
      c.translate(Math.sin(tau*u)*3,4-12*u);break;
    }
    case 'spin':c.rotate(time*tau/12);break;
    case 'pulse':size=1+.06*Math.sin(time*tau/2.1);break;
    case 'blink':c.scale(1,1-.945*smooth(1-Math.abs(time%4-2.16)/.13));break;
    case 'ripple':{
      const u=(time/2.76+.08)%1;
      size=.85+.31*u;c.globalAlpha*=.97-.81*smooth(u);break;
    }
    case 'flick':c.rotate(.2443*amplitude);break;
  }
  if(size!==1)c.scale(size,size);
  c.translate(-x,-y);
}
function brush(id:CharacterId,line:InkLine){
  const spec=typeof line==='string'?{d:line}:line;
  const element=document.createElementNS('http://www.w3.org/2000/svg','path');
  element.setAttribute('d',spec.d);
  const length=Math.max(1,element.getTotalLength()),path=new Path2D(spec.d);
  const weight=spec.width??5,ink=pigment(spec.ink,id),base=pigment(spec.fill,id);
  const x=spec.pivot?.[0]??100,y=spec.pivot?.[1]??90;
  const cost=Math.sqrt(length)*3.3;
  return {cost,draw(c:Brush,u:number,t:number,still:boolean){
    if(u<=0)return;
    c.save();
    if(!still&&spec.motion)articulate(c,spec.motion,x,y,Math.max(0,t+(spec.offset||0)));
    const alpha=c.globalAlpha;
    if(spec.fill&&u>.45){
      c.globalAlpha=alpha*(spec.paint??.17)*smooth((u-.45)/.55);
      c.fillStyle=base;c.fill(path);
    }
    c.globalAlpha=alpha*(spec.opacity??1)*smooth(u*8);
    if(u<1)c.setLineDash([length*u,2*length]);
    c.strokeStyle=ink;c.lineWidth=weight;c.stroke(path);
    c.restore();
  }};
}
function sketch(id:CharacterId,parts:Sketch){
  const pens=parts.map(line=>brush(id,line));
  const effort=pens.reduce((n,stroke)=>n+stroke.cost,0);
  return (c:Brush,x:number,y:number,size:number,t:number,progress:number,still:boolean)=>{
    c.save();c.translate(x,y);c.scale(size/200,size/200);c.translate(-100,-90);
    c.lineJoin='round';c.lineCap='round';
    let applied=effort*ratio(progress);
    for(const {cost,draw} of pens){
      if(applied<0)break;
      draw(c,Math.min(1,applied/cost),t,still);applied-=cost;
    }
    c.restore();
  };
}
export function sketches(id:CharacterId){
  const book=library[id];
  return {mark:sketch(id,book.mark),a:sketch(id,book.a),b:sketch(id,book.b)};
}
