import {Form,mix,type V} from '../block.ts';
import {random} from '../../voyage/base.ts';
import {leaves,river,pasture,lamp} from './paint.ts';
import {tree} from './village.ts';
import {tide} from './track.ts';

const {sin,cos,PI}=Math;
const wood=0x9c5a39,blue=0x22516c,cream=0xffe6ab;

// A single little riverboat makes the slower trip upstream. The bottom of
// the hull is below the water and the raised tips stay clear of the wake.
export function boat(m:Form){
  const profile=(u:number,v:number,s:number):V=>{
    const r=sin(PI*u);
    return [(u-.5)*(2.72+.581*v),-.134+.459*v+.208*(1-r)*v,s*r**.61*(.236+.19*v)];
  };
  for(const side of [-1,1]){
    m.grid(13,2,(u,v)=>[profile(u,v,side),mix(blue,0x2a8491,v)]);
    m.grid(13,1,(u,v)=>[profile(u,.882+v*.143,side),cream]);
  }
  m.grid(12,1,(u,v)=>[profile(u,.969,2*v-1),wood]);
  m.rod([-.253,.32,0],[-.253,1.751,0],.037,wood,.025,7);
  m.tri([-.253,1.73,0],[-.253,1.529,0],[.243,1.675,0],0xf55c40);
  // Cross-cut cotton sail. The two overhanging spars describe its rake.
  for(const t of [.63,1.51]){
    m.rod([-.291,t-.025,.015],[.828,t-.234,.015],.024,wood,.021,6);
  }
  m.grid(6,4,(u,v)=>{
    const shade=v<.25?0xf28759:0xffedbd;
    return [[-.237+1.022*u,.597+v*.868-.188*u,.03+.221*sin(PI*u)*sin(PI*v)],shade];
  });
  m.block([-.786,.441,0],[.546,.219,.473],0x994952);
  m.ball([-.736,.586,0],[.268,.151,.253],0xffb547,9);
  m.ball([.984,.487,.113],[.098,.121,.096],0xffac4f,8,lamp);
  if(!m.low){
    for(const j of [-1,1]){
      m.rod([j*.097,.473,0],[j*1.054,.136,.952],.026,wood,.038,7);
      m.rod([j*1.018,.148,.938],[j*1.159,.062,1.151],.046,wood,.096,7);
    }
    m.ball([-.024,.334,.055],[.212,.197,.187],0x2e817d,9);
    m.ball([-.024,.563,.055],[.145,.153,.147],0xffbc7e,9);
    m.ball([-.024,.665,.055],[.216,.067,.218],cream,9);
    m.ball([-.024,.729,.055],[.136,.103,.137],wood,9);
  }
}

function bank(m:Form){
  const rng=random(9135);
  const line=(x:number)=>-3.88+.52*cos(.99*x)+.21*sin(2.114*x);
  const edges=m.low?94:177;
  m.grid(edges,3,(u,v)=>{
    const x=-23+97*u;
    const y=v>.9?-.62:-.042-.082*cos(1.58*x)+.19*sin(PI*v);
    return [[x,y,-2.415+v*(line(x)+2.415)],mix(0x528e57,0xaacf56,.54+.457*cos(x*.91+v))];
  },pasture);
  m.grid(edges,1,(u,v)=>{
    const x=-23+97*u;
    return [[x,v>0?-.042-.082*cos(1.58*x):tide-.04,-2.415],v>0?0x789a51:0x3f635b];
  },pasture);
  for(const [x,h,c,slim] of [
    [-9.6,3.4,0x5ca677,1],[-7.8,2.58,0x94ba4e,0],[-4.41,2.73,0xef9474,0],
    [-1.22,1.95,0x8bb448,1],[5.86,2.28,0x78b34c,0],[10.26,3.07,0x5ea666,1],
    [11.03,2.71,0x8db84c,1],[17.46,2.535,0xf29988,0],[23.17,1.823,0x5d9f52,0],
    [28.52,2.853,0x81b555,1],[32.67,2.197,0x99b951,1],[33.41,3.21,0x648f48,1],
    [38.94,2.758,0xf4ae6e,0],[45.81,2.252,0x7ba658,0],[49.71,2.81,0x57a673,1],
    [54.68,2.806,0xf39ba1,0],[56.22,3.31,0x78ab6f,1],[61.42,3.69,0x98bc61,0]
  ]){
    const z=Math.min(line(x)*.52-1.131,-2.402-h*(slim?.211:.49));
    tree(m,x,-.126,z,h,c,!!slim);
  }
  const n=m.low?45:69;
  for(let i=0;i<n;i++){
    const x=-8+rng()*69,w=.281+.38*rng(),z=Math.min(-2.79,line(x)*.48-1.361);
    const c=i%3?0xbdd756:0x6fc379;
    m.ball([x,.047,z],[w,w*.783,.396],0x22785e,6,leaves,c);
    if(i%2)continue;
    for(let j=0;j<4;j++){
      const dx=x+w*(rng()-.5),dy=.572*w+.108*rng(),dz=z+.242;
      const f=j===0?0xff785d:j===1?0xffc735:0xfff3ca;
      m.face([dx-.062,dy,dz],[dx,dy-.048,dz],[dx+.064,dy,dz],[dx,dy+.079,dz],f,leaves);
    }
  }
}

export function water(m:Form){
  bank(m);
  m.grid(1,1,(u,v)=>[[-72+185*u,tide,-2.389-16*v],mix(0x329d9a,0x96cfda,v)],river);
}
