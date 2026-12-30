import {tau} from '../base.ts';
import {arc,cream,deep,gold,Ink,lagoon,mix,red,shade,star,type V} from './paint.ts';

const brass=0xdc843f,rose=0xe94952,ink=0x3b2844,pearl=0xfff7da;
const {sin,cos}=Math;
function envelope(b:Ink,x:number,y:number,z:number,w:number,c:number){
  const h=.62*w;
  b.box(x,y,z,w,h,.08,c);
  b.tri([x-w*.5,y+h*.5,z-.048],[x,y-h*.17,z-.055],[x+w*.5,y+h*.5,z-.048],shade(c,.82),cream);
  b.oval(x,y-h*.13,z-.07,w*.113,w*.112,.055,rose);
  star(b,x,y-h*.13,z-.136,w*.072,gold);
}
function paw(b:Ink,x:number,y:number,z:number,size:number,c:number){
  b.oval(x,y-size*.18,z,size*.51,size*.39,.064,c);
  for(let i=-1;i<=1;i++){
    b.oval(x+i*size*.49,y+size*(.46-.22*i*i),z,size*.185,size*.219,.072,c);
  }
}
function lock(b:Ink,x:number,y:number,z:number,r:number){
  b.oval(x,y,z,r,r,r*.39,brass,12);
  b.oval(x,y,z-r*.24,r*.79,r*.79,r*.37,deep,12);
  b.ring(x,y,z-.61*r,r*.82,r*.17,gold,20,true);
  star(b,x,y,z-.67*r,r*.52,cream);
}
function mailbag(b:Ink){
  b.lathe(0,0,0,[[-.9,0,ink],[-.83,.76,0xad2b48],[-.65,.96,0xd73049],[.38,.96,0xed4751],[.66,.7,rose],[.75,0,0xad2b48]],14,.7);
  arc(b,u=>[.46*cos(Math.PI*u),.58+.55*sin(Math.PI*u),.18],.105,brass);
  b.lathe(0,.36,0,[[-.29,1,0x8f303f],[-.22,1,gold],[.04,.98,0xeb4040],[.34,.72,0xff7959]],14,.72);
  for(const s of [-1,1]){
    b.box(.52*s,-.26,-.54,.13,1.14,.14,0x8f303f);
    b.box(.52*s,.07,-.64,.23,.21,.105,gold);
    b.box(.52*s,.07,-.7,.11,.102,.048,brass);
  }
  envelope(b,0,-.23,-.68,.81,cream);
  lock(b,0,.34,-.71,.16);
}
function paperBoat(b:Ink){
  for(const i of [-1,1]){
    const z=i*.57;
    const a:V=[-1.52,.15,0],p:V=[0,-.55,z],q:V=[1.52,.15,0];
    b.tri(a,p,[0,.05,z],cream,0xfffce6);
    b.tri([0,.05,z],p,q,0xf5c291,cream);
    b.tri(a,[0,.47,.07],p,0xf6d98e,cream);
    b.tri(q,p,[0,.47,.07],0xfaf7de,0xf7c797);
    b.beam(a,p,.041,brass);b.beam(p,q,.041,brass);
  }
  b.beam([0,0,0],[0,1.18,0],.046,deep);
  b.tri([0,1.14,0],[0,.42,0],[.78,.69,0],rose,0xfda03b);
  b.oval(0,1.15,0,.105,.105,.105,gold);
  b.box(0,-.04,-.49,.4,.34,.18,rose);
  b.box(0,-.04,-.59,.095,.34,.026,cream);
}
function snail(b:Ink){
  b.oval(-.11,-.47,0,1.29,.35,.53,0xdaaf57,14);
  b.oval(.79,-.04,-.08,.49,.57,.42,0xfed992,12);
  b.oval(-.32,.21,0,.83,.83,.62,0xc97659,16);
  arc(b,u=>{
    const a=u*tau*2,r=.074+.67*u;
    return [-.32+r*cos(a),.21+r*sin(a),-.63+.46*r*r];
  },.069,cream,50);
  for(const i of [-1,1]){
    const x=.84+.23*i;
    b.beam([.84+.15*i,.22,-.11],[x,.69,-.09],.053,0xfac676);
    b.oval(x,.72,-.12,.128,.133,.13,cream);
    b.oval(x+.026,.73,-.239,.059,.075,.032,ink);
    b.oval(.83+i*.19,-.06,-.48,.086,.054,.02,0xf87973);
  }
  b.beam([-.4,.83,.04],[.64,1.24,.09],.064,0xc1f9ff,.012);
  b.ring(-.26,.91,-.03,.21,.049,pearl,18,true);
}
function jar(b:Ink){
  const c=0xa0b5ee;
  b.lathe(0,0,0,[[-.92,0,deep],[-.84,.72,0x514787],[-.66,.84,0x8376bd],[.21,.85,c],[.56,.64,0xe3ffff],[.68,.67,c]],16);
  for(let i=0;i<9;i++){
    const a=i*tau/9;
    b.oval(.78*sin(a),-.33+.19*sin(3*a),.78*cos(a),.22,.21,.2,[0xffc146,0xff7b82,0xf4f7e4][i%3]);
  }
  b.lathe(0,.73,0,[[-.13,.77,brass],[-.04,.81,gold],[.12,.76,brass],[.15,0,gold]],16);
  b.oval(0,.96,0,.26,.16,.26,gold);
  b.lathe(0,.18,0,[[-.12,.876,cream],[.14,.835,pearl]],16);
  b.oval(0,.15,-.856,.294,.32,.091,0x833891,12);
  star(b,0,.15,-.95,.17,gold);
}
function sewing(b:Ink){
  b.lathe(0,0,0,[[-.88,.85,brass],[-.77,.91,gold],[-.64,.79,brass],[.57,.63,0xebaa65],[.69,.56,gold],[.74,0,cream]],16);
  for(let i=0;i<10;i++)for(let j=0;j<3;j++){
    const a=(i+j*.5)*tau/10,r=.78-.046*j;
    b.oval(sin(a)*r,-.41+j*.32,cos(a)*r,.079,.104,.079,0x8d4f46,6);
  }
  b.beam([-.13,-.9,-.94],[1.04,1.03,-.93],.018,pearl,.066);
  b.ring(1.096,1.12,-.91,.16,.046,pearl,16,true);
  arc(b,u=>[1.12-u*1.64,1.05+.36*sin(u*6.28),-.91+u*.7],.03,rose);
}
function whistle(b:Ink){
  b.oval(-.31,.05,0,.82,.79,.56,0xffa636,14);
  b.box(.72,.16,0,1.19,.47,.67,gold);
  b.box(1.18,.15,0,.28,.56,.79,0x805156);
  b.box(.58,.412,0,.34,.055,.43,deep);
  b.ring(-1.06,.46,0,.34,.08,cream,26,true);
  lock(b,-.31,.06,-.45,.59);
  paw(b,-.31,.06,-.9,.4,lagoon);
}
function packageBox(b:Ink,blue=false){
  const c=blue?0x305592:0xda8554;
  b.box(0,0,0,1.96,1.52,1.21,c);
  b.box(0,.61,0,2.02,.32,1.28,shade(c,1.13));
  for(const s of [-1,1]){
    b.box(s*.69,0,0,.17,1.61,1.33,blue?gold:0x67384b);
    b.box(s*.69,.06,-.67,.25,.25,.073,cream);
    b.box(s*.69,.06,-.712,.12,.14,.064,brass);
  }
  if(blue){
    paw(b,0,.02,-.67,.76,0x65edff);
    arc(b,u=>[.445*cos(u*Math.PI),.78+.35*sin(u*Math.PI),0],.076,brass);
  }else envelope(b,0,-.1,-.684,1.04,cream);
}
function cat(b:Ink){
  const c=0xffda9e;
  b.oval(0,-.33,0,.65,.66,.61,0xe19b71,14);
  b.oval(0,.29,-.03,.91,.766,.71,c,16);
  for(const s of [-1,1]){
    b.tri([s*.19,.75,0],[s*.83,1.3,0],[s*.88,.44,0],c,0xf39565);
    b.tri([s*.44,.7,-.07],[s*.77,1.115,-.04],[s*.78,.62,-.18],0xfe897b);
    b.oval(.32*s,.36,-.697,.091,.114,.052,deep);
    b.oval(.31*s,.393,-.747,.03,.036,.026,pearl);
    b.oval(.56*s,.12,-.62,.116,.062,.045,0xff9290);
    b.oval(.59*s,-.48,-.32,.33,.37,.42,cream);
    paw(b,.59*s,-.48,-.72,.299,rose);
    for(const k of [-1,1])b.beam([.46*s,.09+k*.06,-.624],[.96*s,.11+k*.13,-.65],.018,ink);
  }
  b.oval(0,.16,-.755,.093,.068,.056,rose);
  b.lathe(0,-.22,0,[[-.099,.708,0xdb4b53],[.081,.72,rose]],14,.94);
  lock(b,0,-.29,-.69,.157);
}
function feather(b:Ink){
  for(let i=0;i<3;i++){
    const x=(i-1)*.72;
    b.oval(x,-.44,0,.55,.52,.56,0x539387,12);
    b.beam([x,-.49,-.38],[x,-.78,-.88],.23,cream,.016);
  }
  const axis=(u:number):V=>[-.3+.76*u*u,-.41+1.86*u,-.33];
  arc(b,axis,.043,pearl);
  for(let i=0;i<10;i++)for(const d of [-1,1]){
    const t=i/12,u=.54*sin(t*2.96+.32);
    const [x,y,z]=axis(t+.09);
    b.tri(axis(t),[x+d*u,y+.24,z+.092],axis(t+.124),d<0?0xe17452:0xffb969,cream);
  }
}
function threshold(b:Ink){
  // One handle with three tongues. The full-size doors open on its pull.
  const colors=[0xfe955d,0xff9ec9,0x64edff];
  b.lathe(0,-.71,0,[[-.24,0,deep],[-.13,.92,deep],[0,1.04,brass],[.08,1.02,gold],[.17,0,deep]],16,.64);
  for(let i=0;i<3;i++){
    const x=(i-1)*.66;
    b.box(x,-.27,0,.39,.98,.31,colors[i]);
    b.box(x,.07,-.03,.49,.17,.41,brass);
    lock(b,x,-.32,-.21,.176);
  }
  b.box(0,.19,0,2.47,.24,.48,gold);
  b.box(0,.235,-.29,2.19,.137,.129,0xbc3f45);
  arc(b,u=>[.56*cos(tau*u),.63+.56*sin(tau*u),0],.112,gold,28);
  star(b,0,.67,-.07,.32,cream);
}

export function keepsake(b:Ink,id:number){
  switch(id){
    case 2:mailbag(b);break;
    case 6:paperBoat(b);break;
    case 10:snail(b);break;
    case 14:jar(b);break;
    case 18:sewing(b);break;
    case 22:whistle(b);break;
    case 25:packageBox(b);break;
    case 26:
      b.box(.04,.17,0,1.68,1.88,.13,0xe68742);
      for(let j=0;j<4;j++)b.box(.04,.44+j*.174,-.09,j===1?1.35:1.12,.053,.048,j===1?0xffda65:ink);
      envelope(b,0,-.27,-.22,2.27,0xffcb80);
      break;
    case 30:cat(b);break;
    case 34:feather(b);break;
    case 42:packageBox(b,true);break;
    case 46:threshold(b);break;
  }
}

// Ridge shaping and thread slots make the shuttle follow the actual turn.
export function shuttle(b:Ink,c:number){
  const V=(x:number,y:number,z:number):V=>[x,y,z];
  for(const side of [-1,1]){
    const outer:V[]=[],inner:V[]=[];
    for(let i=0;i<=14;i++){
      const t=i/14,a=t*Math.PI,w=sin(a),z=-1.22+t*2.53,h=.085+.19*(1-w);
      const u:V=[side*.64*w,h,z],v:V=[side*.5*w,h+.045,z];
      outer.push(u);inner.push(v);
      if(!i)continue;
      const p=outer[i-1],q=inner[i-1];
      b.quad(p,u,v,q,gold,cream);
      b.quad([p[0]*.64,-.178,p[2]*.83],[u[0]*.64,-.178,u[2]*.83],u,p,deep,mix(c,deep,.46));
      b.quad([0,.092,q[2]],[0,.092,v[2]],v,q,0x57324c,brass);
    }
    b.oval(side*.5,.107,-.46,.175,.124,.214,0xed9f46);
    b.oval(side*.5,.186,-.47,.112,.088,.14,cream);
    b.beam(V(.35*side,.126,-.61),V(.81*side,.214,-1.27),.124,c,.016);
  }
  b.lathe(0,.086,0,[[0,.39,ink],[.05,.48,brass],[.067,.411,ink],[.069,0,ink]],18,1.41);
  b.oval(0,.279,1.16,.164,.178,.17,cream);
  b.oval(0,.328,1.22,.124,.126,.142,lagoon);
  b.oval(0,.18,-.92,.256,.144,.191,red);
}
