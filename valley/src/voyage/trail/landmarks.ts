import {tau,type Theme} from '../base.ts';
import {Ink,mix,shade,tint,type V} from './ink.ts';
import type {Prop,TrailMap} from './map.ts';
import {summit} from './districts.ts';

const wood=0x98543c,cedar=0x60374a,plank=0xd18b53,ink=0x2d2842,cream=0xffebb8,
  fire=0xffbe47,porcelain=0x4089bd,tile=0x37647a;
export function bowl(g:Ink,x:number,y:number,z:number,s:number){
  g.lathe(x,y,z,[[0,.34*s,porcelain],[.11*s,.39*s,0x245080],[.29*s,.63*s,porcelain],
    [.48*s,.73*s,0x6aaad9],[.54*s,.73*s,cream],[.54*s,.64*s,cream],[.41*s,.6*s,0xff9a37],[.41*s,0,fire]],16);
  g.ring(x,y+.42*s,z,.43*s,.023*s,cream,14);
}
function lantern(g:Ink,x:number,y:number,z:number,s:number,c=0xff7046,close=false){
  g.kind=11;
  g.lathe(x,y,z,[[-.48*s,.21*s,cedar],[-.38*s,.22*s,fire],[-.25*s,.36*s,c],
    [0,.41*s,0xffd568],[.28*s,.36*s,0xff9450],[.4*s,.23*s,c],[.46*s,.2*s,wood]],close?16:8);
  g.kind=1;
  for(const v of [-1,1]){
    g.lathe(x,y+v*.39*s,z,[[-.056*s,.269*s,cedar],[.01*s,.27*s,plank],[.036*s,.267*s,cream]],close?14:8);
    if(close)g.lathe(x,y+v*.255*s,z,[[-.01*s,.377*s,wood],[.013*s,.377*s,cream]],16);
  }
  if(close){
    for(let i=0;i<10;i++){
      const a=tau*i/10;
      const v=(h:number,r:number):V=>[x+Math.cos(a)*s*r,y+h*s,z+Math.sin(a)*s*r];
      for(const k of [-1,1]){
        g.beam(v(.39*k,.245),v(.25*k,.368),.009,0xc76234,.008,3);
        g.beam(v(.25*k,.368),v(0,.418),.008,0xb75036,.009,3);
      }
    }
    g.oval(x,y-.53*s,z,.093,.086,.093,fire);
  }
  g.kind=2;g.weight=.025;
  g.beam([x,y-.51*s,z],[x,y-.87*s,z],.036*s,c,.076*s,4);
  g.kind=1;g.weight=0;
  g.beam([x,y+.4*s,z],[x,y+.83*s,z],.026*s,cedar,.026*s,4);
}
function roof(g:Ink,w:number,d:number,y:number,h:number,c:number){
  for(const s of [-1,1]){
    const x=s*w;
    g.quad([x,y,-d],[x,y,d],[0,y+h,d],[0,y+h,-d],shade(c,s<0?.73:.91),shade(c,s<0?.86:1.07));
    g.box(x,y,0,.15,.19,d*2+.19,cedar);g.box(x,y+.09,0,.25,.08,d*2+.1,plank);
    for(const v of [-1,1])g.beam([0,y+h,d*v],[x,y-.03,d*v],.112,wood,.14,5);
    for(let i=1;i<4;i++)g.box(x*i/4,y+h*(1-i/4)+.04,0,.11,.08,d*2,shade(c,1.18));
  }
  g.beam([0,y+h+.06,-d-.21],[0,y+h+.06,d+.21],.15,cedar,.15);
  for(const s of [-1,1])g.tri([-w*.88,y,s*d*.84],[w*.88,y,s*d*.84],[0,y+h,s*d*.84],wood,plank);
}

function cottage(g:Ink,kitchen:boolean,roofColor:number){
  const w=kitchen?3.78:2.82,d=kitchen?3.5:2.23,h=kitchen?3.84:3.57;
  g.box(0,h/2-.87,0,2*w,h+1.68,d*2,0xe9b77c);
  g.box(0,.05,0,w*2+.15,.83,d*2+.15,0x77606a);
  g.box(0,.83,0,w*2+.1,.84,d*2+.1,wood);
  for(const y of [1.24,h-.26])g.box(0,y,0,w*2+.22,.2,d*2+.19,cedar);
  for(const s of [-1,1])for(const t of [-1,1])g.box(s*(w-.05),h/2, t*(d-.05),.3,h+.2,.28,cedar);
  for(const x of [-1.74,1.74]){
    g.box(x,2.14,-d-.05,1.31,1.67,.1,cedar);g.box(x,2.14,-d-.11,1.13,1.52,.08,fire);
    g.box(x,2.14,-d-.16,.1,1.52,.11,wood);g.box(x,2.18,-d-.17,1.19,.09,.12,wood);
    g.box(x,1.35,-d-.18,1.49,.15,.32,plank);
  }
  g.box(0,1.46,-d-.12,1.62,3,.27,cedar);g.box(0,1.39,-d-.27,1.34,2.75,.1,wood);
  g.ring(0,2,-d-.35,.36,.29,fire,12,true);
  if(!kitchen){
    g.box(w+.04,2.18,0,.12,1.7,2.61,wood);g.box(w+.11,2.18,0,.08,1.51,2.39,fire);
    g.box(w+.17,2.2,0,.1,1.56,.09,wood);
    g.box(w+.17,2.2,0,.11,.07,2.39,wood);
  }
  roof(g,w+.65,d+.56,h,2.17,roofColor);
  g.box(-w*.45,h+1.71,-1,.86,2.15,.89,0xb15e41);
  g.box(-w*.45,h+2.7,-1,1.12,.28,1.14,cedar);
  if(!kitchen)return;
  // The door is partly open towards the path. Pots, a rice paddle and
  // a pair of blue curtains catch the light from the hearth.
  g.box(w+.07,1.65,0,.16,3.35,2.36,ink);
  g.quad([w+.18,0,-1.13],[w+.18,0,1.13],[w+.18,3.18,1.13],[w+.18,3.18,-1.13],0x8f4133,0xffd566);
  for(const y of [.7,1.5]){
    g.box(w+.33,y,.54,.33,.093,1.08,cedar);
    for(const j of [0,1,2])bowl(g,w+.34,y+.057,.21+j*.32,.21);
  }
  g.kind=4;g.weight=1;
  g.box(w+.46,1.53,-.59,.1,3.06,.98,wood);
  for(let i=0;i<5;i++)g.box(w+.52,1.5,-1.01+.21*i,.065,3.02,.03,plank);
  g.weight=0;
  for(const y of [.29,1.11,2.08])g.box(w+.56,y,-.59,.09,.104,.98,cedar);
  g.kind=1;
  g.oval(w+.625,1.11,-.24,.08,.08,.08,fire);
  for(const s of [-1,1]){
    g.box(w+.48,1.71,1.21*s,.23,3.45,.19,cedar);
    // Indigo split curtain with a little rice bowl stitched into each half.
    g.kind=2;g.weight=.022;
    const fold=(t:number,h:number):V=>[w+.67+.041*Math.cos(t*5*Math.PI),2.27+h+.045*Math.sin(t*4),s*(.041+t*1.09)];
    for(let j=0;j<10;j++){
      const a=j/10,b=(j+1)/10;
      g.quad(fold(a,0),fold(b,0),fold(b,1.16),fold(a,1.16),shade(0x267d87,.89+.12*Math.cos(j*1.57)),0x173951);
      g.quad(fold(a,.036),fold(b,.036),fold(b,.072),fold(a,.072),cream);
    }
    const stitch=(u:number,v:number):V=>[w+.718,2.75+v,s*(.56+u)];
    g.quad(stitch(-.092,-.11),stitch(.092,-.11),stitch(.21,.036),stitch(-.21,.036),cream);
    for(const j of [-1,0,1])g.tri(stitch(j*.08,.08),stitch(j*.08+.038,.08),stitch(j*.08+.06,.194),cream);
    g.kind=1;g.weight=0;
    g.box(w+.07,2.09,2.34*s,.11,1.43,1.72,cedar);
    const glass=(i:number,y:number):V=>[w+.135,y,2.34*s+i];
    g.quad(glass(-.79,1.45),glass(.79,1.45),glass(.79,2.75),glass(-.79,2.75),0xffb043,0xffea92);
    g.kind=4;g.weight=1;
    for(let j=-2;j<=2;j++)g.box(w+.2,2.09,2.34*s+j*.28,.1,1.37,.05,wood);
    g.weight=0;
    for(const y of [1.59,2.22,2.58])g.box(w+.2,y,2.34*s,.1,.061,1.72,wood);
    for(let i=0;i<4;i++)g.box(w+.06,.523+.202*i,2.34*s,.11,.193,2.12,shade(wood,.89+.049*i));
    g.box(w+.23,1.335,2.34*s,.51,.15,1.97,cedar);
    g.box(w+.23,1.395,2.34*s,.54,.056,2.03,plank);
    g.kind=1;
    lantern(g,w+.85,2.84,1.66*s,.84,0xff7046,true);
  }
  // A crock of scallions, a squat teapot and strings of drying chillies.
  g.lathe(w+.29,1.42,-2.56,[[0,.14,cedar],[.19,.185,0xb64d3d],[.26,.172,plank],[.26,0,cedar]],10);
  for(let j=0;j<12;j++){
    const t=tau*j/12,h=.26+.21*Math.sin(j*12.1);
    const v=(k:number,a:number,y:number):V=>[w+.29+k*Math.cos(a),1.66+y,-2.56+k*Math.sin(a)];
    g.quad(v(.077,t-.35,0),v(.077,t+.35,0),v(.21,t+.27,h),v(.21,t-.27,h),0x27585a,0x75ac56);
    g.tri(v(.21,t+.27,h),v(.21,t-.27,h),v(.38,t,h-.15),0x75ac56,0xb7cf6e);
  }
  g.lathe(w+.31,1.42,-2.02,[[0,.11,ink],[.13,.192,porcelain],[.25,.125,0x9bcbdc],[.27,.155,cream],[.3,0,porcelain]],12);
  g.oval(w+.31,1.75,-2.02,.055,.046,.055,wood);
  g.beam([w+.32,1.53,-1.91],[w+.32,1.72,-1.72],.088,porcelain,.043);
  for(const u of [-2.98,-2.73]){
    g.beam([w+.45,3.54,u],[w+.45,2.38,u],.013,wood,.01,4);
    for(let j=0;j<6;j++){
      const z=u+Math.sin(j*3.7)*.076,y=2.91-j*.102;
      g.lathe(w+.49,y,z,[[-.19,.011,0x863447],[-.065,.062,0xd83e27],[.022,.047,0xf47735],[.038,.03,0x577543]],6);
    }
  }
  g.box(w+.66,3.39,0,.97,.13,3.91,cedar);
  g.kind=4;
  g.box(w+.89,-.06,0,.97,.17,3.13,cedar);
  for(let i=0;i<7;i++)g.box(w+.92,.045,-1.39+.46*i,1.1,.16,.42,i%2?plank:0xc28655);
  g.kind=1;
  bowl(g,w+.95,.15,1.17,.32);
  for(const i of [0,1,2]){
    const z=1.83+i*.56;
    g.lathe(w+.65,0,z,[[0,.18,cedar],[.19,.274,wood],[.51,.284,0xb76239],[.66,.184,wood],[.72,.21,plank],[.73,0,0x503141]],10);
    g.lathe(w+.65,.72,z,[[0,.24,0xe0ae7c],[.07,.21,0xffda97],[.071,0,cream]],10);
  }
}

function cooking(g:Ink,map:TrailMap){
  g.lathe(0,0,0,[[-.65,1.21,cedar],[.84,1.23,0x6d3941],[1.14,1.08,0x8b4747],[1.21,0,ink]],18);
  for(let j=0;j<4;j++)for(let i=0;i<18;i++){
    const a=tau*(i+(j%2)*.5)/18;
    if(Math.cos(a)<-.68)continue;
    g.box(Math.sin(a)*1.22,.12+.261*j,Math.cos(a)*1.22,.417,.244,.218,
      shade(0xc97049,.79+.21*Math.abs(Math.sin(i+5*j))),-a);
  }
  for(let i=0;i<16;i++){
    const a=tau*i/16;
    g.box(Math.sin(a)*1.165,1.146,Math.cos(a)*1.165,.45,.189,.423,i%2?0x70505d:0x935c53,-a);
  }
  g.box(0,.51,-1.245,1.87,1.02,.071,0x442439);
  for(const x of [-.87,.87])for(let i=0;i<3;i++)g.box(x,.176+i*.33,-1.22,.24,.31,.27,0xd57849);
  for(let i=-3;i<=3;i++){
    const x=i*.21;
    g.kind=9;
    const a=g.vertex([x-.215,.1,-1.31],0xe63121),b=g.vertex([x+.215,.1,-1.31],0xe63121);
    const h=.78+.21*Math.cos(i*2.54);
    const k=g.vertex([x+.113,h,-1.33],0xffbd26,9,1);
    g.indices.push(a,b,k);
    g.tri([x-.153,.19,-1.35],[x+.153,.19,-1.35],[x,h*.83,-1.36],0xff7113,0xfff493);
    g.kind=1;
  }
  g.lathe(0,1.19,0,[[0,.51,ink],[.077,.66,0xff6931],[.174,.75,fire],[.18,0,0xffdc6e]],20);
  g.lathe(0,1.27,0,[[0,.48,ink],[.118,.73,0x8a4342],[.373,.927,0x2c4560],[.63,1,0x47667c],
    [.67,1.02,0x26384d],[.72,1.01,0x253554],[.77,1.054,0x975344],[.814,1.031,0xffcc79],[.814,.92,cream],[.762,.88,fire],[.762,0,0xff9a36]],24);
  for(const s of [-1,1]){
    g.ring(s*1.07,1.859,0,.27,.082,ink,16,true);
    g.ring(s*1.07,1.859,-.013,.236,.018,0xb97548,16,true);
    g.oval(s*.988,1.86,-.064,.092,.084,.11,plank);
  }
  g.beam([.04,2.09,0],[.78,3.3,-.16],.065,plank,.09);
  g.beam([.65,3.09,-.13],[.8,3.336,-.165],.101,cedar,.103);
  g.beam([.626,3.049,-.13],[.656,3.1,-.14],.105,fire,.105);
  g.oval(.05,2.12,0,.32,.12,.25,0xe3bb81);
  g.kind=4;
  for(let i=0;i<3;i++)g.box(-.16,.53,-1.69-i*.25,1.99,.15,.244,shade(plank,.92+i*.042));
  g.box(-.16,.399,-1.94,1.7,.105,.58,cedar);
  for(const dx of [-.85,.46]){
    // On the way home one end of the bench straddles the river bank.
    const bottom=Math.min(...[-2.22,-1.66].map(dz=>map.floor(g.ox+dx,g.oz+dz)))-g.oy-.08;
    g.box(dx,(bottom+.5)*.5,-1.94,.15,.5-bottom,.55,wood);
  }
  g.kind=1;
  g.box(.296,.605,-1.94,.64,.021,.756,0x397881);
  g.box(.296,.438,-2.329,.64,.34,.028,0x28677b);
  for(const h of [.304,.345])g.box(.296,h,-2.348,.641,.022,.012,cream);
  for(const [x,s] of [[-.382,.46],[.3,.35]]){
    g.oval(x,.614,-1.958,.61*s,.007,.48*s,0x754740);
    bowl(g,x,.628,-1.94,s);
    for(const k of [0,1,2])g.oval(x+(k-1)*.064,.645+.4*s,-1.962+Math.sin(k*5)*.048,.043,.023,.046,k?0x88ad48:cream,5);
  }
  for(const dz of [-.05,.05])g.beam([-.995,.638,-1.62+dz],[-.722,.638,-2.198+dz],.018,cedar,.012,4);
}

function windmill(g:Ink,c:number){
  g.lathe(0,0,0,[[-2,3.1,0x866874],[1.2,2.94,0x967271],[1.4,3.04,wood],[1.64,2.88,0xf1c995],[8,1.91,0xffd9a5],[8.1,2.45,cedar],[11,0,c]],12);
  for(let i=0;i<8;i++){
    const a=tau*i/8;g.box(2.47*Math.cos(a),4.64,2.47*Math.sin(a),.16,1.61,.7,fire,a);
  }
  g.kind=4;g.weight=1;
  g.box(0,1.48,-2.92,1.94,3.21,.24,cedar);
  for(let i=-2;i<=2;i++)g.box(i*.32,1.45,-3.04,.299,2.91,.08,shade(wood,.9+.07*Math.sin(i*4)));
  g.weight=0;
  for(const y of [.25,2.7])g.box(0,y,-3.09,1.72,.18,.12,plank);
  g.kind=1;
  g.ring(.48,1.43,-3.17,.138,.057,fire,10,true);
  g.beam([0,6.55,-1.78],[0,6.55,-3.66],.34,cedar,.32);
  g.oval(0,6.55,-3.74,.5,.5,.27,fire);
  const wings=g.coords.length/3;
  for(let i=0;i<4;i++){
    const a=tau*i/4+.27;
    const p=(d:number,k=0):V=>[d*Math.cos(a)-k*Math.sin(a),6.55+d*Math.sin(a)+k*Math.cos(a),-3.55];
    g.beam(p(.13),p(5.56),.14,wood,.08);
    g.quad(p(1.5),p(5.26),p(5.26,.94),p(1.5,.58),0xffbe71,cream);
    for(let k=2;k<=5;k++)g.beam(p(k),p(k,.33+k*.123),.026,wood,.024,4);
  }
  // A strip can include several mills. Keep the hub per vertex so the sails
  // can turn independently in the static batch without moving the tower.
  for(let j=wings;j<g.coords.length/3;j++){
    g.uv[2*j]=16;g.uv[2*j+1]=g.ox;g.colours[4*j+3]=g.oy+6.55*g.s;
  }
}
function well(g:Ink){
  for(let j=0;j<3;j++)for(let i=0;i<16;i++){
    const a=tau*(i+j*.5)/16;
    g.box(1.34*Math.sin(a),.21+j*.39,1.34*Math.cos(a),.5,.37,j===2?.56:.39,
      [0xb5b0a1,0x85939c,0xc2b999,0xa3abb0][(i+3*j)%4],-a);
  }
  g.lathe(0,.58,0,[[0,0,0x143663],[0,1.29,0x2786ae]],20);
  for(const v of [-1,1])g.box(1.34*v,2.1,.06,.25,3.91,.24,wood);
  g.beam([-1.9,2.7,0],[1.92,2.7,0],.19,wood);
  for(let i=-2;i<=2;i++)g.beam([i*.138,2.7,0],[i*.138+.115,2.7,0],.264,plank);
  g.beam([0,.6,-.28],[0,2.73,-.28],.06,plank);
  roof(g,1.94,1.21,3.92,1.07,tile);
  lantern(g,1.54,3.23,-.63,.71);
  // A small translucent-coloured palm reaches above the sill. Its thumb
  // faces away from that of the hand on the marker.
  g.oval(-.56,1.38,-1.26,.24,.23,.105,0x69f3f4);
  for(let j=0;j<4;j++)g.oval(-.76+j*.13,1.63-.05*Math.abs(j-1.5),-1.26,.056,.13,.056,0xaaffef);
  g.oval(-.29,1.45,-1.26,.084,.1,.07,0x8df9ff);
}
function train(g:Ink,c:number){
  g.box(0,2.22,0,8.9,3.47,3.58,c);g.box(0,4,0,9.26,.39,3.76,ink);
  g.box(0,1.33,0,8.95,.26,3.64,fire);
  for(let j=-3;j<=3;j++){
    const x=j*1.21;g.box(x,2.65,-1.82,1.08,1.59,.09,wood);
    g.box(x,2.65,-1.88,1,1.42,.07,j===0?0x367590:0xffc478);
    g.box(x,2.96,-1.93,1,.06,.05,c);
  }
  for(const x of [-3.5,-2.3,2.3,3.5]){
    g.ring(x,.64,-1.54,.62,.56,ink,12,true);
    g.ring(x,.64,-1.57,.37,.052,0x876553,12,true);
    g.ring(x,.64,-1.58,.14,.14,plank,8,true);
  }
  for(const s of [-1,1]){
    g.box(s*3.91,.91,-1.83,.89,.26,.13,ink);
    g.box(s*3.91,.92,-1.92,.67,.11,.08,0xff8361);
    g.box(s*3.36,4.27,0,1.13,.23,2.32,0x415066);
    for(const y of [3.54,1.76])g.box(s*2.48,y,-1.91,3.54,.092,.117,shade(c,1.26));
    for(const x of [1.21,2.42,3.63]){
      g.box(x*s,2.17,-1.926,.58,.45,.04,0xab604b);
      g.box(x*s,2.37,-1.951,.6,.094,.03,cream);
    }
    g.box(s*.61,2.06,-1.95,.08,2.98,.134,plank);
    g.box(s*.114,1.85,-1.97,.051,.36,.066,fire);
  }
  g.box(0,.64,-1.952,1.43,.112,.25,0x6d728a);
  g.box(0,2.04,-1.968,.037,2.66,.064,wood);
  g.beam([-1.31,4.26,0],[.1,5.34,0],.061,ink);
  g.beam([1.31,4.26,0],[.1,5.34,0],.061,ink);
  g.box(0,5.34,0,1.43,.084,.18,plank);
}

function district(g:Ink,theme:Theme){
  const {land}=theme,wall=tint(theme.stone),glow=tint(theme.gold),navy=tint(theme.ink);
  const cold=land==='snow',urban=land==='metro'||land==='deep';
  if(urban||land==='keep'||land==='port'){
    const floors=3+Math.floor(3*Math.abs(Math.sin(g.ox+g.oz)));
    const h=floors*2.55;
    g.box(0,h/2-1.2,0,5.3,h+2.4,4.25,mix(navy,wall,.44));
    for(let j=0;j<floors;j++){
      const y=1.18+j*2.55;
      g.box(0,y+1.22,0,5.46,.24,4.49,navy);
      for(let k=-1;k<=1;k++){
        const lit=(j*5+k+floors)%3!==0;
        g.box(1.57*k,y,-2.154,urban?1.18:.57,1.49,.09,lit?glow:navy);
        if(urban)g.box(1.57*k,y+.37,-2.21,1.23,.09,.06,navy);
      }
      for(const k of [-1,1])g.box(2.67*k,y,0,.135,1.28,1.74,j%3?glow:wall);
    }
    if(urban){
      g.box(0,h+.21,0,5.6,.46,4.58,navy);g.box(0,h+.62,0,3.57,.47,2.15,wall);
      g.beam([.76,h+.42,0],[.76,h+3.8,0],.094,wall,.035);
      g.oval(.76,h+3.85,0,.15,.18,.15,glow,6);return;
    }
    if(land==='keep'){
      for(let k=-2;k<=2;k++)for(const side of [-1,1])g.box(k*1.16,h+.58,side*1.97,.65,1.32,.61,wall);
      g.box(.51,h-2.42,-2.34,1.93,5.21,.12,0xa14b75);
      g.ring(.51,h-2.34,-2.44,.67,.14,glow,12,true);
    }else{
      g.lathe(0,h,0,[[0,3.12,navy],[1.67,2.62,0x598ea2],[2.97,1.14,0x89d6db],[3.21,0,glow]],10);
      g.ring(0,h+3.12,0,2.28,.13,glow,20,true);
      g.oval(0,h+3.12,-.2,.63,.63,.63,glow);
    }
  }else if(land==='hollow'){
    g.lathe(0,0,0,[[-3,3.81,navy],[1.82,3.92,wall],[7.81,3.2,wall],[11,1.92,navy],[15,2.44,navy]],8,.93,.14);
    for(let i=0;i<4;i++)lantern(g,-1.52+1.01*i,4.6+i%2,-3.44,.7);
    g.ring(0,1.52,-3.52,1.47,1.46,navy,16,true);
  }else{
    cottage(g,false,cold?0xddeffd:mix(navy,tint(theme.petal),.42));
    if(land==='post')for(let i=0;i<3;i++){
      const x=-.88+i*.88;
      g.box(x,4.23,-2.32,.68,.5,.1,0xffd59a);
      for(const s of [-1,1])g.beam([x+.32*s,4.44,-2.39],[x,4.19,-2.39],.033,wood,.02,4);
    }
    if(land==='rain'||land==='loft'){
      for(let j=-4;j<=4;j++){
        const x=.62*j;
        g.quad([x-.31,2.96,-3.57],[x+.31,2.96,-3.57],[x+.31,3.51,-2.27],[x-.31,3.51,-2.27],j%2?cream:tint(theme.petal));
      }
    }
  }
}

function marker(g:Ink,p:Prop,theme:Theme){
  const a=tint(theme.accent),b=tint(theme.petal),dark=tint(theme.ink);
  switch(p.kind){
    case 'kitchen':cottage(g,true,tile);return;
    case 'house':district(g,theme);return;
    case 'well':well(g);return;
    case 'mill':windmill(g,tile);return;
    case 'wagon':train(g,mix(dark,a,.21));return;
    case 'mail':
      g.box(0,1.64,0,2.36,3.4,1.69,0xb74b42);roof(g,1.51,1.09,3.3,.84,dark);
      g.box(0,2.55,-.9,1.98,.37,.2,ink);g.box(0,2.82,-1.05,2.14,.11,.45,fire);
      g.box(0,1.44,-.9,1.51,.9,.11,cream);
      for(const v of [-1,1])g.beam([.72*v,1.84,-1],[0,1.35,-1],.036,0xaa553e);
      return;
    case 'gate':
      for(const v of [-1,1]){g.box(v*1.36,2,0,.49,4.44,.5,wood);lantern(g,v*1.36,3.3,-.58,.86);}
      g.box(0,3.98,0,4.49,.51,.72,cedar);roof(g,2.44,.88,4.23,.77,dark);
      return;
    case 'spool':
      g.lathe(0,0,0,[[-.62,1.72,wood],[.38,1.71,plank],[.46,1.34,b],[3.25,1.34,b],[3.4,1.76,plank],[3.75,1.78,wood],[3.75,0,plank]],14);
      for(let j=1;j<=8;j++)g.ring(0,.45+.33*j,0,1.45,.21,shade(b,.72),16);
      g.beam([-.83,1.83,-1.33],[1.19,5.35,-1.33],.02,cream,.094);return;
    case 'table':
      g.kind=4;
      for(let j=-2;j<=2;j++)g.box(0,1,.36*j,3.92,.24,.351,shade(plank,1+.035*j));
      for(const v of [-1,1]){
        g.box(v*1.52,.26,0,.33,1.53,1.42,wood);
        g.box(0,.8,v*.7,3.38,.13,.19,cedar);
      }
      g.kind=1;
      for(const v of [-1,1]){
        bowl(g,v*.85,1.13,0,.78);
        for(const dz of [-.04,.04])g.beam([v*1.39,1.16,-.64+dz],[v*.59,1.16,-.71+dz],.019,wood,.011,4);
        g.box(v*1.56,1.13,0,.47,.026,1.793,0x32707a);
        g.box(v*1.56,.91,-.91,.47,.47,.036,tile);
        g.box(v*1.56,.743,-.93,.466,.044,.02,cream);
      }
      bowl(g,0,.07,-.78,.41);return;
    case 'clock':
      g.box(0,3.36,0,2.68,7.15,2.18,wood);roof(g,1.99,1.51,6.69,1.79,b);
      g.ring(0,4.64,-1.27,1.95,1.95,cream,30,true);g.ring(0,4.64,-1.29,1.96,.22,fire,30,true);
      for(let i=0;i<12;i++){
        const t=tau*i/12;
        g.box(Math.sin(t)*1.52,4.64+Math.cos(t)*1.52,-1.32,.12,.18,.07,wood);
      }
      for(const t of [17/60,4.27/12])g.beam([0,4.64,-1.43],[Math.sin(tau*t)*(t>.3?.89:1.36),4.64+Math.cos(tau*t)*(t>.3?.89:1.36),-1.43],.079,dark);
      return;
    case 'mast':
      g.beam([0,-1,0],[0,6.46,0],.24,wood,.14);
      for(let i=0;i<7;i++){
        const t=tau*i/7,v=tau*(i+1)/7;
        g.tri([1.95*Math.sin(t),5.24,1.95*Math.cos(t)],[1.95*Math.sin(v),5.24,1.95*Math.cos(v)],[0,6.5,0],i%2?b:a,cream);
        lantern(g,1.74*Math.sin(t),4.63,1.74*Math.cos(t),.67);
      }return;
    case 'flower':
      g.beam([0,-1,0],[0,3.44,0],.21,0x427455,.12);
      for(let i=0;i<7;i++)g.oval(Math.cos(tau*i/7)*.95,3.52+Math.sin(tau*i/7)*.95,0,.69,.68,.31,b,7);
      g.oval(0,3.52,-.22,.64,.64,.41,fire);return;
    case 'shell':
      g.oval(0,1.48,0,1.89,2.22,1.78,cream,10);
      g.ring(0,1.83,-1.8,.88,.88,fire,16,true);g.ring(0,1.83,-1.82,.91,.12,wood,16,true);
      g.box(0,1.83,-1.84,.09,1.52,.11,wood);g.box(0,1.83,-1.85,1.57,.09,.09,wood);
      return;
    case 'ice':
      for(const v of [-1,0,1])g.lathe(v,0,0,[[-.98,.78,dark],[2.6+v,.72,a],[4.26+v,.07,cream]],5);
      return;
  }
}

export function decor(g:Ink,p:Prop,map:TrailMap,theme:Theme,random:()=>number,low=false){
  const {x,z,kind,size}=p;
  g.place(x,map.floor(x,z),z,size);
  const grass=tint(theme.grass),stone=tint(theme.stone),snow=theme.land==='snow';
  if(kind==='stove'){
    cooking(g,map);
  }else if(kind==='oak'){
    const c=random()<.21||theme.land==='garden'?tint(theme.petal):mix(grass,0x15574e,.43);
    g.beam([0,-1,0],[.14,4.82,.17],.39,cedar,.26);
    for(const v of [-1,1]){
      g.beam([0,1.71,.04],[1.66*v,3.97,.37*v],.24,wood,.105,5);
      g.beam([.94*v,3.05,.2*v],[1.23*v,3.86,-.83*v],.13,wood,.052,4);
      g.beam([0,.67,0],[.76*v,-.14,.52],.22,cedar,.15,4);
    }
    g.kind=14;
    for(let i=0;i<6;i++){
      const a=tau*i/5,x=i===5?0:Math.cos(a)*1.54,z=i===5?0:Math.sin(a)*1.32;
      const y=i===5?5.93:4.38+random()*.67;
      const crown=shade(c,.89+random()*.26);
      g.oval(x,y,z,1.86,1.35,1.62,crown,low?5:6,.12);
      for(let j=0;j<(low?6:12);j++){
        const v=a+Math.sin(j*8.4)*1.57,X=Math.cos(v),Z=Math.sin(v);
        const dy=-.84+.37*Math.cos(j*2.4+x);
        const leaf=shade(crown,.83+Math.abs(Math.sin(x+j))*.27);
        g.spray([x+1.23*X,y+dy*.35,z+1.13*Z],[x+2.12*X,y+dy-.24,z+1.94*Z],.55,v+1.57,shade(leaf,.73),shade(leaf,1.18),true);
      }
    }
    g.kind=1;g.weight=0;
  }else if(kind==='fir'){
    g.beam([0,-.56,0],[0,4.6,0],.37,cedar,.18,5);
    for(let i=0;i<4;i++){
      const y=1+i*1.15,w=1.87-i*.23,c=mix(grass,0x154d5c,.65);
      g.lathe(0,y,0,[[0,w,shade(c,.64)],[.4,w*.89,snow?0xc4e6fd:c],[3.21,0,snow?0xfffcfc:shade(c,1.18)]],8,1,.1);
      for(let j=0;j<9;j++){
        const a=tau*j/9+i*2.37;
        const p=(v:number,k:number,h:number):V=>[Math.cos(v)*k*w,y+h,Math.sin(v)*k*w];
        g.spray(p(a,.67,.73),p(a,1.21,-.33),w*.374,a+1.57,snow?0xb7d5ed:shade(c,.66),snow?0xf8fcff:shade(c,1.11),true);
      }
    }
  }else if(kind==='rock'||kind==='spire'){
    const h=kind==='spire'?6.75:1.49,w=kind==='spire'?2.23:1.55;
    g.kind=15;
    g.lathe(0,0,0,[[-1.51,w,shade(stone,.51)],[.52*h,w,shade(stone,.83)],[.86*h,w*.76,stone],[h,w*.56,snow?cream:grass],[h+.16,0,snow?0xffffff:shade(grass,1.12)]],7,.88,.19);
    g.kind=1;
    // Tuck mineral chips and a fringe of moss into the face of the rock.
    // Keep even the largest chip on the existing prop's footprint.
    for(let i=0;i<(low?3:6);i++){
      const a=i*2.415+x-z,dx=Math.sin(a),dz=Math.cos(a);
      const c=shade(stone,.76+.161*Math.sin(a*7)),r=i%2?.19:.25;
      g.lathe(dx*w*.73,0,dz*w*.73,[[-.78,r,c],[.29+i*.037,r*1.23,shade(c,1.08)],[.48+i*.038,0,snow?cream:grass]],4);
      g.spray([dx*w*.58,h-.09,dz*w*.52],[dx*w*.92,h-.64,dz*w*.8],.39,-a,shade(grass,.91),snow?cream:shade(grass,1.23),true);
    }
    if(kind==='spire')summit(g,h,theme);
  }else marker(g,p,theme);
  g.place();
}
export function festivalWire(g:Ink,map:TrailMap,x:number,z:number,theme:Theme){
  const q=(t:number):V=>[x+t*6,map.floor(x,z)+4.98+t*t*.86,z+.29*t];
  for(let i=0;i<12;i++){
    const t=i/6-1,a=q(t),b=q(t+1/6);
    g.beam(a,b,.021,wood,.021,4);
    const [u,v,w]=a;
    const c=i%2?tint(theme.petal):tint(theme.accent);
    if(theme.land==='post'&&i%2===0){
      g.box(u+.5,v-.31,w,.91,.57,.045,i%4?cream:0xff9b5d);
      g.tri([u+.04,v-.036,w-.03],[u+.96,v-.036,w-.03],[u+.5,v-.39,w-.03],cream,plank);
      g.oval(u+.5,v-.37,w-.05,.066,.066,.025,0xc54735,5);
    }else if(theme.land==='loft'){
      g.kind=2;g.weight=.071;
      const length=i%3===1?.63:1.06;
      const fold=(k:number,h:number):V=>[u+.1+.82*k,v-h,w+h*.27+Math.sin(k*7)*.069];
      for(let j=0;j<4;j++){
        const l=j*.25,r=l+.25;
        g.quad(fold(l,0),fold(r,0),fold(r,length),fold(l,length),shade(c,j%2?.85:.95),c);
        g.quad(fold(l,length),fold(r,length),fold(r,length+.066),fold(l,length+.066),cream);
      }
      g.kind=1;g.weight=0;
    }else if(theme.land==='rain'&&i%3===0){
      g.beam(a,[u,v-.94,w],.029,wood);
      g.lathe(u,v-.76,w,[[.19,.16,c],[.29,.45,cream],[.5,.27,c],[.55,0,c]],8);
      g.oval(u,v-.91,w,.071,.13,.071,fire,6);
    }else if(i%3===0)lantern(g,u,v-.73,w,.82,c);
    else g.tri(a,b,[(u+b[0])/2,v-.55,w],i%2?c:tile,cream);
  }
  for(const t of [-1,1])g.beam([x+t*6,map.floor(x+t*6,z)-.28,z],q(t),.1,wood,.075,5);
}
