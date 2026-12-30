import {tau} from '../base.ts';
import type {Clay,Vec,XY} from '../pocket/recipe.ts';
import {position,type Mark,type Ripple,type Side} from './rules.ts';

const {sin,cos,PI}=Math;
const gilt='#f9bf60',cream='#fff6bf',indigo='#241937',wood='#853943',jade='#207b84';
export const silk=['#ff77a1','#56ecff'] as const;
export const tilt=.54,moonAt:Vec=[0,.57,-1.62];
export const banks=[0,1] as const;
export const seat=(side:Side,u:number):Vec=>[(side?1:-1)*(1.34+.24*u),-.29,3.06*u-1.53];

// A raised bridge separates the two faces in projection. The bow flattens
// at both ends, so a double knot joins the next half without a jump.
export function strand(r:Ripple,knot:number,source:Side,t:number):Vec{
  const [,y,z]=seat(source,(knot+t)/r.gates.length);
  const bend=r.gates[knot].cross&&t<1?(source?1:-1)*sin(PI*t)**2:0;
  return [position(r,knot,source,t)*(1.34+.24*(knot+t)/r.gates.length),y-.21*bend,z+.38*bend];
}

function gem(c:Clay,dye:string,at:Vec,r:number){
  c.foil(dye,at,[[0,r],[-r*.56,0],[0,-r],[r*.56,0]],.03);
}
function fringe(c:Clay,x:number,y:number,z:number,dye:string){
  c.post(gilt,[x,y,z],[x,y-.32,z],.014);
  c.orb(cream,[x,y-.18,z],[.085,.085,.085]);
  gem(c,dye,[x,y-.3,z],.123);
  c.post(dye,[x,y-.4,z],[x,y-.6,z],.028,.058);
  c.post(gilt,[x,y-.54,z],[x,y-.566,z],.052);
}

// The vessel is a turned lacquer basin on four feet with an open-backed
// moon stand and a pair of suspended silk knots. Water lies at y = -.79.
export function basin(c:Clay){
  for(const s of [-1,1]){
    for(const z of [-1,1]){
      const x=s*1.75;
      c.post(wood,[x,-.94,z],[x*1.12,-2.94+.36*z,z*1.2-.59],.146,.098);
      c.post(gilt,[x,-1.08,z],[x*1.016,-1.22,z*1.02],.16,.16);
    }
    const ink=s<0?silk[0]:silk[1];
    // Upper tips of the two curved handles turn inward like fern buds.
    c.pipe(indigo,[[s*.28,-.8,-1.95],[s*.58,.18,-1.94],[s*1.51,.35,-1.94],
      [s*2.05,.63,-1.77],[s*1.89,.86,-1.78],[s*1.75,.71,-1.78]],.077);
    c.pipe(gilt,[[s*.28,-.8,-1.88],[s*.58,.18,-1.87],[s*1.51,.35,-1.87],
      [s*2.05,.63,-1.70],[s*1.89,.86,-1.71],[s*1.75,.71,-1.71]],.027);
    c.orb(ink,[s*1.75,.71,-1.71],[.14,.14,.14]);
    c.pipe(gilt,[[s*1.97,.52,-1.83],[s*2.25,.13,-1.49],[s*2.46,-.68,-1.14]],.044);
    fringe(c,s*2.25,.13,-1.49,ink);
    c.pipe(gilt,[[s*.44,.79,-1.75],[s*.92,.57,-1.85],[s*1.4,.55,-1.85],[s*1.84,.68,-1.79]],.014);
    for(const i of [0,1,2])gem(c,i===1?ink:cream,[s*(.94+.21*i),.56,-1.82],i===1?.114:.065);
    for(const j of [-1,1]){
      const x=s*2.82,z=j*.63;
      for(let k=-1;k<=1;k++)c.orb(k?jade:ink,[x+s*.12*k,-.53,z],[.18,.56,.13],[.3*j,0,-s*(.5+k*.48)]);
      c.orb(gilt,[x,-.66,z],[.24,.2,.24]);
    }
  }
  c.post(wood,[0,-.82,-1.97],[0,.75,-1.97],.15,.09);
  c.post(gilt,[0,.52,-1.96],moonAt,.11);
}

export function bowl(c:Clay){
  c.lathe(indigo,[0,0,0],[[0,-1.16],[.92,-1.16],[.99,-1.04],[1.03,-.76],[1,-.68],[.98,-.68],[.96,-.84],[0,-.84]]);
  for(const [r,y,w,dye] of [[1.015,-.70,.013,gilt],[1.02,-.78,.016,wood],[1.022,-.88,.009,gilt],
    [1.015,-.96,.012,jade],[.985,-1.075,.014,gilt],[.971,-.76,.008,cream]] as const)
    c.hoop(dye,[0,y,0],r,w,[PI/2,0,0]);
  for(let i=0;i<42;i++){
    const a=i*tau/42;
    c.orb(i%3?gilt:cream,[1.02*cos(a),-.815,1.02*sin(a)],[.021,.063,.021]);
  }
}

export function shade(c:Clay,colour:string,moon=false){
  c.post(indigo,[0,0,-.42],[0,0,.08],1);
  c.post(colour,[0,0,.08],[0,0,.22],.94,.91);
  c.post('#fff3cd',[0,0,.22],[0,0,.26],.79);
  c.hoop(gilt,[0,0,.13],.997,.047);
  c.hoop(indigo,[0,0,.24],.79,.033);
  for(const s of [-1,1]){
    gem(c,cream,[s*1.03,0,.14],.25);
    if(!moon){
      c.block(indigo,[0,s*.98,0],[.84,.16,.48]);
      c.block(gilt,[0,s*1.03,.23],[.76,.088,.09]);
    }
  }
  if(moon){
    c.hoop(gilt,[0,0,-.06],1.19,.032);
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      c.orb(i%4?cream:gilt,[1.19*sin(a),1.19*cos(a),-.06],[.085,.085,.085]);
    }
  }
}

export function carving(c:Clay,mark?:Mark){
  const dye=mark?indigo:'#826789';
  const edge=(points:XY[])=>c.foil(dye,[0,0,0],points,.044);
  switch(mark){
    case '星':c.star(dye,[0,0,0],.705,.044);break;
    case '月':
      edge([[.07,.64],[-.23,.59],[-.47,.43],[-.61,.15],[-.59,-.16],[-.44,-.42],[-.17,-.59],
        [.11,-.61],[.38,-.51],[.55,-.31],[.62,-.095],[.39,-.19],[.12,-.18],[-.09,-.01],[-.16,.24],[-.11,.46]]);
      gem(c,dye,[.35,.32,0],.244);break;
    case '心':
      edge([[0,-.61],[-.54,-.07],[-.64,.16],[-.59,.39],[-.42,.54],[-.19,.53],[0,.34],
        [.19,.53],[.42,.54],[.59,.39],[.64,.16],[.54,-.07]]);break;
    case '雨':
      edge([[0,.68],[-.39,.115],[-.47,-.115],[-.4,-.37],[-.22,-.55],[0,-.6],
        [.22,-.55],[.4,-.37],[.47,-.115],[.39,.115]]);
      c.orb(cream,[-.205,-.22,.028],[.135,.23,.035],[0,0,.45]);break;
    case '雪':
      for(let i=0;i<6;i++)c.nest([0,0,0],[0,0,tau*i/6],()=>{
        c.post(dye,[0,0,0],[0,.64,0],.067);
        for(const s of [-1,1])c.post(dye,[0,.285,0],[s*.178,.455,0],.057);
      });break;
    case '花':
      for(let i=0;i<5;i++)c.nest([0,0,0],[0,0,tau*i/5],()=>{
        c.orb(dye,[0,.327,0],[.46,.63,.052]);
      });
      c.post(cream,[0,0,.017],[0,0,.03],.14);break;
    default:
      for(const s of [-1,0,1])c.pipe(dye,[[-.53,.3*s,0],[-.21,.3*s+.08,0],[.21,.3*s-.08,0],[.53,.3*s,0]],.056);
  }
}

export function dock(c:Clay){
  c.hoop(indigo,[0,0,0],1,.106);
  c.hoop('#86cbec',[0,0,.086],1,.042);
  for(let i=0;i<8;i++)gem(c,cream,[1.12*sin(i*tau/8),1.12*cos(i*tau/8),.025],.089);
}

export function threads(c:Clay,r:Ripple,knot:number,active=true){
  for(const source of banks){
    const path=Array.from({length:49},(_,i)=>strand(r,knot,source,i/48));
    c.pipe(source?'#165389':'#893859',path,.061,false,false);
    c.pipe(active?silk[source]:source?'#41869e':'#a95e83',path.map(([x,y,z])=>[x,y+.031,z+.021]),.043,false,false);
    if(active)c.pipe(cream,path.map(([x,y,z])=>[x,y+.056,z+.04]),.011,false,false);
  }
}
