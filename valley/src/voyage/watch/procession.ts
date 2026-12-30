import {tau} from '../base.ts';
import {Glaze,brass,gold,ink,light,mix,type V} from './lacquer.ts';
import type {Kind} from './route.ts';

const ivory=0xffedc8,sea=0x33adcb, blue=0x244680,fern=0x59fbd6;
const plum=0x502450,smoke=0x291b43,fire=0xff6162;

export function lantern(p:Glaze,x:number,y:number,z:number,s:number,c=0xff9345){
  p.turn(x,y,z,[
    [-.54*s,0,brass],[-.53*s,.29*s,brass],[-.46*s,.33*s,gold],[-.39*s,.32*s,c],
    [-.25*s,.45*s,c],[.03*s,.5*s,0xffef96],[.23*s,.46*s,light],[.42*s,.3*s,c],
    [.45*s,.37*s,brass],[.52*s,.31*s,gold],[.59*s,.12*s,brass],[.71*s,0,gold]
  ],12);
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    const t=(y0:number,r:number):V=>[x+r*s*Math.cos(a),y+y0*s,z+r*s*Math.sin(a)];
    p.rod(t(-.4,.34),t(0,.51),.012*s,brass,.013*s,gold,3);
    p.rod(t(0,.51),t(.42,.32),.012*s,gold,.012*s,brass,3);
  }
  p.star(x,y,z-s*.51,.19*s,brass);
}

export function bowl(){
  const p=new Glaze();
  p.turn(0,0,0,[
    [.08,0,blue],[.08,.41,blue],[.13,.51,gold],[.19,.49,blue],[.23,.61,blue],
    [.36,.78,sea],[.48,.86,ivory],[.55,.9,ivory],[.57,.93,gold],
    [.64,.94,light],[.655,.86,gold],[.55,.811,sea],[.56,0,0x78edec]
  ],28,1.13);
  for(let i=0;i<14;i++){
    const a=i*tau/14,dx=Math.cos(a),dz=Math.sin(a);
    const tip:V=[.928*dx,.57,1.05*dz],foot:V=[.745*dx,.308,.846*dz];
    for(const sign of [-1,1]){
      const b=a+sign*.16;
      p.tri(foot,tip,[.856*Math.cos(b),.45,.975*Math.sin(b)],gold,blue);
    }
  }
  for(const s of [-1,1]){
    p.rod([s*.75,.44,0],[s*1.03,.88,.12],.095,brass,.09,gold);
    p.rod([s*1.03,.88,.12],[s*.5,1.51,.18],.09,brass,.045,gold);
    p.rod([s*.5,1.51,.18],[0,1.62,.19],.045,gold);
    p.turn(s*1.03,.79,.1,[[-.63,.074,0xa02939],[-.3,.043,0xff5266],[-.17,.107,gold],[.04,0,0xff7161]],7);
    p.drop(s*.45,.585,-.38,.17,.2,.22,0x138c97,fern);
  }
  p.drop(0,.6,-.68,.19,.13,.16,0xe35439,gold);
  p.star(0,.51,-1.06,.136,light);
  return p;
}

export function lamp(){
  const p=new Glaze();lantern(p,0,0,0,.85);
  for(const s of [-1,1])p.drop(.18*s,.41,.01,.098,.13,.094,brass,gold);
  return p;
}

// A lost reflection. Its ears look like two drops of soup. The same tiny
// face reappears around the blue bowl after the player makes contact.
export function passenger(){
  const p=new Glaze();
  p.turn(0,0,0,[[-.05,0,sea],[0,.43,sea],[.25,.3,fern],[.65,.24,ivory],[.68,0,light]],12);
  p.drop(0,.76,0,.53,.45,.42,0x89ffda,0xfffadb,14);
  for(const s of [-1,1]){
    p.rod([s*.18,.95,0],[s*.41,1.47,.03],.15,0x67eab8,.024,light,9);
    p.drop(s*.197,.803,-.399,.04,.078,.036,ink,blue);
    p.drop(s*.31,.686,-.344,.08,.036,.025,0xe9867b,0xffdbb7,6);
    p.drop(s*.41,.445,-.13,.15,.108,.09,sea,ivory);
    p.rod([0,.719,-.426],[.05*s,.757,-.424],.015,blue,.013,blue,4);
  }
  p.turn(0,.424,0,[[0,.29,brass],[.05,.37,0xf35e4b],[.144,.343,gold]],12);
  p.star(0,.422,-.387,.103,gold);return p;
}
export function spark(){
  const p=new Glaze();
  p.turn(0,0,0,[[-.31,0,gold],[-.09,.245,0xff9d3e],[.08,.21,light],[.4,0,0xffc24e]],8);
  for(const s of [-1,1]){
    const a:V=[s*.18,.049,0],tip:V=[s*.51,.23,0];
    p.tri(a,tip,[s*.32,-.02,.02],gold,light);
  }
  p.star(0,.036,-.217,.13,light);return p;
}

export function enemy(kind:Kind){
  const p=new Glaze();
  const accent={claw:0xff7663,wing:0xea5c9f,shell:0xe68443,mortar:0xb781ee,snare:0x8782ff}[kind];
  const mask=mix(0xe9e4ee,accent,.24);
  p.drop(0,.035,0,.565,.56,.49,smoke,plum,14);
  p.drop(0,.09,-.287,.55,.42,.279,0x562852,mask,14);
  p.drop(0,.05,-.419,.448,.308,.18,0x15122e,0x362042,14);
  p.star(0,.389,-.523,.14,accent);
  for(const s of [-1,1]){
    p.rod([s*.122,.091,-.599],[s*.302,.187,-.556],.062,light,.038,fire,8);
    p.drop(s*.195,.019,-.59,.036,.064,.018,fire,gold,6);
    p.rod([s*.268,.26,0],[s*.587,.728,.18],.19,smoke,.065,accent);
    p.rod([s*.587,.728,.18],[s*.576,.902,.208],.07,accent,0,light);
    p.rod([s*.23,-.24,.13],[s*.49,-.606,.42],.117,plum,.015,accent);
    if(kind==='claw'){
      p.drop(s*.615,-.138,0,.217,.21,.21,plum,accent);
      for(let i=-1;i<=1;i++)p.rod([s*(.635+i*.126),-.128,-.096],
        [s*(.727+i*.145),-.36,-.456],.099,accent,.008,light);
    }
    if(kind==='snare'){
      const x=.52*s;
      p.rod([x,-.14,0],[s*.97,.472,0],.11,ink,.055,accent);
      for(let j=0;j<3;j++)p.turn(s*.98,.34+j*.13,0,[[0,.235,brass],[.052,.25,gold],[.076,.125,smoke]],8);
      p.rod([s*.98,.49,0],[s*1.03,-.396,.09],.018,accent);
      p.star(s*1.03,-.396,.09,.116,gold);
    }
    if(kind==='shell'){
      p.drop(s*.673,-.007,.145,.352,.526,.421,ink,brass);
      p.rod([s*.698,.237,0],[s*1.16,.56,0],.19,brass,.012,light);
      for(let i=0;i<3;i++){
        const x=s*(.174+i*.265),h=.17+i*.091;
        p.rod([x,-.52,-.339],[x,-.138,-.59],.178,ink,.168,brass);
        p.rod([x,-.138,-.59],[x,-.267+h,-.58],.166,brass,.16,gold);
      }
    }
  }
  if(kind==='shell')p.turn(0,.18,.165,[[0,.714,ink],[.16,.76,brass],[.22,.66,gold],[.58,.445,plum],[.66,0,brass]],12);
  if(kind==='mortar'){
    p.turn(0,.21,.12,[[0,.67,brass],[.057,.751,gold],[.146,.571,plum],[.618,.403,accent],[.717,.31,brass],[.826,0,light]],11);
    p.ring(0,1.116,.1,.36,.06,gold);
    p.star(0,1.139,.1,.221,accent);
    p.drop(0,-.41,-.28,.116,.15,.09,brass,gold);
  }
  return p;
}
export function feather(side:number){
  const p=new Glaze();
  const color=[0xfd7d99,0xf1588f,0x81355c];
  for(let i=0;i<3;i++){
    const a:V=[side*.166,-i*.076,0],b:V=[side*(1.16-.19*i),.5-i*.364,.17];
    const c:V=[side*.54,.074-.21*i,-.084],d:V=[side*.56,.269-.21*i,.12];
    p.tri(a,c,b,smoke,color[i]);p.tri(a,b,d,plum,smoke);
    p.rod(c,b,.019,brass,.012,light,4);
  }
  return p;
}
