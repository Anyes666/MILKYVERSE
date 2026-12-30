import {brass,curve,enamel,gleam,mix,oak,plank,weave,type Form,type V} from '../../block.ts';
import {bow,button} from './silks.ts';
import {blossom,honey,ivory,shadow,tau} from './details.ts';

const {sin,cos,PI}=Math;
const chestnut=0x8f4a41, caramel=0xcf7951, cream=0xffd59c;
export const silk=0xff4775;
const aqua=0x208e89, deep=0x165b65, sky=0x80e4c0;
export const table:V=[0,.811,.523],tilt=-.921,slant=.076;
export const nest:V=[1.725,.622,.452],hub:V=[-1.706,1.012,.632];

// Coordinates on the sloped drawing board. Rotating the scarf in its own
// plane keeps the needle, the button loops and the lining in registration.
export function onScarf(x:number,y:number,z:number):V{
  const v=x*sin(slant)+y*cos(slant);
  return [x*cos(slant)-y*sin(slant),table[1]+v*cos(tilt)-z*sin(tilt),table[2]+v*sin(tilt)+z*cos(tilt)];
}

function cabinet(m:Form){
  m.box([0,.319,.363],[3.812,.58,.618],.087,chestnut,plank,.028);
  m.box([0,.08,.381],[3.867,.145,.649],.051,0x67414c,plank);
  m.box([0,.444,.516],[3.93,.073,.847],.031,chestnut,plank);
  m.box([0,.498,.518],[3.996,.072,.91],.035,caramel,plank);
  m.box([0,.532,.508],[3.968,.033,.914],.016,cream,plank);
  for(const s of [-1,1]){
    const x=s*1.725;
    m.rod([x,.023,.729],[x,.462,.729],.067,caramel,.09,9,oak);
    m.rod([x,.315,.729],[x,.397,.729],.091,honey,.096,9,brass);
    m.ball([x,.102,.729],[.104,.086,.104],chestnut,9,oak,cream);
    m.box([x,.581,.454],[.572,.088,.731],.033,caramel,plank);
    m.box([x,.581,.827],[.473,.039,.023],.015,honey,brass);
    m.rod([x,.18,.05],[x,.805,.05],.043,caramel,.053,8,oak);
    // Two drawers behind the sloping board with brass drop-pulls.
    m.box([s*.747,.265,.676],[1.43,.277,.099],.05,0xe78d6b,plank);
    m.frame([s*.747,.265,.731],1.34,.208,.053,[[0,0,chestnut],[-.02,0,cream]],3);
    for(const d of [-1,1])m.ball([s*.747+d*.099,.297,.755],[.038,.037,.032],honey,8,brass);
    m.tube(curve(10,t=>[s*.747+.103*cos(PI*t),.291-.095*sin(PI*t),.775]),.018,honey,6,brass);
    m.rod([s*1.199,.519,.13],[s*1.199,1.078,.107],.056,chestnut,.054,7,oak);
  }
  m.group(table,[tilt,0,0],()=>{
    m.box([0,0,-.048],[2.907,1.023,.095],.065,caramel,plank,.021);
    m.box([0,0,-.005],[2.861,.984,.025],.057,cream,plank);
    m.box([0,-.465,.013],[2.858,.085,.029],.019,0xffbc54,plank);
    for(let i=-26;i<=26;i++){
      if(m.low&&i%2)continue;
      m.block([i*.052,-.452,.029],[i%5?.006:.013,i%5?.023:.055,.005],chestnut);
    }
  });
}

function basket(m:Form){
  m.group(nest,[0,0,0],()=>{
    m.ball([0,.004,0],[.254,.009,.229],0x9e5150,10);
    m.lathe([0,0,0],[[.16,.003],[.205,.061],[.247,.289],[.263,.323],[.25,.348],
      [.227,.342],[.202,.166],[0,.145]],caramel,20,weave);
    const n=m.low?14:21;
    for(let i=0;i<n;i++){
      const a=tau*i/n,x=sin(a),z=cos(a);
      m.rod([.189*x,.056,.189*z],[.252*x,.323,.252*z],.012,honey,.014,5,weave);
    }
    for(let j=0;j<6;j++){
      const r=.199+j*.012;
      m.tube(curve(m.low?20:42,t=>[r*sin(tau*t),.063+j*.048+.006*sin(tau*t*n*.5),r*cos(tau*t)]),
        .018,j%2?0xedab66:0xd3894b,5,weave);
    }
    for(const s of [-1,1]){
      m.tube(curve(m.low?20:48,t=>[.261*sin(tau*t),.33+s*.014*sin(tau*t*9),.261*cos(tau*t)]),
        .016,s>0?cream:honey,5,weave);
      m.ball([s*.105,.296,-.039],[.135,.136,.159],s>0?sky:0xfe8993,11,weave,ivory);
      m.group([s*.081,.352,.032],[.05,0,s>0?-.177:.309],()=>{
        if(s>0){
          m.ball([0,.224,0],[.087,.29,.069],0xffdeb0,13,weave,ivory);
          m.ball([0,.229,.048],[.052,.231,.035],0xff9992,11,weave,0xffb9a5);
          return;
        }
        // The short ear folds forwards over the rim, exposing its lining.
        m.grid(m.low?9:16,m.low?7:12,(u,v)=>{
          const r=.017+sin(PI*v)**.46,a=u*tau,q=v*.718*PI;
          const normal=Math.atan2(.169*sin(q),.325*cos(q));
          const x=.094*sin(a)*r-.061*v*v;
          const y=.325*sin(q)-.031-.054*cos(a)*r*sin(normal);
          const z=.054*cos(a)*r*cos(normal)+.169*(1-cos(q));
          const inside=cos(a)>.46&&v>.117&&v<.87;
          return [[x,y,z],inside?0xff9e97:ivory];
        },weave);
      });
    }
    bow(m,[0,.298,.266],.104,0xff8ba1);
  });
}

export function crank(m:Form){
  m.rod([0,0,-.153],[0,0,.037],.061,honey,.056,12,brass);
  m.group([0,0,0],[PI*.5,0,0],()=>{
    m.lathe([0,0,0],[[.178,-.044],[.225,-.044],[.244,-.027],[.245,.029],[.228,.047],
      [.187,.047],[.175,.027],[.175,-.044]],0xe69a46,24,brass);
    m.lathe([0,0,0],[[.225,.048],[.205,.048]],ivory,24,brass);
  });
  for(let i=0;i<5;i++){
    m.group([0,0,0],[0,0,i*tau/5],()=>{
      m.rod([0,.025,0],[0,.182,0],.019,honey,.028,7,brass);
      m.ball([0,.151,.017],[.033,.046,.018],cream,7,brass);
    });
  }
  button(m,[0,0,.042],.087,honey,shadow);
  m.rod([.209,0,.026],[.209,0,.115],.022,chestnut,.025,8,brass);
  m.rod([.209,0,.11],[.209,0,.207],.046,0xb33855,.041,10,enamel);
  m.ball([.209,0,.205],[.042,.042,.044],0xea5267,10,enamel,ivory);
}

export function bobbin(m:Form){
  m.group([0,0,0],[PI/2,0,0],()=>{
    m.lathe([0,0,0],[[0,-.19],[.155,-.19],[.172,-.17],[.171,-.147],
      [.101,-.139],[.101,.146],[.165,.148],[.172,.168],[.151,.181],[0,.181]],honey,18,plank);
    m.lathe([0,0,0],[[.137,-.142],[.135,.145]],silk,16,weave);
    for(let i=0;i<7;i++)m.tube(curve(m.low?9:16,t=>[
      .136*sin(tau*t),.262*(t+i)/7-.13,.136*cos(tau*t)
    ]),.019,i%2?0xf53f68:0xff91a3,5,weave);
    m.rod([0,.184,0],[0,.204,0],.075,0xc66448,.064,11,oak);
    m.rod([0,.205,0],[0,.211,0],.043,shadow,.043,11,oak);
    m.rod([0,.205,0],[0,.22,0],.024,honey,.027,9,brass);
    m.ball([.081,.185,.058],[.031,.01,.031],chestnut,8);
  });
}

export function bench(m:Form){
  cabinet(m);
  basket(m);
  m.box([-1.716,.85,.401],[.336,.472,.265],.088,deep,enamel,.032);
  m.box([-1.721,.699,.428],[.449,.144,.41],.056,aqua,enamel);
  m.rod([-1.724,.935,.399],[-1.705,1.274,.278],.106,deep,.083,9,enamel);
  m.box([-1.452,1.243,.26],[.585,.208,.187],.098,aqua,enamel,.038);
  m.block([-1.405,1.235,.355],[.361,.022,.012],honey,brass);
  m.ball([-1.214,1.245,.26],[.099,.123,.112],aqua,12,enamel,sky);
  m.rod([-1.21,1.222,.26],[-1.21,1.01,.26],.019,honey,.008,7,brass);
  m.rod([-.265,.79,.031],[-.265,1.289,-.024],.031,chestnut,.03,7,oak);
  m.rod([-.265,1.289,-.024],[.203,1.289,.241],.025,honey,.02,8,brass);
  // Draw the thread off the winding tangentially. The spool moves a little
  // along its axle, keeping this point on the cotton rather than on the cap.
  m.tube([[-.071,1.372,.18],[-.089,1.336,.222],[-.099,1.29,.232],[-.089,1.211,.229],
    [-.059,1.094,.297],[-.011,.952,.435],onScarf(0,0,.076)],.016,silk,6,weave);
  m.group(table,[tilt,0,0],()=>m.group([0,0,0],[0,0,slant],()=>scarf(m)));
}

export const fasteners:V[]=[[-.384,-.091,.056],[-.739,.066,.056],[-1.085,-.044,.056]];
function scarf(m:Form){
  // Dark underfold, selvedge and embroidered double stripe.
  m.box([0,0,.024],[2.606,.712,.035],.073,deep,weave,.012);
  m.box([0,0,.043],[2.587,.7,.024],.067,aqua,weave,.011);
  m.grid(m.low?12:25,6,(u,v)=>[[2.375*(u-.5),.562*(v-.5),.0561],
    mix(aqua,sky,.14+.077*sin(u*18+v)+.06*cos(v*5.17))],weave);
  for(const s of [-1,1]){
    m.block([0,s*.319,.056],[2.49,.026,.004],sky,weave);
    m.block([0,s*.292,.057],[2.49,.01,.004],ivory,weave);
    for(let i=-6;i<=6;i++){
      const y=i*.044;
      m.tube([[s*1.276,y,.039],[s*1.313,y+.01,.04],[s*(1.37+.019*sin(i)),y-.01,.024]],
        .015,i%2?sky:ivory,5,weave);
    }
    for(let k=0;k<3;k++)m.block([s*(1.19+k*.028),0,.056],[.014,.57,.004],k===1?honey:sky,weave);
    if(!m.low)for(let j=-14;j<=14;j++)m.block([j*.08,s*.334,.06],[.041,.01,.004],deep);
  }
  for(let i=-2;i<=2;i++)m.block([i*.088,.005,.061],[.057,.017,.007],ivory,weave);
  for(const p of fasteners){
    m.ball([p[0]+.013,p[1]-.014,.057],[.119,.118,.003],deep,9);
    button(m,p,.108,0xf4ac5a,chestnut);
  }
  for(const [x,y] of [[-.508,.193],[-.876,-.181],[-.209,-.212]]){
    blossom(m,[x,y,.064],.059,ivory,x);
    gleam(m,[x+.079,y+.032,.065],.023,honey);
  }
}

export function pocket(m:Form){
  m.box([0,0,.016],[.731,.474,.03],.089,deep,weave);
  m.grid(m.low?8:16,m.low?5:8,(u,v)=>{
    const f=sin(u*PI),puff=f*(.14*sin(v*2.21)+.035*v);
    return [[(u-.5)*.682,(v-.5)*.42-.043*f*v,.022+puff],mix(0x34b9ab,sky,.11+f*v*.45)];
  },weave);
  m.tube(curve(18,t=>[(t-.5)*.682,.21-.043*sin(PI*t),.022+.147*sin(PI*t)]),.022,ivory,7,weave);
  for(const s of [-1,1]){
    m.tube([[s*.34,.206,.024],[s*.34,-.14,.024],[s*.31,-.2,.024],[s*.21,-.21,.024]],.012,sky,5,weave);
    if(!m.low)for(let i=-2;i<=2;i++)m.block([s*.323,i*.068,.044],[.012,.042,.007],ivory);
  }
  bow(m,[0,-.026,.159],.087,0xf36c77);
}
