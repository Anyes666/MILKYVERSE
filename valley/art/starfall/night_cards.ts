import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import {Daylight,PortraitLights} from '../../src/light.ts';
import {dressStar} from '../../src/starSilk.ts';
import type {StarId,NightId} from '../../src/characters.ts';
import {paper,withSheet,c,rect,oval,line,path,glow,grad,glint,layer,around,rand,pick,tau,pine,flowers,
  stars,clouds,homes,wood,lantern,ridge,bough,leafDrift} from './postcards.ts';

const W=1024,H=576;
const canvas=document.createElement('canvas');
const engine=new Engine(canvas,true,{alpha:true,preserveDrawingBuffer:true,stencil:false},false);
const scene=new Scene(engine);scene.useRightHandedSystem=true;scene.clearColor.set(0,0,0,0);
new Daylight(scene);
const lens=new FreeCamera('Night crossing',new Vector3(0,1,3.8),scene);
lens.minZ=.005;
export type Frame={span:number;y:number;yaw:number;tilt?:number;smile?:number;dusk?:number;clip?:string;beat?:number;size?:number;wide?:boolean};
const busts:Record<NightId,Frame>={
  shiori:{span:.277,y:1.038,yaw:-.096},mio:{span:.222,y:1.024,yaw:.063},
  milu:{span:.448,y:.917,yaw:.125},serenna:{span:.199,y:1.014,yaw:-.077}
};
const walks:Record<NightId,Frame>={
  shiori:{span:.462,y:.964,yaw:.37,tilt:.036,clip:'Greet',beat:.43,dusk:.051},
  mio:{span:.422,y:.97,yaw:.22,tilt:.039,smile:.45,clip:'Offer',beat:.47,dusk:.128},
  milu:{span:.674,y:.839,yaw:.32,tilt:.076,clip:'Idle',beat:.36,dusk:.078},
  serenna:{span:.411,y:.945,yaw:.26,tilt:.061,clip:'Idle',beat:.26,dusk:.049}
};
export async function portrait(id:StarId|'frog',draft:boolean){
  const actor=await LoadAssetContainerAsync('/party-'+id+'.glb',scene);
  const rough=draft&&['mio','milu','shiori','serenna'].includes(id)||id==='frog';
  const mat=rough?undefined:dressStar(actor,id as StarId);
  if(rough){
    const light=new PortraitLights(scene);
    light.include(actor.meshes);light.update(lens.position,Vector3.Zero(),.09,true);
  }
  actor.addAllToScene();
  for(const a of actor.animationGroups)a.stop();
  await scene.whenReadyAsync();
  const frame=(s:Frame)=>{
    const {size=768,span,y,tilt=.034,yaw,beat=.17,clip='Idle',smile=.32,dusk=0}=s;
    mat?.setFloat('lid',0).setFloat('smile',smile).setFloat('dusk',dusk);
    if(!rough||id==='frog'){
      for(const a of actor.animationGroups)a.stop();
      const a=actor.animationGroups.find(a=>a.name===clip)!;
      a.start(false,1);a.pause();a.goToFrame(a.from+(a.to-a.from)*beat);
    }
    const width=s.wide?size*2:size;
    const out=paper(width,size);
    engine.setSize(width,size);
    lens.fov=span<.45?.18:.246;
    const d=span/(2*Math.tan(lens.fov/2));
    lens.position.set(d*Math.sin(yaw)*Math.cos(tilt),y+d*Math.sin(tilt),d*Math.cos(yaw)*Math.cos(tilt));
    lens.setTarget(new Vector3(0,y,0));scene.render();scene.render();
    out.drawImage(canvas,0,0);return out.canvas;
  };
  return {frame,dispose:()=>actor.dispose()};
}
function sky(...colors:string[]){rect(-32,-32,W+64,H+64,grad(0,0,0,378,...colors))}
function metal(x:number,w:number){
  return grad(x,0,x+w,0,'#88502b','#e6a353','#fff2ba','#cb8b45','#8c432e');
}
function litBox(x:number,y:number,w:number,h:number,color:string){
  rect(x,y,w,h,color);glow(x+w*.5,y+h*.5,h*1.7,color+'39');
}
function seal(x:number,y:number,z:number){
  around(x,y,z,0,()=>{
    oval(0,0,20,18,'#913534');oval(-2,-2,19,17,grad(-6,-16,9,14,'#fc8755','#c23637','#931831'));
    path('M-13 -4 C-9 -15 0 -7 0 -5 C4 -16 20 -9 10 0 L0 10 Q-14 3 -13 -4','#ffcf83');
  });
}
function letter(x:number,y:number,z:number,r:number,light=false){
  around(x,y,z,r,()=>{
    c.shadowColor='#6a293379';c.shadowOffsetY=5;c.shadowBlur=11;
    rect(-76,-48,152,97,grad(-60,-40,64,50,light?'#fffac4':'#fda056','#ffc670','#a74e37'));
    c.shadowColor='transparent';
    path('M-76 49 L0 -14 L76 49Z',grad(0,0,0,49,'#ffbb67',light?'#fff7bf':'#f6a34f'));
    path('M-76 -48 L0 17 L76 -48Z','#ad5635');
    path('M-76 -48 L0 10 L76 -48Z',grad(0,-48,0,14,'#fff0aa','#ffc67b'));
    path('M-76 -48 L0 10 L76 -48','#fff4c5',2.7);seal(0,11,.87);
  });
}
function post(){
  layer(1.4,()=>{
    sky('#544773','#f7957e','#ffdd92','#ffb764');
    glow(337,180,205,'#fff696b8');oval(337,180,54,54,'#fff9c4');
    clouds('#ffddb33e');
    ridge(254,58,'#c47375','#f8ae6e');ridge(298,34,'#624669','#9c6073',37);
    for(let x=-12;x<1090;x+=53)homes(x,326+rand(-26,17),rand(.41,1.13));
    rect(-19,321,1090,276,grad(0,321,0,515,'#b86664','#694668','#254663'));
    for(let i=0;i<250;i++){
      const x=rand(-16,1090),y=rand(323,455);
      oval(x,y,rand(1,32),rand(.5,1.3),Math.abs(x-330)<94?'#fff6ab9e':'#ffdda336');
    }
    glow(356,241,180,'#ffdd8582');
  });
  // Narrow falls visible on either side of the arch.
  for(const [x,w] of [[62,105],[515,93],[885,68]]){
    rect(x,-20,w,398,grad(x,0,x+w,0,'#80dae95f','#fffde5ba','#8de3e062'));
    for(let i=0;i<w;i++){
      const a=x+rand(0,w);
      line(a,rand(-17,329),a+rand(-1,3),367,pick(['#a2fbff3e','#fff8d444','#6dcfc73f']),rand(.67,4.46));
      oval(a,rand(340,380),rand(2,29),rand(2,11),'#befcfa23');
    }
  }
  for(const x of [122,523,878])for(let j=0;j<31;j++){
    const y=rand(12,369),a=x+rand(-15,13);
    line(a,y,a,y+rand(12,77),'#caffffad',rand(.54,1.8));
    oval(a,y,1.32,2.57,'#eeffffc6');
  }
  path('M106 316 C105 -113 561 -106 564 308 M564 311 Q593 -35 944 14','#582e3c',32);
  path('M122 320 C117 -88 544 -82 548 312 M579 318 Q605 -19 945 29','#ffca76',3);
  for(const x of [72,540,896]){
    rect(x,-21,46,510,grad(x,0,x+46,0,'#311e32','#8b4336','#d48449','#663538'));
    rect(x+3,-20,2,510,'#ffc771');
  }
  for(const x of [-34,942])for(let j=0;j<5;j++){
    const y=75+j*63;
    rect(x,y,152,61,'#4a2932');rect(x+4,y+3,143,51,grad(x,0,x+112,0,'#543239','#965047'));
    rect(x+40,y+23,61,16,metal(x+40,61));rect(x+48,y+27,45,8,'#54294a');
    oval(x+70,y+33,11,6,'#fcb152');
  }
  lantern(153,58,.71);lantern(878,21,.99);
  wood(397,200);
  path('M144 360 Q321 104 553 141 Q775 177 874 9','#ffffad83',1.2);
  for(const [x,y,z,r] of [[201,233,.34,-.74],[265,145,.46,-.49],[356,104,.32,-.26],[448,121,.24,.13],[519,86,.42,-.23],[644,64,.18,.1],[803,73,.28,.5]])
    letter(x,y,z,r,true);
  for(let i=0;i<12;i++)letter(300+rand(-14,19),393-i*4,rand(.9,1.2),rand(-.06,.06));
  letter(355,293,1.31,-.21);glint(265,249,9);
  letter(482,367,.83,.17,true);
}

function cocoa(x:number,y:number,z:number){
  around(x,y,z,0,()=>{
    oval(4,64,83,12,'#051d2dac');oval(-5,58,68,11,'#ecd993');
    path('M47 44 C94 48 94 -10 50 3','#e2c99a',12);
    path('M-53 -5 Q-58 72 0 61 Q58 72 53 -5',grad(-49,0,52,0,'#162338','#165155','#28736c','#073538'));
    path('M-51 13 Q0 31 51 13 M-40 43 Q0 56 40 43','#ffc981',2);
    oval(0,-7,54,16,'#ffe2a0');
    oval(0,-7,50,13,'#f4e8cd');oval(0,-5,48,11,'#592c2a');
    for(const [a,b] of [[-23,-8],[4,-5],[18,-11]]){
      around(a,b,1,rand(-.54,.17),()=>{
        rect(-9,-10,18,12,grad(-9,0,9,0,'#dfb99f','#fff0c9'));
        oval(0,-10,9,3.9,'#fff8dd');oval(0,2,9,3,'#ebccad');
      });
    }
    path('M-14 21 L-10 15 L-4 24 Q0 23 4 24 L10 15 L14 24 Q24 44 0 42 Q-18 42 -14 21','#ffda83');
    for(const a of [-7,7])oval(a,32,1.8,1.3,'#174349');
    glow(0,-21,85,'#fcab675c');
  });
  layer(3,()=>{
    for(const k of [-9,12])around(x+k,y-20,z,0,()=>{
      path('M0 0 C27 -40 -29 -41 -3 -69 Q27 -98 5 -123',grad(0,0,0,-122,'#ffffefb2','#fff1bf69','#f9f4d400'),6);
    });
  });
}
function station(){
  layer(1.1,()=>{
    sky('#080e2f','#3c4984','#624b80','#ff986b');stars();
    for(let x=-25;x<1077;x+=rand(17,57)){
      const h=rand(30,223);
      rect(x,291-h,45,h,pick(['#182246','#242645','#293465']));
      if(rand()<.5)line(x+8,291-h,x+8,267-h,'#252447',2);
      for(let y=303-h;y<291;y+=8)for(let k=0;k<4;k++)if(rand()<.58)
        litBox(x+4+k*9,y,4,4,pick(['#ffc487','#8bccff','#edad79','#ea8866']));
    }
    rect(-36,282,1109,329,grad(0,282,0,481,'#44294a','#1a263b','#112746'));
    for(let i=0;i<550;i++){
      const x=rand(0,W),y=rand(284,400);
      oval(x,y,rand(2,19),rand(.45,1.21),pick(['#efb76669','#53e7fc52','#a365bc53']));
    }
    // Windows follow the carriage into its vanishing point.
    path('M-58 122 L526 262 V304 L-58 377Z',grad(0,152,0,365,'#416787','#336d72','#164258','#081a31'));
    for(let x=0;x<495;){
      const w=(545-x)*.081;
      const y=156+x*.213;
      const shape='M'+x+' '+y+' l'+w+' '+w*.216+' V285 H'+x+' Z';
      path(shape,grad(0,178,0,278,'#ffb761','#ffeda4','#d08653'));
      line(x,y,x,285,'#183345',2.5);x+=w*1.4;
    }
    path('M0 152 L510 266 M0 312 L497 292','#edd187',4);
    path('M0 362 L521 298 M0 390 L522 299 M1024 425 L561 299','#71bdbf',3);
  });
  // Distant golden route lights reflected above the station.
  for(let j=0;j<4;j++){
    const d='M19 '+(223+j*9)+' Q551 '+(195-j*8)+' 917 '+(-98+j*22);
    path(d,grad(180,124,760,16,'#d4845170','#ffeea7da','#ffcd46'),j===1?2:.9);
  }
  for(let i=0;i<56;i++){
    const x=rand(124,768),y=224-52*(x/1031)-270*(x/1031)**2;
    glint(x,y+rand(-14,13),rand(.86,4.1));
  }
  for(let j=0;j<182;j++){
    const x=rand(-8,W),y=rand(0,421);
    line(x,y,x-7,y+rand(6,33),'#aaeeff60',rand(.4,1.3));
  }
  path('M-15 -21 H1053 V122 L655 52 L366 70 L0 28Z','#132436');
  path('M0 24 L366 70 L654 48 L1024 118','#6e8590',8);
  path('M0 27 L366 73 L654 51 L1024 121','#b9fff1',2);
  for(const x of [64,891]){
    rect(x,-8,39,452,grad(x,0,x+39,0,'#152134','#245854','#0c2e43'));
    line(x+5,-8,x+5,423,'#ffcc79',2);
  }
  // Backlit rail pictogram. The only clock in the scene reads 04:17.
  for(const x of [169,388])line(x,0,x,99,'#101928',7);
  rect(125,84,306,92,'#132333');rect(128,87,300,86,'#f7be76');rect(130,89,296,82,grad(0,89,0,179,'#176456','#0c3836'));
  around(189,129,1,0,()=>{
    rect(-19,-21,38,35,'#ffe6ac');rect(-16,-16,32,16,'#164443');
    for(const x of [-11,11]){oval(x,8,4,4,'#164443');line(x,14,x*1.67,23,'#ffe6ac',4)}
    line(-13,20,12,20,'#ffe6ac',3);
  });
  line(228,129,399,129,'#f4ce7c',2);
  for(let x=242;x<400;x+=36)oval(x,129,4,4,'#ffecac');
  around(377,132,1,0,()=>{
    oval(0,0,58,58,metal(-58,116));oval(0,0,53,53,'#0d2035');oval(0,0,48,48,'#ffedc4');
    for(let j=0;j<60;j++){line(0,j%5===0?-34:-39,0,-44,'#422835',j%5===0?2.8:.58);c.rotate(tau/60)}
    line(0,0,35.2,7.5,'#163a39',3.3);line(0,0,20,16,'#173533',5);
    oval(0,0,4,4,'#ad483b');glow(0,0,100,'#ffcb7027');
  });
  rect(-15,369,1105,251,grad(0,369,0,563,'#32888a','#163647','#172139','#071532'));
  line(0,377,W,377,'#e8da9c',2);line(0,417,W,417,'#0c2432',3);
  for(let x=61;x<1061;x+=197){
    rect(x,431,181,150,'#13273f');rect(x+2,433,177,146,'#0f1b35');
    line(x+10,438,x+172,438,'#396474',2);
  }
  for(let i=0;i<30;i++)oval(rand(-22,1047),rand(384,414),rand(9,81),rand(.4,1.6),'#77dfd439');
  cocoa(304,303,1.27);
  around(460,372,1,-.32,()=>{
    oval(21,9,55,8,'#12203d9a',.18);
    oval(0,0,17,14,'#ffcc6a');oval(0,0,11,9,'#225159');
    rect(12,-4,54,8,metal(15,54));rect(52,0,5,10,'#d69947');rect(61,0,5,12,'#e9b858');
    glint(-12,-7,6);
  });
}
function starShape(x:number,y:number,r:number,p:string){
  around(x,y,r,0,()=>{
    c.beginPath();
    for(let j=0;j<10;j++){
      const d=j%2?.51:1;
      c.lineTo(d*Math.sin(j*tau/10),-d*Math.cos(j*tau/10));
    }
    c.fillStyle=p;c.fill();
  });
}
function acorn(x:number,y:number,z:number){
  around(x,y,z,0,()=>{
    glow(0,0,181,'#ffa61791');glow(0,0,113,'#ffb92fd4');
    path('M-51 -23 Q-56 45 0 66 Q56 45 51 -23Z',grad(-52,0,52,0,'#a05228','#ffb337','#ffdd64','#fe9f2a','#9d4e32'));
    path('M-53 -20 Q-54 49 0 67 Q54 49 53 -20','#ffdc6d',3);
    oval(0,-25,58,16,'#88422a');
    path('M-58 -27 Q-51 -61 0 -63 Q55 -61 58 -27Z',grad(-51,0,51,0,'#6f332c','#cc8140','#813923'));
    for(let k=-3;k<=3;k++){
      const a=k*15,b=-52+Math.abs(k)*4;
      path('M'+(a-7)+' '+b+' l7 9 7 -9','#e2a657',2);
      oval(a,b+13,5,2,'#ffc075');
    }
    path('M-2 -58 Q-14 -75 7 -86','#945031',8);
    starShape(0,12,32,'#fff8af');starShape(0,13,24,'#fffce0');glow(0,11,49,'#ffffb8');
    oval(-36,-9,4,14,'#fffaa590',-.38);
  });
}
function cabin(){
  layer(1,()=>{
    sky('#18203e','#373677','#775784','#f8b784');stars();
    ridge(196,81,'#3d4576','#b56678',23);ridge(247,37,'#232e54','#5c4167',31);
    for(let x=176;x<921;x+=34)homes(x,260+rand(-25,24),rand(.3,.62));
    pine(153,266,151,'#171f41');pine(812,339,238,'#171f41');
  });
  const dome=c.createRadialGradient(442,283,55,442,283,173);
  dome.addColorStop(0,'#ffe53a11');dome.addColorStop(.82,'#ffa2314d');dome.addColorStop(1,'#ffe381bb');
  oval(442,283,173,173,dome);
  path('M269 283 A173 173 0 0 1 615 283','#ffeb95',2);
  for(let i=0;i<42;i++){
    const a=rand(0,Math.PI),r=rand(140,176);
    glint(442+Math.cos(a)*r,283-Math.sin(a)*r,rand(.6,3));
  }
  for(let x=-20;x<1060;x+=84)for(const y of [0,317]){
    if(y===0&&x>101&&x<820)continue;
    rect(x,y,85,368,grad(x,0,x+84,0,'#35172d','#75422e','#834833','#42263a'));
    for(let i=0;i<17;i++){
      const a=x+rand(0,83),b=y+rand(0,338);
      oval(a,b,rand(.44,1.5),rand(8,54),'#39172a4b',.03);
    }
  }
  path('M146 315 Q166 -30 483 -19 Q823 -29 870 320','#392133',67);
  path('M177 315 Q201 -5 483 9 Q794 1 841 320','#bd7946',6);
  wood(285,36);rect(575,-12,15,296,'#5b3233');
  path('M110 9 Q272 178 639 -2 Q777 79 914 13','#7c4732',3);
  for(let i=0;i<8;i++){
    const t=i/8,x=110+324*t+205*t*t,y=9+338*t-349*t*t;
    starShape(x,y+8,11,'#ffdd78');glow(x,y+8,39,'#ffcb5494');
  }
  line(205,0,205,116,'#e2974c',3);acorn(205,198,.96);
  // A dormouse tucked into the patchwork bed, nose outside the quilt.
  rect(92,366,523,72,'#71372e');
  oval(376,341,205,43,'#ffdfae');oval(411,345,127,58,'#b36944');
  oval(293,335,61,50,'#d89861');
  oval(250,304,23,22,'#c5784d');oval(250,304,15,14,'#ffac88');
  oval(328,292,26,24,'#cc874f');oval(328,292,18,17,'#ffb084');
  oval(277,353,38,19,'#ffe2b6');oval(263,342,7,4,'#743641');
  path('M280 329 Q292 341 304 329 M245 330 Q251 338 259 330','#502735',3.5);
  path('M267 350 Q274 357 282 351','#923434',1);
  path('M327 371 Q358 256 478 274 Q548 280 561 383Z',grad(0,271,0,395,'#efac65','#ce6145','#932d35'));
  for(let j=0;j<5;j++)starShape(370+j*36,338+15*Math.cos(j*2),10,'#ffdf7c');
  path('M329 366 Q340 302 410 279','#ffe59b',13);
  for(const x of [133,575]){
    rect(x-14,325,28,242,metal(x-14,28));oval(x,325,19,19,'#cb8042');
    oval(x-5,319,10,8,'#f3b458');rect(x-17,345,34,4,'#ffb860');
  }
  oval(347,364,17,10,'#ffe5ad');oval(382,364,18,10,'#ffe4ab');
  for(let x=343;x<390;x+=34){
    line(x,365,x-2,372,'#a86551',1);line(x+5,365,x+4,373,'#a86551',1);
  }
  rect(156,436,398,140,grad(0,436,0,565,'#27152d','#422034','#211733'));
  for(let i=0;i<9;i++){
    starShape(195+i*41,473+12*Math.sin(i*2),7,'#ffc868');glow(195+i*41,473+12*Math.sin(i*2),22,'#ffbc6272');
  }
  wood(379,57);glow(229,315,104,'#ffbd5949');
}
function swallow(x:number,y:number,z:number,rot:number){
  around(x,y,z,rot,()=>{
    path('M-41 12 Q-18 4 -11 -1 Q-31 -15 -42 -42 Q-21 -32 3 -7 Q14 -14 23 -6 L36 -6 L25 -2 Q12 8 2 7 Q-26 38 -48 39 Q-28 21 -16 9 L-46 23 L-24 10Z','#242c50');
    path('M-15 6 Q5 9 11 -7 L23 -2 Q8 10 -15 6','#fffde0');
    path('M10 0 Q17 -1 21 -5 L25 -2 L16 3Z','#cc5948');
    oval(18,-7,1.5,1.5,'#ffc773');
  });
}
function court(){
  layer(1.6,()=>{
    sky('#39649f','#89c9eb','#fff3cd','#deeef6');
    clouds('#ffffff4f',30);
    ridge(240,132,'#b6cbe2','#edfaff');ridge(296,86,'#769cc1','#daeefb',28);
    for(let x=60;x<1024;x+=rand(37,70)){
      const y=rand(153,295),w=rand(15,33);
      rect(x-w,y,2*w,201,grad(x-w,0,x+w,0,'#6394c1','#ffffff','#84a6cb'));
      path('M'+(x-w*1.23)+' '+y+' L'+x+' '+(y-w*2.9)+' L'+(x+w*1.23)+' '+y+' Z','#5a87aa');
      line(x,y-w*3.3,x-w,y,'#fff6cf',4);
      for(let j=1;j<7;j++)rect(x-2,y+j*23,5,12,'#ffef99');
    }
    glow(314,166,231,'#fff8c7');oval(314,166,43,43,'#fffeea');
  });
  rect(0,345,1060,270,grad(0,345,0,583,'#ecffff','#90b9d7','#4e69a5'));
  for(const [x,z] of [[104,1],[543,.78],[927,1.05]]){
    around(x,374,z,0,()=>{
      rect(-30,-542,60,540,grad(-30,0,30,0,'#4276ae','#c3eafb','#fff','#96bad8','#406297'));
      for(let i=-3;i<4;i++)line(i*8,-502,i*8,-35,'#ffffff9c',1);
      for(const y of [-28,-16,-354]){
        rect(-39,y,78,7,metal(-39,78));rect(-43,y+7,86,6,'#b4c7d5');
      }
      path('M-39 -46 L-28 -103 L-20 -71 L0 -140 L19 -71 L28 -103 L39 -47Z','#b4e8fe');
      path('M-39 -46 L-28 -103 L-20 -71 L0 -140 L19 -71 L28 -103 L39 -47Z','#f0fbff',2);
    });
  }
  for(const x of [110,541]){
    around(x,6,1,0,()=>{
      path('M0 203 Q56 36 219 -48 Q383 41 421 189','#547ca3',58);
      path('M11 206 Q63 49 219 -27 Q368 45 415 199','#d5f3ff',33);
      path('M27 208 Q74 60 218 -8 Q355 54 398 201','#ffd682',4);
      for(const offset of [1,405]){
        rect(offset-25,178,51,39,grad(offset-25,0,offset+26,0,'#5685af','#e8fcff','#91bddb'));
        for(const y of [179,213])rect(offset-28,y,56,6,metal(offset-28,56));
        path('M'+offset+' 172 l11 23 -11 31 -11 -31Z','#3877ac');
        path('M'+offset+' 178 l6 17 -6 18 -6 -18Z','#b8f5ff');
      }
    });
  }
  // Ice cornice, the first three returning birds and the royal wheat motif.
  for(const [x,y,z,r] of [[274,121,.57,-.2],[401,146,.93,-.1],[343,215,1.34,-.32],[474,97,.33,-.2]])swallow(x,y,z,r);
  for(let x=0;x<1070;x+=53){
    rect(x,321,15,71,grad(x,0,x+15,0,'#5f80b2','#f3feff','#7a9fcf'));
    oval(x+7,342,11,13,'#beebf4');
  }
  rect(0,313,1088,16,'#f6fcff');rect(0,329,1088,5,'#84afc7');
  rect(0,388,1088,15,'#f8ffff');rect(0,403,1088,4,'#8eb0c6');
  for(let i=0;i<61;i++)oval(rand(-16,W),409,rand(8,91),rand(1,7),'#e0ffff');
  for(let j=0;j<93;j++)oval(rand(-16,W),315,rand(8,59),rand(4,9),'#fffeff');
  for(let j=0;j<330;j++){
    const x=rand(-4,W),y=rand(0,422),r=rand(.44,2.4);
    oval(x,y,r,r,'#ffffffc6');
  }
  layer(.7,()=>{
    for(let i=0;i<8;i++){
      around(rand(92,199),470,rand(.41,.9),rand(-.26,.7),()=>{
        path('M0 0 Q0 -167 41 -246','#e8bb60',4);
        for(let j=0;j<6;j++){
          const x=42+j*5,y=-246-j*14;
          oval(x-7,y,7,15,'#f9cf70',-.28);oval(x+8,y,7,15,'#ebaf58',.81);
        }
      });
    }
  });
}
function sceneArt(id:NightId,actor?:HTMLCanvasElement){
  ({shiori:post,mio:station,milu:cabin,serenna:court})[id]();
  const blue=id==='serenna';
  if(blue){
    glow(729,172,304,'#174584a8');glow(317,164,124,'#fff3a43b');
  }else glow(700,169,238,id==='mio'?'#96fffa72':'#ffeda650');
  if(actor){
    c.save();c.shadowBlur=35;c.shadowColor='#2a174fa3';
    c.drawImage(actor,343,66,768,384);c.restore();
  }
  layer(4,()=>{
    const colors=blue?['#dfefff','#fff','#fce49d']:['#ff8a4f','#ffe5ac','#ffdb7a'];
    if(id!=='mio'){
      flowers(4,389,1.36,colors);flowers(1012,429,1.48,colors);
    }else{
      for(let j=0;j<19;j++)oval(rand(-18,161),rand(371,477),rand(6,25),rand(6,22),pick(['#ffc47688','#fed58f77','#48dbcc76']));
    }
  });
  for(let j=0;j<72;j++){
    const x=rand(0,W),y=rand(10,440);
    if(x>583&&x<882&&y<328)continue;
    if(j%8===0)glint(x,y,rand(1.6,4.8));
    else oval(x,y,rand(.67,1.88),1.48,'#fffccbe6');
  }
  const shade=c.createRadialGradient(491,223,167,534,243,615);
  shade.addColorStop(0,'#100f3800');shade.addColorStop(1,blue?'#142d6b76':'#160f338b');
  rect(0,0,W,H,shade);
  rect(0,369,W,207,grad(0,369,0,576,'#14112e00','#13103751','#0b1639ed'));
}
async function encode(source:HTMLCanvasElement,w:number,h:number,y=0,crop=source.height){
  const dest=paper(w,h);
  dest.drawImage(source,0,y,source.width,crop,0,0,w,h);
  const data=dest.canvas.toDataURL('image/webp',.962);
  if(!data.startsWith('data:image/webp;base64,'))throw Error('WebP unavailable');
  const img=new Image();img.src=data;await img.decode();
  if(img.width!==w||img.height!==h)throw Error('Invalid file');
  if(w===h){
    const mask=dest.getImageData(0,0,w,h).data;
    let count=0;
    for(let j=3;j<mask.length;j+=4)if(mask[j]===0)count++;
    if(count<.013*w*h||mask[4*(w*h/2+w/2)+3]!==255)throw Error('Bad bust crop');
  }
  return {img,data};
}
async function night(id:NightId,draft:boolean,sets:boolean){
  const out:Record<string,string>={};
  const key={shiori:419,mio:426,milu:429,serenna:444}[id];
  const background=await encode(withSheet(W,H,2,key,()=>sceneArt(id)),1920,1080);
  out['rain-back-'+id+'.webp']=background.data;
  const test=paper(824,sets?464:690);
  test.fillStyle='#14213a';test.fillRect(0,0,824,690);
  test.drawImage(background.img,0,0,824,464);
  if(!sets){
    const model=await portrait(id,draft);
    const p=await encode(model.frame(busts[id]),384,384);
    const figure=model.frame({size:922,wide:true,...walks[id]});
    model.dispose();
    const scene=await encode(withSheet(W,H,2,key,()=>sceneArt(id,figure)),1088,392,137,738);
    out['walk-'+id+'.webp']=scene.data;out['portrait-'+id+'.webp']=p.data;
    test.drawImage(scene.img,0,469,609,220);
    for(const [x,y,d] of [[614,475,193],[730,612,76]]){
      test.save();test.beginPath();test.arc(x+d/2,y+d/2,d/2,0,tau);
      test.clip();test.fillStyle='#f6dfc7';test.fillRect(x,y,d,d);test.drawImage(p.img,x,y,d,d);test.restore();
    }
  }
  out[id+'.png']=test.canvas.toDataURL('image/png');
  return out;
}
Object.assign(window,{night});
