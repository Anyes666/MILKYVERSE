import {random,tau,type Leg,type Stage} from '../base.ts';
import {Glaze,brass,gold,hex,ink,light,mix,wood,type V} from './lacquer.ts';
import {lantern} from './procession.ts';

export const length=12;

function roof(p:Glaze,x:number,y:number,z:number,r:number,c:number){
  const point=(i:number,h:number,k:number):V=>{
    const a=tau*i/8;
    return [x+Math.cos(a)*r*k,y+(h+(i%2?.14:0)*k)*r,z+Math.sin(a)*r*k];
  };
  for(let i=0;i<8;i++){
    p.quad(point(i,0,1),point(i+1,0,1),point(i+1,.079,1),point(i,.079,1),brass,gold);
    p.quad(point(i,.079,1),point(i+1,.079,1),point(i+1,.208,.58),point(i,.208,.58),c,ink);
    p.tri([x,y+.73*r,z],point(i,.208,.58),point(i+1,.208,.58),mix(c,light,.23),c);
    if(i%2)p.rod(point(i,.079,1),point(i,.208,.58),.026*r,brass,.02*r,gold,4);
  }
  p.turn(x,y,z,[[r*.56,0,wood],[r*.7,r*.132,brass],[r*.91,0,gold]],8);
}
function mast(p:Glaze,x:number,z:number,c:number,tall:boolean){
  const h=tall?2.16:.93;
  p.turn(x,0,z,[[0,.376,ink],[.29,.36,brass],[.46,.19,gold],[.49,.11,wood],
    [h,.096,wood],[h+.036,.239,gold],[h+.126,.26,ink]],8);
  lantern(p,x,h+.428,z,.62,c);
  roof(p,x,h+.64,z,.582,mix(ink,c,.38));
}

function tree(p:Glaze,x:number,z:number,leaf:number,rand:()=>number){
  const top:V=[x,.8,z];p.rod([x,-.82,z],top,.46,ink,.23,wood);
  for(let i=0;i<5;i++){
    const a=tau*i/5;
    const branch:V=[x+Math.sin(a)*(i?1.41:.15),i?1.83+rand()*.82:3.54,z+Math.cos(a)*1.08];
    p.rod(top,branch,.21,wood,.095,brass);
    p.drop(...branch,1.57,1.154,1.63,mix(leaf,ink,.27),leaf,8);
    for(let j=0;j<6;j++){
      p.drop(branch[0]+(rand()-.5)*2.62,branch[1]+.44+rand()*.55,
        branch[2]+(rand()-.5)*2.48,.49,.41,.43,leaf,mix(leaf,light,.46),5);
    }
  }
}

function dial(p:Glaze,x:number,y:number,z:number,r:number,cosmic:boolean){
  const dot=(a:number,k:number):V=>[x+r*k*Math.sin(a),y+r*k*Math.cos(a),z];
  for(let i=0;i<24;i++){
    const a=tau*i/24,b=tau*(i+1)/24;
    p.rod(dot(a,1),dot(b,1),.062,brass,.068,gold,4);
    if(!cosmic)p.tri([x,y,z+.02],dot(a,.975),dot(b,.975),0xfff8d2,0xf6b864);
    if(i%2===0){
      const t=dot(a,.82);
      if(cosmic)p.star(...t,i%6===0?.235:.109,light);
      else p.rod([t[0],t[1],z-.04],dot(a,.72),.06,wood,.044,ink,4);
    }
  }
  if(cosmic){
    p.ring(x,y,z,r*1.32,.063,gold);p.star(x,y,z,.63*r,gold);
    p.drop(x,y,z,.235,.243,.236,0x47b5ff,light);
  }else{
    for(const [angle,k] of [[tau*17/60,.78],[tau*4.28/12,.52]]){
      const t=dot(angle,k);p.rod([x,y,z-.09],[t[0],t[1],z-.08],.084,ink,.03,brass);
    }
    p.drop(x,y,z-.08,.119,.119,.13,brass,gold);
  }
}

function banner(p:Glaze,x:number,z:number,c:number,h:number){
  p.rod([x,0,z],[x,h+.7,z],.07,wood,.058,gold);
  p.rod([x-.75,h,z],[x+.75,h,z],.049,brass,.052,gold);
  for(const s of [-1,1]){
    p.quad([x,h-2.4,z],[x+s*.64,h-1.97,z],[x+s*.64,h,z],[x,h,z-.11],mix(c,ink,.49),c);
    p.rod([x,h-2.43,z],[x+s*.65,h-1.97,z],.047,brass,.027,gold);
  }
  p.star(x,h-.85,z-.15,.42,gold);
}

function quarter(p:Glaze,stage:Stage,x:number,z:number,rand:()=>number){
  const {land,ink:night,grass,accent,petal}=stage.theme;
  const c=hex(accent),pink=hex(petal),dark=hex(night),s=Math.sign(x);
  const pad=mix(c,dark,.72);
  p.turn(x,-.66,z,[[0,2.9,dark],[.27,2.51,pad],[.34,2.52,brass],[.46,2.35,pad],[.46,0,pad]],10,1.39);
  if(stage.field){
    p.ring(x,-.19,z,2.21,.05,mix(gold,pad,.23),10,1.39);
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      p.drop(x+2.2*Math.cos(a),-.156,z+3.05*Math.sin(a),.097,.082,.097,brass,light,5);
    }
  }
  switch(land){
    case 'valley':case 'home':{
      const roofTint=land==='home'?0xc34249:0x327787;
      const h=1.25+rand()*.65;
      p.box(x,h/2-.27,z,3,h,2.57,wood);
      for(let i=-1;i<=1;i++){
        p.box(x+i*.85,h*.5-.18,z-1.31,.63,.77,.06,0xffba68);
        p.box(x+i*.85,h*.5-.18,z-1.36,.046,.78,.06,wood);
        p.box(x+i*.85,h*.5-.18,z-1.37,.64,.044,.065,wood);
      }
      roof(p,x,h-.32,z,2.55,roofTint);
      lantern(p,x-1.6*s,1.14,z-1.24,.687);
      break;
    }
    case 'rain':
      for(let i=0;i<2;i++){
        const h=i===0?2.3:1.21,k=x+(i-.5)*1.6;
        p.rod([k,-.32,z],[k,h+.25,z],.074,wood,.042,gold);
        for(let j=0;j<12;j++){
          const point=(j:number):V=>[k+Math.cos(j*tau/12)*1.51,h-.67,z+i+Math.sin(j*tau/12)*1.51];
          p.tri([k,h,z+i],point(j),point(j+1),light,j%2===0?pink:c);
          p.rod([k,h,z+i],point(j),.027,gold,.023,brass,4);
          p.drop(...point(j),.058,.132,.055,c,light,5);
        }
      }
      break;
    case 'garden':
      p.rod([x,-.26,z],[x,2.31,z],.23,wood,.22,brass);
      for(let i=0;i<11;i++){
        const a=tau*i/11;
        p.drop(x+1.34*Math.cos(a),2.3+1.34*Math.sin(a),z+.15,.55,.56,.16,pink,light);
      }
      dial(p,x,2.3,z-.07,1.19,false);
      break;
    case 'keep':
      p.turn(x,-.4,z,[[0,1.72,dark],[2.78,1.46,pad],[3,1.77,brass],[3.28,1.74,dark],[3.28,0,dark]],9);
      for(let i=0;i<9;i++){
        const a=tau*i/9;
        p.box(x+1.37*Math.cos(a),3.07,z+1.37*Math.sin(a),.639,.635,.65,pad);
      }
      banner(p,x-1*s,z-1.42,pink,4.15);
      break;
    case 'loft':
      for(let i=0;i<2;i++){
        const k=x+(i-.5)*1.79,h=2.49-i*.7;
        p.turn(k,-.28,z,[[0,1,wood],[.31,1,gold],[.32,.77,brass],[.4,.8,i?c:pink],
          [h-.3,.8,i?c:pink],[h-.24,1,brass],[h,1,gold],[h,0,wood]],12);
        for(let j=0;j<8;j++)p.turn(k,.16+j*(h-.77)/8,z,[[0,.813,light],[.047,.815,i?c:pink]],10);
        p.rod([k,-.31,z],[k-.5,h+.83,z+.35],.06,ink,.046,light);
        p.drop(k-.5,h+.83,z+.35,.18,.2,.179,pink,light);
      }
      break;
    case 'port':
      p.turn(x,-.33,z,[[0,1.57,ink],[.22,1.59,brass],[.5,1.15,c],[.7,0,pad]]);
      dial(p,x,2.37,z,1.83,true);
      break;
    case 'post':
      p.turn(x,-.3,z,[[0,1.2,wood],[.3,1,brass],[2.48,.96,0xd35542],[2.55,1.14,gold],[2.71,1.14,wood],
        [3,.92,0xdc654a],[3.45,0,brass]],14);
      p.box(x,1.93,z-.98,1.31,.29,.219,ink);
      p.box(x,1.23,z-1.068,1.27,.87,.082,0xfce6b8);
      p.tri([x,1.06,z-1.128],[x-.64,1.66,z-1.128],[x+.64,1.66,z-1.128],0xf9b486,light);
      p.star(x,1.16,z-1.213,.194,0xe94d41);
      break;
    case 'metro':case 'deep':
      const depth=stage.field?7.5:12,n=stage.field?1:2;
      p.box(x-.15*s,.05,z,4.36,.56,depth,pad);
      p.box(x,.99,z,2.5,2.24,depth-.24,land==='metro'?0x1c605a:0x242855);
      p.box(x,2.12,z,2.67,.23,depth-.07,gold);
      p.box(x,2.43,z,2.7,.56,depth-.19,pad);
      for(let i=-n;i<=n;i++){
        const t=z+2.25*i;
        p.box(x-1.28*s,1.47,t,.071,.89,1.81,i%2?light:c);
        p.box(x-1.34*s,1.41,t,.083,.97,.081,wood);
        p.box(x-1.28*s,.63,t,.068,.075,2.25,gold);
        if(land==='deep')p.box(x,3.21,t,1.73,1.34,1.88,pad);
      }
      if(stage.field){
        for(const sign of [-1,1]){
          const u=x+sign*.55,front=z-depth/2+.067;
          p.box(u,1.48,front,.93,.88,.09,mix(c,ink,.46),light);
          p.drop(u,.68,front-.08,.168,.16,.12,gold,light);
        }
        p.box(x,2.78,z,1.48,.16,3.7,mix(pad,c,.26));
        for(let j=-4;j<=4;j++)p.box(x,2.88,z+j*.36,1.36,.068,.12,pad);
      }
      if(land==='metro')dial(p,x-s*1.4,2.56,z-2,.728,false);
      break;
    case 'hollow':
      for(let i=0;i<4;i++){
        const h=1.74+rand()*1.58,r=rand()*.65+.65,k=x+Math.cos(i*2)*1.36,t=z+Math.sin(i*2)*1.33;
        p.turn(k,-.3,t,[[0,.52,pad],[h,.23,c],[h,r,light],[h+.11,r,pink],[h+r*.74,.36,pad],[h+.86*r,0,c]],10);
        p.star(k,h-.2,t-.263,.27,light);
      }
      break;
    case 'snow':
      for(let i=0;i<8;i++){
        const h=2+rand()*2.88;
        p.turn(x+rand()*2.7-1.3,-.4,z+rand()*3-1.5,[[0,.624,pad],[h*.68,.37,c],[h,0,light]],5);
      }
      banner(p,x-s*1.71,z-1.58,0x3361a6,3.46);
      break;
  }
  const leaf=land==='snow'?0xe2efff:land==='loft'||land==='garden'||land==='home'?pink:hex(grass);
  if(!stage.field&&land!=='metro'&&land!=='deep')tree(p,x+.38*s,z+5.67,leaf,rand);
}

function bloom(p:Glaze,x:number,y:number,z:number,r:number,color:number){
  for(let i=0;i<7;i++){
    const a=i*tau/7;
    const petal=(t:number,k:number,h:number):V=>[x+r*k*Math.cos(t),y+r*h,z+r*k*Math.sin(t)];
    const tip=petal(a,1,.39),left=petal(a-.43,.57,.26),right=petal(a+.43,.57,.26);
    p.tri([x,y,z],left,tip,color,light);p.tri([x,y,z],tip,right,color,mix(light,color,.39));
  }
  p.drop(x,y+.25*r,z,r*.235,r*.28,r*.235,gold,light,5);
}
// Alternate sides so the player can see through to the actual valley.
// The two low stepping stones between lamps trace the edge of the lane.
function wayside(p:Glaze,stage:Stage,seed:number,rand:()=>number){
  const {accent,petal,grass,stone,land}=stage.theme;
  const leaf=hex(grass),slate=hex(stone),pink=hex(petal),mint=hex(accent);
  for(const side of [-1,1]){
    const near=side===(seed%2?-1:1);
    if(near)quarter(p,stage,side*(9.63+rand()*.56),5.8+rand()*.6,rand);
    for(let j=0;j<2;j++){
      const x=side*(6.82+rand()*.27),z=1.21+j*6+(side<0?0:.92);
      const snow=land==='snow';
      const top=snow?0xefecff:mix(slate,leaf,.64);
      p.turn(x,-.24,z,[[0,.85,ink],[.15,.74,mix(ink,slate,.6)],[.27,.59,top],[.27,0,top]],8,1.24);
      mast(p,x,z,j?pink:mint,!near&&j===seed%2);
      for(let k=0;k<(stage.low?3:5);k++){
        const f=rand()*tau,r=.58+rand()*.41;
        const u=x+side*(.23+Math.cos(f)*r),v=z+Math.sin(f)*r*1.35;
        p.drop(u,-.057,v,.31,.18,.39,mix(ink,leaf,.51),top,6);
        if(k%2===0)bloom(p,u,.103,v,.21+rand()*.16,k?pink:light);
      }
      for(let k=1;k<=2;k++){
        const u=side*(6.22+.17*rand()),v=z+1.79*k;
        p.turn(u,-.14,v,[[0,.23,ink],[.12,.21,slate],[.16,.18,brass],[.16,0,light]],6,1.86);
      }
    }
  }
  return p;
}
export function shore(stage:Stage,leg:Leg,seed:number){
  const p=new Glaze(),rand=random(leg.seed+seed*379);
  if(stage.field)return wayside(p,stage,seed,rand);
  const {theme}=stage,c=hex(theme.accent),pink=hex(theme.petal),water=hex(theme.water),dark=hex(theme.ink);
  const glaze=[0x28536b,0x25467d,0x406c67,0x412658,0x783f54,0x192f67,
    0x573849,0x174553,0x214949,0x5485a9,0x28204e,0x614152][leg.chapter-1];
  const slate=mix(glaze,dark,.24),ribbon=mix(c,dark,.63);
  const stone=theme.land==='snow'?mix(slate,0xa6ccf4,.52):slate;
  const strip=(x:number,z:number,w:number,d:number,y:number,base:number,top=base)=>{
    p.quad([x-w*.5,y,z-d*.5],[x+w*.5,y,z-d*.5],[x+w*.5,y,z+d*.5],[x-w*.5,y,z+d*.5],base,top);
  };
  strip(0,6,66,12,-.54,mix(water,dark,.34));
  strip(0,6,13.41,12,-.037,mix(stone,dark,.51));
  // Staggered slate, glints in the joints and inlaid brass on both banks.
  for(let j=0;j<10;j++){
    const z=.6+j*1.2;
    for(let i=0;i<7;i++){
      const x=-6.417+i*1.98+(j%2?0:.985);
      const side=Math.abs(x)/6.6;
      const tile=mix(stone,dark,side*side*.31+rand()*.092);
      strip(x,z,1.955,1.176,-.009,tile,mix(tile,c,.076));
      strip(x,z+.566,1.93,.029,-.006,mix(tile,c,.28));
      if(rand()>.63){
        const dx=x-.73+rand()*.35;
        p.tri([dx,-.001,z+.32],[dx+.46,-.001,z-.14],[dx+.82,-.001,z+.13],tile,mix(tile,c,.09));
      }
    }
  }
  for(const s of [-1,1]){
    const x=6.56*s;
    strip(x,6,.82,12,-.003,ribbon);
    strip(x-.39*s,6,.082,12,.001,mix(gold,stone,.28));
    strip(x-.276*s,6,.038,12,.001,mix(c,stone,.3));
    p.box(x+.28*s,.08,6,.44,.294,12,wood,mix(wood,gold,.24));
    for(let j=0;j<24;j++){
      const z=.25+j*.5;
      const a:V=[x,.009,z-.23],b:V=[x,.009,z+.23];
      p.tri(a,[x-.121,.009,z],b,brass,gold);
      p.tri(a,b,[x+.121,.009,z],light,gold);
    }
    for(let j=0;j<4;j++){
      const z=.53+3*j,a:V=[x+.28*s,.41,z],b:V=[x+.28*s,.41,z+3];
      p.rod(a,b,.074,brass,.075,gold,5);
      p.turn(x+.279*s,0,z,[[.071,.159,wood],[.446,.142,brass],[.49,.177,gold],[.63,0,light]],6);
      if(j%2===seed%2)mast(p,s*7.09,z,pink,j===seed%2);
    }
    quarter(p,stage,s*(9.49+rand()*.86),3.51+rand(),rand);
    for(let i=0;i<(stage.low?13:22);i++){
      const u=s*(7.25+rand()*4.28),z=rand()*12,r=.17+rand()*.49;
      p.turn(u,-.527,z,[[0,r,mix(c,water,.41)],[.052,r*.97,mix(water,dark,.24)],[.068,0,mix(c,water,.6)]],8,.74);
      if(i%4===0)bloom(p,u,-.439,z,r*.74,pink);
      strip(s*(7.09+rand()*9.67),z,rand()*1.9+.62,.024,-.509,mix(water,c,.7));
    }
    for(let i=0;i<9;i++){
      const u=s*(5.68+.44*rand()),z=rand()*12,r=rand()*.12;
      p.tri([u,.009,z-r],[u+.12,.009,z+r],[u-r,.009,z+.03],pink,mix(pink,light,.58));
    }
  }
  if(leg.station%4===0||seed%2){
    const x=0,z=6,paint=mix(stone,c,.26);
    for(const radius of [2.58,2.47,2.25,.74,.49])p.ring(x,.002,z,radius,.04,paint,44);
    for(let i=0;i<12;i++){
      const a=tau*i/12;
      const corner=(t:number,r:number):V=>[r*Math.cos(t),.003,z+r*Math.sin(t)];
      p.tri(corner(a,.62),corner(a+.13,1.29),corner(a,2.18),stone,paint);
      p.tri(corner(a,.62),corner(a-.13,1.29),corner(a,2.18),paint,mix(c,stone,.17));
    }
  }
  return p;
}
export function finishGate(stage:Stage){
  const p=new Glaze(),c=hex(stage.theme.petal);
  for(const s of [-1,1]){
    p.turn(s*4.15,0,0,[[0,.48,ink],[.26,.49,brass],[.52,.28,gold],[4.24,.244,wood],[4.42,.417,gold],[4.77,.18,brass]],8);
    roof(p,s*4.15,4.37,0,1.23,c);
    banner(p,s*5.34,0,c,3.18);
    p.rod([s*4.15,4.24,0],[0,3.79,0],.105,wood,.089,gold);
    lantern(p,s*2.81,3.4,0,.88,c);lantern(p,s*1.58,3.24,0,.67);
  }
  lantern(p,0,3.05,0,1.19);
  return p;
}
