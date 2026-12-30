import {brass,curve,enamel,glass,gleam,glow,leaf,mix,oak,stone,weave,type Form,type V} from '../../block.ts';
import {origin,rim,shadow,sides,tau} from './carving.ts';

const {sin,cos,PI,hypot}=Math;
const bark=0x623f50,sunwood=0xb4795d,cream=0xffefce,gold=0xffc15b;
const blue=0x1b365c,ink=0x14233d;
export const ears:V=[-.014,1.307,.675];
export const perch:V=[-1.215,1.501,.389];

type Knot=[number,number,number,number];
// Vary diameter, bark ridges and branch tangent together, preserving a single
// continuous surface around the outside of each bend.
function bough(m:Form,line:Knot[]){
  const sample=(u:number,i:number):V=>{
    const a=line[Math.max(0,i-1)],b=line[Math.min(i+1,line.length-1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],length=hypot(dx,dy);
    const [x,y,z,width]=line[i];
    const r=width*(1+.13*sin(3*tau*u+i*.76)+.073*sin(5*tau*u));
    return [x+r*cos(u*tau)*dy/length,y-r*cos(u*tau)*dx/length,z+r*sin(u*tau)];
  };
  const n=line[0][3]>.072?14:8;
  m.grid(m.low?Math.round(n*.65):n,line.length-1,(u,v)=>{
    const i=Math.round(v*(line.length-1));
    return [sample(u,i),mix(bark,sunwood,.38+.12*v+.21*sin(u*tau*3+v*6)+.15*sin(tau*u+.4))];
  },oak);
  if(line[0][3]>.045){
    for(const u of [.154,.383]){
      const points=line.map((_,i)=>sample(u+.024*sin(i*.93),i)).slice(0,-1);
      m.tube(points,.006,u>.2?bark:sunwood,5,oak);
    }
  }
}

export function orchard(m:Form){
  shadow(m,[-1.54,.192,.306],.466,.394,0x7892af);
  m.lathe([-1.54,.187,.306],[[.254,0],[.354,.035],[.352,.116],[.416,.171],[.416,.215],[.355,.222],[.329,.164],[0,.165]],0x6b9eb0,16,stone);
  m.lathe([-1.54,.187,.306],[[.408,.156],[.428,.182],[.428,.215],[.401,.219]],gold,16,brass);
  m.ball([-1.54,.372,.306],[.379,.079,.369],0xa9c7dc,14,stone,0xf2faff);
  bough(m,[[-1.55,.365,.311,.186],[-1.546,.483,.312,.164],[-1.463,.675,.32,.13],[-1.445,.835,.311,.122],[-1.561,1.035,.283,.107],[-1.591,1.2,.267,.089],[-1.537,1.46,.234,.075],[-1.643,1.69,.211,.053],[-1.647,1.894,.19,.032],[-1.572,2.03,.182,.006]]);
  bough(m,[[-1.544,1.033,.287,.086],[-1.379,1.204,.362,.076],[-1.269,1.326,.379,.064],[-1.075,1.388,.385,.052],[-.905,1.417,.277,.028],[-.735,1.582,.253,.008]]);
  bough(m,[[-1.553,1.223,.289,.069],[-1.764,1.351,.351,.052],[-1.889,1.565,.368,.034],[-1.943,1.806,.328,.006]]);
  bough(m,[[-1.505,.931,.313,.064],[-1.335,1.003,.269,.049],[-1.158,1.016,.286,.043],[-1.028,1.163,.301,.021],[-.982,1.298,.246,.004]]);
  bough(m,[[-1.619,1.728,.218,.046],[-1.428,1.807,.213,.038],[-1.337,1.935,.168,.023],[-1.184,2.053,.144,.005]]);
  const twigs:V[][]=[
    [[-1.443,.75,.3],[-1.701,.916,.414],[-1.882,.942,.446],[-1.995,1.054,.429]],
    [[-1.697,.926,.408],[-1.743,1.035,.453],[-1.716,1.134,.431]],
    [[-1.85,1.5,.356],[-1.962,1.54,.334],[-2.032,1.648,.322]],
    [[-1.639,1.721,.216],[-1.773,1.845,.296],[-1.814,1.998,.28]],
    [[-1.334,1.936,.165],[-1.351,2.031,.195],[-1.437,2.142,.18]],
    [[-1.053,1.127,.308],[-.903,1.209,.341],[-.742,1.21,.334]],
    [[-.866,1.469,.274],[-.833,1.533,.239],[-.859,1.65,.221]],
    [[-1.177,1.35,.392],[-1.064,1.468,.287],[-1.047,1.544,.229]]
  ];
  for(const line of twigs){
    for(let i=1;i<line.length;i++)m.rod(line[i-1],line[i],.031/i,bark,.007/(i*.66),7,oak);
    const [x,y,z]=line[line.length-1];
    m.ball([x,y,z],[.017,.031,.015],0xc37a62,7,oak,0xffb783);
  }
  for(const [x,y,z,w] of [[-1.768,.963,.425,.127],[-1.221,1.061,.273,.104],[-1.422,1.829,.206,.091],[-1.873,1.571,.357,.057]]){
    m.ball([x,y,z],[w,.021,w*.47],0x9ebfdc,9,glass,0xfaffff);
  }
  for(let i=0;i<7;i++){
    const a=tau*i/7;
    m.rod([-1.53,.513,.321],[-1.54+.303*sin(a),.407,.315+.274*cos(a)],.063,bark,.018,8,oak);
  }
  rim(m,[-1.49,.728,.463],.039,.068,.014,bark,14,oak);
  m.ball([-1.49,.728,.45],[.033,.061,.017],0x4e3143,8,oak);
}

export const branchTips:V[]=[[-1.58,1.835,.22],[-1.843,1.413,.36],[-.93,1.326,.311],[-1.332,1.031,.291]];

function shoot(m:Form,at:V,a:number,b:number,tilt:number,width:number,length:number,color:number){
  m.group(at,[a,b,tilt],()=>{
    const p=(u:number,t:number):V=>{
      const d=(u-.5)*2;
      return [d*width*sin(PI*t)**.8,t*length,.039*sin(t*PI)-.036*t*t-.027*d*d*sin(PI*t)];
    };
    m.grid(m.low?2:4,m.low?4:6,(u,t)=>[p(u,t),mix(color,0xdff58b,.58*t)],leaf);
    if(!m.low)m.tube(curve(4,t=>p(.5,t*.91)),.003,0xedd775,4,leaf);
  });
}

export function green(m:Form,index:number){
  const n=index===0?13:9;
  const colors=[0x32846d,0x619446,0x429f7d,0x74b34e,0x307f66];
  for(let i=0;i<n;i++){
    const a=tau*i/n+.171*index,l=.147+.087*(.5+.5*cos(i*4.6+index*.73));
    const x=.052*cos(a),y=.059*sin(a);
    m.rod(origin,[x,y,0],.009,sunwood,.005,5,oak);
    shoot(m,[x,y,0],.513*cos(i*.774),sin(i*1.7)*.493,a-1.57,.048+.017*(i%2),l,colors[i%5]);
  }
  for(let i=0;i<3;i++)m.ball([.074*cos(i*2),.071*sin(i*2),.037],[.031,.024,.024],0xda8953,7,enamel,cream);
}

function wheat(m:Form,count:number){
  m.rod([0,-.316,0],[0,.085,0],.009,0xc57b37,.005,7,oak);
  for(let i=0;i<count;i++){
    const y=-i*.048;
    for(const s of sides)m.group([0,y,0],[0,(i%2)*.45,-s*(.46+i*.042)],()=>{
      m.ball([0,.044,0],[.029,.057,.026],i%2?0xe7903c:0xd88637,9,enamel,0xffed90);
      m.rod([0,.077,0],[0,.136,0],.005,gold,.001,5,brass);
    });
  }
}

export function sheaf(m:Form){
  shadow(m,[.224,.193,.673],.242,.166,0x7b8fa7);
  m.lathe([.218,.183,.67],[[.137,0],[.164,.039],[.163,.085],[.102,.144],[.073,.239],[.116,.267],[.117,.311],[.086,.317],[.082,.277],[0,.26]],0x396882,16,enamel);
  for(const y of [.25,.469])m.lathe([.218,y,.67],[[.135,-.016],[.155,0],[.136,.021]],gold,14,brass);
  gleam(m,[.218,.359,.77],.044,gold);
  m.tube([[.22,.451,.67],[.195,.642,.674],[.061,.926,.676],ears],.014,gold,8,brass);
  m.group(ears,[0,0,.24],()=>wheat(m,5));
  for(const s of sides){
    const p:V=[.177+s*.225,.969+s*.097,.68-.032*s];
    m.rod([.218,.464,.681],p,.011,0xdf8a34,.007,7,brass);
    m.group(p,[.18,0,-s*.44],()=>wheat(m,4));
    shoot(m,[.185,.592,.668],.32,.12,s*.865,.068,.328,0xc38a42);
    m.group([.198,.532,.716],[0,0,s*.565],()=>{
      rim(m,[s*.088,.018,0],.081,.043,.015,0xba4d56,12,weave);
      m.tri([0,0,0],[s*.074,-.183,.023],[s*.013,-.164,.027],0xbc3c54,0xec7963,weave);
    });
  }
  m.ball([.198,.536,.737],[.038,.032,.027],0x9a3c57,8,weave,0xed795e);
}

export function nest(m:Form){
  m.lathe(origin,[[.031,-.111],[.117,-.084],[.186,-.033],[.223,.024],[.185,.034],[.123,-.031],[0,-.048]],0x875438,14,oak);
  for(let j=0;j<5;j++){
    const r=.126+.021*j;
    m.tube(curve(m.low?14:22,t=>[r*cos(t*tau),-.073+j*.027+.019*sin(5*t*tau+j),r*sin(t*tau)]),.018,j%2?0xb77c41:0xddab69,6,oak);
  }
  for(let i=0;i<10;i++){
    m.group(origin,[0,tau*i/10,.06],()=>m.rod([-.106,-.05,.181],[.169,.061,.182],.013,sunwood,.006,6,oak));
  }
  m.group([.203,.028,.155],[0,.113,-1.213],()=>wheat(m,3));
}

export function swallow(m:Form){
  // Short head, plush cinnamon throat, long forked tail. Feet are centred on
  // the perch, so that both take-off and landing share the same contact line.
  m.group(origin,[0,0,-.265],()=>{
    m.ball([.023,.022,0],[.176,.107,.106],0x24416d,18,enamel,0x406a9c);
    m.ball([.012,-.004,0],[.142,.094,.101],0xefd2ae,16,0,0xfff8de);
    m.ball([-.114,.076,0],[.104,.105,.112],0x192846,18,enamel,0x375b8c);
    m.ball([-.163,.035,0],[.064,.07,.094],0xb64536,12,0,0xff9654);
    m.ball([-.181,.119,0],[.042,.04,.076],0xab3938,11,0,0xf39652);
    m.rod([-.185,.08,0],[-.296,.074,0],.043,ink,.002,9,brass);
    m.rod([-.205,.064,0],[-.287,.073,0],.021,0xe38e42,.002,7,brass);
    for(const s of sides){
      m.ball([-.147,.094,s*.095],[.028,.031,.023],0x101735,12,enamel);
      m.ball([-.157,.108,s*.113],[.009,.009,.009],0xffffff,8,glow);
      m.ball([-.137,.086,s*.117],[.005,.005,.003],0x77ddff,7,glass);
      m.tube([[-.112,.122,s*.101],[-.053,.126,s*.077],[-.016,.105,s*.052]],.007,0x89cfe4,6,glass);
      m.grid(3,7,(u,v)=>{
        const width=.065*(1-v*v)+.002,q=(u-.5)*2;
        return [[.111+v*.334,.049-.071*v+v**2*(.051+.092*s)+q*width*.613,s*(.014+.117*v*v+q*width)],mix(blue,ink,v)];
      },enamel);
    }
  });
  for(const s of sides){
    m.rod([.02,-.048,s*.046],[0,-.126,s*.05],.01,0x86483e,.008,7);
    m.rod([-.039,-.128,s*.051],[.026,-.128,s*.051],.009,0xa96141,.007,7);
  }
}

export function wing(m:Form,s:number){
  const point=(u:number,v:number):V=>{
    const sweep=-.052+.237*v*v;
    const breadth=(.165+.072*sin(v*PI))*(1-v**3);
    return [sweep+u*breadth,.062*sin(v*PI)-.017*u+.038*v*v,s*v*.327];
  };
  m.grid(m.low?4:8,m.low?6:10,(u,v)=>[point(u,v),mix(0x4479aa,ink,.14+v*.6+u*.22)],enamel);
  for(let j=0;j<5;j++){
    const w=j/5;
    m.grid(3,5,(u,v)=>{
      const [x,y,z]=point(.236+w*.845,.394-.057*j);
      const length=.291-j*.039;
      const spread=(u-.5)*(1-v*v*v);
      return [[x+v*(.159+.026*w)+.088*spread,y-.012+.033*v*v+.012*sin(PI*u),z+s*(length*v-.059*spread)],mix(0x36659a,ink,v*.861+j*.03)];
    },enamel);
  }
  for(const u of [.154,.41])m.tube(curve(6,t=>point(u,.13+.574*t)),.006,u>.3?0x6daace:cream,5);
}
