import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {random,tau} from '../../voyage/base.ts';
import {places,type Scenery} from '../book.ts';

// Periodic layers of stained wood, scattered pigment and cross grain.
// Generated only once per coach. Minification uses the engine's mipmaps.
export function grain(scene:Scene){
  const n=128,rng=random(241),data=new Uint8Array(n*n*4);
  const layer=(w:number,h:number)=>{
    const dye=Float32Array.from({length:w*h},()=>rng());
    const sample=(x:number,y:number)=>dye[(y%h)*w+(x%w)];
    const fade=(x:number)=>x*x*(3-2*x);
    return (x:number,y:number)=>{
      const a=x*w/n,b=y*h/n,i=Math.floor(a),j=Math.floor(b),s=fade(a-i),t=fade(b-j);
      return (1-t)*(sample(i,j)*(1-s)+sample(i+1,j)*s)+t*(sample(i,j+1)*(1-s)+sample(i+1,j+1)*s);
    };
  };
  const a=layer(4,4),b=layer(15,15),c=layer(2,33),d=layer(6,96);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=(y*n+x)*4;
    data[k]=255*(.55*a(x,y)+.32*b(x,y)+.13*rng());
    data[k+1]=255*(.52*c(x,y)+.48*d(x,y));
    data[k+2]=rng()*255;
    data[k+3]=255;
  }
  const tex=RawTexture.CreateRGBATexture(data,n,n,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
  tex.name='车窗 · 旧漆细纹';
  return tex;
}

type Pen=CanvasRenderingContext2D;
function path(p:Pen,d:string,fill:string,stroke='',w=2){
  const q=new Path2D(d);
  if(fill){p.fillStyle=fill;p.fill(q);}
  if(stroke){p.lineWidth=w;p.strokeStyle=stroke;p.stroke(q);}
}
function disc(p:Pen,x:number,y:number,r:number,c:string){
  p.fillStyle=c;p.beginPath();p.arc(x,y,r,0,tau);p.fill();
}
function panel(p:Pen,x:number,y:number,w:number,h:number,r:number,c:string,fill=false){
  p.beginPath();p.roundRect(x,y,w,h,r);
  if(fill){p.fillStyle=c;p.fill();}else{p.strokeStyle=c;p.stroke();}
}
function type(p:Pen,s:string,x:number,y:number,size:number,dye:string,face='serif'){
  p.font='bold '+size+'px '+face;
  p.textAlign='center';p.textBaseline='middle';p.fillStyle=dye;p.fillText(s,x,y);
}
function star(p:Pen,x:number,y:number,r:number,c:string){
  p.save();p.translate(x,y);p.scale(r,r);
  path(p,'M0 -1 Q.12 -.1 .79 0 Q.12 .1 0 1 Q-.12 .1 -.79 0 Q-.12 -.1 0 -1',c);
  p.restore();
}
function train(p:Pen,dye:string){
  p.save();p.scale(.74,.74);
  path(p,'M0 -8 h110 v7 H0Z M7 -36 h54 v24 H7Z M3 -41 h62 v6 H3Z M67 -30 h35 q7 0 7 10 v9 H67Z M90 -31 l-3 -18 h14 l-3 18Z M84 -51h20v5H84Z M65 -36h13v7H65Z M106 -14l13 14H106Z',dye);
  for(const x of [14,30,46])panel(p,x,-31,10,11,2,'#ffedbc',true);
  for(const x of [16,40,63,93]){
    disc(p,x,-1,10,dye);disc(p,x,-1,5,'#ffedbc');disc(p,x,-1,2,dye);
  }
  path(p,'M93 -57 C92 -71 66 -53 58 -68 Q85 -65 91 -66 Q98 -65 93 -57',dye);
  p.restore();
}
function ticket(p:Pen,i:number){
  const back=i===2,dark=back?'#345577':'#194d65',skin=back?'#ffedbf':'#c6e9dc',milk='#fff4cb';
  const rail=i===0?462:138,stub=i===0?522:78,center=back?385:i===0?236:364;
  p.save();p.translate(0,i*300);
  p.fillStyle=dark;p.fillRect(0,0,600,280);
  panel(p,6,6,588,268,13,skin,true);
  p.save();p.clip();
  if(!back){
    p.fillStyle=i?'#86cfdb':'#89cacc';p.fillRect(rail===138?0:rail,0,138,280);
  }
  for(let j=0;j<28;j++){
    p.strokeStyle=back?'#89512c19':'#3487a523';p.lineWidth=1.4;
    p.beginPath();
    for(let x=0;x<=600;x+=5)p.lineTo(x,j*11+5*Math.sin(x*.047+j*.12)+3*Math.sin(x*.085));
    p.stroke();
  }
  p.restore();
  p.lineWidth=3;panel(p,14,14,572,252,10,dark);
  if(back){
    type(p,'寄 给 家 里',center,62,33,dark);
    for(let j=0;j<3;j++){
      p.lineWidth=2;p.fillStyle='#a07754';p.fillRect(313,108+39*j,157,2);
    }
    p.save();p.translate(345,237);train(p,dark);p.restore();
    for(const x of [303,472])star(p,x,221,12,'#c56634');
  }else{
    p.setLineDash([7,8]);p.beginPath();p.moveTo(rail,16);p.lineTo(rail,264);p.stroke();p.setLineDash([]);
    type(p,'晨 行',stub,58,24,dark);
    type(p,i?'02':'01',stub,222,30,dark,'monospace');
    disc(p,stub,140,46,dark);disc(p,stub,140,42,milk);
    disc(p,stub,140,36,'#68afca');star(p,stub,140,23,milk);
    panel(p,center-191,26,382,50,12,dark,true);
    type(p,'头  班  车',center,52,29,milk);
    for(const s of [-1,1]){
      star(p,center+153*s,51,13,milk);
      p.fillStyle=milk;p.fillRect(center+110*s-22,50,44,2);
    }
    type(p,'回响谷',center-113,133,42,dark);
    p.save();p.translate(center-16,136);path(p,'M-24 -3 H12 L6 -12 L26 0 6 12 12 3 H-24Z',dark);p.restore();
    p.lineWidth=2;panel(p,center+26,102,155,57,5,milk,true);
    p.fillStyle=dark;p.fillRect(center+26,157,155,3);
    p.save();p.translate(center-170,232);train(p,dark);p.restore();
    type(p,i?'M 0 0 0 4 9 2':'M 0 0 0 4 9 1',center+66,219,25,dark,'monospace');
    p.fillStyle=dark;p.fillRect(center-44,196,222,2);p.fillRect(center-44,241,222,2);
  }
  p.restore();
}

// The stamps mirror the silhouettes outside: a goose, a short quilt and
// a chimney with a long curling plume. They must also read without words.
function seal(p:Pen,i:number,x=820,y=170+335*i,s=1){
  const dark=['#14617b','#c54244','#9f4534'][i],paper='#ffefc5';
  p.save();p.translate(x,y);p.scale(s,s);p.rotate([-.16,.10,-.11][i]);
  disc(p,0,0,150,dark);disc(p,0,0,143,paper);disc(p,0,0,137,dark);disc(p,0,0,130,paper);
  for(let a=0;a<36;a++)disc(p,119*Math.cos(a*tau/36),119*Math.sin(a*tau/36),2.6,dark);
  p.lineCap='round';p.lineJoin='round';
  if(i===0){
    path(p,'M-85 11 Q-61 13 -40 6 Q-36 -15 -75 -66 Q-14 -68 -2 -11 Q14 8 37 -20 C48 -61 77 -48 77 -24 L102 -15 L72 -10 C47 -7 56 11 43 25 Q11 66 -66 33Z',milkWhite,dark,7);
    path(p,'M-40 6 Q-36 -15 -75 -66 Q-14 -68 -2 -11 M-30 -3 Q-36 -19 -51 -32 M-17 -10 Q-19 -24 -31 -39','',dark,6);
    disc(p,64,-30,5,dark);
    path(p,'M-59 61 Q-42 48 -18 60 Q6 72 27 60 T66 60','',dark,6);
  }else if(i===1){
    path(p,'M-91 38 L-78 -60 M81 42 L93 -61 M-101 -57 Q-4 -16 101 -55 M-73 70 Q-13 18 78 63','',dark,7);
    for(const [x,y,h] of [[-50,-40,67],[0,-32,43],[51,-39,64]]){
      p.save();p.translate(x,y);p.rotate(-.16);
      panel(p,-19,0,38,h,3,dark,true);star(p,0,h*.5,12,paper);p.restore();
    }
  }else{
    path(p,'M-72 6 L-17 -37 L14 -14 V-33 H36 V4 L51 14 H34 V62 H-58 V7Z',dark);
    path(p,'M-31 62 V28 Q-18 11 -6 28 V62 M-49 12 V-2 H-37 V12',paper);
    path(p,'M24 -43 C1 -79 103 -46 40 -89 M41 -36 Q86 -44 70 -63 M-86 69 Q-6 52 82 70','',dark,7);
    star(p,-42,-61,20,dark);star(p,71,22,14,dark);
  }
  p.restore();
}
const milkWhite='#fffef0';
export function printSheet(scene:Scene,low:boolean){
  const size=low?512:1024;
  const tex=new DynamicTexture('两张车票 · 三枚风景戳',size,scene,true,Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU=tex.wrapV=Texture.CLAMP_ADDRESSMODE;
  const p=tex.getContext() as Pen;
  p.scale(size/1024,size/1024);
  for(let i=0;i<3;i++){ticket(p,i);seal(p,i);}
  const cream='#fff1c2',navy='#19465e';
  // The conductor's name strip fits in the gutter between stamps and tickets.
  p.save();p.translate(650,20);p.rotate(Math.PI*.5);
  p.fillStyle=cream;p.fillRect(-4,-4,208,48);
  type(p,'月 见 里 澪',100,21,33,navy);
  p.restore();
  // Only one platform is in view at a time. Reuse this strip of the atlas
  // and upload it once when the passenger chooses a stamp.
  let current=-1;
  const station=(mark:0|Scenery)=>{
    if(mark===current)return;
    current=mark;
    p.fillStyle=cream;p.fillRect(0,890,600,128);
    p.lineWidth=4;panel(p,7,896,586,113,10,navy);
    if(mark===0){
      type(p,'回  响  谷',300,952,74,navy);
      for(const x of [72,528])star(p,x,954,28,'#e68239');
    }else{
      seal(p,mark-1,77,953,.329);
      type(p,places[mark],329,955,mark===2?62:71,navy);
      star(p,554,954,26,'#e68239');
    }
    tex.update(false);
  };
  station(0);
  return {tex,station};
}

// The same seven lamps as the pencil sketch at seat nine. The sixth is
// out and has a broad red cross, readable even when the paper is tiny.
export function lampDrawing(scene:Scene,low:boolean){
  const size=low?256:512;
  const tex=new DynamicTexture('小晚 · 灯线图',size,scene,true,Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU=tex.wrapV=Texture.CLAMP_ADDRESSMODE;
  const p=tex.getContext() as Pen;
  p.scale(size/512,size/320);
  const blue='#265277',red='#d8453d',cream='#fff3c8',green='#669b6d';
  p.fillStyle=cream;p.fillRect(0,0,512,320);
  p.lineCap='round';p.lineJoin='round';
  for(let i=1;i<9;i++)path(p,'M0 '+i*36+'h512','','#f5dfb5',1.7);
  path(p,'M-20 172 Q8 148 45 187 T120 233 C181 242 204 168 262 192 S324 288 396 281 Q473 274 538 150','','#7dbdd1',31);
  path(p,'M-20 184 Q8 160 43 197 T120 247 C191 260 205 189 257 201 S323 298 396 289 Q473 280 538 170','','#4187ab',5);
  path(p,'M-5 170 Q9 156 48 196 M179 216 q24 -22 41 -22 M276 207 q20 10 29 26 M447 254 q20 -8 33 -25','','#fff8de',4);
  for(const [x,y,s] of [[43,106,.87],[196,269,.86],[241,265,1.17],[331,78,.76],[466,78,.93]]){
    p.save();p.translate(x,y);p.scale(s,s);
    path(p,'M-31 3Q-19 -24 -4 -50Q6 -57 34 3Z','#99ca85',green,4);
    path(p,'M-19 -18L-8 -38L7 -19M-8 -8L5 -26L19 -3','',cream,4);
    p.restore();
  }
  const lights=[[72,216],[151,140],[112,86],[234,62],[280,118],[383,124],[443,235]];
  const line='M72 216L151 140L112 86L234 62L280 118L383 124L443 235';
  path(p,line,'',cream,22);path(p,line,'',red,13);
  p.save();p.setLineDash([11,13]);path(p,line,'','#ffe9a6',4);p.restore();
  for(let i=0;i<lights.length-1;i++){
    const [x,y]=lights[i];
    disc(p,x,y,19,blue);disc(p,x,y,13,i===5?'#6697b0':'#ffac27');
    if(i===5)continue;
    disc(p,x-3,y-4,6,'#fff8ad');
    for(const angle of [0,.69,-.7]){
      p.save();p.translate(x,y);p.rotate(angle);
      path(p,'M0 -25L0 -33','','#e18d25',5);p.restore();
    }
  }
  path(p,'M352 89L414 154M351 156Q391 121 413 91','',cream,18);
  path(p,'M352 89L414 154M351 156Q391 121 413 91','',red,12);
  path(p,'M443 197L454 224L482 225L459 243L465 269L442 254L419 271L427 244L403 225L432 223Z','#ffbc2d',blue,6);
  path(p,'M37 275q44 12 104 -1','','#e37c44',5);
  type(p,'小晚',91,257,33,blue);
  for(const x of [85,256,427]){
    path(p,'M'+x+' 0v320','','#8d684425',4);path(p,'M'+(x+4)+' 0v320','','#fffbe6aa',3);
  }
  const rng=random(91);
  for(let i=0;i<3100;i++){
    p.fillStyle=rng()<.64?'#fff9dd45':'#7c310b1b';p.fillRect(rng()*512,rng()*320,1+rng()*4,1.7);
  }
  tex.update(false);
  return tex;
}
