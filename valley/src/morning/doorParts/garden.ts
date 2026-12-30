import {Joinery,add,blend,seeded,tau,surface as S,effect as E,type Point} from './joinery.ts';

const pale=0xf9f5cc,watering=0x72aec0;
const greens=[0x388061,0x4d9766,0x84ac54,0x98be60,0x62a174];
type Random=()=>number;

/** Folded, tapered leaf. Bend upward-facing petals along a separate axis. */
function blade(b:Joinery,a:Point,v:Point,w:number,rise:number,col:number,reed=false){
  const length=Math.hypot(v[0],v[1])||1;
  const across:Point=[-v[1]*w/length,v[0]*w/length,w*.22],k=reed?S.reed:S.leaf;
  const m=b.low?2:reed?5:3;
  let prev:Point[]=[],tint=blend(col,0x153e43,.33);
  for(let i=0;i<=m;i++){
    const t=i/m,f=.015+Math.sin(t*Math.PI),p=add(a,v,t);
    p[1]+=rise*f;
    const row=[add(p,across,-f),add(p,[0,0,w*.37*f]),add(p,across,f)];
    const g=blend(col,0xffea8e,t*.22);
    if(i)for(let j=0;j<2;j++){
      const old=(i-1)/m;
      b.face(prev[j],prev[j+1],row[j+1],row[j],tint,k,g,[[j-1,old],[j,old],[j,t],[j-1,t]]);
    }
    tint=g;prev=row;
  }
}
function daisy(b:Joinery,p:Point,r:number,angle:number,c:number,tilt:number){
  const petals=b.low?5:7;
  for(let j=0;j<petals;j++){
    const a=tau*j/petals+angle,cs=Math.cos(a),sn=Math.sin(a);
    const petal=(s:number,t:number,z:number):Point=>add(p,[(s*cs-t*sn)*r,(s*sn+t*cs)*r,r*(z+s*sn*tilt)]);
    const l=petal(.66,-.31,.04),u=petal(.66,.31,.04),m=petal(.52,0,.16),tip=petal(1,0,.19);
    const base=blend(c,0xe4995d,.31);
    b.tri(p,l,m,base,0,c);b.tri(m,u,p,c,0,base);
    if(b.low){
      b.tri(l,tip,m,c,0,pale);b.tri(m,tip,u,c,0,pale);
    }else{
      const t1=petal(.944,-.188,.11),t2=petal(.943,.188,.12);
      b.face(l,t1,tip,m,c,0,blend(pale,c,.56));
      b.face(m,tip,t2,u,blend(pale,c,.56),0,c);
    }
  }
  b.pearl(add(p,[0,0,r*.16]),r*.28,r*.28,r*.21,0xffbd36,S.china,b.low?5:7);
}
function herb(b:Joinery,o:Point,height:number,rng:Random,flowers:number[],count:number){
  const n=b.low?Math.floor(count*.74):count;
  for(let j=0;j<n;j++){
    const a=2.4*j+tweak(rng),r=height*(.33+.35*rng()),dy=height*(.22+rng()*.87);
    const v:Point=[r*Math.cos(a),dy,r*Math.sin(a)*.7],p=add(o,v);
    if(flowers.length&&j%3===0){
      const start=add(o,v,.38);
      b.tube([o,start,p],[.007,.006,.004],0x488051,0,4);
      blade(b,start,[Math.cos(a)*height*.28,.056,.08],height*.094,.027,greens[j%5]);
      daisy(b,p,height*(.086+.092*rng()),a,flowers[j/3%flowers.length],rng()*.7-.35);
    }else{
      v[1]*=.71;
      blade(b,o,v,height*(.062+rng()*.117),height*.16,greens[j%5]);
    }
  }
}
const tweak=(rng:Random)=>(rng()-.5)*.71;
function planter(b:Joinery,o:Point,r:number,col:number,daisies:number[],rng:Random){
  const h=r*1.38;
  b.turn(o,[[.56*r,0],[.62*r,h*.06],[.69*r,h*.14],[.94*r,h*.32],[1.02*r,h*.58],[.96*r,h*.82],[.85*r,h*.91],
    [.91*r,h*.93],[.91*r,h],[.79*r,h],[.78*r,h*.92,0x614033],[0,h*.94,0x342a2a]],col,S.china,22);
  for(const [y,radius,w] of [[.09,.667,.022],[.65,1.005,.024],[.724,.993,.014],[.971,.919,.032]]){
    b.hoop(add(o,[0,y*h,0]),r*radius,r*radius,r*w,0xffddb0,S.china,24,false);
  }
  for(let i=-4;i<=4;i++){
    const a=i*.322;
    b.pearl(add(o,[r*Math.sin(a),.496*h,r*Math.cos(a)]),r*.071,r*.128,r*.042,pale,S.china,7);
  }
  herb(b,add(o,[0,h*.92,0]),r*2.47,rng,daisies,27);
}
function can(b:Joinery,o:Point){
  const p=(x:number,y:number,z:number)=>add(o,[x,y,z]);
  b.turn(o,[[.119,0],[.136,.018],[.135,.201],[.126,.224],[.083,.252],[.068,.253],[.067,.227,0x273849],[0,.223,0x172b36]],watering,S.china,22);
  for(const y of [.03,.065,.19])b.hoop(p(0,y,0),.134,.134,.006,0xbed9cd,S.china,22,false);
  b.hoop(p(-.121,.132,0),.109,.096,.015,watering,S.china,22,true,1.34,4.96);
  b.hoop(p(0,.222,0),.108,.119,.012,watering,S.china,22,true,.15,2.96);
  b.tube([p(.085,.052,0),p(.196,.106,0),p(.343,.264,0),p(.37,.296,0)],[.05,.033,.019,.049],watering,S.china,11);
  b.pearl(p(.37,.296,0),.044,.041,.046,0xc67a43,S.copper,10);
  b.pearl(p(.018,.133,.131),.041,.038,.012,pale,S.china,10);
  b.pearl(p(.019,.135,.143),.016,.016,.004,0xe76841,S.china,8);
}
function ivy(b:Joinery,p:Point,dir:number,len:number,rng:Random){
  const m=Math.ceil(len/.073),trail:Point[]=[];
  for(let i=0;i<=m;i++){
    const t=i/m;
    const q=add(p,[Math.sin(t*6.4)*.034+dir*len*t,-t*len,.024*Math.sin(t*4.)]);
    trail.push(q);
    const s=i%2===0?-1:1;
    const v:Point=[s*(.085+rng()*.063),-.041-rng()*.103,.036];
    blade(b,q,v,.044+rng()*.029,.046,greens[Math.floor(rng()*5)]);
    if(i%4===2){
      b.pearl(add(q,[.016,-.021,.042]),.019,.027,.019,0xf67449,S.china,8);
      b.pearl(add(q,[-.02,-.043,.042]),.017,.021,.017,0xf9a843,S.china,8);
    }
  }
  b.tube(trail,.008,0x517954,0,4);
}
function branch(b:Joinery,o:Point,side:number,rng:Random){
  const v:Point=[-side*1.43,-.48,.13],m=add(o,v,.51);m[1]-=.11;
  const end=add(o,v);
  b.tube([o,m,end],[.071,.039,.008],0x674633,S.oak,7);
  for(let j=0;j<8;j++){
    const u=add(m,v,tweak(rng)),v2:Point=[-side*.35,tweak(rng),.05+rng()*.12];
    b.tube([u,add(u,v2)],[.018,.005],0x754631,S.oak,5);
    for(let i=0;i<(b.low?5:8);i++){
      const q=add(u,v2,rng()),a=2.4*i+j;
      blade(b,q,[Math.sin(a)*.154,.147*Math.cos(a),.066],.064,.031,greens[(i+j)%5]);
    }
  }
}
function reeds(b:Joinery,base:Point,rng:Random){
  for(let i=0;i<(b.low?15:23);i++){
    const a=i*2.4,r=rng()*.47,p=add(base,[Math.cos(a)*r,0,Math.sin(a)*r]);
    const v:Point=[rng()*.4-.2,.23+rng()**2*1.16,.16*Math.cos(a)];
    blade(b,p,v,.026+.028*rng(),.09,[0x1c756b,0x4e9474,0x309886][i%3],true);
    if(i%6===0)b.pearl(add(p,v),.019,.039,.021,0x8cf6cf,S.glow,7);
  }
}
export function garden(b:Joinery,fx:Joinery,early:boolean){
  const rng=seeded(581);
  if(early){
    for(const sx of [-1,1]){
      for(let i=0;i<4;i++)reeds(b,[sx*((sx>0?2.61:1.77)+i*.83),-.128,.14+rng()*.37],rng);
      for(let i=0;i<9;i++){
        const x=sx*((sx>0?2.21:1.3)+rng()*2.8),z=.74+1.61*rng(),r=.063+.18*rng();
        b.turn([x,-.086,z],[[0,.006],[r*.67,.011],[r,.021]],0x447763,S.china,14,false,.8);
        if(i%3===0)daisy(b,[x,-.036,z],.088,x,0xffbac3,.6);
      }
    }
    // A separate lily pad leaves a dry, unobstructed foothold for the frog.
    const foot:Point=[1.44,0,.42];
    const at=(a:number,r:number):Point=>add(foot,[Math.cos(a)*r,.005*Math.sin(a*7),Math.sin(a)*r*.84]);
    for(let i=0;i<31;i++){
      const a=tau*i/32,s=tau*(i+1)/32;
      b.tri(foot,at(a,.563),at(s,.563),i%2===0?0x66a359:0x689f4e,S.china,0xb1c66e);
      b.face(at(a,.563),at(s,.563),add(at(s,.578),[0,-.099,0]),add(at(a,.578),[0,-.099,0]),0x99bb63,0,0x276054);
      if(i%4===0)b.tube([foot,at(a,.532)],.0034,0xa7cd74,S.china,4);
    }
    return;
  }
  planter(b,[-1.677,0,.397],.279,0x30818b,[pale,0xffbe34,0xffefb3],rng);
  planter(b,[-2.12,0,.338],.169,0xc46546,[0xff7b72,pale],rng);
  planter(b,[2.365,0,.42],.275,0xbc664c,[0xf67470,0xffc880,0xfff6e8],rng);
  planter(b,[2.81,0,.237],.218,0x66999a,[0xfff9c9,0xe67f86],rng);
  can(b,[-1.43,0,.674]);
  for(const [x,z,r] of [[-1.671,.4,.44],[-1.433,.674,.279],[-2.11,.43,.41],[2.36,.46,.506],[2.81,.321,.34]]){
    fx.mist([x,.003,z],r,r*.81,0x0e2038,E.shadow,.67,0,true);
  }
  for(const s of [-1,1]){
    branch(b,[s*3.57,2.835,.881],s,rng);
    for(let i=0;i<4;i++)ivy(b,[s*(2.04+i*.257),2.54,.458],s*(rng()*.33-.1),.17+rng()*.63,rng);
    for(let i=0;i<4;i++){
      const x=s*(2.42+i*.31);
      herb(b,[x,.92,.203],.265,rng,i%2===0?[pale,0xff794e]:[],12);
    }
    for(let i=0;i<7;i++){
      herb(b,[s*(3.13+i*.29),-.019,.334],.35+rng()*.34,rng,i%3===0?[0xffcd57,0xffe2e7]:[],10);
    }
    for(let i=0;i<9;i++){
      const x=s*(2.2+rng()*1.9),z=.41+rng()*1.1;
      herb(b,[x,-.024,z],.124+rng()*.1,rng,[],7);
    }
  }
  ivy(b,[1.262,2.59,.278],.14,.71,rng);
  ivy(b,[1.338,2.59,.279],.11,.47,rng);
  ivy(b,[-1.245,2.58,.291],-.149,.36,rng);
}
