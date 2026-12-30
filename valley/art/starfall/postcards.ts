// A local plate camera. Only the selected GLB is in the scene. No game, save or clock.
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import type {AssetContainer} from '@babylonjs/core/assetContainer';
import '@babylonjs/loaders/glTF';
import {dressStar} from '../../src/starSilk.ts';
import type {RainId as StarId} from '../../src/characters.ts';

let W=1088,H=392,AA=2;
const paper=(w:number,h:number)=>{
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d')!;
  ctx.imageSmoothingQuality='high';
  return ctx;
};
const gl=document.createElement('canvas');
const engine=new Engine(gl,true,{alpha:true,preserveDrawingBuffer:true,stencil:false},false);
const scene=new Scene(engine);scene.useRightHandedSystem=true;scene.clearColor.set(0,0,0,0);
const cam=new FreeCamera('lens',new Vector3(0,1,1),scene);
cam.minZ=.005;
interface Shot {
  span:number; y:number; x?:number; yaw:number; tilt?:number; clip?:string;
  beat?:number; dusk?:number; smile?:number;
}
const portraits:Record<StarId,Shot>={
  sunny:{span:.494,y:.876,yaw:-.15,smile:.83},
  eve:{span:.238,y:1.003,x:-.006,yaw:.03,smile:.58},
  verna:{span:.227,y:1.002,x:-.008,yaw:-.21,smile:.27},
  peach:{span:.57,y:.804,yaw:.14,smile:.67},
  aster:{span:.636,y:.762,yaw:.18,smile:.43}
};
const walks:Record<StarId,Shot & {at:number}>={
  sunny:{at:761,span:.79,y:.773,yaw:.46,tilt:.07,clip:'Greet',beat:.48,smile:.81},
  eve:{at:794,span:.415,y:.965,yaw:.335,tilt:.038,clip:'Groove',beat:.48,dusk:.18,smile:.28},
  verna:{at:787,span:.44,y:.955,yaw:.37,tilt:-.019,clip:'Greet',beat:.48,dusk:.092},
  peach:{at:763,span:.846,y:.739,yaw:.44,tilt:.056,clip:'Offer',beat:.45,smile:.36},
  aster:{at:757,span:.939,y:.684,yaw:.41,tilt:-.021,clip:'Groove',beat:.45,dusk:.11,smile:.17}
};
async function model(id:StarId){
  const asset=await LoadAssetContainerAsync('/party-'+id+'.glb',scene);
  const mat=dressStar(asset,id);
  asset.addAllToScene();
  for(const g of asset.animationGroups)g.stop();
  await scene.whenReadyAsync();
  return {asset,mat};
}
function pose({asset,mat}:{asset:AssetContainer;mat:ReturnType<typeof dressStar>},s:Shot){
  const {clip='Idle',beat=.15,x=0,y,span,tilt=.026,yaw,smile=0,dusk=0}=s;
  for(const g of asset.animationGroups)g.stop();
  const a=asset.animationGroups.find(g=>g.name===clip)!;
  a.start(false,1);a.pause();a.goToFrame(a.from+(a.to-a.from)*beat);
  mat.setFloat('lid',0).setFloat('smile',smile).setFloat('dusk',dusk);
  const wide='at' in s;
  const size=wide?H:384;
  const ctx=paper(size*(wide?2:1)*AA,size*AA);
  engine.setSize(ctx.canvas.width,ctx.canvas.height);
  cam.fov=wide?.284:.184;
  const d=span/(2*Math.tan(cam.fov/2));
  cam.position.set(x+d*Math.sin(yaw)*Math.cos(tilt),y+d*Math.sin(tilt),d*Math.cos(yaw)*Math.cos(tilt));
  cam.setTarget(new Vector3(x,y,0));
  scene.render();scene.render();
  ctx.drawImage(gl,0,0);
  return ctx.canvas;
}
const resize=(src:HTMLCanvasElement,w:number,h:number)=>{
  const out=paper(w,h);
  out.drawImage(src,0,0,w,h);
  return out.canvas;
};

// Proof the decoded file rather than the pre-compression canvas.
async function decode(url:string,width:number,height:number){
  if(!url.startsWith('data:image/webp;base64,'))throw Error('WebP encoder unavailable');
  const img=new Image();img.src=url;await img.decode();
  if(img.naturalWidth!==width||img.naturalHeight!==height)throw Error('Unexpected plate dimensions');
  const proof=paper(width,height);proof.drawImage(img,0,0);
  const rgba=proof.getImageData(0,0,width,height).data;
  let transparent=0;
  for(let j=3;j<rgba.length;j+=4)if(rgba[j]===0)transparent++;
  if(width===height){
    if(transparent<width*height*.02||rgba[4*(width*height/2+width/2)+3]!==255)
      throw Error('Expected transparent surroundings and a solid face');
  }else if(transparent)throw Error('Landscape has empty pixels');
  return img;
}
async function bakeCards(ids:StarId[]){
  const files:Record<string,string>={};
  const preview=paper(1210,ids.length*244);
  preview.fillStyle='#23404c';preview.fillRect(0,0,1210,preview.canvas.height);
  for(const [row,id] of ids.entries()){
    const actor=await model(id),s=walks[id];
    const p=resize(pose(actor,portraits[id]),384,384);
    const extra=id==='verna'?pose(actor,{...s,clip:'Groove',beat:.47,yaw:.89}):undefined;
    const figure=pose(actor,s);
    const plate=resize(paint(id,figure,extra),W,H);
    actor.asset.dispose();
    files['portrait-'+id+'.webp']=p.toDataURL('image/webp',.959);
    files['walk-'+id+'.webp']=plate.toDataURL('image/webp',.945);
    const picture=await decode(files['walk-'+id+'.webp'],W,H);
    const bust=await decode(files['portrait-'+id+'.webp'],384,384);
    preview.save();preview.translate(0,row*244);
    const cover=619*H/236;
    preview.drawImage(picture,(W-cover)/2,0,cover,H,0,0,619,236);
    for(const [x,d] of [[630,224],[858,78],[948,45]]){
      preview.save();preview.fillStyle='#f5e6c7';
      preview.beginPath();preview.arc(x+d/2,116,d/2,0,Math.PI*2);preview.fill();preview.clip();
      preview.drawImage(bust,x,116-d/2,d,d);preview.restore();
    }
    preview.drawImage(picture,0,93,W,206,856,160,348,66);
    preview.restore();
  }
  files['proof.png']=preview.canvas.toDataURL('image/png');
  return files;
}
Object.assign(window,{bakeCards});


// Paint at twice the delivered resolution. Blurs are applied once to a complete
// depth plane, so glass, rain, foliage and figures can cross one another.
type Paint=string|CanvasGradient;
const tau=Math.PI*2;
let seed=0;
function rand(min=0,max=1){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return min+(max-min)*seed/4294967296;
}
const pick=(colors:string[])=>colors[Math.floor(rand(0,colors.length))];
let c:CanvasRenderingContext2D;
function layer(blur:number,draw:()=>void,opacity=1){
  const parent=c;
  c=paper((W+48)*AA,(H+48)*AA);
  c.scale(AA,AA);c.translate(24,24);
  c.lineJoin=c.lineCap='round';
  draw();
  parent.save();
  if(blur)parent.filter='blur('+blur*AA+'px)';
  parent.globalAlpha=opacity;parent.drawImage(c.canvas,-24,-24,W+48,H+48);
  parent.restore();c=parent;
}
function rect(x:number,y:number,w:number,h:number,p:Paint){
  c.fillStyle=p;c.fillRect(x,y,w,h);
}
function oval(x:number,y:number,w:number,h:number,p:Paint,r=0){
  c.beginPath();c.ellipse(x,y,w,h,r,0,tau);c.fillStyle=p;c.fill();
}
function path(d:string,p:Paint,sw=0){
  const shape=new Path2D(d);
  if(sw){c.strokeStyle=p;c.lineWidth=sw;c.stroke(shape)}
  else {c.fillStyle=p;c.fill(shape)}
}
function line(x:number,y:number,a:number,b:number,p:Paint,sw=1){
  c.strokeStyle=p;c.lineWidth=sw;
  c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
}
function around(x:number,y:number,z:number,r:number,draw:()=>void){
  c.save();c.translate(x,y);c.rotate(r);c.scale(z,z);draw();c.restore();
}
function grad(x:number,y:number,a:number,b:number,...colors:string[]){
  const g=c.createLinearGradient(x,y,a,b);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function glow(x:number,y:number,r:number,p:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,p);g.addColorStop(1,p.slice(0,7)+'00');
  rect(x-r,y-r,2*r,2*r,g);
}
function glint(x:number,y:number,r:number,tint='#ffeeb0'){
  glow(x,y,r*2.6,tint+'6b');
  around(x,y,r,.1,()=>path('M0 -1.5 Q.09 -.07 1 0 Q.09 .07 0 1.5 Q-.09 .07 -1 0 Q-.09 -.07 0 -1.5','#fffbe2'));
}
function wash(colors:string[],x:number,y:number){
  rect(-30,-30,W+60,H+60,grad(0,0,0,320,...colors));
  glow(x,y,272,'#fff1b38c');glow(x,y,96,'#fffccecc');
  oval(x,y,34,34,'#ffffe5');
}
function clouds(color:string,top=0){
  for(let i=0;i<24;i++){
    const x=rand(-100,W),y=rand(top,top+183),z=rand(.15,1.4);
    around(x,y,z,rand(-.112,.035),()=>{
      for(let k=0;k<16;k++){
        const off=rand(-109,109),h=rand(2,16)*(1-Math.abs(off)/120);
        oval(off,rand(-h,0),rand(h,55),h,color);
      }
      line(-100,3,130,3,'#fffad749',rand(.6,2.6));
    });
  }
}
function stars(){
  for(let i=0;i<290;i++){
    const x=rand(0,W),y=rand(-10,241);
    if(i%19===0)glint(x,y,rand(1.9,5));
    else oval(x,y,rand(.4,1.5),.98,'#fffbddc2');
  }
}
function pine(x:number,y:number,h:number,tint:string){
  line(x,y-h,x,y,tint,h*.027);
  for(let i=0;i<15;i++){
    const t=i/16,w=h*rand(.09,.228)*(t+.19),py=y-h*(1-t*.88);
    c.fillStyle=tint;c.beginPath();c.moveTo(x,py-h*.08);
    c.lineTo(x-w,py+h*.108);c.lineTo(x,py+h*.067);
    c.lineTo(x+w*rand(.7,1.2),py+h*.093);c.fill();
  }
}
function ridge(base:number,amp:number,from:string,to:string,trees=0){
  const k=rand(0,17);
  const height=(x:number)=>base+amp*(.56*Math.sin(x*.01+k)+.2*Math.sin(x*.027+k)+.095*Math.cos(x*.051)+.04*Math.sin(x*.12));
  c.fillStyle=grad(0,base-amp,0,H,from,to);
  c.beginPath();c.moveTo(-36,456);
  for(let x=-36;x<1130;x+=4)c.lineTo(x,height(x)+rand(-2,2));
  c.lineTo(1130,456);c.fill();
  if(trees)for(let x=-34;x<1130;x+=rand(3,9))pine(x,height(x)+8,rand(.25,1)*trees,from);
}
function homes(x:number,y:number,z:number){
  around(x,y,z,0,()=>{
    rect(-36,-38,72,39,grad(0,-38,0,0,'#302e53','#766077'));
    rect(9,-36,27,36,'#4a4363');
    rect(-26,-56,7,21,'#453b55');
    path('M-45 -30 L-13 -63 H26 L48 -30 Z','#302949');
    path('M-31 -31 L-12 -57 L9 -31 Z','#967787');
    for(const sx of [-23,-5,23]){
      rect(sx,-23,8,13,'#ffd587');
      rect(sx,-22,3,12,'#fff7bb');
      line(sx,-18,sx+8,-18,'#955142',1);
      glow(sx+3,-17,24,'#ff974392');
    }
    path('M-45 -32 L-13 -63 H26 L48 -32','#edab88',2);
  });
}
// Fractured highlights and tiny leaves break up the edge of each crown.
function crown(x:number,y:number,r:number,colors:string[]){
  oval(x,y,r*.83,r*.62,colors[0]);
  for(let i=0;i<39;i++){
    const a=rand(0,tau),d=rand(.39,.97)*r,v=Math.sin(a);
    const px=x+Math.cos(a)*d,py=y+v*d*.75;
    const index=Math.min(2,Math.max(0,Math.round(-v+rand(.2,1.4))));
    oval(px,py,r*.21,r*rand(.09,.23),colors[index],a);
    for(let j=0;j<13;j++){
      const u=rand(-.29,.29)*r,w=rand(-.23,.23)*r;
      oval(px+u,py+w,r*rand(.026,.118),r*rand(.013,.052),
        colors[Math.min(colors.length-1,index+(w<0?1:0))],rand(-1.3,1.2));
    }
  }
}
function bough(x:number,y:number,z:number,angle:number,icons:string[]){
  around(x,y,z,angle,()=>{
    path('M-25 -37 Q66 39 131 29 Q234 7 381 54 Q235 23 149 51 Q41 68 -47 18','#362635');
    path('M61 33 Q116 76 175 103 Q209 126 254 112 M149 94 L168 160 M206 26 L270 -24','#362635',6);
    path('M203 114 L219 146 M310 40 L363 91 M160 149 L121 173 M266 33 L316 4','#503345',3);
    for(const [a,b,r] of [[35,1,86],[92,100,47],[118,155,30],[145,19,63],[194,123,35],[221,134,25],[268,5,66],[349,39,35],[385,66,22]])
      crown(a,b,r,icons);
  });
}
function leafDrift(colors:string[]){
  for(let i=0;i<41;i++){
    const x=rand(0,1090),y=rand(-4,405);
    if(x>640&&x<886)continue;
    around(x,y,rand(.3,1.37),rand(-1.6,1.6),()=>{
      path('M-8 0 Q-5 -6 8 0 Q-3 6 -8 0',pick(colors));
      path('M-8 0 Q-3 2 3 0','#fff8cd65',1.4);
    });
  }
}
function flowers(x:number,y:number,z:number,colors:string[]){
  around(x,y,z,0,()=>{
    for(let i=0;i<67;i++){
      const px=rand(-175,174),py=rand(-34,67)+Math.abs(px)*.39;
      line(px*.8,151,px,py,'#255758',2);
      for(let j=0;j<4;j++){
        const sign=rand()<.5?-1:1;
        oval(px+sign*10,py+j*22,24,rand(5,11),pick(['#21424b','#337271','#529a75','#8fb779']),sign*-.72);
      }
      if(i%3)continue;
      around(px,py,rand(.57,1.33),rand(-2,2),()=>{
        const p=pick(colors);
        for(let j=0;j<5;j++){
          c.rotate(tau/5);oval(0,8,5,8,p);
          oval(0,5,2,4,'#ffdd9287');
        }
        oval(0,0,4,4,'#ffd57e');
      });
    }
  });
}
function lantern(x:number,y:number,z:number){
  around(x,y,z,0,()=>{
    line(0,-7,0,-350,'#342938',3);
    oval(0,2,17,6,'#513445');
    oval(0,39,32,37,grad(-29,0,29,0,'#ad3831','#ff9a4c','#ffe88d','#ff8643','#a53230'));
    for(let i=-3;i<=3;i++)path('M'+(i*5)+' 7 Q'+(i*14)+' 38 '+(i*5)+' 70','#b534322e',2);
    rect(-13,71,26,7,'#4b2930');rect(-15,69,30,3,'#ffb842');
    rect(-5,82,10,26,'#c03a29');oval(0,81,6,6,'#ffd861');
    glow(0,42,102,'#ffb54869');
  });
}
function wood(y:number,height:number){
  rect(-30,y,W+60,height,grad(0,y,0,y+height,'#ebaa65','#b06945','#703844','#452b3c'));
  rect(-30,y+3,W+60,2,'#f8c47c');
  for(let i=0;i<95;i++){
    const x=rand(-100,W),py=rand(y+6,y+height);
    oval(x,py,rand(8,156),rand(.25,1.27),pick(['#ffd4854a','#42263342']));
  }
}
// Warm soup quay. The rain chain is lined up with the rings inside the bowl.
function rainyMarket(){
  layer(3.2,()=>{
    wash(['#3b899e','#9ddbd3','#ffefb6'],481,157);
    clouds('#fff7eb38');ridge(201,77,'#71a9a3','#badccc');
    ridge(244,53,'#407e7c','#acd3a7',32);
    for(let x=-25;x<1140;x+=77)homes(x,282+rand(-10,18),rand(.71,1.37));
    rect(-30,285,W+60,140,grad(0,285,0,398,'#437f89','#7ac1bd','#3c7681'));
    for(let i=0;i<110;i++){
      oval(rand(-10,1100),rand(285,393),rand(3,56),rand(.4,1.55),'#fff7c678');
    }
    bough(10,-39,1.22,.02,['#14464f','#2c6b66','#61aa76','#bed877']);
    lantern(219,90,.74);lantern(298,112,.46);
    lantern(980,22,1.16);
  });
  layer(1.3,()=>{
    rect(90,-30,50,471,grad(85,0,140,0,'#1a2737','#683839','#ce7544'));
    rect(950,-30,65,485,grad(950,0,1015,0,'#cf8449','#774245','#2a2834'));
    around(-15,30,1,-.041,()=>{
      for(let j=0;j<15;j++){
        around(j*79,0,1,0,()=>{
          const colors=j%2?['#b34a32','#ed774c','#ffb76b']:['#bd814b','#f4c273','#ffe8a6'];
          path('M0 -60 H80 V26 Q40 87 0 26 Z',grad(0,-29,0,61,...colors));
          path('M0 20 Q40 78 80 20','#fffcc9ad',3);
          oval(8,39,4,8,'#ebffffe1');glow(8,41,13,'#eafffbbd');
        });
      }
    });
    for(let i=0;i<145;i++){
      const x=rand(-10,W+42),y=rand(-20,419);
      line(x,y,x-3,y+rand(8,35),'#edffff94',rand(.6,1.6));
    }
    glow(490,184,154,'#fff9d869');
  });
  // Cast bronze service bell, sculpted rim and knotted red cord.
  around(327,109,1.12,.071,()=>{
    line(0,-128,0,5,'#a62a24',7);
    oval(0,0,9,12,'#7b3327');oval(0,0,5,7,'#f7b037');
    const gold=grad(-39,0,39,0,'#873e2d','#fca837','#ffdf79','#da7929','#7f3c28');
    path('M-42 48 C-22 42 -39 4 0 4 C39 4 23 42 42 48 Z',gold);
    path('M-28 34 Q0 23 28 34 M-32 40 Q0 29 32 40','#fff59e',2);
    oval(0,48,43,10,gold);oval(0,51,39,7,'#722726');
    oval(0,51,8,10,'#ffbc45');glint(-14,14,7);
    line(0,58,0,95,'#b32b26',3);oval(0,84,6,6,'#e87530');
    path('M-5 92 Q-3 101 -11 122 L4 126 L5 93 Z','#d63b26');
    path('M-1 92 Q0 104 -6 122','#ff8d46',2);
  });
}
function catchRain(){
  wood(331,65);
  around(465,276,1,0,()=>{
    oval(5,72,99,13,'#45262d93');oval(0,68,44,9,'#28565f');
    path('M-96 0 Q-85 72 0 72 Q85 72 96 0',grad(-97,0,93,0,'#679c99','#f1ede1','#fdfce4','#8ca6b1','#3e5475'));
    path('M-87 23 Q0 60 87 23 M-83 30 Q0 67 83 30','#226781',2.9);
    for(let j=-3;j<=3;j++){
      around(j*17,58-j*j*.74,1,-.091*j,()=>{
        oval(0,0,2.75,2.75,'#437793');
        oval(-5,-1.5,2.8,1.34,'#5b98a3',.7);
        oval(5,-1.5,2.8,1.34,'#5b98a3',-.7);
      });
    }
    oval(0,0,98,22,'#fff9cc');
    oval(0,0,93,18,grad(0,-18,0,15,'#1b6379','#5ab5c6','#eaf5db'));
    for(const j of [15,27,48,75]){
      c.beginPath();c.ellipse(0,0,j,j*.193,0,0,tau);c.strokeStyle='#efffffec';c.lineWidth=1.3;c.stroke();
    }
    path('M-24 0 Q-32 -14 -39 -21 Q-12 -12 -11 -2 Q-3 -22 -3 -36 Q9 -27 6 -5 Q17 -24 32 -19 Q22 -13 21 0 Z','#c8ffffd6');
    path('M-18 -1 Q-31 -28 -53 -27 M11 -4 Q31 -48 60 -32','#fffbe7',2);
    for(let i=0;i<9;i++){
      const x=rand(-61,60),y=rand(-56,-15);
      oval(x,y,2.3,4,'#d4ffff',x*.02);glow(x,y,7,'#effffdcc');
    }
    for(const [y,r] of [[-239,6],[-205,2],[-181,4],[-141,7],[-87,10]]){
      around(0,y,r,0,()=>{
        path('M0 -2 C-.08 -.9 -1 -.5 -1 .22 A1 1 0 0 0 1 .22 C1 -.5 .08 -.9 0 -2',
          grad(-1,0,1,0,'#ffffff','#59becc','#367ba9','#defeff'));
        oval(-.36,.05,.28,.54,'#ffffff',.24);oval(.29,.62,.31,.12,'#e6ffff',-.65);
      });
      glow(0,y,r*2.43,'#e5fbff60');
    }
    glint(6,-81,7,'#e6ffff');glint(-40,3,5,'#e6ffff');
  });
  layer(4.8,()=>{
    lantern(31,19,2.31);flowers(89,287,1.37,['#ffe694','#ffc266','#fc8653']);
    flowers(1010,340,1.06,['#ffb354','#fff2ac']);
  });
}

// The inn window. Two rotating scales and a dotted trail stop short of home.
function windmill(){
  layer(1.34,()=>{
    wash(['#111841','#3b4784','#c084a1','#ffbe84'],534,262);
    clouds('#cbabea1e',113);stars();
    ridge(227,66,'#635a89','#3d5170');ridge(278,47,'#373f63','#5d5980',39);
    for(let x=55;x<1090;x+=42)homes(x,311+rand(-29,17),rand(.5,1.1));
    around(247,132,.86,0,()=>{
      path('M-44 190 L-18 -5 L19 -5 L46 190','#3d3454');
      path('M0 -6 L19 -5 L46 190 H6','#634768');
      path('M-36 6 Q-10 -20 0 -45 Q16 -11 35 6Z','#2b213f');
      path('M-48 90 H47 M-36 83 H39 M-29 5 H26','#241c3e',7);
      for(const h of [32,125]){
        rect(-7,h,16,26,'#ffd280');line(0,h,0,h+26,'#79555b',2);
        line(-7,h+10,9,h+10,'#79555b',2);glow(0,h+11,43,'#ffab4270');
      }
      around(0,0,1,.34,()=>{
        for(let i=0;i<4;i++){
          c.rotate(tau/4);
          rect(-25,-147,25,97,grad(-25,0,0,0,'#845f80','#c08696'));
          line(0,-148,0,0,'#251c3d',5);
          line(-26,-148,-26,-49,'#372247',3);
          for(let j=-148;j<=-48;j+=16)line(-26,j,0,j,'#372247',2);
        }
        oval(0,0,13,13,'#ffd27a');glow(0,0,34,'#ffc6619c');
      });
    });
  });
  layer(.9,()=>{
    for(const x of [52,593,1019]){
      rect(x,-26,27,456,grad(x,0,x+27,0,'#191735','#443054','#a46666'));
      rect(x+3,-26,2,456,'#b08779');rect(x+21,-26,1,456,'#fec591');
    }
    path('M64 258 C69 -72 597 -72 605 258 M603 229 Q643 -3 845 -4 Q964 -7 1033 97','#251f3c',20);
    path('M64 274 C69 -56 597 -56 605 274 M603 246 Q643 11 845 9 Q960 8 1033 113','#e8ab75',2);
    for(const [x,y] of [[117,91],[148,61],[537,29],[960,86]]){
      line(x,-20,x,y,'#ffebac',1);glint(x,y,11);
    }
    rect(-35,317,W+70,113,'#291f44');wood(310,28);
  });
}
function astrolabe(){
  around(397,207,.89,.19,()=>{
    glow(0,0,211,'#ffb55f64');
    const rim=grad(-129,-70,92,90,'#ffb84b','#ffec9c','#b46f45','#fff1a0','#ce7840');
    oval(0,0,134,134,rim);oval(0,0,129,129,grad(-103,-92,110,136,'#314778','#18284c','#30547d'));
    for(const [j,w] of [[125,1],[106,1],[91,3],[62,1],[27,1]]){
      c.beginPath();c.arc(0,0,j,0,tau);c.strokeStyle=rim;c.lineWidth=w;c.stroke();
    }
    for(let j=0;j<120;j++){
      c.rotate(tau/120);line(0,110,0,j%5?114:123,rim,j%5?.96:2.2);
      if(!(j%15))path('M-6 91 L0 55 L6 91 L0 105Z',rim);
    }
    for(let j=0;j<125;j++){
      const a=rand(0,tau),r=rand(18,100);
      oval(r*Math.cos(a),r*Math.sin(a),.9,.9,'#f5e8c7b8');
    }
    path('M-72 33 L-50 -23 L-23 -12 L0 -52 L37 -59','#fff1af',1.7);
    for(const [x,y] of [[-72,33],[-50,-23],[-23,-12],[0,-52],[37,-59]])glint(x,y,6);
    for(let j=0;j<5;j++)oval(37+5*j,-59+j*3,1.4,1.4,'#ffd57d');
    path('M-6 0 L29 -90 L6 4 L-8 23 Z',rim);
    oval(0,0,8,8,rim);glint(-69,-110,7);glint(93,91,6);
  });
} 
function candles(){
  layer(3.2,()=>{
    for(const [x,y] of [[67,230],[147,298],[1009,274]]){
      rect(x-16,y,32,241,grad(x-16,0,x+13,0,'#905252','#ffe8a2','#df9259'));
      glow(x,y-20,112,'#ff853285');glow(x,y-17,42,'#ffcd5bcc');
      oval(x,y-19,6,18,'#ffffd4',.09);
    }
    flowers(1072,332,.9,['#e0d7f4','#fff9db']);flowers(85,365,1.12,['#d4c4ff','#fff6c8']);
  });
}
// A late shift in the courtyard. Draw a different frame of the same rig as
// the projected companion so the edge of the ponytail and armour stay true.
const plum=['#53293f','#83324b','#c85863','#ff9780'];
function courtyard(shadow?:HTMLCanvasElement){
  layer(2,()=>{
    wash(['#734476','#f19383','#ffbd75'],236,162);clouds('#fff1b22b',20);
    ridge(266,90,'#9a6880','#d08b79',22);ridge(298,28,'#5e4966','#352742',53);
    for(let x=35;x<400;x+=71)homes(x,319+rand(-25,32),rand(.6,1.47));
    bough(-38,23,.79,.032,plum);
  });
  const wall=grad(395,17,962,347,'#ffce8b','#fcac76','#cf7881','#785385','#503558');
  rect(342,-26,800,456,wall);
  for(let k=0;k<1750;k++){
    oval(rand(342,1112),rand(0,396),rand(.45,7),rand(.2,2),pick(['#832a4612','#ffecaf28']),rand(-.2,.1));
  }
  for(let x=332;x<1113;x+=340){
    rect(x,-26,30,483,grad(x,0,x+30,0,'#f29d62','#914340','#4e2943'));
    rect(x+3,-26,2,422,'#ffd490');
  }
  path('M326 33 L1130 184 V-26 H320 Z','#6a3a5267');
  path('M314 -29 L1130 68 M335 -10 L1130 89','#492542',19);
  path('M323 -25 L1130 73 M335 -5 L1130 93','#ff9e60',2);
  if(shadow)layer(1.7,()=>{
    c.beginPath();c.rect(358,-20,W,450);c.clip();c.drawImage(shadow,504-H,8,H*2,H);
    c.globalCompositeOperation='source-in';
    rect(-24,-24,W+48,H+48,grad(405,116,623,247,'#643468','#442254','#793c6c'));
  },.78);
  layer(1,()=>{
    bough(1120,336,1.2,Math.PI-.25,plum);
    bough(1080,52,.74,Math.PI-.12,plum);
    glow(271,161,143,'#ffbd6ca4');
  });
}
function lastLight(){
  leafDrift(['#ff977a','#f6746f','#ffd087','#ef546e']);
  layer(4.5,()=>{
    bough(-35,-15,.94,-.27,plum);
    flowers(43,314,1.31,['#ea6e67','#ef8383','#ffd493']);
    flowers(1079,334,1.33,['#b45a8f','#ffc285']);
  });
}

const autumn=['#635247','#ac583d','#f6993e','#ffe884'];
function kitchen(){
  layer(2.8,()=>{
    wash(['#6999a1','#fbe0ac','#ffda7d'],567,109);
    ridge(217,49,'#a6ad71','#e6bd7a');
    ridge(240,48,'#797848','#b7a35e',31);
    homes(549,267,1.3);homes(665,254,.76);
    for(let j=0;j<9;j++){
      const x=rand(-22,1117);
      line(x,283,x-27,-21,'#643d37',19);
      line(x-8,283,x-35,-21,'#cb8f50',3);
      crown(x-24,rand(-21,75),rand(60,132),autumn);
    }
    bough(0,16,1.14,-.12,autumn);
    bough(1131,15,.88,Math.PI-.13,autumn);
    rect(-24,266,W+48,185,grad(0,246,0,405,'#b59957','#804632','#4b3032'));
  });
  layer(1.43,()=>{
    // A cast iron soup pot suspended above three logs.
    around(197,155,.824,0,()=>{
      line(-155,128,-16,-245,'#52312f',13);
      line(150,138,16,-245,'#52312f',13);
      line(0,-232,0,-86,'#503039',6);
      path('M-113 -15 C-96 -123 112 -117 113 -15','#402c3c',8);
      for(let j=0;j<32;j++){
        const x=rand(-104,104),y=rand(56,104);
        oval(x,y,16,rand(27,53),pick(['#ff7542','#fead37','#fff192']),rand(-.46,.46));
      }
      glow(0,63,193,'#ff9b35bd');
      path('M-102 -20 C-137 71 -66 74 0 74 C76 74 129 54 102 -20',grad(-112,-15,112,31,'#211f33','#4c3741','#55393e','#ca6f39'));
      oval(0,-20,115,21,'#352538');oval(0,-21,102,15,'#ee9050');oval(3,-23,88,10,'#ffe690');
      for(let j=0;j<25;j++)oval(rand(-69,65),rand(-27,-17),rand(2,8),2,pick(['#e46a23','#579146','#fff8c3']));
      path('M-122 -8 Q-113 22 -75 3 M90 -7 L149 -109','#95482c',12);
      path('M-86 51 Q-9 89 83 48','#fca458',5);
      line(-139,128,92,99,'#58303a',26);line(-81,97,138,124,'#793b31',25);
    });
  });
  layer(6,()=>{
    for(let k=0;k<4;k++){
      around(174+rand(-43,85),139,rand(.5,.83),rand(-.32,.26),()=>{
        path('M0 0 C-54 -67 69 -68 8 -121 C-47 -169 80 -176 32 -222',grad(0,0,0,-222,'#ffffe8d1','#fffbd966','#fffded00'),13);
      });
    }
  });
  wood(217,61);wood(291,39);
  for(const x of [333,941]){
    rect(x,174,51,231,grad(x,0,x+51,0,'#ffcf88','#c47345','#8b4233','#502f34'));
    oval(x+25,174,25.5,8,'#f9bc73');oval(x+25,173,17,5,'#b46a42');oval(x+25,173,15,4.1,'#ffd594');
    oval(x+25,244,7,7,'#603e41');oval(x+23,241,4,3,'#ffcd85');
  }
  wood(342,64);
}
function knittedScarf(){
  around(427,211,1,0,()=>{
    const scarf=new Path2D('M0 7 Q7 -10 68 -7 Q119 -5 137 -14 Q179 -11 194 8 C168 36 199 81 181 123 Q119 155 67 126 Q33 130 -8 95 Q14 70 0 7Z');
    c.save();c.clip(scarf);
    rect(-20,-22,230,188,grad(0,-9,0,151,'#ffccd1','#e27a98','#a9406d','#ef94ac'));
    for(let j=-1;j<5;j++){
      const x=j*56+24;
      path('M'+x+' -30 q-23 67 0 200','#fffcc47a',18);
      path('M'+(x+17)+' -30 q-23 67 0 200','#fff7c1a3',3);
      const y=j*48+6;
      path('M-28 '+y+' q130 60 249 6','#ffdec195',15);
      path('M-28 '+(y+14)+' q130 60 249 6','#fbdfbd',2);
    }
    for(let x=-17;x<205;x+=7)for(let y=-19;y<147;y+=6){
      line(x,y,x+3,y+4,'#fffbe347',2);
      line(x+3,y+4,x+5,y,'#84325642',1.8);
    }
    rect(-20,-22,230,182,grad(0,0,190,-28,'#fff9d686','#901d4714','#8223484e','#fffbb486','#7f36566a'));
    c.restore();
    c.lineWidth=3;c.strokeStyle='#eb97a1';c.stroke(scarf);
    for(let j=0;j<23;j++){
      const x=j*8-5,y=92+.668*x-.00274*x*x;
      line(x,y,x+rand(-13,6),y+rand(20,31),pick(['#da7397','#ffe3bb','#ea8192']),4);
    }
  });
  // A partly wound ball of soft wool and crossed knitting needles.
  around(501,335,.84,.25,()=>{
    oval(0,16,55,47,'#b35171');
    for(let i=0;i<17;i++){
      c.beginPath();c.ellipse(0,16,46,46-i*2,.37,0,tau);
      c.strokeStyle=i%3?'#ee8ca7':'#ffb7bd';c.lineWidth=1.68;c.stroke();
    }
    path('M-33 -8 L4 -96 M-18 -10 L-51 -88','#a65a3a',6);
    path('M-33 -8 L4 -96 M-18 -10 L-51 -88','#ffcd87',3);
    oval(4,-96,7,7,'#a15b45');oval(-51,-88,7,7,'#a15b45');
    path('M-22 37 Q-61 9 -99 38 Q-121 60 -170 46','#f3a4ae',6);
  });
  leafDrift(['#ffb843','#f0873f','#ffe5a0']);
  layer(4,()=>{
    flowers(67,313,1.17,['#ffd772','#ff995d','#ffe8ca']);
    flowers(1035,345,1.23,['#ffb875','#ffefb8']);
  });
}
function summit(){
  layer(1,()=>{
    wash(['#162554','#476eb5','#ef9a9c','#ffe0a1'],380,188);
    stars();clouds('#febcc636',66);
    ridge(204,75,'#876e99','#e0a297');
    ridge(219,57,'#595e92','#a480a6');
    ridge(241,23,'#404d76','#9194b3',18);
    for(let x=70;x<714;x+=rand(18,67))homes(x,251+rand(-7,13),rand(.16,.38));
    glow(424,215,155,'#ffc69935');
    path('M350 247 C344 270 581 246 411 269 C274 277 339 320 542 322 L523 306 C319 287 362 278 411 275 C614 244 355 267 350 247',
      grad(0,246,0,304,'#ffdbad','#98e3f9','#5e9fdb'));
    for(let i=0;i<111;i++)oval(rand(44,932),rand(252,289),rand(.6,2.4),1,pick(['#f4af73','#ffe9a4']));
    path('M-4 158 Q154 230 353 335 H-4 Z M1116 98 L808 282 H1117 Z','#1f365a');
    for(let x=-23;x<312;x+=8)pine(x,253+x*.24,rand(37,144)*(1-x/469),'#22335b');
    for(let x=861;x<1123;x+=9)pine(x,773-x*.54,rand(45,180),'#192849');
  });
  // The first evening star, running high across the ridge.
  path('M302 97 Q422 50 612 6 L411 59Z',grad(307,95,587,14,'#fff8be','#fdb8b600'));
  glint(302,97,9);
  for(let j=0;j<26;j++){
    const x=rand(303,545);
    oval(x,101-(x-302)*.328+rand(-4,4),rand(.5,1.4),1,'#ffe4aa');
  }
  glow(374,174,176,'#ffcb7841');
  layer(1.6,()=>{
    // Trail pennants show the wind direction.
    path('M126 348 L97 -20','#302036',12);
    path('M103 77 C159 97 173 142 259 145 L216 123 L241 120 C153 115 161 82 103 60','#bc5c5d');
    path('M102 74 Q172 105 211 135','#f59a65',2);
    path('M116 26 Q228 95 330 -19','#2d233e',2);
    for(let i=0;i<6;i++){
      const x=i*31+127;
      around(x,34+i*14-3.64*i*i,.725,-.15+i*.06,()=>{
        path('M0 0 H28 L9 48Z',pick(['#d5875c','#df6666','#858eda']));
      });
    }
  });
}
function trail(){
  path('M-30 313 L186 302 L287 319 L473 290 L617 296 L702 396 H-30Z',grad(0,291,0,398,'#9d9ac2','#525678','#232942'));
  path('M-30 313 L186 302 L287 319 L473 290 L617 296 L702 396 H-30Z','#fbc295',3);
  path('M-34 377 L181 362 L375 369 L659 352 L723 432 H-30 Z','#252943');
  for(let k=0;k<320;k++){
    oval(rand(7,650),rand(321,360),rand(.4,3),rand(.2,1),'#e7cce342');
  }
  path('M431 354 Q485 344 453 333 T385 313 M465 341 Q594 338 558 304','#fdd598',2.8);
  for(const [x,y] of [[434,354],[387,313],[559,304]])oval(x,y,6,2.1,'#ffe7af');
  around(543,316,1,-.06,()=>{
    oval(0,1,10,4,'#292745');
    for(let j=0;j<4;j++)oval(j*6-9,-5-Math.sin(j)*2,2.4,1.58,'#292745');
  });
  layer(3.6,()=>{
    flowers(39,350,1.41,['#9dafff','#c998e5','#ffdfa1']);
    flowers(1099,311,1.15,['#cdaaef','#8181e8','#ffd897']);
  });
}
function paint(id:StarId,figure:HTMLCanvasElement,extra?:HTMLCanvasElement){
  seed=382+id.charCodeAt(0);
  c=paper(W*AA,H*AA);c.scale(AA,AA);c.lineCap=c.lineJoin='round';
  switch(id){
    case 'sunny':rainyMarket();break;
    case 'eve':windmill();astrolabe();break;
    case 'verna':courtyard(extra!);break;
    case 'peach':kitchen();break;
    case 'aster':summit();break;
  }
  const at=walks[id].at;
  const night=id==='eve'||id==='aster';
  glow(at-38,137,237,night?'#b4c5ff76':'#ffda9396');
  c.save();
  c.shadowColor=night?'#161439b0':'#4417416a';c.shadowOffsetX=AA*4;c.shadowOffsetY=AA*5;c.shadowBlur=AA*19;
  c.drawImage(figure,at-H,0,H*2,H);
  c.restore();
  switch(id){
    case 'sunny':catchRain();break;
    case 'eve':candles();break;
    case 'verna':lastLight();break;
    case 'peach':knittedScarf();break;
    case 'aster':trail();break;
  }
  // Floating pollen and edge bloom, held away from the eyes and the title area.
  for(let i=0;i<79;i++){
    const x=rand(-5,W+6),y=rand(-1,H+2);
    if((x>612&&x<892&&y<262)||(x<319&&y>249))continue;
    const r=rand(.53,2.39);
    if(i%7===0)glint(x,y,r*2);
    else{
      glow(x,y,r*4,'#ffc86272');
      oval(x,y,r,r,'#fffbc1df');
    }
  }
  layer(2.5,()=>{
    for(let i=0;i<15;i++){
      const x=rand()<.5?rand(4,185):rand(965,1090),y=rand(4,405),r=rand(5,17);
      oval(x,y,r,r,pick(['#fff6b836','#f2927731','#ffd59e2d']));
    }
  });
  c.save();
  c.globalCompositeOperation='screen';
  glow(581,57,201,night?'#8eb6ff29':'#ffe6b832');
  glow(1007,304,192,night?'#a88cff38':'#ff9f6234');c.restore();
  const vignette=c.createRadialGradient(552,160,171,550,175,627);
  vignette.addColorStop(0,'#1d0e3400');vignette.addColorStop(.64,'#190f320f');vignette.addColorStop(1,'#17102e85');
  rect(0,0,W,H,vignette);
  return c.canvas;
}

// Wide theatre backdrops share the brushes and local scenery. Each pass owns
// the sheet, random stream and supersample factor only for its duration.
export function withSheet(w:number,h:number,aa:number,key:number,draw:()=>void){
  const previous={W,H,AA,seed,c};
  try{
    W=w;H=h;AA=aa;seed=key;
    c=paper(W*AA,H*AA);c.scale(AA,AA);c.lineCap=c.lineJoin='round';
    draw();
    return c.canvas;
  }finally{
    ({W,H,AA,seed,c}=previous);
  }
}
export {stars,clouds,homes,crown,wood,lantern,ridge,bough,leafDrift,paper,c,rect,oval,line,path,glow,grad,glint,layer,around,rand,pick,tau,pine,flowers,
  rainYard,windmill,astrolabe,candles,courtyard,lastLight,kitchen,knittedScarf,summit,trail};
function rainYard(){rainyMarket();catchRain()}


