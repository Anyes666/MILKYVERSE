import {Form,cloth,curve,mix,plume,sign,type V} from './form.ts';
import {cottage,daisy} from './country.ts';
import {random,tau} from '../../voyage/base.ts';

const {sin,cos,PI}=Math;
const navy=0x265168,green=0x267367,red=0xc45237,gold=0xf8b546,milk=0xffefbf,post=0x805234;
export const step=7.2;
export const lastStop=3.60;

export function platform(m:Form,first:boolean){
  const sky=first?green:navy;
  const lamp=(x:number,h:number)=>{
    m.rod([x,.352,.11],[x,h-.35,.11],.059,sky,.038,8);
    m.rod([x,.429,.11],[x,.772,.11],.118,sky,.075,9);
    m.rod([x,h-.43,.11],[x,h-.364,.11],.134,gold,.123,9);
    m.rod([x,h-.361,.11],[x,h-.107,.11],.103,0xffd974,.142,8);
    for(const d of [-1,1])m.rod([x+d*.096,h-.355,.137],[x+d*.136,h-.103,.137],.014,sky,.014,5);
    m.rod([x,h-.111,.11],[x,h-.067,.11],.181,sky,.19,10);
    m.rod([x,h-.068,.11],[x,h+.046,.11],.191,sky,.036,10);
    m.ball([x,h+.069,.11],[.038,.046,.038],gold,8);
  };
  m.block([0,.456,.1],[4.68,.264,1.235],0xb69775);
  m.block([0,.593,.118],[4.76,.114,1.287],milk);
  for(let i=-7;i<=7;i++)m.block([i*.306,.653,.657],[.194,.018,.202],gold);
  for(const d of [-1,1]){
    const a=d*.93;
    m.rod([a,.573,-.063],[a,2.18,-.063],.072,sky,.065,10);
    m.rod([a,.607,-.063],[a,.956,-.063],.131,navy,.102,9);
    m.rod([a,.934,-.063],[a,.995,-.063],.105,gold,.117,9);
    m.ball([a,2.163,-.063],[.077,.101,.077],gold,9);
    m.tube(curve(8,u=>[a-d*.288*(1-cos(u*PI*.5)),1.054+.298*sin(u*PI*.5),-.03]),.025,sky);
    lamp(d*1.837,d>0?2.61:2.42);
    const k=d*1.39;
    m.rod([k,.65,.186],[k,.948,.186],.142,red,.203,10);
    m.rod([k,.901,.186],[k,.973,.186],.217,0xd98444,.222,10);
    for(let i=0;i<7;i++){
      const a=tau*i/7;
      m.ball([k+.147*sin(a),.971,.186+.17*cos(a)],[.113,.116,.104],0x508349,7,0,0xb6c64f);
      daisy(m,k+.221*sin(a),.999,.221+.192*cos(a),.058+.058*sin(i*.75)**2,i%2?milk:0xff6951);
    }
  }
  for(const [z,w,h,c] of [[-.032,2.52,.82,navy],[.059,2.451,.759,gold],[.101,2.401,.708,sky],[.138,2.266,.556,milk]]){
    m.box([0,1.724,z],[w,h,.089],.092,c,0,.018,5);
  }
  m.face([-1.086,1.491,.184],[1.086,1.491,.184],[1.086,1.957,.184],[-1.086,1.957,.184],milk,sign);
  m.ball([0,2.094,.054],[.166,.165,.071],gold,14);
  m.ball([0,2.096,.080],[.144,.144,.072],sky,14);
  for(const d of [-1,1]){
    for(let i=0;i<3;i++){
      const k=.15+.042*i;
      m.rod([d*.119,2.075+i*.028,.101],[d*(.147+k),2.083+i*.029,.101],.015,gold,.012,5);
    }
    for(let j=0;j<2;j++){
      m.ball([d*1.122,1.448+j*.546,.144],[.036,.036,.017],gold,8);
    }
  }
  // These plain four-point caps belong to the fixture even when the next
  // station has no writing on its board.
  m.foil([0,2.094,.16],[[0,.098],[.026,.023],[.079,0],[.026,-.023],[0,-.098],[-.026,-.023],[-.079,0],[-.026,.023]],milk);
}

function gooseHead(m:Form){
  m.ball([.504,.213,0],[.168,.154,.149],0xfff1d2,18,0,0xffffef);
  m.ball([.668,.172,0],[.147,.059,.092],0xe97421,14,0,0xffb12d);
  m.ball([.658,.216,0],[.084,.043,.068],0xf69321,10);
  m.ball([.622,.242,0],[.047,.056,.084],0xf09927,11);
  for(const s of [-1,1]){
    m.ball([.542,.238,.14*s],[.034,.039,.019],0x2e2436,11);
    m.ball([.551,.256,.156*s],[.010,.011,.005],0xfffee6,7);
    m.ball([.483,.198,.148*s],[.04,.017,.006],0xf4b58f,8);
    m.ball([.696,.221,.058*s],[.018,.006,.006],0x974032,8);
    m.tube(curve(7,t=>[.632+.171*t,.153+.013*t+.004*cos(PI*t),s*(.09-.014*t-.032*t*t)]),.006,0x923934,5);
  }
}
export function goose(m:Form){
  const white=0xfff3d9;
  m.group([-.175,0,0],[0,0,.066],()=>{
    m.ball([0,0,0],[.458,.208,.222],0xf0e2cf,20,0,0xffffe9);
    m.ball([-.308,.065,0],[.251,.11,.177],white,12);
    for(let i=0;i<4;i++){
      m.group([-.422,.13,i*.06-.085],[0,.25*(i-1.5),-.27-.084*cos(i)],()=>{
        m.ball([-.056,0,0],[.177,.039,.061],white,10);
      });
    }
  });
  m.grid(m.low?8:14,m.low?8:16,(u,t)=>{
    const y=-.023+.242*t-.030*sin(t*tau);
    const r=.092+.073*(1-t)**4+.019*t*t;
    return [[.077+.407*t,y+r*cos(tau*u),r*sin(tau*u)],mix(0xf3e6c7,0xfffff1,.5+.5*cos(tau*u))];
  });
  gooseHead(m);
  for(const s of [-1,1]){
    m.group([-.298,-.096,.105*s],[.08*s,-.139*s,s<0?-.09:.063],()=>{
      m.rod([0,0,0],[-.309,-.104,0],.035,0xe98c35,.025,8);
      m.ball([-.286,-.098,0],[.039,.027,.031],0xffad38,8);
      m.tri([-.301,-.088,0],[-.489,-.157,-.044],[-.496,-.085,.059],0xf79428);
      for(let i=-1;i<=1;i++)m.rod([-.289,-.107,0],[-.478-.016*cos(i),-.127-.035*i,.043*i],.017,0xff9021,.011,6);
    });
  }
}
export function wing(m:Form,s:number){
  const white=0xfffcf0;
  for(const side of [-1,1])m.grid(m.low?5:9,m.low?4:8,(u,v)=>{
    const span=.412+.088*sin(v*PI)+.076*v;
    const x=.142+.074*sin(v*PI)-.041*v-span*u;
    const y=.065*side*sin(u*PI)+.034*sin(v*PI)-.042*u;
    return [[x,y,s*(.424-.082*u)*v],mix(0xe6d6be,white,.38+.47*(1-u))];
  });
  for(let i=0;i<8;i++){
    const a=i/7,x=.098-.431*a;
    const angle=s*(-.396-.47*a);
    m.group([x,.009-.036*a,s*(.356-.069*a)],[0,angle,.045],()=>{
      const size=.242-.071*a;
      m.ball([0,.013,s*size*.744],[.059,.033,size],mix(0xd4cfce,0xfff4d9,.34+.059*i),10,0,white);
      m.ball([.002,.029,s*.018],[.055,.046,.124],0xe7d6be,8,0,white);
    });
  }
}

export function laundry(m:Form){
  const y=(u:number)=>2.26-.17*Math.sin(u*PI)+.08*u;
  const x=(u:number)=>3.44*(u-.5);
  for(const s of [-1,1]){
    const k=1.72*s,t=s>0?1:0;
    m.rod([k*.945,.18,0],[k*1.009,y(t)+.11,0],.056,post,.044,9);
    m.rod([k,y(t)-.069,0],[k,y(t)+.059,0],.061,0xd5934d,.066,9);
    m.ball([k*1.009,y(t)+.128,0],[.069,.066,.069],navy,10);
    m.rod([k*.965,.506,0],[k*1.186,.33,.116],.036,post,.046,7);
    treePatch(m,k,.521,.09,1.08);
  }
  m.tube(curve(24,t=>[x(t),y(t),0]),.016,0x6d4838,7);
  for(const [u,w,h,c] of [[.162,.677,.913,0xd95741],[.391,.751,.64,0xffb729],[.562,.292,.40,0x409daa],
    [.724,.639,.807,0x459c7a],[.888,.289,.492,0xf17c65]]){
    const left=u-w/6.88,right=u+w/6.88;
    m.grid(m.low?9:16,m.low?5:9,(a,b)=>{
      const t=left+(right-left)*a,fold=cos(tau*a*2.131);
      const v=1-b,dy=v*h-.018+.04*sin(8.14*a)*v;
      return [[x(t)+.037*v,y(t)-dy,.027+.039*fold+.05*v*v],mix(c,milk,.075+.068*fold)];
    },cloth);
    for(const t of [left+.016,right-.016]){
      m.group([x(t),y(t)+.028,.061],[0,0,-.13+.24*sin(11*t)],()=>{
        m.block([0,0,0],[.041,.147,.07],0xde9450);
        m.block([0,-.016,.038],[.044,.025,.01],navy);
      });
    }
  }
  const rng=random(231);
  for(let j=0;j<36;j++){
    const x=rng()*2.76-1.38;
    daisy(m,x,.695-.089*Math.abs(x),.344+.4*rng(),.081+.046*rng(),j%3?milk:gold);
  }
}

function treePatch(m:Form,x:number,y:number,z:number,s:number){
  for(let j=0;j<4;j++){
    m.ball([x+.157*(j-1.5)*s,y+.14,z+.08*cos(j)],[.153*s,.192*s,.162*s],0x47834f,8,0,0xacc745);
    daisy(m,x+.16*(j-1.5)*s,y+.24,z+.127,.063+.031*cos(j*1.3),j%2?milk:0xf87247);
  }
}
export const chimney:V=[-.487,2.101,-.073];
export function kitchen(m:Form){
  cottage(m,0,.368,-.034,1.149,red,true);
  const [x,y,z]=chimney;
  m.block([x,y-.316,z],[.249,.546,.27],0x9d5143);
  for(let j=0;j<3;j++){
    m.block([x,y-.103-.112*j,z],[.26,.018,.281],0xd58360);
    m.block([x+.064*(j%2?1:-1),y-.165-.112*j,z+.134],[.021,.1,.016],0xd58360);
  }
  m.block([x,y-.047,z],[.322,.112,.337],0x793d34);
  m.block([x,y+.014,z],[.281,.026,.294],0xca7853);
  for(const s of [-1,1]){
    treePatch(m,s*1.089,.456,.615,1.29);
    treePatch(m,s*.681,.409,.828,.914);
    for(let j=0;j<4;j++){
      m.block([s*(1.391+.151*j),.603,.691],[.092,.453,.061],milk);
    }
    m.block([s*1.603,.728,.661],[.666,.073,.045],milk);
  }
}
export function smoke(m:Form){
  for(let i=0;i<13;i++){
    const r=.193+.053*sin(i*3.83);
    m.ball([0,0,0],[r,r*.984,r*.87],0xe5dbd7,10,plume+i/13*.40,0xfff4d9);
  }
}
