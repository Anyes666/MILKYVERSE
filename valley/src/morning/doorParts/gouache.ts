import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {neutralSampler} from '../../textureFallback.ts';
import {seeded,tau} from './joinery.ts';

type Pen=CanvasRenderingContext2D;
const cream='#ffe3a1';
function ellipse(c:Pen,x:number,y:number,w:number,h:number,tint:string,a=0){
  c.fillStyle=tint;c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fill();
}
function path(c:Pen,d:string,tint:string,w=0){
  const p=new Path2D(d);
  if(w){c.strokeStyle=tint;c.lineWidth=w;c.stroke(p);}
  else {c.fillStyle=tint;c.fill(p);}
}
function star(c:Pen,x:number,y:number,r:number){
  c.save();c.translate(x,y);c.scale(r,r);
  path(c,'M0 -1 Q.08 -.12 .71 0 Q.08 .1 0 1 Q-.1 .1 -.71 0 Q-.09 -.1 0 -1',cream);c.restore();
}
function swallow(c:Pen,x:number,y:number,s:number,angle:number){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
  path(c,'M-62 -23 Q-32 -27 -7 -5 Q15 -30 59 -19 Q25 -15 2 6 L8 24 L-6 14 L-22 21 L-14 6 Q-32 -15 -62 -23',cream);
  c.restore();
}
function wood(c:Pen,early:boolean){
  c.save();c.beginPath();c.rect(0,0,1024,1280);c.clip();
  const rng=seeded(1126),g=c.createLinearGradient(0,0,180,1280);
  g.addColorStop(0,'#2d678d');g.addColorStop(.3,'#438ead');g.addColorStop(.72,'#357ea6');g.addColorStop(1,'#275976');
  c.fillStyle=g;c.fillRect(0,0,1024,1280);
  // Discontinuous streaks and a few knots under the last coat of blue.
  for(let i=0;i<1700;i++){
    const x=1024*rng(),y=-300+1600*rng(),w=.55+rng()**4*7,h=12+350*rng()**2;
    c.fillStyle=i%2?'#cbf6ff13':'#022c4a1a';
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*1.6,y+h*.38,x+w*.25,y+h);
    c.quadraticCurveTo(x-w*.45,y+h*.4,x,y);c.fill();
  }
  for(const [x,y,s] of [[170,817,1],[739,953,.74],[265,290,.55],[870,553,.84],[399,986,.47]]){
    c.save();c.translate(x,y);c.scale(s,s);
    for(let i=0;i<4;i++){
      c.scale(1.34,1.39);
      path(c,'M-8 -44 C0 -20 11 -17 10 3 S-3 24 5 44 M-6 -21 Q-21 0 -5 21','#0d385740',1.3);
      path(c,'M-5 -20 Q-19 0 -4 19','#d0faff21',.9);
    }
    ellipse(c,0,0,4,15,'#11344e48',-.18);c.restore();
  }
  for(let i=0;i<220;i++){
    const x=74+Math.floor(rng()*8)*125.2+rng()*5,y=30+rng()*1188;
    ellipse(c,x,y,1+rng()**3*1.7,1+rng()**3*11,i%3?'#b2e8e865':'#fdd89f70',-.09);
  }
  // Shadows are printed into the boards underneath the raised metalwork.
  for(const [x,y,w,h] of [[524,301,203,205],early?[519,569,149,57]:[519,572,76,84],[865,729,82,117],[815,941,86,99]]){
    c.save();c.translate(x,y);c.scale(w,h);const dark=c.createRadialGradient(0,0,.15,0,0,1);
    dark.addColorStop(0,'#15253f9d');dark.addColorStop(.65,'#112b489d');dark.addColorStop(1,'#14294500');
    c.fillStyle=dark;c.fillRect(-1,-1,2,2);c.restore();
  }
  // A hand-painted vignette. The two birds are flying towards one another.
  c.globalAlpha=.92;
  for(const side of [-1,1]){
    c.save();c.translate(512,0);c.scale(side,1);
    path(c,'M190 255 Q232 234 252 245 Q264 215 295 224 Q311 228 305 241 Q302 247 295 244 Q291 241 297 238 M235 255 L349 255 M265 267 L318 267','#b6e4da',2.4);
    path(c,'M202 417 Q252 390 290 411 Q314 418 324 407 Q327 401 319 401 M246 426 Q288 417 312 425','#9ed2d0',2.6);
    star(c,200,300,12);star(c,322,300,5.2);star(c,352,200,7);
    c.restore();
  }
  swallow(c,238,354,.77,.26);swallow(c,788,345,.91,-.24);
  // Faded gilt waves, retained in the recess below the middle rail.
  c.globalAlpha=.73;
  for(let j=0;j<3;j++){
    c.save();c.translate(0,1050+j*25);
    for(let i=0;i<5;i++){
      const x=142+i*160;
      path(c,`M${x} 0 q40 -37 80 0 t80 0`,'#92d8d1',3.4);
    }
    c.restore();
  }
  path(c,'M413 988 Q484 994 579 977 Q562 1015 518 1016 Q454 1021 413 988 Z',cream);
  path(c,'M500 981 Q513 929 492 898 Q465 951 424 971 Q464 963 500 981 M511 904 Q555 972 583 963 Q552 959 511 974 Z',cream);
  star(c,625,940,14);star(c,650,925,6);swallow(c,354,925,.5,-.3);
  c.restore();
}
function boughs(c:Pen){
  const rand=seeded(3112);
  c.save();c.translate(1024,0);c.beginPath();c.rect(0,0,1024,1024);c.clip();
  c.fillStyle='#ffffff';c.fillRect(0,0,1024,1024);
  function branch(x:number,y:number,dir:number,len:number,level:number){
    const a=x+Math.cos(dir)*len,b=y+Math.sin(dir)*len;
    c.strokeStyle='#232323';c.lineWidth=len*.085;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((a+x)/2-10,(y+b)*.5+8,a,b);c.stroke();
    if(level>0){
      branch(a,b,dir-.28-rand()*.67,len*(.52+.34*rand()),level-1);
      branch(a,b,dir+.28+rand()*.64,len*(.61+.18*rand()),level-1);
      if(level===2)branch(a,b,dir,len*.5,level-1);
    }
    if(level<2)for(let j=0;j<12;j++){
      const r=rand()*tau,R=rand()*54;
      ellipse(c,a+R*Math.cos(r),b+R*Math.sin(r),4+rand()*10,10+rand()*19,'#101010bd',r+.52);
    }
  }
  branch(1070,-42,2.33,256,5);branch(-15,390,-.39,144,4);
  branch(-44,1077,-1.13,220,4);branch(1060,985,-2.23,134,4);
  c.restore();
}
function foggedGlass(c:Pen){
  const rng=seeded(317);
  c.save();c.translate(1024,1024);c.beginPath();c.rect(0,0,512,512);c.clip();
  const g=c.createRadialGradient(188,330,38,237,240,300);
  g.addColorStop(0,'#fffadc');g.addColorStop(.45,'#ffe4aa');g.addColorStop(.78,'#f6b278');g.addColorStop(1,'#9f6655');
  c.fillStyle=g;c.fillRect(0,0,512,512);
  path(c,'M0 0 H512 V122 Q400 55 265 188 T0 252 Z','#c4f7ff5a');
  path(c,'M38 298 Q163 273 275 173 Q98 288 38 278 Z','#fff8e769');
  path(c,'M71 139 Q125 49 241 53 Q154 58 83 155 Z','#ffffffc2');
  path(c,'M297 455 Q417 401 466 297 Q421 433 297 455 Z','#fffadc92');
  for(let i=0;i<200;i++){
    const x=512*rng(),y=512*rng(),w=1+rng()**3*6;
    ellipse(c,x,y,w,w*1.32,'#a6664425');ellipse(c,x-.24*w,y-.48*w,w*.59,w*.48,'#fffdfa9e');
    if(i%17===6)ellipse(c,x,y-17,w*.34,18,'#f9fff649');
  }
  c.restore();
}
function script(c:Pen){
  c.save();c.translate(1536,1024);c.fillStyle='#ffefbb';c.fillRect(0,0,512,512);
  for(let y=74;y<490;y+=80)path(c,`M16 ${y} H498`,'#d9ac86',2);
  c.fillStyle='#57342f';c.textAlign='center';c.font='bold 93px "KaiTi","Microsoft YaHei", sans-serif';
  c.fillText('回来得早',258,214);c.fillText('也算回来',258,376);
  path(c,'M240 435 Q405 404 459 421 M281 452 L467 432','#ef6a47',7);
  c.restore();
  for(const shoes of [false,true]){
    c.save();c.translate(1024,shoes?1732:1536);
    const g=c.createLinearGradient(0,0,10,196);g.addColorStop(0,'#ffda95');g.addColorStop(.5,'#e2a962');g.addColorStop(1,'#a76135');
    c.fillStyle=g;c.fillRect(0,0,512,196);
    if(shoes)for(const side of [-1,1]){
      c.save();c.translate(256+side*54,98+side*21);c.rotate(side*.27);
      ellipse(c,0,-22,33,42,'#754431');ellipse(c,-2,35,26,21,'#754431');
      path(c,'M-19 -41 L0 -27 L19 -41 M-19 -18 L0 -5 L19 -18','#f2d087',5);
      c.restore();
    }else{
      c.font='bold 108px "KaiTi","Microsoft YaHei", sans-serif';c.textAlign='center';
      c.fillStyle='#ffe5b4';c.fillText('我回来啦',256,139);c.fillStyle='#743921';c.fillText('我回来啦',256,134);
    }
    c.restore();
  }
  // A partial palm on the steamed glass. No portrait behind the pane.
  c.save();c.translate(1536,1536);
  c.shadowColor='#1e86aa';c.shadowBlur=6;
  ellipse(c,132,157,61,57,'#67d6eb');ellipse(c,122,197,43,30,'#67d6eb');
  for(const [x,y,r,t,a] of [[53,131,18,39,-.79],[77,77,16,36,-.35],[120,59,17,42,-.06],[162,63,16,39,.15],[197,92,15,32,.36]])
    ellipse(c,x,y,r,t,'#77ddf1',a);
  c.shadowBlur=0;ellipse(c,134,153,16,12,'#248db4');ellipse(c,131,149,8,5,'#e4fff6');
  c.restore();
}
function landscape(c:Pen){
  c.save();c.translate(0,1280);c.beginPath();c.rect(0,0,1024,768);c.clip();
  const g=c.createLinearGradient(0,0,0,720);
  g.addColorStop(0,'#78cae3');g.addColorStop(.62,'#fff2bc');g.addColorStop(1,'#ffca6e');
  c.fillStyle=g;c.fillRect(0,0,1024,768);ellipse(c,328,413,90,90,'#fffef1');
  path(c,'M0 344 Q72 227 145 295 Q159 205 242 231 Q312 218 335 308 Q408 309 438 358 H0 M609 224 Q687 184 717 190 C800 64 890 114 904 177 Q979 168 1024 211 Z','#fff9e8');
  path(c,'M0 469 Q140 404 267 504 T590 464 Q799 325 1024 472 V768 H0 Z','#8abdb5');
  path(c,'M0 615 Q220 513 346 560 T735 533 Q851 419 1024 442 V768 H0 Z','#639e90');
  const rng=seeded(188);
  for(let i=0;i<76;i++){
    const x=rng()*1024,y=675+160*rng()-x*.16;
    ellipse(c,x,y,25+53*rng(),30+84*rng(),i%3?'#8db871':'#cfcd76');
    ellipse(c,x-21,y-56,16,34,'#e2de8e');
  }
  c.restore();
}
export function atlas(scene:Scene,low:boolean,early:boolean){
  if(typeof document==='undefined')return neutralSampler(scene);
  const size=low?1024:2048;
  const t=new DynamicTexture('燕子归巢 · 老蓝漆、窗景、叶影和铅笔字',size,scene,true);
  const c=t.getContext() as CanvasRenderingContext2D;
  c.scale(size/2048,size/2048);c.lineJoin='round';c.lineCap='round';
  wood(c,early);boughs(c);foggedGlass(c);script(c);landscape(c);
  t.update(false);
  return t;
}
