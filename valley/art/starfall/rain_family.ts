// A separate ending plate. The two children choose what goes in their own bowls.
import {portrait} from './night_cards.ts';
import type {StarId} from '../../src/characters.ts';
import {paper,withSheet,c,rect,oval,line,path,glow,grad,glint,layer,around,rand,pick,tau,
  flowers,clouds,homes,wood,lantern,ridge} from './postcards.ts';

const W=1600,H=900;
interface Place{
  id:StarId|'frog';x:number;eyes:number;focus:number;span:number;yaw:number;
  roll:number;clip:string;beat:number;smile:number;mirror?:boolean;
}
const cast:Place[]=[
  {id:'serenna',x:520,eyes:149,focus:1.005,span:.651,yaw:.046,roll:.011,clip:'Idle',beat:.42,smile:.47},
  {id:'eve',x:314,eyes:176,focus:1.005,span:.774,yaw:-.27,roll:-.058,clip:'Greet',beat:.51,smile:.79},
  {id:'verna',x:725,eyes:179,focus:1.005,span:.698,yaw:.31,roll:.092,clip:'Greet',beat:.47,smile:.51},
  {id:'mio',x:909,eyes:254,focus:1.05,span:.729,yaw:.428,roll:.131,clip:'Idle',beat:.15,smile:.61},
  {id:'shiori',x:133,eyes:248,focus:1.045,span:.874,yaw:-.36,roll:-.155,clip:'Idle',beat:.48,smile:.63},
  {id:'aster',x:869,eyes:519,focus:.731,span:1.583,yaw:.37,roll:.21,clip:'Groove',beat:.42,smile:.63},
  {id:'peach',x:141,eyes:496,focus:.78,span:1.549,yaw:-.419,roll:-.182,clip:'Taste',beat:.44,smile:.87},
  {id:'milu',x:624,eyes:437,focus:.917,span:1.28,yaw:.19,roll:.108,clip:'Idle',beat:.26,smile:.73},
  {id:'sunny',x:376,eyes:446,focus:.865,span:1.415,yaw:-.209,roll:-.134,clip:'Welcome',beat:.49,smile:.9},
  {id:'frog',x:345,eyes:662,focus:.856,span:2.23,yaw:-.43,roll:-.08,clip:'Offer',beat:.46,smile:0},
  {id:'frog',x:654,eyes:657,focus:.856,span:2.24,yaw:-.51,roll:-.09,clip:'Wave',beat:.38,smile:0,mirror:true}
];
const size=680;
async function actorFrame(place:Place,draft:boolean){
  const {id,focus,span,yaw,clip,beat,smile}=place;
  const model=await portrait(id,draft);
  const frame=model.frame({size:size*2,y:focus,span,yaw,tilt:.051,dusk:.074,smile,clip,beat});
  model.dispose();
  const ink=frame.getContext('2d')!;
  const edge=paper(frame.width,frame.height);
  edge.drawImage(frame,0,0);
  edge.globalCompositeOperation='destination-out';
  edge.filter='blur(5px)';edge.drawImage(frame,(place.x-512)*.02,9);
  edge.filter='none';edge.globalCompositeOperation='source-in';
  edge.fillStyle='#ffda8faa';edge.fillRect(0,0,frame.width,frame.height);
  ink.globalCompositeOperation='screen';ink.drawImage(edge.canvas,0,0);
  if(place.eyes<300){
    const alpha=ink.createLinearGradient(0,925,0,1352);
    alpha.addColorStop(0,'#fff');alpha.addColorStop(1,'#fff0');
    ink.globalCompositeOperation='destination-in';
    ink.fillStyle=alpha;ink.fillRect(0,0,size*2,size*2);
  }
  edge.canvas.width=1;
  return frame;
}
function pose(place:Place,sprite:HTMLCanvasElement){
  around(place.x,place.eyes,1,place.roll,()=>{
    if(place.mirror)c.scale(-1,1);
    c.shadowColor='#220f3181';c.shadowBlur=26;c.shadowOffsetY=7;
    c.drawImage(sprite,-size/2,-size/2,size,size);
  });
}
function home(){
  layer(2.1,()=>{
    rect(-24,-24,W+48,H+48,grad(0,0,0,602,'#202f68','#a7658d','#ffd887','#ff8a58'));
    glow(522,305,357,'#fff69e');oval(517,282,109,109,'#fff1ac');clouds('#ffc9b431');
    ridge(344,109,'#a76d76','#725578');ridge(410,53,'#5f496b','#403761',51);
    for(let x=0;x<1600;x+=rand(46,89))homes(x,451+rand(-36,22),rand(.51,1.43));
    rect(-12,449,1770,532,grad(0,453,0,913,'#c33643','#37263a','#341939'));
    for(let x=0;x<1610;x+=141){
      rect(x,476,133,231,'#523141');rect(x+6,482,121,219,'#381e39');
    }
    for(let x=-17;x<1689;x+=262){
      rect(x,-19,36,538,grad(x,0,x+37,0,'#1a1c38','#733137','#cd6646','#5a2f3b'));
      rect(x+4,0,2,530,'#ffa652');
    }
    for(let j=0;j<4;j++){
      around(j*530,0,1,0,()=>{
        path('M0 289 Q48 -18 260 -29 Q488 -9 517 319','#36203d',31);
        path('M13 287 Q71 12 264 -14 Q479 14 503 319','#ffca7a',5);
      });
    }
    lantern(45,55,1.34);lantern(954,1,1.63);lantern(1197,92,1.24);lantern(1431,33,1.56);
  });
  path('M-17 30 Q200 134 417 11 Q688 -11 935 64 Q1034 71 1096 30','#501f31',3);
  for(let i=0;i<16;i++){
    const x=rand(12,1055),y=rand(12,43);
    line(x,-30,x,y,'#d26c49',1.3);
    oval(x,y,4.1,6.4,'#fffacb');glow(x,y,36,'#ffb3328c');
  }
  glow(545,127,291,'#fff9a55e');
  rect(879,0,733,H,grad(900,0,1330,0,'#11132f00','#17142dad','#101539fa','#0c1433'));
}
function pairedBowls(x:number,moon:boolean){
  around(x,771,.9,0,()=>{
    oval(3,61,72,10,'#4b203bbd');
    oval(0,59,38,9,'#153753');oval(0,56,39,8,'#ffc678');
    path('M-84 0 Q-70 60 0 60 Q70 60 84 0',grad(-84,0,84,0,'#134164','#246d90','#66c6d7','#1b6a8f','#183554'));
    path('M-78 15 Q0 42 78 15 M-74 21 Q0 48 74 21','#ffe8a5',2);
    oval(0,0,85,16,'#fff3bd');oval(0,0,81,14,'#205a73');
    oval(0,2,77,11,grad(0,-9,0,10,'#a14828','#f8a83b','#ffe5a4'));
    if(moon){
      path('M-1 31 C-27 31 -18 57 0 55 Q10 54 13 45 Q-7 55 -1 31','#ffe9a2');
      oval(5,-2,17,3,'#539746',.15);oval(5,-3,17,1,'#aedd59',.15);
    }
    glint(-59,-9,4);
  });
}
function hotPot(){
  around(508,789,1,0,()=>{
    oval(2,74,130,14,'#321e35aa');oval(0,69,95,13,'#683138');
    for(const side of [-1,1]){
      oval(side*118,19,33,16,'#643447');oval(side*118,16,32,14,'#ffa960');oval(side*122,16,20,7,'#66303d');
    }
    path('M-115 -2 Q-137 81 0 79 Q143 74 115 -2Z',grad(-118,0,118,0,'#622935','#ae462b','#fd9760','#aa392b','#522338'));
    path('M-116 14 Q-13 69 116 14 M-105 45 Q-8 92 106 45','#ffc884',2.5);
    oval(0,0,123,33,'#743f39');oval(0,-4,126,34,'#ffcf86');
    oval(0,-3,119,31,'#88401e');oval(0,0,116,27,'#f1af40');oval(0,2,104,20,'#ffd87c');
    for(let j=0;j<46;j++){
      const x=rand(-97,97),y=rand(-14,14)*(1-Math.abs(x)*.005);
      oval(x,y,rand(1,7),rand(.67,3),pick(['#fff0b5','#cf6837','#598338','#fff3ae']),rand(-.4,.4));
    }
    for(const side of [-1,1]){
      const x=side*113,y=-53+(side===1?-7:0);
      line(side*34,-7,x,y,'#84525a',13);line(side*34,-9,x,y-3,'#ffd88b',10);
      line(side*34,-11,x,y-6,'#fffed5',3);
      oval(side*29,-6,29,12,'#924e32',side*-.21);
      oval(side*29,-9,29,11,'#fff7d3',side*-.21);
      oval(side*29,-9,22,7,'#db873f',side*-.21);
    }
    oval(0,-12,24,21,grad(-14,-24,5,10,'#fff6cf','#fff3b5','#dd7438'));
    oval(-7,-23,6,4,'#fffee0',-.49);glow(-2,-9,76,'#ffec7c69');glint(0,-38,9);
  });
}
function dinner(){
  wood(747,191);
  path('M0 817 L1110 829 M24 896 L1197 895','#632c3b',3);
  path('M0 821 L1110 833 M24 899 L1197 898','#f2ad7187',2);
  pairedBowls(310,false);pairedBowls(693,true);hotPot();
  layer(6,()=>{
    for(const [x,y,z] of [[307,754,.64],[472,779,.93],[537,781,.86],[696,756,.61]]){
      around(x,y,z,0,()=>{
        path('M0 0 C-36 -41 69 -48 14 -88 Q-29 -107 4 -132',grad(0,0,0,-132,'#fff7bb9e','#fefcc867','#fff4e400'),12);
      });
    }
  });
  layer(4,()=>{
    flowers(18,794,1.63,['#fff8ae','#ed854b','#fff0bc']);
    flowers(952,806,1.65,['#fba769','#fff8ac','#e67971']);
  });
  for(let j=0;j<113;j++){
    const x=rand(12,1121),y=rand(0,893);
    if(x>78&&x<972&&y>59&&y<754)continue;
    if(j%4===1)glint(x,y,rand(2,7));
    else{glow(x,y,rand(7,22),'#ffaf497a');oval(x,y,1.7,1.7,'#ffec8c')}
  }
  c.save();c.globalCompositeOperation='screen';
  glow(501,703,234,'#ffd76545');glow(587,557,109,'#ffbb493d');
  glow(322,228,177,'#ffce8a19');glow(818,408,210,'#ffac6917');
  c.restore();
  rect(0,823,W,77,grad(0,823,0,900,'#100d2200','#27103095'));
  rect(887,0,770,H,grad(916,0,1164,0,'#10133b00','#1315389c','#111839'));
}
async function night(key:string,draft:boolean){
  const sprites:HTMLCanvasElement[]=[];
  for(const role of cast)sprites.push(await actorFrame(role,draft));
  const plate=withSheet(W,H,2,651,()=>{
    home();
    for(const [i,role] of cast.entries()){
      pose(role,sprites[i]);sprites[i].width=1;
    }
    dinner();
  });
  const final=paper(2560,1440);final.drawImage(plate,0,0,2560,1440);
  const data=final.canvas.toDataURL('image/webp',.968);
  const img=new Image();img.src=data;await img.decode();
  if(img.width!==2560||img.height!==1440||!data.startsWith('data:image/webp;base64,'))throw Error('Invalid plate');
  const preview=paper(1360,765);preview.drawImage(img,0,0,1360,765);
  return {'night-title.webp':data,[key+'.png']:preview.canvas.toDataURL('image/png')};
}
Object.assign(window,{night});

