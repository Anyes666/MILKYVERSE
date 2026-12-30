import {localAsset} from '../assets.ts';
import {tau,gleam,ramp,star,type Ink} from './paper.ts';

export const frac=(v:number)=>v-Math.floor(v);
export const dice=(i:number)=>frac(Math.sin(i*114.43+235.67)*29984.47);
const threads=Array.from({length:390},(_,i)=>({
  x:dice(i+1),y:dice(i+435),a:dice(i+976),b:dice(i-495),v:dice(i-912)
}));
const shore=(file:string)=>{
  const plate=new Image();
  plate.decoding='async';plate.src=localAsset('rain-ferry-'+file+'.webp');
  return plate;
};
type Plate={mountains:HTMLImageElement;homes:HTMLImageElement};
let plate:Plate|undefined;
export const prepareLake=()=>plate??={mountains:shore('sky'),homes:shore('town')};
const loaded=(image:HTMLImageElement)=>image.complete&&image.naturalWidth;

function moon(c:Ink,x:number,y:number,r:number,t:number){
  gleam(c,x,y,r*2.3,'#ffdb8b');
  c.save();c.lineWidth=r*.018;
  for(const side of [-1,1]){
    c.beginPath();c.arc(x,y,r*(1.22+side*.08),side*2.5+t*.23,side*2.5+t*.23+2.17);
    c.strokeStyle='#ffebac98';c.stroke();
  }
  const g=c.createLinearGradient(x,y-r,x,y+r);
  g.addColorStop(0,'#fffddd');g.addColorStop(.54,'#ffefb1');g.addColorStop(1,'#ffc687');
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=g;c.fill();c.clip();
  for(let i=0;i<12;i++){
    const v=dice(i-1726),w=dice(i+205);
    c.fillStyle=('#fffde6' + (i%2?'99':'59'));
    c.beginPath();c.ellipse(x+(w-.5)*2*r,y+(v-.5)*1.8*r,r*(.06+.34*v),r*(.06+.11*w),.46,0,tau);c.fill();
  }
  c.restore();
  star(c,x-r*.72,y-r*.95,r*.27,r*.45,'#ffffdf');
}

function horizon(c:Ink,w:number,h:number,t:number,lens:number){
  const {mountains,homes}=prepareLake();
  const span=Math.max(w*1.147,2.68*h)*(1+lens*.048);
  const rise=span*.375,left=(w-span)*.5;
  const drift=.037*span*(ramp((t-.51)/2.36)-.44);
  if(loaded(mountains))c.drawImage(mountains,left+drift*.47,h-rise,span,rise);
  else{
    const v=c.createLinearGradient(0,0,0,h);
    v.addColorStop(0,'#0b0c39');v.addColorStop(.42,'#25388b');v.addColorStop(1,'#4db9c5');
    c.fillStyle=v;c.fillRect(0,0,w,h);
  }
  const mx=w*.55+drift*.34;
  moon(c,mx,h*.43,Math.min(w*.064,h*.159),t);
  for(let i=0;i<56;i++){
    const p=threads[i];
    const r=h*(.002+.012*p.a)*(.6+.38*Math.cos(p.b*6+t*3));
    star(c,w*p.x+drift*.35,p.y*h*.87,r*.64,r,'#fffef4');
  }
  if(loaded(homes))c.drawImage(homes,left+drift,h-rise,span,rise);
  const haze=c.createLinearGradient(0,h*.89,0,h);
  haze.addColorStop(0,'#b7ecff00');haze.addColorStop(1,'#9ce4ee4a');
  c.fillStyle=haze;c.fillRect(0,h*.89,w,h*.11);
  return mx;
}
function ripples(c:Ink,w:number,h:number,y:number,t:number,mx:number){
  const height=h-y,shine=Math.min(w,h);
  for(const p of threads){
    const phase=t*(.9+p.v*2.14)+p.b*tau;
    const depth=frac(p.y+t*.006);
    const x=w*p.x+Math.sin(phase)*w*p.b*.004;
    const top=y+height*depth**1.6;
    const lit=Math.abs(mx-x)<(.01+depth*.12)*shine;
    const silver=lit||p.a>.977;
    c.fillStyle=silver?'#fff3b7':p.a>.62?'#c8fcff':'#99b9ed';
    const glow=.48+.52*Math.cos(phase);
    c.globalAlpha=silver?.23+.7*glow:.05+glow*.31;
    const wide=shine*(.002+(.017+.041*depth)*p.a)*(.7+glow*.55);
    c.fillRect(x-wide/2,top,wide,Math.max(.7,h*(.001+depth*.0022)*(.56+p.b)));
    if(lit&&p.a>.35&&glow>.65){
      const r=shine*(.003+glow*.008)*p.v;
      star(c,x,top,1.6*r,1.07*r,'#fff7ae');
    }
  }
  c.globalAlpha=1;
}

/** Reflect the actual sky and shore, stretching the reflection as the
 * surface comes closer. Draw one contiguous strip per wave, no GPU readback. */
export function lake(c:Ink,sky:Ink,w:number,h:number,t:number){
  const lens=ramp((t-1.3)/1.58),line=Math.floor(h*(.56-.106*ramp(t/1.42)+lens*.043));
  const x=horizon(sky,w,line,t,lens);
  c.drawImage(sky.canvas,0,0,w,line,0,0,w,line);
  const depth=h-line;
  c.save();c.translate(0,h);c.scale(1,-1);
  const cell=Math.max(2,Math.round(depth/95));
  for(let i=0;i<depth;i+=cell){
    const v=i/depth;
    const dx=w*(.001+v*.011)*(Math.cos(i*11.2+t*1.21)+.4*Math.sin(i*.25+t*3.34));
    const extent=Math.min(cell,depth-i);
    const y1=line-line*(v**.817);
    const y2=Math.max(.02,line-line*(((i+extent)/depth)**.817));
    c.drawImage(sky.canvas,0,y2,w,Math.max(.01,y1-y2),dx-w*.028,depth-i-extent,w*1.056,extent);
  }
  c.restore();
  const tint=c.createLinearGradient(0,line,0,h);
  tint.addColorStop(0,'#1b559052');tint.addColorStop(.26,'#123d7c85');tint.addColorStop(.86,'#061c57dd');tint.addColorStop(1,'#09194ae8');
  c.fillStyle=tint;c.fillRect(0,line,w,depth);
  c.strokeStyle='#f9ffea94';c.lineWidth=1.07;c.beginPath();c.moveTo(0,line);c.lineTo(w,line);c.stroke();
  ripples(c,w,h,line,t,x);
  const vig=c.createRadialGradient(w*.5,h*.49,h*.23,w*.5,h*.48,Math.hypot(w,h)*.56);
  vig.addColorStop(0,'#07183d00');vig.addColorStop(.72,'#08154d18');vig.addColorStop(1,'#040824bb');
  c.fillStyle=vig;c.fillRect(0,0,w,h);
  return line;
}
