import type {ShopBuilder,Block,V,Form} from './block.ts';
import {brass,gold,oak,curve,cream,gleam,leaf,glow,stone,mix,water,plank} from './block.ts';
import {addresses,interval,silhouette} from './book.ts';
import {sunny} from './shops/sunny.ts';
import {eve} from './shops/eve.ts';
import {verna} from './shops/verna.ts';
import {peach} from './shops/peach.ts';
import {aster} from './shops/aster.ts';
import {shiori} from './shops/shiori.ts';
import {mio} from './shops/mio.ts';
import {milu} from './shops/milu.ts';
import {serenna} from './shops/serenna.ts';
import {car} from './shops/car.ts';

export const shops:ShopBuilder[]=addresses.map(a=>({sunny,eve,verna,peach,aster,shiori,mio,milu,serenna}[a.id]));
shops.push(car);
const {PI,sin,cos}=Math;
const timber=0x915143,shadow=0x5a3941,blue=0x345371;
const tau=PI*2;
export function bed(m:Form,x:number,y:number,z:number,dye:number){
  m.group([x,y,z],[0,0,0],()=>{
    m.lathe([0,0,0],[[0,0],[.157,0],[.226,.225],[.23,.249],[.211,.266],[0,.267]],0xc67950,12,stone);
    m.lathe([0,0,0],[[.226,.196],[.234,.197],[.241,.22],[.229,.226]],0xffd490,12);
    for(let j=0;j<10;++j){
      const a=j*2.4;
      const high=.374+sin(a*2.7)*.105;
      const at:V=[.165*cos(a),high,.158*sin(a)];
      m.rod([0,.183,0],at,.069,j%2?0x688450:0x72a364,.016,5,leaf);
      if(j%2===0)m.ball(at,[.085,.084,.075],j%4?dye:cream,6,leaf);
      else m.rod([0,.206,0],[.19*sin(a),high+.07,.24*cos(a)],.066,0x428063,.009,5,leaf);
    }
  });
}
export function lamp(m:Form,x:number,z:number,dye:number,lit=true){
  const foot:[number,number][]=[[0,0],[.154,0],[.166,.065],[.113,.124],[.088,.434],[.056,.48],[.037,1.72],[.117,1.78],[.111,1.86],[0,1.86]];
  m.lathe([x,0,z],foot,blue,9);
  m.lathe([x,0,z],[[.114,1.802],[.139,1.816],[.083,1.866],[.078,1.984],[.033,2.127]],gold,9,brass);
  m.tube(curve(10,t=>[x+.144-.144*cos(t*PI*.96),1.95+.213*sin(t*PI*.94),z]),.033,blue,7);
  m.lathe([x+.287,1.582,z],[[0,0],[.094,.052],[.157,.285],[0,.308]],lit?0xffdd87:0x57808b,7,lit?glow:0);
  m.lathe([x+.287,1.582,z],[[0,.28],[.195,.28],[.152,.323],[.045,.391],[0,.415]],blue,7);
  m.lathe([x+.287,1.582,z],[[.04,.004],[.113,.052],[.121,.074],[0,.074]],dye,7,brass);
  for(let i=0;i<7;++i){
    const u=sin(i*tau/7),v=cos(i*tau/7);
    m.rod([x+.287+.09*u,1.641,z+.09*v],[x+.287+.16*u,1.877,z+.16*v],.012,timber,.012,4);
  }
  m.rod([x-.021,1.586,z],[x+.083,1.586,z],.019,gold,.019,5,brass);
  m.foil([x+.042,1.563,z],[[.067,0],[.067,-.31],[0,-.249],[-.063,-.31],[-.063,0]],dye);
  gleam(m,[x+.046,1.431,z+.005],.05);
}
function floor(m:Form,index:number,dye:number){
  const half=interval*.5;
  m.block([0,-.121,1.523],[interval,.185,7.66],0x978076,stone);
  let state=81937+index*3589;
  const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  for(let j=0;j<17;j++){
    const n=j%2?7:8;
    const z=j*.435-2.065;
    for(let i=0;i<n;i++){
      const step=interval/7;
      const w=((n===8&&(!i||i===n-1))?.5:1)*step;
      const x=i===0?-half+w*.5:i===n-1?half-w*.5:step*(i-(n-1)*.5);
      let c=mix(0xf0ceb0,0xe9af8c,rnd());
      if(j===7||j===16)c=mix(0xcc8b62,0xe5b77c,rnd());
      if(j<8)c=mix(c,0x887688,Math.min(1,(.96-z)*.53)*.65);
      m.block([x,-.019,z],[w-.009,.038,.426],c,stone);
    }
  }
  // Pavers under the shops have a soft contact shadow. The stems and discs
  // below are actual inlaid brass and porcelain, not a HUD direction arrow.
  for(let j=0;j<4;j++){
    const w=1.8-j*.048,r=.55-j*.04,z=.04;
    const c=mix(0xb08175,0x684350,j*.28);
    const n=18;
    for(let i=0;i<n;i++){
      const point=(t:number):V=>[w*cos(t*tau/n),.002+j*.0007,z+2.13*r*sin(t*tau/n)];
      m.tri([0,.002+j*.0007,z],point(i),point(i+1),c);
    }
  }
  for(const z of [1.001,1.048,4.709,4.771]){
    m.block([0,.002,z],[interval,.005,.021],0xffce78,brass);
  }
  const badge:V=[0,.006,1.458];
  m.group(badge,[-PI*.5,0,0],()=>{
    for(let i=0;i<12;++i){
      const a=i*tau/12;
      m.group([sin(a)*.336,cos(a)*.336,0],[0,0,-a],()=>{
        m.foil([0,0,0],[[-.041,0],[0,.085],[.041,0],[.023,-.053],[-.023,-.053]],i%3?cream:dye);
      });
    }
    for(const [r,w,c] of [[.256,.024,0xffdd8c],[.225,.012,0xf7e6be]]){
      m.tube(curve(27,t=>[r*cos(t*tau),r*sin(t*tau),0]),w,c,4);
    }
    gleam(m,[0,0,.004],.167,dye);
    gleam(m,[0,0,.007],.098,0xffecc4);
  });
  // Quay. A break in the close rail keeps the walker legible in side view.
  m.block([0,-.131,5.256],[interval,.42,.233],timber,plank);
  m.block([0,.06,5.243],[interval,.055,.266],0xf2be8b,oak);
  m.block([0,-.403,8.558],[interval,.046,6.46],0x67c7c8,water);
  for(const s of [-1,1]){
    m.rod([s*2.19,-.311,5.276],[s*2.19,.26,5.276],.078,blue,.083,8);
    m.lathe([s*2.19,.214,5.276],[[.092,0],[.108,.06],[0,.089]],gold,9,brass);
  }
  for(let j=0;j<4;j++){
    const x=-2.1+1.4*j;
    m.block([x,-.037,-2.239],[.158,.843,.128],blue,oak);
    m.block([x,.423,-2.239],[.192,.093,.167],0xf1b575,oak);
  }
  for(const y of [.09,.309])m.block([0,y,-2.245],[interval,.079,.084],0x94675f,oak);
}
function shutter(m:Form,index:number,dye:number){
  // Unopened plots are small weatherproof shelters. The last carriage is
  // behind curtains, so the extra lit window cannot give the ending away.
  const end=index===addresses.length;
  const w=end?3.7:3.52;
  const wall=mix(dye,0xffe8cf,.49);
  for(const d of [-1,1]){
    m.box([d*(w/2-.136),.805,-.523],[.12,1.61,.98],.025,timber,oak);
    m.block([d*(w/2-.137),1.35,-.518],[.148,.07,.993],gold,brass);
    bed(m,d*1.62,.002,.444,dye);
  }
  m.block([0,.238,-.5],[w,.376,1.333],0xc89168,plank);
  m.box([0,.413,-.455],[w+.078,.095,1.31],.023,cream,oak);
  m.block([0,1.056,-.89],[w-.29,1.29,.124],wall,oak);
  for(let a=-4;a<=4;++a){
    const x=w/9*a,c=a%2?mix(dye,0xffffff,.25):cream;
    m.group([x,1.75,-.513],[.16,0,0],()=>{
      m.block([0,0,0],[w/9+.006,.067,1.49],c);
      m.box([0,-.112,.713],[w/9,.202,.08],.074,c);
    });
    m.box([x,1.015,-.751],[w/9-.014,1.132,.069],.034,a%2?wall:mix(wall,cream,.35));
  }
  const t=end?1.94:1.05;
  m.box([0,.885,-.222],[t,.65,.093],.064,shadow);
  m.box([0,.885,-.17],[t-.05,.598,.035],.061,dye);
  m.group([0,.88,-.142],[0,0,.041],()=>{
    m.box([0,0,0],[.674,.383,.016],.025,cream);
    m.tube([[-.313,.153,.015],[0,-.045,.015],[.315,.153,.015]],.013,0xab674e,6);
    m.ball([0,-.033,.03],[.063,.072,.027],0xc85744,9);
  });
}

export function pave(b:Block,i:number,built:boolean){
  const dye=addresses[i]?silhouette[addresses[i].id]:0xbf6354;
  b.part('河岸 · 嵌花路面',[0,0,0],m=>{
    floor(m,i,dye);
    if(i%2===0)lamp(m,2.402,.344,dye);
    bed(m,2.454,.005,.684,dye);
    if(i%2)bed(m,2.616,.005,-.026,0xef896d);
    if(!built)shutter(m,i,dye);
  });
}
