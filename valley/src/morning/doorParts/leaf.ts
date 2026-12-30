import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {add,Joinery,surface as S,tau,type Point} from './joinery.ts';

const gold=0xf7cf81,bronze=0xb57042,shadow=0x62362f,blue=0x397f9e,indigo=0x193d57;
const hinge:Point=[-.978,0,-.05],ringPivot:Point=[0,1.471,.135],handle:Point=[.68,1.06,.122];
const glass:Point=[0,1.91,.065];

function nail(b:Joinery,o:Point,r=.013){
  b.pearl(o,r,r,r*.68,gold,S.copper,8);
  if(!b.low)b.box(add(o,[0,0,r*.67]),r*1.07,r*.19,.0013,bronze,0,0,.54);
}
function diamond(b:Joinery,[x,y,z]:Point,w:number,h:number,col:number){
  const a:Point=[x-w,y,z],u:Point=[x,y+h,z],r:Point=[x+w,y,z],l:Point=[x,y-h,z],m:Point=[x,y,z+w*.42];
  b.tri(a,u,m,col,S.copper);b.tri(u,r,m,col,S.copper);b.tri(r,l,m,col,S.copper);b.tri(l,a,m,col,S.copper);
}
function strap(b:Joinery,y:number){
  // Cast straps are thicker at the pin, with a tiny chased line and finial.
  b.box([-.849,y,.089],.248,.074,.033,bronze,S.copper,.008);
  b.box([-.756,y,.094],.198,.043,.022,bronze,S.copper,.006);
  b.box([-.788,y+.011,.107],.243,.005,.004,gold,S.copper);
  b.turn([-.642,y,.091],[[0,0],[.042,0],[.035,.012],[0,.016]],gold,S.copper,12,true);
  diamond(b,[-.642,y,.11],.015,.022,indigo);
  for(const x of [-.918,-.81])nail(b,[x,y,.108]);
  b.turn([-.976,y,.076],[[.018,-.087],[.026,-.075],[.026,.075],[.018,.087]],bronze,S.copper,12);
  for(const sign of [-1,1]){
    b.pearl([-.976,y+.087*sign,.076],.024,.026,.024,gold,S.copper,8);
    b.hoop([-.976,y+.053*sign,.076],.024,.024,.0044,gold,S.copper,12,false);
  }
}
function corner(b:Joinery,side:number,top:boolean){
  const y=top?2.4:.031,h=top?-1:1,x=side*.98;
  const at=(u:number,v:number,z=.089):Point=>[x-u*side,y+v*h,z];
  const path=[[0,0],[.246,0],[.246,.036],[.185,.049],[.125,.068],[.10,.094],[.072,.147],[.051,.185],[.046,.226],[0,.226]];
  for(let j=1;j+1<path.length;j++){
    b.tri(at(0,0),at(path[j][0],path[j][1]),at(path[j+1][0],path[j+1][1]),bronze,S.copper);
  }
  b.tube(path.slice(2).map(([x,y])=>at(x,y,.09)),.0062,gold,S.copper,5);
  for(const [u,v] of [[.036,.035],[.206,.019],[.024,.186]])nail(b,at(u,v,.091),.014);
  diamond(b,at(.074,.075,.092),.014,.021,gold);
}
function port(b:Joinery){
  b.turn(glass,[[0,-.016],[.315,-.016],[.353,-.01],[.371,.005],[.371,.018],[.358,.030],[.31,.031],[.29,.024],[.281,.01]],indigo,S.oak,60,true);
  b.turn(glass,[[.346,.025],[.345,.044,bronze],[.339,.051,gold],[.312,.052,0xe9ac63],[.298,.049,bronze],[.286,.031,0x8f5334],[.282,.017]],gold,S.copper,64,true);
  b.hoop(add(glass,[0,0,.025]),.36,.36,.0096,0x83cfce,S.china,54);
  b.hoop(add(glass,[0,0,.054]),.317,.317,.0038,bronze,S.copper,54);
  b.turn(glass,[[0,.049],[.195,.041],[.278,.025],[.285,.013]],0xffffff,S.glass,56,true);
  for(let j=0;j<16;j++){
    const a=tau*j/16,q=add(glass,[.329*Math.sin(a),.329*Math.cos(a),.053]);
    if(j%4===0){
      b.pearl(q,.023,.023,.012,bronze,S.copper);
      diamond(b,add(q,[0,0,.012]),.018,.025,gold);
    }else nail(b,q,.0098);
  }
  b.hoop(add(glass,[0,0,.058]),.336,.336,.0039,0xfff7b9,S.glow,16,true,1.61,2.54);
  b.hoop(add(glass,[0,0,.057]),.337,.337,.0032,0xffedcf,S.glow,6,true,5.58,5.97);
  // Back bead and opaque fog keep the kitchen unseen through the closed door.
  b.turn([0,1.91,-.055],[[.32,0],[.33,-.02],[.29,-.035],[.272,-.024]],bronze,S.copper,40,true);
  b.turn([0,1.91,-.06],[[0,-.02],[.285,-.01]],0xffda99,S.glow,44,true);
}
function boards(b:Joinery){
  b.box([0,1.216,-.014],1.956,2.368,.073,0x19354b,S.oak,.007);
  for(let i=-3;i<=3;i++){
    const x=i*.25;
    b.box([x,1.216,.03],.249,2.26,.05,0xffffff,S.blue,.0041);
    b.box([x,1.216,-.053],.248,2.26,.019,blue,S.oak,.004);
  }
  for(const side of [-1,1]){
    const x=.912*side;
    b.box([x,1.216,.007],.136,2.37,.147,blue,S.oak,.010);
    b.box([.848*side,1.222,.063],.035,2.148,.041,0x20536d,S.oak,.006);
    b.box([.839*side,1.222,.083],.008,2.126,.009,0x8bcfd2,S.oak,.003);
    corner(b,side,true);corner(b,side,false);
  }
  for(const [y,h] of [[2.34,.122],[.101,.139],[.818,.094]]){
    b.box([0,y,.009],1.712,h,.145,blue,S.lintel,.009);
    if(y<1){
      b.box([0,y+h/2-.008,.078],1.66,.015,.01,0x8bcbcc,S.lintel,.002);
      b.box([0,y-h/2-.012,.064],1.675,.028,.023,0x1e516d,S.lintel,.005);
    }
  }
  for(const y of [2.06,.818,.328])strap(b,y);
  // A door that shuts crooked has scuffed paint near the latch.
  b.box([.972,1.037,.004],.026,.246,.114,bronze,S.copper,.005);
  b.box([.986,1.06,.004],.021,.069,.071,gold,S.copper,.006);
  for(const y of [.957,1.119])nail(b,[.963,y,.085],.011);
  port(b);
  for(const sign of [-1,1]){
    const x=.68,z=sign>0?.077:-.078;
    b.turn([x,1.06,z],[[0,-.02*sign],[.106,-.018*sign],[.119,.004*sign],[.113,.018*sign],[.085,.022*sign],[0,.022*sign]],bronze,S.copper,28,true);
    b.hoop([x,1.06,z+.021*sign],.098,.098,.007,gold,S.copper,28);
    b.box([x,.978,z],.108,.208,.042,bronze,S.copper,.011);
    // Only the outside has the worn thumb plate and keyhole.
    if(sign>=0){
      b.pearl([x,.949,.102],.018,.018,.005,indigo);
      b.box([x,.929,.103],.018,.036,.006,indigo);
      for(const s of [-1,1])nail(b,[x+.087*s,1.06,.103],.01);
    }
  }
  b.box([.138,1.312,-.075],.625,.493,.015,0xf9d897,0,.004,-.11);
  b.print([.138,1.312,-.083],.603,.482,[1540,1028,504,504],-.11,true);
  b.box([.168,1.555,-.087],.169,.046,.006,0xe2aa64,0,0,-.15);
  b.pearl([.168,1.558,-.093],.018,.018,.014,0xc1312d,S.china);
}
function doorknob(b:Joinery){
  b.turn(handle,[[.033,-.034],[.048,-.014],[.047,.019],[.084,.033],[.087,.063],[.079,.087],[.042,.099],[0,.105]],gold,S.copper,26,true);
  b.hoop([.68,1.06,.204],.076,.076,.005,bronze,S.copper,26);
  b.pearl([.68,1.06,.222],.05,.05,.018,0x26828c,S.china,16);
  diamond(b,[.68,1.06,.24],.017,.031,gold);
  b.tube([[.71,1.063,.196],[.76,1.072,.198],[.821,1.081,.196],[.838,1.073,.19]],[.044,.031,.026,.017],gold,S.copper,10);
  b.pearl([.837,1.073,.19],.022,.023,.023,bronze,S.copper);
  b.pearl([.68,1.06,-.114],.074,.074,.062,gold,S.copper,12);
  b.box([.726,1.061,-.147],.194,.043,.042,bronze,S.copper,.012,.07);
}
function latch(b:Joinery){
  const x=.575,y=.812,z=.12;
  b.box([.606,y,.1],.426,.073,.047,0x754429,S.copper,.009);
  b.box([.606,y,.125],.405,.053,.021,bronze,S.copper,.007);
  b.tube([[.389,y,.148],[.815,y,.148]],.014,gold,S.copper,8);
  for(const i of [-1,1])b.box([.606+.165*i,y,.143],.041,.094,.053,gold,S.copper,.009);
  b.hoop([x,y-.035,z+.041],.037,.051,.0075,gold,S.copper,16);
}
export const keyPivot:Point=[.575,.739,.166];
function houseKeys(b:Joinery){
  for(let i=0;i<4;i++){
    const [dye,l]=[[0xe59c50,.149],[0xffda8d,.197],[0xe9af60,.168],[0xc6844d,.122]][i];
    const a=(i-1.5)*.43,cs=Math.cos(a),sn=Math.sin(a);
    const point=(u:number,v:number)=>add(keyPivot,[u*cs+v*sn,u*sn-v*cs,.012*i]);
    b.hoop(point(0,.033),.032,.035,.0084,dye,S.copper,14);
    b.tube([point(0,.063),point(0,l)],.0095,dye,S.copper,6);
    for(let j=0;j<2;j++)b.box(point(.011,l-.026*j),.033,.014,.015,dye,S.copper,.003,a);
    b.pearl(point(0,.06),.015,.015,.011,[0xec7551,0x1fa6a7,0xffde61,0x8cbf71][i],S.china,8);
  }
}
function ring(b:Joinery){
  b.hoop([0,1.382,.138],.099,.098,.017,gold,S.copper,38,true,0,tau,10);
  b.hoop([0,1.382,.156],.095,.094,.0032,0xfff3bc,S.glow,9,true,1.9,3.23);
  b.pearl([0,1.282,.138],.027,.026,.021,bronze,S.copper,12);
  b.tube([[-.031,1.478,.139],[.031,1.478,.139]],.024,gold,S.copper,10);
}
function plaque(b:Joinery,shoes:boolean){
  b.box([0,1.375,.114],.478,.189,.035,bronze,S.copper,.012);
  b.box([0,1.375,.131],.463,.173,.008,gold,S.copper,.003);
  b.print([0,1.375,.136],.446,.162,[1026,shoes?1734:1538,508,192]);
  for(const x of [-.21,.21])nail(b,[x,1.375,.139],.012);
}
function spoon(b:Joinery){
  b.turn([-.079,1.763,.163],[[0,-.047],[.062,-.032],[.084,-.003],[.085,.005],[.074,.009],[.06,-.017],[0,-.024]],gold,S.copper,24,false,.81);
  b.pearl([-.079,1.768,.163],.077,.011,.063,0xffbe41,S.glow,16);
  b.tube([[-.125,1.762,.135],[-.24,1.697,.128],[-.36,1.63,.138],[-.435,1.59,.152]],[.014,.012,.015,.024],gold,S.copper,9);
  b.pearl([-.428,1.594,.154],.027,.028,.021,0xef7052,S.china,10);
  b.pearl([-.133,1.714,.214],.012,.015,.012,0xffdd69,S.glow,8);
}
function goldenDrop(b:Joinery){
  b.turn([-.133,1.692,.214],[[0,-.016],[.011,-.012],[.013,-.003],[.006,.009],[0,.025]],0xffcf40,S.glow,10);
  b.pearl([-.138,1.693,.226],.0038,.0051,.002,0xfff7b7,S.glow,7);
}
export function blueDoor(mat:ShaderMaterial,low:boolean,early:boolean){
  const b=new Joinery(low);
  boards(b);latch(b);
  if(!early){
    b.turn([0,1.451,.056],[[0,0],[.082,0],[.072,.029],[.046,.044],[0,.05]],bronze,S.copper,20,true);
    b.pearl([0,1.289,.074],.042,.037,.034,bronze,S.copper);
    for(const side of [-1,1])b.box([side*.036,1.477,.117],.024,.041,.071,gold,S.copper,.009);
  }else{
    for(const side of [-1,1])b.hoop([side*.15,1.493,.116],.015,.048,.006,gold,S.copper,14);
  }
  const door=b.finish('厨房的旧蓝门',mat,hinge);
  function child(name:string,pivot:Point,build:(part:Joinery)=>void){
    const part=new Joinery(low);build(part);return part.finish(name,mat,pivot,door,hinge);
  }
  const knob=child('里外两只铜把手',handle,doorknob),keys=child('四把旧钥匙',keyPivot,houseKeys);
  const gong=child(early?'我回来啦':'敲门的小铜环',ringPivot,b=>early?plaque(b,false):ring(b));
  const shoes=early?child('鞋底刻的身高',ringPivot,b=>plaque(b,true)):undefined;
  const ladle=early?child('搁在窗边的勺子',[-.24,1.697,.128],spoon):undefined;
  const drop=early?child('指尖滴下的金光',[-.133,1.692,.214],goldenDrop):undefined;
  return {door,knob,keys,gong,shoes,ladle,drop};
}
