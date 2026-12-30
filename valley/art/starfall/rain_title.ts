// One frame from each playable rig, composed around the offered bowl.
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import {Daylight,PortraitLights} from '../../src/light.ts';
import {dressStar} from '../../src/starSilk.ts';
import type {StarId} from '../../src/characters.ts';
import {paper,withSheet,c,rect,oval,line,path,glow,grad,glint,layer,around,rand,pick,tau,flowers} from './postcards.ts';

const W=1600,H=900,AA=2;
type Part=StarId|'frog';
interface Frame {
  id:Part; clip:string; beat:number; yaw:number; tilt:number;
  height:number; x:number; y:number; roll:number; smile:number; dusk:number;
}
const shots:Frame[]=[
  {id:'eve',clip:'Greet',beat:.44,yaw:-.49,tilt:.091,height:1242,x:304,y:-18,roll:-.105,smile:.76,dusk:.135},
  {id:'verna',clip:'Greet',beat:.47,yaw:.44,tilt:.061,height:1372,x:734,y:-13,roll:.104,smile:.36,dusk:.092},
  {id:'aster',clip:'Groove',beat:.47,yaw:.43,tilt:.034,height:682,x:838,y:285,roll:.139,smile:.76,dusk:.14},
  {id:'peach',clip:'Taste',beat:.43,yaw:-.33,tilt:.08,height:685,x:167,y:337,roll:-.189,smile:.71,dusk:.125},
  {id:'sunny',clip:'Offer',beat:.51,yaw:.048,tilt:.14,height:811,x:500,y:235,roll:.024,smile:.84,dusk:.032},
  {id:'frog',clip:'Wave',beat:.32,yaw:-.35,tilt:.05,height:372,x:245,y:583,roll:-.071,smile:0,dusk:0}
];
const canvas=document.createElement('canvas');
const engine=new Engine(canvas,true,{alpha:true,preserveDrawingBuffer:true,stencil:false},false);
const scene=new Scene(engine);scene.useRightHandedSystem=true;scene.clearColor.set(0,0,0,0);
new Daylight(scene);
const lens=new FreeCamera('Lake front',new Vector3(0,1,3.8),scene);
lens.minZ=.005;lens.fov=.259;
async function portrait(s:Frame){
  const actor=await LoadAssetContainerAsync('/party-'+s.id+'.glb',scene);
  if(s.id==='frog'){
    const key=new PortraitLights(scene);
    key.include(actor.meshes);key.update(lens.position,Vector3.Zero(),.24,true);
  }else{
    dressStar(actor,s.id).setFloat('smile',s.smile).setFloat('lid',0).setFloat('dusk',s.dusk);
  }
  actor.addAllToScene();
  for(const a of actor.animationGroups)a.stop();
  const a=actor.animationGroups.find(a=>a.name===s.clip)!;
  a.start(false,1);a.pause();a.goToFrame(a.from+(a.to-a.from)*s.beat);
  const pixels=s.height*AA;
  const frame=paper(pixels,pixels);
  engine.setSize(pixels,pixels);
  const d=1.25/(2*Math.tan(lens.fov/2));
  lens.position.set(d*Math.sin(s.yaw)*Math.cos(s.tilt),.56+d*Math.sin(s.tilt),d*Math.cos(s.yaw)*Math.cos(s.tilt));
  lens.setTarget(new Vector3(0,.56,0));
  await scene.whenReadyAsync();scene.render();scene.render();
  frame.drawImage(canvas,0,0);actor.dispose();
  // Cast two colours into the real animated silhouette. Its inner contour
  // catches the moon from above and the little golden reflection from below.
  const edge=paper(pixels,pixels);
  for(const bottom of [false,true]){
    edge.clearRect(0,0,pixels,pixels);
    const dx=(500-s.x)/85*(bottom?.8:1.5);
    const dy=bottom?4:-5;
    edge.drawImage(frame.canvas,0,0);
    edge.globalCompositeOperation='destination-out';
    edge.filter='blur('+(bottom?10:4)+'px)';
    edge.drawImage(frame.canvas,-dx,-dy);
    edge.globalCompositeOperation='source-in';edge.filter='none';
    edge.fillStyle=bottom?'#ffba5150':'#8af6ff77';edge.fillRect(0,0,pixels,pixels);
    edge.globalCompositeOperation='source-over';
    frame.globalCompositeOperation='screen';
    frame.drawImage(edge.canvas,0,0);
  }
  edge.canvas.width=1;
  return frame.canvas;
}
function drawCast(s:Frame,sprite:HTMLCanvasElement){
  around(s.x,s.y+s.height*.19,1,s.roll,()=>{
    c.shadowBlur=17*AA;c.shadowOffsetY=3*AA;
    c.shadowColor='#0e0a3696';
    c.drawImage(sprite,-s.height*.5,-s.height*.19,s.height,s.height);
  });
}
const rain=['#ff969e','#ffb774','#ffeeb3','#98efd3','#7fd9ff','#aeb2ff','#d19df1'];
function moonbow(){
  // The arc fades before reaching the title field.
  c.save();c.globalCompositeOperation='screen';
  for(const [i,color] of rain.entries()){
    const ink=grad(100,428,837,-57,color+'00',color+'3a',color+'69',color+'3b',color+'00');
    c.beginPath();c.ellipse(516,619,599-i*8.4,617-i*8.4,-.32,3.09,6.2);
    c.lineWidth=9;c.strokeStyle=ink;c.stroke();
  }
  c.restore();
}
function backdrop(bg:HTMLImageElement){
  rect(0,0,W,H,'#091633');
  c.drawImage(bg,-244,-53,1696,954);
  rect(921,0,679,H,grad(921,0,1448,0,'#0a143200','#121e469f','#0a1838cf','#091633'));
  glow(1005,357,309,'#37498243');
  glow(547,151,284,'#fff1ab80');
  glow(740,340,372,'#d076ec47');
  glow(247,319,281,'#81ffc456');
  layer(8,moonbow);moonbow();
  for(let i=0;i<237;i++){
    const x=rand(0,1121),y=rand(0,900);
    const tint=pick(rain);
    if(x>449&&x<625&&y<183)continue;
    if(i%17===0)glint(x,y,rand(2,8),tint);
    else if(i%4===0){
      const streak=rand(29,107);
      line(x,y,x+streak*.34,y-streak,grad(x,y,x+streak*.34,y-streak,tint+'9e',tint+'00'),rand(.5,1.34));
    }else oval(x,y,rand(.46,2.1),.91,tint+'c6');
  }
  rect(0,0,160,H,grad(0,0,160,0,'#18113987','#131e3800'));
}
function drop(x:number,y:number,r:number,rot:number){
  glow(x,y,r*2.16,'#52fff45c');
  around(x,y,r,rot,()=>{
    const shape='M0 -1.85 C-.26 -.92 -1 -.47 -1 .13 A1 1 0 0 0 1 .13 C1 -.47 .26 -.92 0 -1.85';
    path(shape,grad(-.63,-.85,.35,1.08,'#c5fbffc3','#3abbd6df','#146ab4f0','#54e7fd','#ffed99'));
    path(shape,'#fff9dfe9',.052);
    oval(-.49,-.16,.131,.316,'#fffde7',.5);
    oval(-.72,.23,.073,.1,'#fffdf2',-.32);
    oval(.49,-.31,.084,.179,'#ccfffbcb',-.54);
    path('M-.69 .54 Q.06 .92 .78 .29 Q.57 .89 .24 .936 Q-.33 1.025 -.69 .54','#ffffebb2');
  });
  if(r>9)glint(x+r*.6,y+r*.72,r*.54);
}
function bowl(){
  around(492,657,1,0,()=>{
    glow(0,-17,121,'#89fff160');
    glow(0,16,182,'#ffda6962');
    const gold=grad(-123,-9,121,9,'#be662e','#ffcc57','#fff9bc','#f19c26','#ffedbf');
    const glaze=grad(-132,0,132,0,'#0e5267','#5483a2','#9ee2fb','#e7fff7','#74bedb','#20618c','#0e315f');
    oval(0,107,54,13,'#152b58');oval(0,103,57,14,gold);
    oval(0,99,52,15,'#155b7b');
    path('M-127 0 Q-114 101 0 106 Q114 101 127 0',glaze);
    path('M-121 20 Q0 83 121 20 L112 44 Q0 111 -112 44Z','#094871');
    path('M-121 21 Q0 84 121 21 M-112 44 Q0 111 112 44 M-110 49 Q0 114 110 49',gold,2.5);
    for(let j=-5;j<=5;j++){
      const x=j*18.6;
      around(x,64-.00245*x*x,1,-.0045*x,()=>{
        path('M0 -9 Q2 -2 7 0 Q2 2 0 9 Q-2 2 -7 0 Q-2 -2 0 -9',gold);
      });
    }
    path('M-116 9 Q-87 80 -24 87 Q-74 78 -116 9','#ffffff8a');
    oval(0,0,130,31,gold);oval(0,0,127,28,'#fffec9');
    oval(0,0,123,24,grad(0,-25,0,26,'#0c4f80','#2094b1','#73f3df','#d7ffff'));
    for(const j of [12,29,47,75,105]){
      c.beginPath();c.ellipse(0,0,j,j*.164,0,0,tau);
      c.strokeStyle='#dcfffde4';c.lineWidth=rand(.98,2.3);c.stroke();
    }
    const splash='M-43 2 Q-45 -22 -67 -32 Q-33 -30 -27 -5 Q-5 -20 -9 -42 Q9 -43 14 -12 Q25 -38 54 -31 Q35 -19 38 2 Q13 13 -43 2';
    path(splash,grad(0,-43,0,5,'#fff3c7','#9affe6','#28a5c9','#95fff7'));
    path(splash,'#e5fffd',1.35);
    for(let j=0;j<22;j++){
      const x=rand(-112,125),y=rand(-72,-13);
      const r=rand(.94,4.6);
      if(j%4===0)drop(x,y,r,x*.012);
      else oval(x,y,r*.54,r,'#edfffd',x*.014);
    }
    path('M-42 -8 Q-71 -71 -96 -42 M17 -9 Q64 -84 95 -48','#eefffacc',1.76);
    oval(-97,-43,3,5,'#d9ffec',-.53);oval(96,-47,4,6,'#fffdf9',.48);
    drop(2,-80,17,.11);glint(-71,22,8);glint(99,-20,9);
  });
}
function pier(){
  const shape='M-20 802 Q367 738 915 766 Q1101 779 1173 920 H-20Z';
  path(shape,grad(0,760,0,910,'#fdb771','#934544','#452444','#131c48'));
  c.save();c.clip(new Path2D(shape));
  for(let i=0;i<420;i++){
    const x=rand(-12,1000),y=rand(750,909);
    oval(x,y,rand(2,139),rand(.21,1.91),pick(['#fff5994a','#170d294d','#82262a87']),-.021);
  }
  path('M0 833 Q480 803 1100 824 M0 908 Q483 877 1100 894','#231631',4);
  path('M0 836 Q480 806 1100 827 M0 911 Q483 880 1100 897','#ffdf9059',2);
  c.restore();
    for(let i=0;i<23;i++){
    const y=rand(775,870),x=491+rand(-72,72);
    oval(x,y,rand(18,59),rand(.5,2.1),pick(['#fff29063','#7ae9f14a','#e7ffd647']),-.038);
  }
  oval(489,773,107,16,'#3a2146bc');
  oval(488,771,71,10,'#171c3ecd');
  glow(483,769,147,'#ffad4572');
}
function arc(){
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<7;i++){
    const color=rain[i];
    const ink=grad(0,836,384,709,color+'25',color+'8d',color+'7e',color+'00');
    path('M-51 '+(660+i*14)+' C45 800 173 902 408 '+(678+i*6),ink,7);
    const wave=grad(517,604,1008,744,color+'00',color+'5e',color+'82',color+'00');
    path('M549 665 C682 '+(574+i*2)+' 661 '+(1128+i*8)+' 1057 '+(558+i*6),wave,5);
  }
  c.restore();
}
function finish(){
  pier();bowl();
  layer(13,arc,.72);arc();
  const spray='M341 725 C361 583 493 720 626 644 C730 640 724 1082 1039 590';
  path(spray,grad(396,602,1022,744,'#fff5cd1a','#d5fff456','#ffffff62','#86e5ff00'),1.4);
  for(const [x,y,r,a] of [[161,705,8,-.23],[372,651,11,-.74],[630,530,10,.8],
    [96,311,19,-.19],[906,351,15,.4],[578,236,11,.28],[421,221,6,.05],[1005,579,10,.41],
    [966,719,17,1.45],[724,742,7,.5],[82,633,6,-.6],[823,818,8,.94]]){
    drop(x,y,r,a);
  }
  layer(3.1,()=>{
    flowers(11,792,1.45,['#749de6','#ffc56b','#ffefbe']);
    flowers(968,835,1.87,['#86a1ed','#878de2','#ffe5a1']);
    drop(19,574,34,-.27);drop(992,368,25,.35);
  });
  for(let i=0;i<241;i++){
    const x=rand(2,1073),y=rand(8,921);
    const through=y>770||y<70||x<76||x>945||Math.abs(y-739-.22*(x-513))<33;
    if(!through)continue;
    const r=rand(.68,2.62);
    if(i%5===0)glint(x,y,r*3,pick(rain));
    else{glow(x,y,r*6,'#ffbe5977');oval(x,y,r,r,'#fffed4');}
  }
  c.save();c.globalCompositeOperation='screen';
  glow(489,644,119,'#a2fbf315');
  glow(156,301,205,'#ffbc581c');glow(948,397,203,'#82aff641');
  c.restore();
  rect(0,796,W,104,grad(0,796,0,900,'#0a152f00','#0b14338c'));
  rect(870,0,730,H,grad(885,0,1132,0,'#0c193c00','#0b1838d9','#0b173868'));
}
async function playbill(){
  const bg=new Image();bg.src='/rain-palace.webp';await bg.decode();
  const sprites:HTMLCanvasElement[]=[];
  for(const s of shots)sprites.push(await portrait(s));
  const art=withSheet(W,H,AA,723,()=>{
    backdrop(bg);
    for(const [i,s] of shots.entries())drawCast(s,sprites[i]);
    finish();
  });
  const file=paper(2560,1440);file.drawImage(art,0,0,2560,1440);
  const url=file.canvas.toDataURL('image/webp',.968);
  if(!url.startsWith('data:image/webp;base64,'))throw Error('WebP unavailable');
  const check=new Image();check.src=url;await check.decode();
  if(check.naturalWidth!==2560||check.naturalHeight!==1440)throw Error('Invalid title size');
  const proof=paper(1440,810);proof.drawImage(check,0,0,1440,810);
  return {'rain-title.webp':url,'preview.png':proof.canvas.toDataURL('image/png')};
}
Object.assign(window,{playbill});



