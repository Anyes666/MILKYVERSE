import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {limit,random,tau,type Stage,type Theme} from '../base.ts';
import {verge as flower} from '../trail/districts.ts';
import {Ink,brass,cedar,cream,hot,ink,lantern,mint,mix,sea,shade,star,tint,wood,type V} from './studio.ts';
import {obstacle,bridge,shears} from './obstacles.ts';
import {bunting,cove,hearth,kitchen,waterLight} from './shore.ts';
import {verge,type Road} from './road.ts';
import type {Carry} from './rules.ts';

type Rand=()=>number;
const edge=verge+.74;
function deck(g:Ink,r:Road,theme:Theme,from:number,to:number,field=false){
  const snow=theme.land==='snow',urban=['metro','keep','port','home'].includes(theme.land);
  const planks=!urban&&!snow&&theme.land!=='rain';
  const palette=theme.land==='hollow'?0x90675b:urban?0x958191:planks?0xc58a5c:tint(theme.stone);
  const color=mix(palette,tint(theme.horizon),snow?.33:urban?.14:.21);
  const paving=snow?0xc4dbea:color;
  // Put vertices directly on the two rims of every broken floor, even when
  // neither rim lands on a regular longitudinal subdivision.
  const cuts=[from,to];
  for(let z=from+.54;z<to;z+=.54)cuts.push(z);
  for(const d of r.doors)if(d.kind==='裂'){
    for(const z of [d.from,d.to])if(z>from&&z<to)cuts.push(z);
  }
  cuts.sort((a,b)=>a-b);
  const strip=(u:number,z:number,h=0):V=>{
    const x=r.centre(z)+u;
    return [x,r.floor(x,z)+h,z];
  };
  // The full collision width stays flat. Only the projecting board ends
  // vary in length, with a brass runner following the two real limits.
  const lip=(z:number,k:number)=>edge+.26*Math.sin(.72*z+k)+.157*Math.sin(2.83*z+1.6*k);
  for(let j=0;j<cuts.length-1;j++){
    const a=cuts[j],b=cuts[j+1],d=r.near((a+b)/2);
    if(d?.kind==='裂'&&a>=d.from-1e-6&&b<=d.to+1e-6)continue;
    g.kind=0;g.weight=planks?1:.28;
    for(let i=-5;i<5;i++){
      const w=field?verge:edge,p=i*w/5,q=(i+1)*w/5;
      const c=shade(paving,1.06-.154*Math.abs((i+.5)/5));
      g.quad(strip(p,a),strip(q,a),strip(q,b),strip(p,b),c);
    }
    g.kind=1;g.weight=0;
    for(const k of [-1,1]){
      if(field){
        const x=verge*k,u=lip(a,k)*k,v=lip(b,k)*k;
        g.quad(strip(x,a),strip(u,a,-.057),strip(v,b,-.057),strip(x,b),j%2?cedar:wood,wood);
        g.quad(strip(u,a,-.32),strip(v,b,-.32),strip(v,b,-.057),strip(u,a,-.057),ink,cedar);
        g.quad(strip(x,a,.014),strip(x+.24*k,a,.014),strip(x+.24*k,b,.014),strip(x,b,.014),ink,wood);
        g.kind=22;
        for(const offset of [.036,.182]){
          const lane=x+offset*k;
          g.quad(strip(lane,a,.029),strip(lane+.042*k,a,.029),strip(lane+.042*k,b,.029),strip(lane,b,.029),brass,cream);
        }
        g.kind=1;
        continue;
      }
      const x=k*edge;
      g.quad(strip(x,a,-.77),strip(x,b,-.77),strip(x,b),strip(x,a),cedar,wood);
      g.quad(strip(x,a,.012),strip(x-.51*k,a,.012),strip(x-.51*k,b,.012),strip(x,b,.012),ink,cedar);
      for(const v of [.09,.42]){
        const l=x-v*k;
        g.quad(strip(l,a,.03),strip(l-.044*k,a,.03),strip(l-.044*k,b,.03),strip(l,b,.03),brass,cream);
      }
    }
  }
  // Rails have enough space outside the shoulders for a second carrier.
  const n=Math.round((to-from)/3.45);
  for(const k of [-1,1])for(let j=0;j<n;j++){
    const z=from+(to-from)*j/n,next=from+(to-from)*(j+1)/n;
    const d=r.near(z);
    if(d?.kind==='裂'&&next>d.from&&z<d.to)continue;
    const dx=k*(edge-(field?.434:.19));
    const [x,y]=strip(dx,z);
    if(field){
      g.box(x,y+.177,z,.18,1.026,.18,cedar);
      g.beam([x,y-.31,z],strip(dx-.94*k,z,-.11),.128,wood,.084,5);
      for(let q=0;q<5;q++){
        const at=(f:number)=>strip(dx,z+(next-z)*f,.55-.91*f*(1-f));
        g.beam(at(q/5),at((q+1)/5),.037,wood,.036,4);
      }
    }else g.box(x,y-.94,z,.25,3.31,.24,cedar);
    g.box(x,y+.651,z,.33,.149,.331,mix(wood,tint(theme.grass),.38));
    g.box(x,y+.756,z,.358,.06,.359,brass);
    if(!field)g.beam(strip(dx,z,.41),strip(dx,next,.41),.076,wood,.078,4);
    if(j%3===1)lantern(g,x,y+1.046,z,.19,tint(theme.petal));
    if((!urban||field)&&j%2===0){
      g.oval(x+.21*k,y+.14,z,.67,.29,1.61,shade(tint(theme.grass),.81),6,.18);
      for(let m=0;m<5;m++)flower(g,x+.087*k,y+.26,z+(m-2)*.49,.46+m%3*.24,theme,0x3a8764);
    }
  }
}

// Each bend has a small shop or lantern garden on a single side. Keep
// the reverse shot and the gaps between bays open to the main valley.
function wayside(g:Ink,stage:Stage,r:Road,from:number,rng:Rand,i:number){
  const {theme}=stage,s=r.leg.station,k=i%3===1?1:-1;
  const z=from+13.67+rng()*3.18,x=r.centre(z)+k*8.69,y=r.floor(x,z)-.33;
  const moss=mix(tint(theme.grass),0x2d7566,.43),stone=tint(theme.stone);
  const snow=s===37||s===39;
  g.place(x,y,z);
  g.kind=14;
  g.lathe(0,0,0,[[-1.28,1.03,ink],[-.84,2.19,shade(stone,.76)],[-.32,2.58,stone],
    [-.12,2.79,moss],[0,2.39,snow?cream:moss],[.05,0,moss]],10,1.28,.074);
  g.kind=1;
  for(let j=0;j<8;j++){
    const theta=j*tau/8,u=Math.cos(theta)*2.39,v=Math.sin(theta)*3.19;
    g.oval(u,-.178,v,.57,.38,.61,shade(moss,.87+rng()*.3),6,.127);
    if(j%2===0)flower(g,u,.12,v,.712,theme,moss);
  }
  g.place(x,y,z,.571);
  if((s===1||s===5||s===47)&&i%3===0){
    kitchen(g,x,y,z,true);
  }else if(s===1||s===5||s===7||s===47)house(g,theme,rng);
  else if(s===17||s===19)cloth(g,theme);
  else if(s===31)railcar(g,theme);
  else if(s===35||snow&&i%2)crystal(g,theme,rng);
  else tower(g,theme,rng);
  g.place();
  const v=z-2.83;
  if(i%2===0)bunting(g,r.centre(v)+k*6.24,r.grade(v)-.79,v,k);
}

function house(g:Ink,theme:Theme,rng:Rand){
  const wall=mix(tint(theme.stone),cream,.48),roof=mix(0x234664,tint(theme.grass),.41);
  const h=3.26+rng()*1.23;
  g.box(0,h/2-.5,0,5.26,h+1,4.21,wall);
  g.box(0,.61,0,5.33,.92,4.25,wood);
  for(const k of [-1,1]){
    g.box(k*2.49,h/2,0,.18,h,4.41,cedar);
    for(const t of [-1,1]){
      const z=t*1.07,x=k*2.66;
      g.box(x,2,z,.12,1.39,1.47,wood);
      g.kind=11;
      g.box(x+k*.064,2,z,.079,1.223,1.32,rng()>.27?0xffc964:sea);
      g.kind=1;g.box(x+k*.11,2,z,.106,1.38,.094,cedar);
      g.box(x+k*.11,2,z,.124,.094,1.39,cedar);
    }
    g.box(1.54*k,2,-2.146,1.26,1.44,.11,cedar);
    g.box(1.54*k,2,-2.21,1.09,1.28,.031,brass);
    g.box(1.54*k,2,-2.24,1.16,.12,.061,wood);
    g.box(1.54*k,2,-2.24,.097,1.31,.057,wood);
    g.tri([-2.55,h,2.1*k],[2.55,h,2.1*k],[0,h+1.26,2.1*k],wall,wood);
    const point=(u:number,v:number):V=>[k*u*3.21,h+.04+1.31*(1-u)**2,v*(2.52+.13*u)];
    for(let i=0;i<5;i++){
      const u=i/5,v=(i+1)/5;
      g.quad(point(u,-1),point(u,1),point(v,1),point(v,-1),shade(roof,k<0?.84:1),roof);
      g.beam(point(v,-1),point(v,1),.073,shade(roof,1.24),.075,5);
      for(const t of [-1,1])g.beam(point(u,t),point(v,t),.087,wood,.089,5);
    }
    g.box(3.18*k,h-.084,0,.183,.224,5.47,cedar);
    lantern(g,k*2.78,h-.686,-2.242,.361,hot);
  }
  g.box(0,1.12,-2.162,1.41,2.366,.18,wood);
  g.box(0,1.12,-2.242,1.126,2.20,.086,cedar);
  g.ring(0,1.55,-2.304,.28,.22,brass,12,true);
  g.beam([0,h+1.39,-2.9],[0,h+1.39,2.9],.138,wood);
  if(theme.land==='valley'||theme.land==='home')hearth(g);
}

function tree(g:Ink,theme:Theme,rng:Rand){
  const c=rng()<.36?tint(theme.petal):mix(tint(theme.grass),0x1a6950,.49);
  g.beam([0,-1,0],[.132,3.86,0],.391,cedar,.164,7);
  for(let i=0;i<5;i++){
    const a=i*tau/5,x=Math.cos(a),z=Math.sin(a);
    const y=3.42+rng()*1.14;
    g.beam([.01,1.91,0],[x*1.74,y,z*1.74],.17,wood,.059,5);
    g.kind=14;
    g.oval(x*1.45,y,z*1.45,1.91,1.47,1.62,shade(c,.92+rng()*.21),7,.15);
    g.kind=1;
    for(let j=0;j<3;j++){
      const pos=a+j*.51;
      g.spray([1.86*x,y,1.86*z],[2.71*x+.71*Math.cos(pos),y-.92,2.71*z+.73*Math.sin(pos)],.486,pos,shade(c,.71),shade(c,1.23),true);
    }
  }
  g.oval(0,5.28,0,2.53,1.74,2.07,shade(c,1.04),7,.21);
}
function cloth(g:Ink,theme:Theme){
  const c=tint(theme.petal);
  g.lathe(0,0,0,[[-.64,1.41,cedar],[.38,1.41,wood],[.44,1.084,c],[2.951,1.08,c],[3.09,1.43,wood],[3.26,1.43,brass],[3.26,0,wood]],14);
  for(let i=0;i<9;i++)g.ring(0,.624+i*.273,0,1.113,.1,shade(c,.83),16);
  g.beam([-.71,1.43,-1.08],[.134,4.91,-1.24],.036,cream,.091);
  g.ring(.175,4.97,-1.23,.184,.062,cream,7,true);
  g.beam([-1.061,3.74,0],[1.06,3.74,0],.081,cedar,.081);
  for(let j=0;j<5;j++){
    const z=1.52+j*.731,y=3.71-.21*Math.sin(j/5*Math.PI);
    g.beam([0,y,z-.42],[0,y,z+.421],.021,wood);
    g.kind=2;g.weight=.41;
    const dye=j%2?mix(c,cream,.11):cream;
    g.quad([0,y,z-.3],[0,y,z+.3],[.35,y-1.57,z+.3],[.31,y-1.51,z-.3],dye,shade(dye,.84));
    g.kind=1;g.weight=0;
  }
}

function tower(g:Ink,theme:Theme,rng:Rand){
  const c=tint(theme.stone),accent=tint(theme.gold);
  const h=4+rng()*5;
  g.lathe(0,0,0,[[-3,1.69,ink],[.78,1.62,shade(c,.63)],[1.21,1.34,c],[h,1.21,c],[h+.34,1.62,shade(c,1.11)],
    [h+.85,1.62,c],[h+.88,1.63,brass],[h+1.13,1.35,ink],[h+3.72,0,mix(sea,ink,.47)]],8);
  for(let i=0;i<8;i++){
    const a=i*tau/8,x=Math.cos(a),z=Math.sin(a);
    g.beam([x*1.37,1.2,z*1.37],[x*1.22,h,z*1.22],.107,shade(c,.7),.09);
    g.kind=11;
    g.beam([x*1.28,h-2.44,z*1.28],[x*1.26,h-.57,z*1.26],.118,accent,.082);
    g.kind=1;
  }
  star(g,0,h+3.86,0,.39,cream,4);
}

function railcar(g:Ink,theme:Theme){
  const c=mix(tint(theme.grass),ink,.53);
  g.box(0,1.49,0,2.96,2.85,9.42,c);
  g.box(0,2.962,0,3.11,.36,9.64,cedar);
  g.box(0,3.174,0,2.76,.129,9.51,cream);
  g.box(0,1.203,0,3.014,.082,9.52,brass);
  for(const k of [-1,1]){
    for(let i=-2;i<=2;i++){
      const z=i*1.764;
      g.box(k*1.491,2,z,.124,1.318,1.308,wood);
      g.kind=11;
      g.box(k*1.568,2,z,.062,1.169,1.18,i===1?cream:brass);
      g.kind=1;
      g.box(k*1.622,2,z,.054,.077,1.191,wood);
    }
    g.box(k*.651,1.97,-4.742,1.19,1.146,.126,sea);
    g.oval(k*.952,.823,-4.816,.27,.254,.132,cream,8);
    g.box(k*1.056,-.42,0,.131,.201,12.156,brass);
    for(const v of [-1,1])g.beam([k,.013,v*3.27],[k*1.441,.013,v*3.27],.491,ink,.477,10);
  }
  star(g,0,.84,-4.782,.373,brass,5);
}
function crystal(g:Ink,theme:Theme,rng:Rand){
  const snow=theme.land==='snow';
  const c=snow?0x9ad7ef:tint(theme.accent);
  for(let i=0;i<7;i++){
    const h=1.17+rng()*(i?3.2:7.03),k=i*tau/6;
    const x=i?Math.cos(k)*1.19:0,z=i?Math.sin(k)*1.12:0;
    g.lathe(x,0,z,[[-.7,.57,ink],[.48,.736,shade(c,.48)],[h,.53,c],[h+1.094,0,cream]],5,1,.093);
  }
}
function scenery(g:Ink,stage:Stage,r:Road,from:number,to:number,rng:Rand,i:number){
  const {theme,low}=stage;
  const water=tint(theme.water),stone=tint(theme.stone),field=tint(theme.grass);
  const s=r.leg.station;
  const maritime=[5,7,23,31].includes(s),snow=s===37||s===39;
  const radius=low?49:69;
  const river=(z:number)=>-3.05+(s===7?.068:s===35?.047:0)*z;
  for(let z=from;z<to;z+=3){
    const b=Math.min(to,z+3);
    const v=(k:number,t:number):V=>[radius*k,river(t),t];
    g.kind=3;
    g.quad(v(-1,z),v(1,z),v(1,b),v(-1,b),water);
    g.kind=1;
  }
  for(const k of [-1,1]){
    const j=i*3+Number(k>0);
    const z=(from+to)*.5+k*2.75;
    const centre=r.centre(z),x=centre+k*(maritime?12.7:11.47),y=r.grade(z)-.55;
    g.place(x,y,z);
    g.kind=14;
    g.lathe(0,0,0,[[-11,5.39,ink],[-4.2,5.186,shade(stone,.68)],[-.26,4.53,stone],[.06,4.53,snow?cream:field],[.12,0,field]],9,1.71,.069);
    g.kind=1;
    if(!snow&&s!==35)cove(g,theme,rng);
    if((s===1||s===5||s===7||s===47)&&j%4!==0)house(g,theme,rng);
    else if((s===19||s===17)&&j%4!==0)cloth(g,theme);
    else if((s===31||s===47)&&j%2)railcar(g,theme);
    else if((s===15||s===23||snow)&&j%4!==0)tower(g,theme,rng);
    else if(s===35||snow)crystal(g,theme,rng);
    else tree(g,theme,rng);
    g.place();
    if(s===1||s===47||s===5){
      const v=z+10.51,u=r.centre(v)+k*10.93;
      if(s===1||j%2===0)kitchen(g,u,r.grade(v)-.27,v);
      bunting(g,r.centre(v-3)+k*6.84,r.grade(v-3)-.13,v-3,k);
    }
    for(let j=0;j<(low?4:7);j++){
      const v=from+(to-from)*rng(),u=r.centre(v)+k*(6.73+rng()*12);
      waterLight(g,u,river(v),v,j%2?hot:tint(theme.petal));
    }
    // A second bank catches the haze. Vary the width and leave some water
    // open at the port so that the near and distant silhouettes separate.
    for(let m=0;m<(low?3:6);m++){
      const v=from+(to-from)*rng(),u=centre+k*(24.13+rng()*27);
      const w=4.21+rng()*5.36,h=(maritime?1:5)+rng()*(snow?22:13);
      const c=mix(mix(stone,ink,.36),tint(theme.mist),.09+rng()*.26);
      g.place(u,r.grade(v)-3,v);
      g.kind=14;
      const wet=mix(c,water,.26),moss=mix(field,ink,.34);
      g.lathe(0,0,0,[[-9,w,shade(wet,.51)],[.06*h,w,shade(wet,.69)],[.1*h,w*.974,wet],
        [.16*h,w*.9,shade(c,.81)],[.29*h,w*.85,c],[.31*h,w*.856,moss],[.33*h,w*.77,moss],
        [.34*h,w*.76,shade(c,.77)],[.54*h,w*.73,c],[.56*h,w*.68,shade(c,.81)],
        [.92*h,w*.51,c],[h,w*.39,snow?cream:field],[h+1.38,0,snow?cream:field]],8,1,.18);
      g.kind=1;
      if(s===1||s===5||s===47)for(let j=-2;j<=2;j++){
        const x=-k*(.89-.041*j*j)*w,dx=.217*j*w;
        g.beam([x,.12*h,dx],[x,.33*h+.74,dx],.064,cedar,.048,4);
        lantern(g,x,.33*h+.61,dx,.24,j%2?hot:brass);
      }
      if(s===15||s===31||s===23){
        g.place(u,r.grade(v)+h-2.74,v,.58+rng()*.42);tower(g,theme,rng);
      }
    }
    g.place();
    // Small banks of irises or icicles between the larger islands.
    for(let j=0;j<3;j++){
      const v=from+(to-from)*(j+.25)/3,u=r.centre(v)+k*(7.86+rng()*1.97);
      const h=r.grade(v)-1.31;
      g.lathe(u,h,v,[[-8,1.87,ink],[-.61,1.71,shade(stone,.71)],[.31,1.419,stone],[.61,0,snow?cream:field]],6,1.31,.18);
      if(snow||s===35){
        g.place(u,h+.23,v,.514);crystal(g,theme,rng);g.place();
      }else if(!maritime&&j===1){
        g.place(u,h+.23,v,.63);tree(g,theme,rng);g.place();
      }
    }
  }
}
function landing(g:Ink,a:Carry,stage:Stage){
  const z=a.road.finish/1000+2.42,x=a.road.centre(z);
  g.place(x,a.road.floor(x,z),z);
  if(a.leg.station===1){
    g.lathe(0,0,0,[[-.18,1.06,cedar],[.67,1.08,wood],[.76,1.13,cream],[.76,0,wood]],14);
    g.box(0,.321,-1.014,1.05,.573,.174,ink);
    g.kind=6;
    for(let i=-2;i<=2;i++)g.oval(i*.162,.235,-1.139,.113,.176+i%2*.082,.133,i%2?hot:brass,6);
    g.kind=1;
    g.lathe(0,.78,0,[[0,.571,ink],[.43,.922,sea],[.527,.966,cream],[.421,.718,brass],[.421,0,brass]],18);
    for(const s of [-1,1])g.ring(s*.921,1.16,0,.251,.064,ink,14,true);
  }else{
    const c=tint(stage.theme.accent);
    g.box(0,.368,0,3.39,.74,1.473,wood);
    g.box(0,.761,0,3.55,.126,1.62,brass);
    g.box(0,.862,0,3.08,.116,1.41,sea);
    g.kind=6;star(g,0,1.736,0,.661,c,4);g.kind=1;
  }
  for(const s of [-1,1]){
    g.box(s*2.465,1.768,0,.265,3.646,.278,cedar);
    lantern(g,s*2.465,3.51,0,.476,hot);
  }
  g.place();
}

export function landscape(a:Carry,stage:Stage,mat:ShaderMaterial){
  const r=a.road,rng=random(a.leg.seed+997),n=Math.ceil((r.finish/1000+41)/23);
  const strips=Array.from({length:n},(_,i)=>{
    const from=i*23-11,to=from+23,g=new Ink();
    if(stage.field)wayside(g,stage,r,from,rng,i);
    else scenery(g,stage,r,from,to,rng,i);
    deck(g,r,stage.theme,from,to,stage.field);
    for(const d of r.doors)if(d.from>=from&&d.from<to)obstacle(g,stage,r,d);
    if(r.finish/1000>=from&&r.finish/1000<to)landing(g,a,stage);
    const m=g.flush('灯下的路 · '+i,mat);m.freezeWorldMatrix();
    return {m,from,to};
  });
  const decks=r.doors.filter(d=>d.kind==='裂').map(d=>{
    const g=new Ink();bridge(g,r,d);
    return {d,m:g.flush('举灯成桥',mat)};
  });
  const blades=shears(a,mat);
  return {update(){
    const z=a.z;
    for(const {m,from,to} of strips)m.setEnabled(to>z-12&&from<z+(stage.low?59:85));
    for(const {m,d} of decks){
      m.setEnabled(d.to>z-12&&d.from<z+50);
      const up=z>=d.from?1:limit(a.lift*1.36)*limit((z-d.from+13)/6);
      m.position.y=-4.2*(1-up)**2;
    }
    blades?.update();
  },dispose(){
    for(const {m} of [...strips,...decks])m.dispose();blades?.dispose();
  }};
}
