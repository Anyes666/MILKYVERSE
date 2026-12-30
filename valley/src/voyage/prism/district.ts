import {random,type Stage} from '../base.ts';
import {Ink,mix,tint,type V} from '../trail/ink.ts';
import {brass,bronze,coal,dark,day,gold,ice,jade,lagoon,pearl,rose,waterline,type Paint} from './glass.ts';
import {cloud,relic,sun,wheat} from './relics.ts';
import {quays} from './quays.ts';
import type {Prism} from './rules.ts';

const leaves=0x3e8988;
function tree(m:Ink,snow:boolean,blossom:number,tilt:number){
  m.beam([0,0,0],[tilt,1.61,0],.246,bronze,.103,6);
  for(const s of [-1,1]){
    m.beam([tilt*.7,1.13,0],[tilt+s*.8,1.77,s*.26],.105,bronze,.048,5);
    m.kind=6;m.weight=.107;
    m.oval(tilt+s*.8,1.85,s*.26,.96,.684,.95,snow?ice:blossom,7,.186);m.kind=1;
  }
  m.kind=6;m.weight=.152;
  m.oval(tilt,2.73,0,1.337,1.123,1.2,snow?0xe9f7ff:mix(blossom,pearl,.18),8,.139);
  m.kind=1;m.weight=0;
  if(!snow)for(let j=0;j<7;j++){
    m.oval(tilt+Math.cos(j*4.67)*1.052,2.196+Math.sin(j+.2)*.47,-.747,.119,.15,.134,j%2?gold:rose,5);
  }
}

function tower(m:Ink,style:number,accent:number,h:number,seed:number,low:boolean,field=false){
  const w=1.82+.77*seed;
  const roof=mix(dark,accent,.38),wall=mix(dark,accent,.217);
  m.lathe(0,0,0,[[field?-3.27:-12,field?0:w*1.66,coal],[field?-2.76:-6,field?w*.64:w*1.94,dark],
    [field?-2.4:-3.9,w*1.46,wall],[-2,w*1.22,wall],
    [-1.91,w*1.31,lagoon],[-.9,w*1.23,lagoon],[-.54,w*1.52,bronze],
    [-.218,w*1.61,brass],[0,w*1.55,roof],[.01,0,wall]],10,1,.081);
  if(style===38||style===9||style===11&&seed<.6){
    m.lathe(0,0,0,[[0,w*1.43,leaves],[.28,w*1.32,style===38?ice:jade],[.29,0,style===38?ice:moss]],12);
    const base=[m.ox,m.oy,m.oz,m.s];
    m.place(base[0],base[1],base[2],base[3]*1.79);
    tree(m,style===38,seed>.5?rose:0xb497db,.32*(seed-.5));
    m.place(base[0],base[1],base[2],base[3]);
    if(style===38)for(let j=0;j<6;j++)wheat(m,j*.623-1.544,.3,-1.44,.81+seed*.4,j%3===0,low);
    return;
  }
  if(style===33){
    m.lathe(0,0,0,[[0,w*.84,dark],[.89,w*.57,lagoon],[h,w*.317,jade],[h+.7,w*.66,bronze],
      [h+.915,w*1.32,day],[h+1.152,w*1.39,pearl],[h+1.23,w*1.379,bronze],[h+2.23,w*.944,accent],[h+2.87,0,dark]],9);
    for(const s of [-1,1])m.oval(w*s*.57,h+1.4,-w*.913,.25,.24,.14,gold,6);
    return;
  }
  if(style===21){
    m.lathe(0,0,0,[[0,w,dark],[h*.76,w*.45,roof],[h*.86,w*.67,bronze],[h*.937,w*.98,brass],[h,w*.53,lagoon],[h,0,dark]],10);
    const r=w*1.53;
    m.ring(0,h+r,0,r,.096,gold,32,true);
    m.ring(0,h+r,0,r*.93,.05,rose,32,true);
    m.ring(0,h+r,0,r*.76,.09,accent,32);
    m.oval(.023,h+r,0,w*.54,w*.54,w*.54,accent,9);
    m.oval(r*.59,h+r*1.74,0,.37,.37,.37,gold,6);
    return;
  }
  const modern=style===29||style===41||style===43;
  m.box(0,h*.46,0,w*1.87,h*.96,w*1.54,wall);
  for(const s of [-1,1]){
    m.box(w*s*.893,h*.495,-w*.773,.15,h, .15,bronze);
    for(let j=0;j<4;j++){
      const v=h*(.147+.207*j);
      const c=(j+Math.round(seed*6))%3===0?accent:day;
      const rw=w*(modern?.637:.436);
      m.box(.438*w*s,v,-w*.782,rw,h*.117,.053,c);
      if(!modern)m.box(.438*w*s,v,-w*.841,.056,h*.121,.063,bronze);
      m.box(.937*w*s,v,0,.071,h*.108,w*.787,c);
    }
  }
  m.box(0,.926*h,0,w*2.038,.225,w*1.669,brass);
  if(modern){
    m.box(0,h,0,w*2.34,.201,w*1.802,roof);
    m.box(-.52,h+.594,0,w*.862,1.16,w*.683,wall);
    m.beam([.84,h,0],[.84,h+1.793,0],.051,brass);
    m.oval(.84,h+1.81,0,.13,.131,.135,rose,6);
  }else{
    const cap=style===13?4:5;
    m.lathe(0,h*.904,0,[[0,w*1.582,bronze],[.18,w*1.56,gold],[.372,w*1.39,roof],[1.36,w*.875,roof],
      [2.111,w*.342,dark],[2.74,0,brass]],cap,.92);
    m.beam([0,h*.904+2.3,0],[0,h*.904+3.6,0],.069,brass,.03);
    m.kind=6;m.weight=.277;
    m.tri([0,h*.904+3.48,0],[0,h*.904+2.796,0],[1.49,h*.904+2.975,.2],style===13?rose:accent,pearl);
    m.kind=1;m.weight=0;
  }
}
const moss=0x377b74;

function pavilion(m:Ink,c:number,y:number,large:boolean){
  const a=large?6.3:3.2,h=large?7.24:4.32;
  for(const s of [-1,1]){
    m.beam([a*s,y-(large?15:1),0],[a*s,y+h,0],.417,bronze,.254,8);
    for(const t of [.34,h-.3,h]){
      m.lathe(a*s,y+t,0,[[-.21,.413,brass],[0,.609,gold],[.26,.451,bronze]],8);
    }
    const k=a*s*.78;
    m.beam([k,y+h,0],[k,y+h-2.2,0],.031,gold);
    m.lathe(k,y+h-2.6,0,[[-.8,.04,rose],[-.465,.194,gold],[-.317,.347,c],[.373,.347,pearl],[.511,.191,brass],[.61,0,dark]],8);
  }
  m.beam([-a-1.1,y+h,0],[a+1.1,y+h,0],.222,brass);
  m.beam([-a-1.6,y+h+.44,0],[a+1.6,y+h+.44,0],.194,lagoon);
  for(let j=0;j<18;j++){
    const q=(i:number):V=>{
      const x=i/9-1;return [x*(a+2),y+h+.69+x*x,0];
    };
    m.beam(q(j),q(j+1),.23,j%2?lagoon:dark);
  }
}

function moths(a:Prism,stage:Stage,mat:Paint){
  const pollen=new Ink(),rnd=random(a.leg.seed+41);
  pollen.kind=7;
  for(let i=0;i<(stage.low?53:99);i++){
    pollen.weight=rnd()*89.3;
    const x=26*rnd()-13,y=rnd()*12-5,z=rnd()*26-8,w=.017+rnd()*.035;
    const c=i%3?gold:tint(stage.theme.accent);
    pollen.quad([x-w,y,z],[x,y-w*1.73,z],[x+w,y,z],[x,y+w*1.73,z],c,pearl);
  }
  return pollen.flush('镜里浮尘',mat);
}

function railcar(c:number){
  const m=new Ink();
  for(let j=0;j<3;j++){
    const x=(j-1)*5.72;
    m.box(x,-.42,0,5.42,.86,1.67,lagoon);
    m.box(x,.44,0,5.41,1.05,1.64,c);
    m.box(x,1.01,0,5.6,.225,1.76,brass);
    for(let i=0;i<4;i++){
      m.box(x-1.96+i*1.333,.46,-.83,.98,.64,.043,gold);
      m.box(x-1.96+i*1.333,.46,-.86,.048,.65,.019,brass);
    }
    for(const s of [-1,1])m.beam([x+1.84*s,-.8,-.766],[x+1.84*s,-.8,.774],.305,coal,.305,8);
  }
  return m;
}

export function district(a:Prism,stage:Stage,mat:Paint){
  const station=a.leg.station,{pitch,center}=a.court;
  const accent=tint(stage.theme.accent),rnd=random(a.leg.seed+125),right=a.leg.choice===2?-1:1;
  const theme=mix(tint(stage.theme.petal),accent,.57);
  // Both the inner shore and the four exterior pockets sit outside the
  // playable galleries even when the player takes a long crossing.
  const groups=new Map<number,Ink>();
  const batch=(x:number,z:number,y=0,scale=1)=>{
    const k=Math.floor(x/42)*100+Math.floor(z/42);
    const m=groups.get(k)??new Ink();groups.set(k,m);m.place(x,y,z,scale);
    return m;
  };
  const shore=(x:number,z:number,tall:boolean)=>{
    const h=2.26+rnd()*(tall?11.5:4.18);
    const base=rnd()*4.52-4.26;
    const m=batch(x,z,base,.88+rnd()*.55);
    if(station===45){
      cloud(m,0,h-3.4,0,2.81+rnd()*2.61);
      if(tall)sun(m,0,h,1.86,.63);
    }else tower(m,station,accent,h,rnd(),stage.low);
  };
  for(let i=0;i<4;i++){
    const dx=[0,1,0,-1][i],dz=[1,0,-1,0][i];
    const point=(out:number,along:number)=>[center.x+right*pitch*(dx*along-dz*out),center.z+pitch*(dz*along+dx*out)] as const;
    if(stage.field){
      // Two independent kiosks per side, inside the ring of playable
      // bridges. Keep the axes and the space between the courts open.
      for(const side of [-1,1]){
        const [x,z]=point(1.48,side*1.13);
        const m=batch(x,z,-1.53,.716);
        if(station===45){
          cloud(m,0,0,0,3.14);sun(m,0,2.78,1.86,.63);
        }else tower(m,station,accent,3.25+1.31*rnd(),rnd(),stage.low,true);
      }
      continue;
    }
    for(let j=0;j<5;j++){
      const [x,z]=point(1.11+rnd()*.23,(j-2)*.571);
      shore(x,z,j%2===1);
    }
    for(let j=0;j<9;j++){
      const [x,z]=point(4.94+rnd()*.91,(j-4)*.73);
      shore(x,z,true);
    }
    for(let j=0;j<5;j++){
      const [x,z]=point(2.54+rnd()*1.06,-2.5-.43*j);
      shore(x,z,j%3===0);
    }
    for(let j=0;j<12;j++){
      const [x,z]=point(j%2?4.52:1.93,(rnd()-.5)*4.16);
      const m=batch(x,z,waterline+.24,.63+rnd()*.96);
      m.kind=8;m.weight=j;
      m.lathe(0,0,0,[[0,.54,bronze],[.106,.57,brass],[.163,.317,dark],[.233,.255,day],[.72,.241,pearl],[.758,.299,brass],[.813,0,dark]],6);
      m.ring(0,.028,0,.862,.051,lagoon,16);m.kind=1;
    }
  }
  const inner=batch(center.x,center.z,0,stage.field?.73:1);
  inner.lathe(0,-1,0,[[stage.field?-3.34:waterline-1,stage.field?0:7.8,dark],[-1,6.2,lagoon],[0,8.42,bronze],[.62,8.27,gold],[.66,0,lagoon]],24);
  pavilion(inner,accent,.1,!stage.field);
  const statue=relic(station).flush('镜庭中央 · '+a.leg.token,mat);
  statue.scaling.setAll(stage.field?2.83:5.25);statue.position.set(center.x,.29,-center.z);
  let train:ReturnType<Ink['flush']>|undefined;
  if([29,41,43].includes(station)){
    const m=batch(center.x,center.z+pitch*.816,2.9,stage.field?.62:1);
    m.box(0,-1.24,0,pitch*3.6,.28,1.78,brass);
    for(const x of [-1.61,-1.04,-.33,.33,1.04,1.61])m.box(x*pitch,-7.84,0,.516,13.24,.76,lagoon);
    train=railcar(theme).flush('没有司机的末班车',mat);
  }
  for(const [key,group] of groups)group.flush('镜庭 · '+key,mat).freezeWorldMatrix();
  quays(a,stage,mat);
  const flecks=moths(a,stage,mat);
  return ()=>{
    const t=a.ticks/60;
    if(train){
      train.position.set(center.x+Math.sin(t*.22)*pitch*(stage.field?.72:1.283),2.9,-center.z-pitch*.816);
    }
    statue.rotation.y=.45*Math.sin(.36*t);
    flecks.position.set(a.x,a.height,-a.z);
  };
}
