import {random,tau} from '../../voyage/base.ts';
import {Form,cloud,flower,mix,sky,squall,tile,water,type V} from './form.ts';

const {sin,cos,PI}=Math;
const straw=0xe9c664,shade=0x51865a,bark=0x835334,ivory=0xffebbb,navy=0x386166;

function mountain(m:Form,z:number,h:number,spread:number,pigment:number,salt:number){
  const rng=random(470+salt),n=m.low?68:100;
  const tops=Array.from({length:n+1},(_,i)=>{
    const x=(i/n-.5)*spread;
    return h+.29*sin(x*1.18+salt)+.56*cos(x*.675+salt)+.33*sin(.18*x-2.71*salt)+.12*rng();
  });
  m.grid(n,3,(u,v)=>{
    const x=(u-.5)*spread,k=Math.round(u*n);
    const y=-.25+v*(tops[k]+.25);
    const ridge=sin(1.11*x+v*.83+salt)+.5*sin(x*2.43+v*2.1);
    return [[x,y,z+ridge*.71+(1-v)*2.4],mix(0xc3dcd6,pigment,v*.82+.10*sin(x*1.1+v))];
  });
}

export function peaks(m:Form){
  m.face([-44,-18,-39],[44,-18,-39],[44,21,-39],[-44,21,-39],0xffffff,sky);
  mountain(m,-29,3.39,47,0x507ba9,4);
  mountain(m,-22,2.85,41,0x55889b,8);
  mountain(m,-16.8,2.03,33,0x548788,18);
}
export function clouds(m:Form){
  for(const [x,y,z,s] of [[-7.25,4.31,-20,1.24],[-2.84,3.13,-18,.64],[4.87,3.96,-18,1.12],
    [7.71,3.50,-20,.82],[.47,5.18,-22,.32],[2.61,3.36,-18,.31]]){
    // One scalloped volume per cloud, with translucent-looking warm edges
    // and a long, cool underside parallel to the ridgeline.
    m.grid(m.low?24:41,m.low?4:7,(u,v)=>{
      const wave=sin(PI*u)**.68;
      const puff=Math.sqrt(Math.abs(sin(u*12.8+x+.854*cos(11*u))));
      const height=.018+wave*(.15+.52*puff+.154*cos(u*10+x));
      const a=PI*v;
      return [[x+4.17*s*(u-.5),y+s*(height*(.43-.57*cos(a))-.047*wave),z+s*.77*height*sin(a)],
        mix(0xf8dabb,0xffffe7,.22+.76*v)];
    },cloud);
    m.ball([x+.224*s,y-.056*s,z+.12*s],[s*2.37,s*.079,s*.24],0xf3d5c2,10,cloud,0xfffbda);
    m.ball([x-1.84*s,y+.117*s,z+.11*s],[s*.604,s*.041,s*.19],0xffd7ad,8,cloud,0xfffbda);
  }
}
export function swifts(m:Form){
  for(let i=0;i<7;i++){
    const x=.54*i+.085*cos(i),y=.37*sin(i*.79)+.137*sin(i*2.5);
    const h=.117+.079*cos(i*1.67);
    m.tri([x,y,0],[x-.21,y+h,.01],[x-.08,y+.079,.06],0x48667a);
    m.tri([x,y,0],[x+.21,y+h*.49,-.015],[x+.06,y+.068,-.025],0x34516a);
  }
}

export function tree(m:Form,x:number,y:number,z:number,s:number,c:number,slender=false){
  const dark=mix(0x274f4a,c,.40);
  m.rod([x,y,z],[x-.052*s,y+.68*s,z],.061*s,bark,.025*s,6,0,false);
  if(slender){
    m.ball([x,y+.79*s,z],[.204*s,.646*s,.218*s],dark,9,squall,c);
    for(let j=0;j<4;j++){
      const a=.164*(1-.159*j);
      m.ball([x+(j%2?.098:-.079)*s,y+(.443+.225*j)*s,z+.122*s],[a*s,a*1.72*s,a*s],
        mix(dark,c,j/6),7,squall,mix(c,0xe0e443,.188+j*.09));
    }
    return;
  }
  for(const [u,v,w,r] of [[-.05,.95,-.061,.368],[-.277,.74,.031,.301],[.243,.75,.031,.36],[.037,.686,.23,.277]]){
    m.ball([x+s*u,y+s*v,z+s*w],[s*r,s*r*.94,s*r*.94],dark,9,squall,mix(c,0xe2e251,.25+v*.21));
    if(!m.low)m.ball([x+s*(u+.059),y+s*(v+.112),z+s*(w+.184)],[s*r*.61,s*r*.62,s*r*.54],
      mix(dark,c,.3),7,squall,mix(c,0xe2e251,.49));
  }
}

function ground(x:number,z:number){
  const far=(-z-5)/8;
  return .287+far*.99+.272*cos(.83*x+.41*z)+.153*sin(x*.322+1.15*z)+far*.26*cos(.43*x+1.3);
}

// The roof has a ridge, a visible underside and end grain on both eaves.
// Farmhouses keep the same silhouette as the cottage by the smoke.
export function cottage(m:Form,x:number,y:number,z:number,s:number,roof:number,detailed=false){
  const A=.78*s,B=.56*s,H=.786*s;
  const wall=0xffdfaa,timber=0x824839;
  m.block([x,y+H*.49,z],[2*A,H,2*B],wall);
  for(const [d,c] of [[-1,timber],[1,wall]]){
    const v=z+d*B;
    m.tri([x-A,y+H*.98,v],[x+A,y+H*.98,v],[x,y+H+s*.42,v],c);
  }
  for(const d of [-1,1]){
    m.group([x+.447*s*d,y+H+.206*s,z],[0,0,-d*.482],()=>{
      const t=.677*s;
      m.block([0,-.034*s,0],[1.065*s,.093*s,t*2],mix(roof,0x6f342a,.23));
      m.face([-.538*s,.015*s,t],[.538*s,.015*s,t],[.538*s,.015*s,-t],[-.538*s,.015*s,-t],roof,tile);
      if(detailed){
        for(const q of [-1,1])m.block([0,-.022*s,t*q],[1.09*s,.107*s,.061*s],timber);
        m.block([d*.519*s,-.03*s,0],[.061*s,.095*s,t*2.07],roof);
      }
    });
  }
  m.block([x,y+H+.466*s,z],[.095*s,.078*s,1.411*s],roof);
  const front=z+B;
  for(const d of [-1,1]){
    const px=x+d*.491*s;
    m.block([x+d*A,y+.454*s,z],[.021*s,.235*s,.284*s],navy);
    m.block([px,y+.443*s,front+.018*s],[.296*s,.283*s,.042*s],timber);
    m.block([px,y+.447*s,front+.046*s],[.235*s,.223*s,.026*s],detailed?0xffc14f:navy);
    if(detailed){
      m.block([px,y+.442*s,front+.066*s],[.022*s,.233*s,.022*s],timber);
      m.block([px,y+.443*s,front+.066*s],[.231*s,.027*s,.021*s],timber);
      m.block([px,y+.278*s,front+.087*s],[.352*s,.091*s,.145*s],0x77502c);
      for(let i=0;i<5;i++){
        m.ball([px+(i-2)*.059*s,y+.354*s,front+.128*s],[s*.045,s*.051,s*.045],i%2?0xf85b43:0xf9af29,6);
      }
      m.block([x+d*.75*s,y+.365*s,front],[s*.073,.787*s,s*.112],timber);
    }
  }
  m.block([x,y+.283*s,front+.015*s],[.295*s,.569*s,.069*s],navy);
  if(detailed){
    m.block([x,y+.064*s,z],[1.638*s,.133*s,1.183*s],0xba7955);
    m.block([x,y+.08*s,front+.139*s],[.382*s,.161*s,.207*s],0xb09677);
    m.block([x,y+.325*s,front+.051*s],[.236*s,.434*s,.018*s],0x528c82);
    m.ball([x+.076*s,y+.32*s,front+.082*s],[.025*s,.025*s,.015*s],0xe89c42,8);
    m.rod([x,y+.913*s,front],[x,y+.913*s,front+.05*s],.127*s,timber,.127*s,16);
    m.rod([x,y+.913*s,front+.052*s],[x,y+.913*s,front+.059*s],.098*s,0xffc157,.098*s,15);
    m.block([x,y+.913*s,front+.074*s],[.027*s,.203*s,.014*s],timber);
    m.block([x,y+.913*s,front+.074*s],[.205*s,.027*s,.014*s],timber);
    m.block([x,y+.715*s,front+.015*s],[1.65*s,.055*s,.071*s],timber);
    for(const d of [-1,1]){
      m.group([x+d*.42*s,y+.593*s,front+.125*s],[.23,0,0],()=>{
        m.block([0,0,0],[.445*s,.033*s,.288*s],roof);
      });
    }
  }
}

export function hamlet(m:Form){
  const rng=random(531);
  m.grid(m.low?63:104,m.low?9:15,(u,v)=>{
    const x=-10+42*u,z=-5-9*v,h=ground(x,z);
    const t=.5+.32*cos(x*.82-z*1.8)+.154*sin(x*3.3);
    return [[x,h,z],mix(0x67a55d,0xdad977,t)];
  });
  const homes=[-5.34,-3.93,-1.15,1.39,2.68,7.97,9.15,11.62,13.42,14.28,18.93,20.19,23.37,25.2];
  for(let j=0;j<homes.length;j++){
    const x=homes[j],z=-11.36+1.1*sin(j*4.13)+.42*cos(j*1.2);
    const scale=.432+.327*rng();
    m.group([x,ground(x,z)-.083,z],[0,.87*cos(j*2.13),0],()=>{
      cottage(m,0,0,0,scale,[0xcc6940,0x548795,0x985542,0xce8745][j%4]);
      if(j%2)m.block([.29*scale,scale,.112*scale],[.16*scale,.543*scale,.163*scale],0xa25e41);
    });
    if(j%3!==1){
      const v=x-.94;
      tree(m,v,ground(v,z)-.036,z,.692+rng()*.59,0x72aa56,j%2===1);
    }
  }
  for(let i=0;i<(m.low?21:33);i++){
    const x=rng()*33-6.1,z=-7.3-rng()*2.41,y=ground(x,z);
    m.ball([x,y+.071,z],[.431,.191+rng()*.187,.271],0x427e65,7,squall,0xb8d170);
  }
  // Bands of rape blossoms trace the curved contours instead of a tiled plane.
  for(let i=0;i<4;i++){
    m.grid(m.low?76:116,2,(u,v)=>{
      const x=31*u-5.7,z=-6.35-i*.546-.36*v+.68*cos(.74*x+.13*i);
      return [[x,ground(x,z)+.039,z],mix(0x94c246,0xffd556,.39+.46*cos(x*.62+v))];
    });
  }
}

export function pasture(m:Form){
  // A lake under the flying flock. Both banks close the ends of the water.
  m.face([-5,-.104,-1.69],[32,-.104,-1.69],[32,-.104,-6.3],[-5,-.104,-6.3],0xa6c346);
  m.grid(32,3,(u,v)=>{
    const a=.141+1.89*sin(PI*u)**.49;
    return [[4.23+5.94*u,.94,-4.28+(1-2*v)*a],mix(0x45b5ba,0x9bdfd0,v)];
  },water);
  const land=(x:number,z:number)=>{
    const r=Math.hypot((7.2-x)/2.87,(z+4.22)/1.82);
    const lake=.694*Math.exp(-((r-1)**2)*14)*Math.min(1,Math.max(0,(-z-2.38)*.76));
    const mound=Math.exp(-((x-14.4)**2*.45+(z+4.41)**2*.74));
    return .45+.4*mound+.115*cos(1.01*x+z*.6)+.099*sin(1.66*z-.63*x)+lake;
  };
  m.grid(m.low?74:124,m.low?9:17,(u,v)=>{
    const x=-4.96+36.9*u,z=-1.36-4.72*v;
    return [[x,land(x,z),z],mix(shade,0xd9d75b,.59+.27*cos(x+z*3.83)+.11*sin(z*4.47-x))];
  });
  for(const [x,z,s,c] of [[-2.29,-4.5,1.51,0x8ca846],[2.71,-4.84,1.1,0x83aa3c],[3.43,-4.16,1.54,0x51834a],
    [10.61,-4.72,1.34,0x82b847],[11.29,-5.17,1.47,0x73b35d],[17.51,-5.13,1.23,0x7ba655],
    [18.29,-4.72,1.47,0x4b7951],[19.93,-4.86,1.19,0xa0bc57],[23.336,-5.09,1.34,0x67ab55],
    [23.736,-5.27,1.13,0x87b34e],[29.292,-5.38,1.61,0x59895e]]){
    tree(m,x,land(x,z)-.106,z,s,c,x>10.4&&x<24);
  }
  const rng=random(1491);
  for(let i=0;i<(m.low?108:208);i++){
    const x=rng()*32-3,z=-2.77-rng()*1.31,y=land(x,z);
    if(x>4.4&&x<9.93)continue;
    daisy(m,x,y,z,rng()*.081+.055,i%3?0xffd34d:ivory);
  }
  // Small highlights crossing the lake in front of the goose.
  for(let i=0;i<31;i++){
    const x=4.793+rng()*4.69,z=-3.02-rng()*2.37,a=rng()*.193+.031,y=.944;
    if(Math.hypot((7.2-x)/2.87,(z+4.22)/1.82)<.82)m.tri([x-a,y,z],[x,y+.019,z],[x+a,y,z],0xfff9c3);
  }
}

export function daisy(m:Form,x:number,y:number,z:number,r:number,c:number){
  const h=y+r*2.13;
  const p:V=[x,h,z],a=r*.64;
  m.tri([x-.012,y,z],[x+.012,y,z],[x,h,z],0x45653f,0x8ebb46);
  m.tri([x,y+r*.51,z],[x-r*.42,y+r*1.36,z],[x-.82*r,y+1.35*r,z],0x649435,0xaacf51);
  for(let i=0;i<5;i++){
    const t=tau*i/5;
    const point=(v:number,w:number):V=>[x+a*w*sin(t+v),h+a*w*cos(t+v),z-.013*w+.014*cos(t)];
    m.face(p,point(-.52,.76),point(0,1.136),point(.52,.76),c,flower,mix(c,0xfff8b7,.37));
  }
  m.face([x-a*.34,h-a*.227,z+.021],[x+a*.38,h-a*.236,z+.021],
    [x+a*.26,h+a*.332,z+.021],[x-a*.31,h+a*.357,z+.021],0xd36a2b,flower,0xffb630);
}
export const hedgeWidth=8.64;
export function hedge(m:Form){
  const rng=random(8181);
  const n=12;
  for(let i=0;i<n;i++){
    const x=-hedgeWidth*.5+i*hedgeWidth/n,z=-2.212;
    const h=.953+.074*rng();
    m.block([x,(h+.25)*.5,z],[.089,h-.25,.078],0x9d6441);
    m.block([x,h,z],[.112,.039,.096],straw);
    if(!m.low)m.ball([x,h-.095,z+.052],[.014,.014,.009],navy,6);
  }
  for(const h of [.738,.879])m.block([0,h,-2.253],[hedgeWidth,.061,.053],0xc8934e);
  m.grid(32,3,(u,v)=>{
    const x=(u-.5)*hedgeWidth,z=-1.175-1.53*v,k=cos(tau*u*3+v*2);
    return [[x,.571+.075*k,z],mix(0x65a34c,0xcdd346,.65+.32*k)];
  });
  for(let i=0;i<(m.low?66:116);i++){
    const x=rng()*hedgeWidth-hedgeWidth*.5,z=-2.05+.67*rng(),y=.534,h=.232+rng()*.341;
    m.tri([x-.041,y,z],[x+.041,y,z],[x+.16*rng(),y+h*.87,z+.016],0x408343,0xcddd56);
    m.tri([x-.043,y,z],[x+.043,y,z],[x-.104*rng(),y+h*.66,z+.018],0x3c743f,0x90b344);
    if(i%3===0)continue;
    const color=[0xffcb26,0xf8aa20,ivory,0xed7850,0xffd02e][i%5];
    daisy(m,x,.54+h*.59,z,.078*rng()+.039,color);
  }
}
