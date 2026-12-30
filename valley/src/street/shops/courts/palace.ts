import {brass,curve,enamel,glass,gleam,glow,mix,stone,weave,type Form,type Pair,type V} from '../../block.ts';
import {origin,relief,rim,sides,tau,turn} from './carving.ts';

const {sin,cos,PI}=Math;
const ivory=0xfff5da,pearl=0xe4f4ff,snow=0xfcfffd,ice=0xaccfe0,shadowBlue=0x6587ae;
const gilt=0xffcd70,ochre=0xb7784a,lake=0x357a99,azure=0x2d5284;

export const floor=.18;

function marbleFloor(m:Form){
  // Broad treads at the front, narrower and higher ones inside the apse.
  for(const [y,w,d,z,c] of [[.045,4.032,2.63,-.341,0x93abc8],[.128,3.924,2.47,-.345,0xc3ddeb]]){
    m.box([0,y,z],[w,.087,d],.036,c,stone,.017,2);
    m.box([0,y+.033,z],[w+.045,.041,d+.024],.018,pearl,stone,.009,2);
  }
  for(const x of [-1.64,-1.1,-.553,0,.553,1.1,1.64]){
    m.block([x,.074,.991],[.514,.014,.011],ivory,stone);
    gleam(m,[x,.131,.899],.031,gilt);
  }
  for(let i=0;i<3;i++){
    const width=2.536-.346*i,z=-.528-.183*i,y=.259+.163*i;
    // Mitre the back corners along the five walls of the apse.
    for(const cap of [false,true]){
      const x=width/2+(cap?.024:0),near=-z-(cap?.016:0),rear=1.377-.495*(x-.483);
      m.group([0,y+(cap?.085:.051),0],[-PI/2,0,0],()=>{
        relief(m,origin,[[-x+.021,near],[x-.021,near],[x,near+.021],[x,rear],[.483,1.377],[-.483,1.377],[-x,rear],[-x,near+.021]],
          cap?.041:.13,cap?pearl:0x9fbad5,stone);
      });
    }
    m.block([0,y+.038,z],[width-.069,.013,.01],gilt,brass);
    for(const side of sides)gleam(m,[side*(width/2-.079),y-.017,z+.002],.037,ivory);
  }
  // Shallow puddles refrozen along the edges of the step.
  for(const [x,z,r,a] of [[-.535,.425,.485,1.51],[1.395,.41,.422,.75],[-1.558,.221,.327,1.9],[.13,.568,.363,2.28]]){
    const n=m.low?10:19;
    const p=(i:number):V=>{
      const t=i*tau/n,q=r*(1+.076*cos(4*t+a)+.083*sin(6*t));
      return [x+q*cos(t),.186,z+.56*q*sin(t)];
    };
    for(let j=0;j<n;j++)m.tri([x,.19,z],p(j+1),p(j),0x8fbad5,ice,glass);
    m.tube(curve(5,u=>[x-r*.48+r*.79*u,.194,z+.312*r-.056*r*sin(PI*u)]),.006,pearl,5,glass);
  }
}

function column(m:Form,x:number,z:number){
  m.group([x,0,z],origin,()=>{
    m.lathe(origin,[[.166,.179],[.17,.271],[.139,.318],[.137,.391],[.094,.458],[.077,1.576],[.121,1.686],[.122,1.77],[.177,1.814],[.177,1.919]],ice,14,stone);
    for(const y of [.341,1.722]){
      m.lathe([0,y,0],[[.128,-.031],[.151,-.019],[.151,.014],[.123,.031]],gilt,14,brass);
    }
    for(let i=0;i<8;i++)m.group(origin,[0,i*PI/4,0],()=>{
      m.rod([0,.449,.089],[0,1.594,.074],.026,ivory,.022,7,stone,false);
      m.tri([-.042,1.757,.125],[0,1.912,.191],[.042,1.757,.125],pearl,snow,stone);
    });
    if(!m.low)for(const y of [.416,1.641]){
      m.lathe([0,y,0],[[.108,-.022],[.119,0],[.113,.021]],pearl,14,stone);
    }
  });
}

// The long panes are shaped into petals around a small pearl in each arch.
function lancet(m:Form,width:number,height:number,warm:boolean){
  const half=width/2,h=height,r=.467*width;
  const base=warm?0xd97669:0x326397,top=warm?0xffda96:0x98e5ee;
  m.block([0,.994,-.076],[width+.093,1.862,.132],azure,stone);
  m.group([0,0,-.149],[0,PI,0],()=>{
    m.box([0,1.06,0],[width*.626,1.451,.021],width*.274,0x477299,glass,.009,4);
    m.frame([0,1.06,.015],width*.65,1.476,width*.279,[[.018,0,ice,stone],[.007,.013,pearl,stone],[-.008,.013,gilt,brass]],3);
    gleam(m,[0,1.289,.024],.148,pearl);
    m.block([0,.823,.016],[.021,.604,.015],gilt,brass);
  });
  const crest=(u:number)=>h+r*1.168*Math.sqrt(Math.max(0,1-u*u));
  m.grid(14,5,(u,v)=>{
    const x=u*2-1;
    return [[x*r,.179+v*(crest(x)-.179),.008],mix(base,top,.16+.81*v)];
  },warm?glow:glass);
  for(let i=0;i<6;i++){
    const p=i*PI/3;
    m.group([0,h,.039],[0,0,p],()=>{
      m.grid(m.low?3:6,2,(u,v)=>{
        const f=sin(u*PI);
        return [[(v-.5)*r*.65*f,.102*r+r*.885*u,.008],mix(warm?0xfff8c4:0xf3fbff,warm?0xffb769:0x51b7d4,u)];
      },glass);
      m.rod([0,.091*r,.029],[0,.838*r,.029],.008,ivory,.005,5,brass);
    });
  }
  turn(m,[0,h,.08],[[0,0],[.132*r,0],[.163*r,.01],[0,.019]],gilt,10);
  gleam(m,[0,h,.104],.081,ivory);
  for(const s of sides){
    m.rod([s*.516*r,.358,.033],[s*.516*r,h-.657*r,.033],.014,pearl,.013,7,stone);
    m.tube([[s*r,h-.05,.041],[s*r*.53,h-r*.561,.041],[0,h-r*.982,.041]],.014,gilt,6,brass);
    m.rod([s*r,.278,.029],[s*r,h,.029],.039,ivory,.034,8,stone);
  }
  rim(m,[0,h,.048],r,r*1.168,.035,pearl,20,stone,0,PI);
  rim(m,[0,h,.068],r-.03,r*1.168-.03,.009,gilt,18,brass,0,PI);
  m.block([0,.788,.021],[width,.041,.042],lake,stone);
  for(const s of sides)gleam(m,[s*.245*r,.988,.039],.055,ivory);
  m.block([0,.324,.021],[2*half,.178,.144],ice,stone);
}

function drapery(m:Form,side:number){
  const drape=(u:number,v:number):V=>{
    const cinch=.5+.5*cos(PI*(v-.39)*2);
    const q=v<.39?.337-.221*v/.39:.115+.423*((v-.39)/.61)**1.4;
    const x=side*(1.759-(.095+.051*sin(PI*v)+u*q));
    const y=.3+1.583*v+.149*u*(1-v)-.048*(1-v)*sin(u*11);
    const z=-.481+.039*sin(18*u+.9*v)+.095*sin((v-.42)*4.12)+.024*cinch;
    return [x,y,z];
  };
  m.grid(m.low?12:22,12,(u,v)=>[drape(u,v),mix(0x274981,0x5389b9,.38+.18*v+.32*sin(18*u))],weave);
  m.tube(curve(14,v=>drape(1,v)),.012,gilt,6,brass);
  m.tube(curve(16,u=>drape(u,.045)),.01,gilt,6,brass);
  m.tube(curve(10,u=>drape(u,.39)),.023,gilt,6,brass);
  const [x,y,z]=drape(.8,.39);
  m.rod([x,y,z],[x-.068*side,y-.174,z+.062],.012,ochre,.02,7,brass);
  m.ball([x,y,z+.043],[.052,.053,.029],gilt,9,brass);
  m.ball([x-.068*side,y-.186,z+.062],[.03,.066,.031],ivory,8,weave);
}

function dome(m:Form){
  // Elliptical lantern roof. Every rib follows the same section as the glass,
  // including the pinched transition from the dome to the little spire.
  m.group([0,0,-.839],origin,()=>{
    const rows:Pair[]=[[1,1.901],[1.028,1.964],[.974,2.019],[.71,2.063],[.594,2.15],[.488,2.291],[.342,2.412],[.156,2.489],[.056,2.557]];
    const n=m.low?16:24;
    const p=(a:number,i:number,k=0):V=>{
      const [r,y]=rows[i];
      return [(1.925*r+k)*sin(a),y,(.81*r+k)*cos(a)];
    };
    for(let j=0;j<n;j++){
      const a=tau*j/n,step=tau/n;
      const colors=[azure,ice,ivory,0x477299,0x4385ab,0x5fa6c0,0x8bc5db,0xc5eef2,pearl];
      m.grid(m.low?2:4,8,(u,v)=>{
        const i=Math.round(v*8);
        return [p(a+u*step,i,i>2?.014*sin(PI*u):0),mix(colors[i],0xffffff,(j%2)*.077)];
      },glass);
      m.tube(rows.slice(2).map((_,i)=>p(a,i+2,.002)),.013,j%2?pearl:gilt,6,brass);
      m.tri(p(a,0),p(a+step,0),[0,1.899,0],shadowBlue,ice,stone);
      for(const i of [1,3])m.tube(curve(2,u=>p(a+u*step,i)),i===3?.016:.022,i===3?pearl:gilt,6,brass);
      if(j%2===0){
        const [x,y,z]=p(a,1);
        m.rod([x,y-.073,z],[x,y-.197,z],.037,ice,.005,7,glass);
        m.ball([x,y-.073,z],[.053,.068,.053],gilt,8,brass);
      }
    }
    m.lathe(origin,[[.196,2.497],[.191,2.533],[.106,2.557],[.051,2.643],[0,2.766]],gilt,14,brass);
    m.ball([0,2.659,0],[.056,.071,.056],0x2b94ac,10,glass,0xcefbfb);
  });
}

function crown(m:Form){
  m.group([0,1.931,.009],origin,()=>{
    const points:Pair[]=[[-.189,-.068],[-.238,.158],[-.117,.061],[0,.218],[.117,.061],[.238,.158],[.189,-.068],[0,-.107]];
    relief(m,origin,points,.116,ochre,brass);
    relief(m,[0,0,.016],points.map(([x,y])=>[x*.96,y*.93]),.025,gilt,brass);
    for(const [x,y] of [[-.229,.159],[0,.218],[.229,.159]])m.ball([x,y,0],[.028,.028,.028],ivory,8,enamel);
    for(const x of [-.134,0,.134])gleam(m,[x,.008,.022],x?.043:.093,lake);
    m.tube([[-.196,-.041,.023],[0,-.074,.023],[.196,-.041,.023]],.014,ivory,6,brass);
  });
}

export function palace(m:Form){
  marbleFloor(m);
  const corners:Pair[]=[[-1.796,-.476],[-1.29,-1.056],[-.504,-1.432],[.504,-1.432],[1.29,-1.056],[1.796,-.476]];
  for(let i=0;i<5;i++){
    const [x,z]=corners[i],[u,v]=corners[i+1];
    m.group([(x+u)/2,0,(z+v)/2],[0,-Math.atan2(v-z,u-x),0],()=>lancet(m,Math.hypot(u-x,v-z),i===2?1.296:1.386,i===2));
  }
  for(const [x,z] of corners)column(m,x,z);
  for(const s of sides){
    drapery(m,s);
    // The side valance hangs from its own carved wall bracket.
    m.rod([s*1.765,1.876,-.523],[s*1.089,1.876,-.39],.026,ochre,.023,7,brass);
    m.rod([s*.931,1.913,-.261],[s*.931,1.631,-.261],.01,gilt,.01,6,brass);
    m.lathe([s*.931,1.526,-.261],[[0,-.143],[.096,-.034],[.089,.062],[0,.14]],0xffd785,8,glow);
    m.lathe([s*.931,1.526,-.261],[[0,.17],[.067,.114],[.108,.055],[.091,.029]],gilt,8,brass);
    m.ball([s*.931,1.38,-.261],[.033,.041,.033],gilt,8,brass);
  }
  dome(m);
  crown(m);
}
