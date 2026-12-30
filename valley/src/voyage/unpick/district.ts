import {tau} from '../base.ts';
import {arc,cream,deep,gold,Ink,lagoon,mix,red,shade,star,type V} from './paint.ts';

const {sin,cos}=Math;
const oak=0x64374c,sun=0xffb253,leaf=0x419680;
function postal(b:Ink,c:number,kind:number){
  if(kind!==26){
    b.lathe(0,0,0,[[0,1.86,deep],[.24,2,gold],[.61,1.72,oak],[.92,1.59,c],[4.72,1.59,c],
      [4.89,1.81,sun],[5.27,1.77,c],[5.82,1.28,c],[6,0,gold]],12);
    b.box(0,3.9,-1.56,2.16,.69,.34,deep);
    b.box(0,4.29,-1.63,2.41,.19,.8,gold);
    b.box(0,2.16,-1.54,1.57,1.14,.19,cream);
    b.tri([-.77,2.69,-1.67],[0,2.03,-1.7],[.77,2.69,-1.67],gold,c);
    for(const d of [-1,1]){
      for(let i=0;i<3;i++){
        const x=1.37+i*.54,y=4.32+i*.21,h=1.16-i*.28;
        b.tri([d*x,y,0],[d*(x-.74),y-h,0],[d*(x+1.14),y+.13,0],cream,0x8aeefd);
      }
    }
  }
  const n=kind===2?2:kind===25?5:9;
  for(let i=0;i<n;i++){
    const x=2.25*cos(i*1.94+.2),y=.39+i*.49,z=-1.28+sin(i*2.49);
    b.box(x,y,z,2.63,.46,1.86,i%2?0xffaf65:0xffc387,.111*sin(i*1.93));
    b.box(x,y,z-.91,.29,.49,.19,red);
    if(kind===26){
      b.box(x,y+.246,z,1.42,.052,.18,oak);
      b.box(x,y+.246,z-.39,1.89,.056,.18,0xed581e);
    }
  }
}
function wash(b:Ink,night:boolean){
  const c=night?0x7bcaff:0xf97770;
  for(const d of [-1,1]){
    b.beam([d*3.32,0,0],[d*3.32,6.9,0],.163,oak);
    b.oval(d*3.32,6.92,0,.33,.33,.33,sun);
    b.lathe(d*3.32,0,0,[[0,.59,oak],[.77,.54,c],[1,.22,gold]],8);
  }
  arc(b,u=>[6.64*u-3.32,6.06-1.07*sin(u*Math.PI),0],.056,cream,18,4);
  for(let i=-2;i<=2;i++){
    const x=i*1.17,y=5.06+.115*i*i;
    b.kind=5;b.weight=.48;
    b.quad([x-.45,y-1.58,.26],[x+.45,y-1.69,.26],[x+.52,y,0],[x-.48,y,0],i%2?c:cream,0xffe9bb);
    b.kind=1;b.weight=0;
    b.box(x,y,0,.16,.37,.23,oak);
  }
  for(const d of [-1,1]){
    b.tri([d*3.66,2.2,0],[d*1.74,.53,0],[0,1,-1.56],c,deep);
    b.tri([d*3.66,2.2,0],[0,1,-1.56],[0,1.89,-1.57],cream,gold);
    b.beam([d*3.66,2.2,0],[0,1.89,-1.57],.105,cream);
  }
  if(night){
    b.kind=2;
    for(let j=0;j<6;j++)star(b,sin(j)*2.52,3.93+cos(j*2.33),-1,.23,lagoon);
    b.kind=1;
  }
}
function clock(b:Ink,c:number,angle:number){
  b.lathe(0,.2,0,[[0,1.55,oak],[.68,1.37,gold],[1.99,.59,deep]],12);
  b.oval(0,3.5,0,2.46,2.46,.53,deep,20);
  b.ring(0,3.5,-.51,2.46,.19,gold,32,true);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    b.beam([sin(a)*1.83,3.5+cos(a)*1.83,-.57],[sin(a)*2.12,3.5+cos(a)*2.12,-.57],.072,cream);
  }
  for(const u of [angle,angle+1.63])b.beam([0,3.5,-.61],[1.64*sin(u),3.5+1.64*cos(u),-.61],.127,c,.035);
  b.oval(0,3.5,-.61,.216,.22,.19,gold);
  for(const d of [-1,1]){
    b.beam([d*2.91,0,0],[d*2.72,3.43,0],.13,leaf);
    for(let j=0;j<6;j++)b.oval(d*2.72+.47*cos(j*tau/6),3.45+.47*sin(j*tau/6),0,.365,.34,.24,c,6);
    b.oval(d*2.72,3.45,-.24,.32,.32,.21,gold);
  }
}
function sweets(b:Ink,c:number){
  for(let i=-1;i<=1;i++){
    const y=i?3:4.67,x=i*2.18;
    b.box(x,y*.5,0,2.18,y,3.36,0x654b86);
    b.box(x,y,0,2.35,.36,3.61,c);
    for(let j=-1;j<=1;j++)b.box(x+j*.76,y+.36,-1.56,.43,.65,.6,c);
    b.beam([x,y,0],[x,y+1.69,0],.127,cream);
    b.oval(x,y+1.69,0,.92,.91,.47,i?0xec7280:c,10);
    arc(b,u=>[x+u*.85*cos(tau*1.6*u),y+1.69+u*.85*sin(tau*1.6*u),-.47],.087,cream,24,4);
  }
  b.box(0,1.05,-1.72,1.67,2,.2,deep);
}
function spools(b:Ink,c:number){
  for(const d of [-1,1]){
    const x=d*1.77,h=d<0?3.2:5.41;
    b.lathe(x,0,0,[[0,1.78,oak],[.32,1.85,gold],[.49,1.43,oak],[h,1.43,c],[h+.13,1.85,gold],[h+.36,1.84,oak],[h+.38,0,gold]],12);
    arc(b,u=>[x+1.46*cos(tau*6*u),.43+(h-.45)*u,1.46*sin(tau*6*u)],.079,cream,54,4);
  }
  b.beam([-3,0,-1.5],[2.12,6.78,-1.54],.041,0xd4effe,.16);
  b.ring(2.19,6.92,-1.54,.46,.129,cream,16,true);
}
function carriage(b:Ink,c:number,luggage:boolean){
  b.box(0,2,0,7.95,3.54,3.3,luggage?oak:0x295768);
  b.box(0,4,0,8.37,.49,3.62,c);
  for(let i=-2;i<=2;i++){
    const x=i*1.47;
    b.kind=2;b.box(x,2.49,-1.68,1.14,1.49,.161,i%2?0xffba6b:0x6cd9db);b.kind=1;
    b.box(x,2.98,-1.77,1.13,.12,.14,deep);
    b.oval(x,.54,-1.14,.54,.54,.61,deep,8);
    if(luggage){
      b.box(x,4.81,0,1.23,1.09,1,i%2?0x525491:0xad6241);
      for(const d of [-1,1])b.box(x+d*.36,4.81,0,.119,1.18,1.12,gold);
      b.ring(x,5.36,0,.216,.063,gold,12,true);
    }
  }
  if(!luggage){
    b.box(0,5.56,0,4.33,2.94,1.46,deep);
    b.box(0,5.56,-.74,3.74,2.41,.074,0x518aa6);
    b.oval(0,5.46,-.83,1.01,.78,.128,deep);
    for(const d of [-1,1]){
      b.tri([d*.96,6.59,-.88],[d*.92,5.74,-.88],[d*.26,6,-.88],deep);
      b.oval(d*.41,5.57,-.963,.15,.193,.05,gold);
      b.beam([0,6.6,.09],[d*.93,7.86,.19],.063,gold);
    }
  }
}
function dragon(b:Ink,c:number){
  b.oval(0,.49,0,4.3,1.08,3.26,0x367267,12);
  for(let i=-1;i<=1;i++){
    b.oval(i*2.21,1.33,-1.01,1.38,1.45,1.92,0x529a83,10);
    b.beam([i*2.21,1.67,-2.16],[i*2.77,1.08,-3.97],.794,cream,.051,8);
  }
  for(let i=-2;i<=2;i++){
    const a:V=[1.28*i,0,1.66],d:V=[1.86*i,6.9-.96*Math.abs(i),1.14];
    b.beam(a,d,1.46,mix(c,leaf,.47),.19,6);
    b.oval(...d,.48,.54,.37,c,6);
  }
}
function home(b:Ink,c:number){
  for(const d of [-1,1]){
    b.box(d*2,2.8,0,.62,5.6,.69,oak);
    b.box(d*2,.57,0,.91,1.14,1.12,deep);
    b.box(d*2,4.6,0,.82,.47,1.38,gold);
    b.kind=2;b.oval(d*2.63,3.54,0,.53,.79,.55,red);b.kind=1;
    b.beam([0,5.99,0],[d*3.31,5.68,0],.44,c,.21);
  }
  b.box(0,5.02,0,6.62,.45,1.76,0xa72e42);
  b.box(0,4.77,-.63,2.37,1.07,.24,deep);
  star(b,0,4.77,-.79,.41,gold);
}
export function landmark(b:Ink,id:number,x:number,z:number,i:number,c:number,stand?:{y:number;scale:number}){
  b.place(x,stand?.y??-13.67,z,stand?.scale);
  if(!stand)b.lathe(0,-.031,0,[[0,5.39,deep],[.074,4.53,deep],[.08,0,deep]],13,.81);
  if(id===2||id===25||id===26)postal(b,id===2?red:0xf08d45,id);
  if(id===6||id===22)wash(b,id===22);
  if(id===10)clock(b,c,i*.76);
  if(id===14)sweets(b,c);
  if(id===18)spools(b,c);
  if(id===30||id===42)carriage(b,c,id===42);
  if(id===34)dragon(b,c);
  if(id===46)home(b,c);
  b.place();
}
