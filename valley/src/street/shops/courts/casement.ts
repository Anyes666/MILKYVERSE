import {brass,curve,enamel,glass,gleam,glow,mix,oak,plank,stone,weave,type Form,type Pair,type V} from '../../block.ts';
import {origin,relief,shadow,sides,tau} from './carving.ts';

const {sin,cos,PI}=Math;
const gold=0xf5be60,walnut=0x7f4143,oakLight=0xd88b51,oakDark=0xa8553e,teal=0x397b92;
const pearl=0xedfcff,white=0xfffaf0,ice=0x8acadc;

export function sill(m:Form){
  shadow(m,[-.118,.193,.368],.558,.193,0x7897bc);
  m.box([-.132,.237,.382],[1.01,.097,.225],.034,0x769fbf,stone,.013,2);
  m.box([-.132,.289,.384],[1.048,.048,.242],.021,pearl,stone,.01,2);
  m.block([-.132,.256,.499],[.946,.014,.009],gold,brass);
  for(const x of [-.555,.291]){
    m.lathe([x,.314,.344],[[.058,0],[.062,.055],[.044,.082],[.03,.637],[.05,.669],[.043,.701],[0,.745]],teal,10,enamel);
    m.ball([x,1.051,.344],[.043,.061,.043],gold,10,brass);
    for(const y of [.414,.913]){
      m.rod([x,y,.344],[x,y+.064,.344],.048,gold,.048,10,brass);
    }
  }
}

export function sash(m:Form){
  const x=.423,y=.447;
  m.box([x,y,0],[.807,.872,.052],.144,teal,enamel,.012,5);
  m.group([x,y,-.026],[0,PI,0],()=>{
    m.box(origin,[.727,.79,.014],.125,0x488eaa,glass,.004,4);
    m.frame(origin,.732,.798,.125,[[.019,0,gold,brass],[.006,.015,gold,brass],[-.005,.015,pearl,brass]],4);
  });
  m.frame([x,y,0],.771,.836,.137,[[.016,.018,gold,brass],[.014,.04,gold,brass],[0,.048,white,brass],[-.016,.041,gold,brass],[-.026,.031,teal,enamel]],5);
  m.box([x,y,.028],[.73,.799,.012],.118,0x4486a8,glass,.004,5);
  // Long reflections stay on the pane after the frost is wiped away.
  for(const [u,v,h] of [[-.213,.096,.138],[-.158,.091,.097],[.162,-.146,.151]]){
    m.group([x+u,y+v,.036],[0,0,-.741],()=>{
      m.box(origin,[.014,h,.003],.006,0xb7e7ef,glass,.001,2);
    });
  }
  for(const s of sides)for(const t of sides){
    m.group([x+s*.267,y+t*.287,.042],[0,0,Math.atan2(-s,t)],()=>{
      m.tube([[-.09,.07,0],[0,0,0],[.09,.07,0]],.009,gold,5,brass);
      gleam(m,[0,.04,.006],.035,white);
    });
  }
  m.rod([.765,.393,.059],[.765,.536,.059],.022,gold,.025,9,brass);
  m.ball([.765,.547,.059],[.03,.03,.03],white,9,enamel);
}

// Each half has a ragged melt line. Anchoring the outermost edge preserves
// the frosty corners as the two fronts separate across the pane.
export function iceFern(m:Form,side:number){
  const w=.334;
  m.grid(m.low?10:22,7,(u,v)=>{
    const border=.333-.058*v**6;
    const y=v*.378+(1-v)*(.01*sin(u*20)+.012*sin(9*u))*side;
    return [[(u*2-1)*border,side*(y-.377),0],mix(ice,pearl,v*.86+.085*sin(u*12))];
  },glass);
  const fern=(x:number,y:number,angle:number,height:number)=>{
    m.group([x,side*y,.007],[0,0,side*angle],()=>{
      m.rod(origin,[0,-side*height,0],.009,pearl,.003,6,glass);
      for(const s of sides)for(let i=0;i<4;i++){
        const l=height*(.286-i*.047);
        m.tri([0,-side*height*(.102+i*.196),0],[s*l,-side*(height*(.264+i*.196)+l*.063),.002],[0,-side*height*(.246+i*.196),0],white,0xb1e4eb,glass);
      }
    });
  };
  fern(-w*.8,-.057,.62,.283);fern(w*.804,-.052,-.43,.216);
  if(!m.low){fern(-.064,-.02,.25,.147);fern(.134,-.052,-.53,.208);}
  for(let i=0;i<7;i++)gleam(m,[-.263+.083*i,side*(-.065-.206*(.5+.5*cos(i*3.7))),.016],.019+.018*(i%2),white);
}

export function swipe(m:Form){
  for(let i=0;i<7;i++){
    const x=(i-3)*.087;
    m.ball([x,.01*sin(i*4),0],[.043,.013+.017*sin(i*4)**2,.014],0xdaeff9,8,glass,white);
  }
  gleam(m,[.211,.029,.026],.052,white);
}

export function chair(m:Form){
  shadow(m,[0,.011,.004],.421,.327,0xa68a84,22);
  for(const x of [-.267,.267])for(const z of [-.206,.206]){
    m.lathe([x,0,z],[[.035,0],[.043,.034],[.038,.069],[.024,.098],[.036,.269],[.054,.311],[.043,.358],[.041,.443]],oakDark,10,oak);
    m.rod([x,.079,z],[x,.095,z],.032,gold,.032,9,brass);
  }
  for(const s of sides){
    m.rod([s*.267,.179,-.208],[s*.267,.179,.208],.021,oakLight,.021,8,plank);
    m.box([s*.266,.389,0],[.061,.097,.469],.019,walnut,oak);
    m.rod([s*.267,.432,-.21],[s*.267,1.051,-.269],.037,oakDark,.043,10,oak);
    m.ball([s*.267,1.054,-.269],[.045,.061,.046],oakLight,10,oak,0xffc579);
    m.rod([s*.267,1.001,-.267],[s*.267,1.027,-.269],.048,gold,.048,10,brass);
  }
  m.rod([-.267,.166,0],[.267,.166,0],.018,oakLight,.018,8,plank);
  m.box([0,.393,.207],[.556,.089,.048],.021,oakDark,plank);
  m.box([0,.445,0],[.677,.071,.547],.032,oakLight,plank,.015,4);
  m.box([0,.421,.015],[.652,.025,.549],.012,walnut,plank,.009,2);
  for(let i=-2;i<=2;i++){
    const x=i*.091;
    m.group([x,.469,-.214],[-.102,0,0],()=>{
      m.lathe(origin,[[.024,0],[.028,.074],[.018,.136],[.025,.215],[.022,.263],[.014,.31],[.025,.463]],i%2?oakDark:oakLight,9,oak);
    });
  }
  const back:Pair[]=[[-.268,.907],[-.148,.916],[0,.95],[.148,.916],[.268,.907],[.268,.993],[.134,1.034],[0,1.053],[-.134,1.034],[-.268,.993]];
  relief(m,[0,0,-.221],back,.08,oakLight,plank);
  m.tube([[-.244,.985,-.214],[-.129,1.016,-.214],[0,1.035,-.214],[.129,1.016,-.214],[.244,.985,-.214]],.01,gold,6,brass);
  cape(m);
}

function cape(m:Form){
  // Draped across the crest, down the inner back, over the seat and off the
  // near edge. Folds change direction with the chair, including the hem.
  const rows=[
    [.692,-.391,.159,.139],[.92,-.384,.151,.176],[1.116,-.346,.149,.192],[1.15,-.256,.139,.196],
    [1.106,-.148,.127,.19],[.879,-.113,.129,.177],[.604,-.087,.116,.169],[.542,-.041,.126,.206],
    [.53,.103,.132,.209],[.528,.252,.136,.201],[.494,.331,.146,.204],[.354,.35,.146,.204],[.262,.358,.141,.219]
  ];
  const at=(u:number,i:number):V=>{
    const [y,z,x,r]=rows[i],a=u*2-1;
    const fold=.031*sin(u*17+i*.19)+.019*sin(u*31-i*.13);
    const seat=i>=7&&i<=9;
    return [x+a*r+.014*cos(i*1.1),y+(seat||i===3?fold*.67:0)-(i>10?.045*a*a+.017*cos(u*14):0),z+(seat||i===3?.008:fold)];
  };
  m.grid(m.low?15:28,rows.length-1,(u,v)=>{
    const i=Math.round(v*(rows.length-1));
    const tone=(.62+.22*sin(u*17+i*.19)+.14*sin(u*31-i*.13));
    return [at(u,i),mix(0xb2c9e3,white,tone)];
  },weave);
  for(const u of [.017,.984])m.tube(rows.map((_,i)=>at(u,i)),.009,gold,6,brass);
  m.tube(curve(m.low?12:24,u=>at(u,12)),.014,white,6,weave);
  m.tube(curve(m.low?12:24,u=>at(u,11)),.009,gold,6,brass);
  m.ball([-.04,.975,-.096],[.049,.055,.036],gold,10,brass);
  m.ball([-.04,.975,-.071],[.035,.04,.019],teal,9,glass,0x8eefeb);
  gleam(m,[-.046,.989,-.051],.016,white);
  // The embroidery follows the folds rather than spanning the high points.
  const stitch=(u:number,v:number):V=>{
    const i=Math.floor(v),a=at(u,i),b=at(u,i+1),t=v-i;
    return [a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t,a[2]*(1-t)+b[2]*t+.009];
  };
  const stem=(t:number)=>.467+.121*sin(PI*t);
  m.tube(curve(12,t=>stitch(stem(t),4.88+1.148*t)),.005,0x638db8,5,weave);
  for(const s of sides)for(let i=0;i<4;i++){
    const t=.186+.207*i;
    m.tube(curve(4,u=>stitch(stem(t-.151*u)+s*u*(.137+.06*sin(PI*t)),4.88+1.148*t-.165*u)),.005,0x638db8,5,weave);
  }
  m.tube(curve(20,t=>stitch(.015+.97*t,10.59-.123*cos(6*t*PI))),.009,0x75aecf,5,weave);
  for(let i=0;i<6;i++)gleam(m,stitch(.1+.16*i,10.8),.022,white);
  for(let i=0;i<3;i++){
    const p=at(.2+.25*i,11);
    gleam(m,[p[0],p[1]-.034,p[2]+.018],.027,gold);
  }
}

export function mittens(m:Form){
  for(const s of sides)m.group([s*.095,0,0],[-.12,0,-s*.06],()=>{
    shadow(m,[0,.003,.002],.092,.13,0x5982a2);
    m.ball([0,.052,0],[.066,.053,.123],0xb33e61,12,weave,0xff8268);
    m.group([s*.073,.053,.004],[0,.506*s,0],()=>{
      m.ball(origin,[.032,.039,.063],0xc44763,9,weave,0xff9276);
    });
    m.box([0,.073,-.093],[.139,.087,.063],.029,white,weave,.012,3);
    m.block([0,.097,-.056],[.113,.017,.021],0xca6557,weave);
    m.group([0,.109,.01],[-1.38,0,0],()=>gleam(m,origin,.048,white));
  });
}

export function sunshine(m:Form){
  const n=m.low?20:32;
  const point=(i:number,r:number):V=>[.784*r*cos(i*tau/n),0,.419*r*sin(i*tau/n)];
  for(let i=0;i<n;i++){
    m.tri(origin,point(i+1,1),point(i,1),0xffebbb,0xffdc90,glow);
  }
}

export function crownSilhouette(m:Form){
  // The crown is foreshortened on the empty tread as the chair slides away.
  const c=0x6c6a98;
  const profile:Pair[]=[[-.217,-.12],[-.25,.192],[-.125,.029],[0,.282],[.125,.029],[.25,.192],[.217,-.12],[0,-.14]];
  m.foil(origin,profile,c);
  for(const [x,y] of [[-.25,.192],[0,.282],[.25,.192]])m.ball([x,y,.001],[.027,.036,.003],c,7);
  m.foil(origin,[[-.217,-.155],[0,-.184],[.217,-.155],[.217,-.192],[0,-.222],[-.217,-.192]],c);
}
