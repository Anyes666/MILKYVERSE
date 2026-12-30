import {brass,curve,enamel,glass,gleam,glow,leaf,mix,oak,plank,stone,weave,type Form,type V} from '../../block.ts';
import {blossom,heart,honey,ivory,tau} from './details.ts';

const {PI,abs,sin,cos}=Math;
export const navy=0x223658, ink=0x292137, blue=0x39608b, prune=0x512f40;
export const coral=0xe7534d, apricot=0xff934a, teak=0x914737, maple=0xd67a49;
const jade=0x498683;

// Fired clay tiles rise at both ends. The foremost course is rounded under
// the eaves, with a copper bead above every other rafter.
function roof(m:Form){
  const w=2.034,start=.08,depth=1.097;
  const height=(x:number,v:number)=>1.908+.128*x**4+.534*v-.091*sin(PI*v);
  const at=(x:number,v:number):V=>[w*x,height(x,v),start-depth*v];
  m.box([0,1.833,-.793],[3.969,.158,1.606],.077,prune,plank,.032);
  for(const sign of [-1,1]){
    const x=w*sign;
    m.grid(8,1,(u,v)=>[[x*.974,1.831+v*(height(sign,u)-1.822),start-depth*u],v?teak:prune],plank);
    m.tri([x*.974,1.831,-1.017],[x*.974,1.831,-1.608],[x*.974,height(sign,1),-1.017],teak,prune,plank);
    m.tube(curve(12,t=>at(sign,t)),.054,navy,8,enamel);
    m.rod([x,2.569,-1.017],[x,1.93,-1.639],.048,navy,.049,8,enamel);
    m.group([x*.988,2.041,-.891],[0,PI*.5*sign,0],()=>{
      for(let i=-1;i<=1;i++)m.block([i*.102,0,0],[.061,.147,.046],navy);
    });
  }
  m.grid(16,1,(u,v)=>{
    const x=2*u-1;
    return [[w*x,1.798+v*(.119+.128*x**4),.054],v?teak:prune];
  },plank);
  m.grid(16,1,(u,v)=>{
    const x=2*u-1;
    return [[w*x,1.786+v*(.145+.033*x**4),-1.634],v?navy:teak];
  },plank);
  for(const [dr,r,c] of [[-.082,.068,teak],[-.027,.033,honey],[.014,.032,blue]]){
    m.tube(curve(16,t=>[w*(2*t-1),height(2*t-1,0)+dr,.079]),r,c,8,plank);
  }
  // Back slope closes the roof. The ridge is a rolled glazed coping.
  m.grid(16,4,(u,v)=>{
    const x=2*u-1;
    return [[w*x,height(x,1)*(1-v)+(1.928+.033*x**4)*v,-1.017-.621*v],mix(navy,blue,1-v)];
  },enamel);
  m.tube(curve(20,t=>at(2*t-1,1)),.07,navy,9,enamel);
  for(const s of [-1,1]){
    m.ball([w*s,height(s,1),-1.017],[.082,.082,.082],maple,10,brass,honey);
  }
  const cols=16,rows=4;
  for(let i=0;i<cols;i++){
    const x=(u:number)=>(i+u)/cols*2-1;
    for(let j=0;j<rows;j++){
      const c=(i+j)%3===1?0x325678:0x384a70;
      m.grid(m.low?4:7,3,(u,v)=>{
        const f=sin(PI*u),q=(v+j)/rows;
        return [[w*x(u),height(x(u),q)+.041*f+.033*(1-v),start-depth*q+.043*f*(1-v)],mix(c,0x90acb1,.26*f+.16*(1-v))];
      },enamel);
      m.grid(m.low?4:7,1,(u,v)=>{
        const f=sin(PI*u),q=j/rows;
        return [[w*x(u),height(x(u),q)+.041*f+.033-(1-v)*.057,start-depth*q+.043*f],v?blue:navy];
      },enamel);
    }
    const [a,b]=at(x(.5),0);
    if(i%2)m.ball([a,b-.072,.144],[.023,.022,.014],honey,7,brass);
  }
}

// A flowering limb reaches over the tiles from the left gatepost. Its
// silhouette curves in the opposite direction from the kettle's spout.
function apricotBough(m:Form){
  const bough:V[]=[[-1.872,1.693,-.046],[-1.986,1.981,.091],[-1.839,2.183,.149],
    [-1.583,2.297,.125],[-1.372,2.478,.034],[-1.088,2.516,-.013],[-.884,2.616,-.079]];
  for(let i=1;i<bough.length;i++){
    const r=.071-i*.009;
    m.rod(bough[i-1],bough[i],r+.009,prune,r,7,oak);
  }
  for(const [i,x,y,z,r] of [[2,-1.995,2.269,.17,.094],[2,-1.738,2.099,.231,.107],[3,-1.651,2.461,.103,.127],
    [3,-1.423,2.226,.184,.093],[4,-1.267,2.413,.124,.13],[4,-1.351,2.57,.078,.101],
    [5,-1.076,2.526,.079,.121],[5,-.871,2.443,.033,.08],[6,-.769,2.585,-.023,.066]]){
    m.tube([bough[i],[x-.018,y-.075,z-.036],[x,y,z]],.012,teak,6,oak);
    for(const s of [-1,1]){
      const dir=y>2.53?-1:1;
      const tip:V=[x+.112*s,y+.112*dir,z-.081];
      const [a,b,c]:V=[x+.067*s,y+.068*dir,z-.018];
      m.tri([x,y,z],[a+.04,b-.017,c],tip,jade,0x9dd48e,leaf);
      m.tri([x,y,z],tip,[a-.043,b+.033,c-.024],0x236a60,0x78b987,leaf);
    }
    blossom(m,[x,y,z+.003],r,i%2?0xffd1a3:ivory,x);
    if(!m.low){
      m.rod([x,y,z],[x+.054,y+.089,z-.001],.009,teak,.007,6,oak);
      m.rod([x,y,z],[x+.099,y+.069,z-.029],.008,teak,.006,6,oak);
      m.ball([x+.054,y+.089,z-.001],[.033,.041,.03],coral,7,enamel,ivory);
      m.ball([x+.099,y+.069,z-.029],[.022,.024,.021],apricot,7,enamel,ivory);
    }
  }
}

function teapot(m:Form){
  // A ceramic kettle on the front slope can be read against the sky.
  m.group([.381,2.15,-.052],[0,0,-.073],()=>{
    m.lathe([0,0,0],[[0,-.201],[.239,-.201],[.312,-.148],[.357,-.011],
      [.334,.127],[.261,.198],[.24,.226],[0,.226]],apricot,23,enamel);
    m.lathe([0,0,0],[[.256,.207],[.239,.249],[.187,.273],[.089,.288],[0,.288]],ivory,21,enamel);
    m.lathe([0,0,0],[[.268,.19],[.263,.215],[.251,.229]],coral,22,enamel);
    m.ball([0,.321,0],[.078,.055,.078],teak,11,brass,honey);
    m.tube(curve(20,t=>{
      const a=(t-.5)*PI*1.27;
      return [-.358-.236*cos(a),.051+.191*sin(a),0];
    }),.043,honey,8,brass);
    const spout=(t:number):V=>[.242+.367*t,-.071+.304*t*t,0];
    const n=m.low?6:10;
    m.grid(m.low?7:13,n,(u,t)=>{
      const [x,y]=spout(t),a=Math.atan2(.608*t,.367),r=.061+.079*(1-t)**3+.034*t**5;
      return [[x-r*sin(a)*cos(tau*u),y+r*cos(a)*cos(tau*u),r*sin(tau*u)],mix(apricot,honey,t)];
    },enamel);
    m.rod(spout(1),[.621,.253,0],.101,ivory,.094,12,enamel);
    m.rod([.621,.253,0],[.624,.257,0],.064,prune,.064,12);
    m.box([0,-.006,.338],[.367,.233,.061],.034,ivory,enamel);
    for(const s of [-1,1])m.rod([.157*s,.079,.372],[0,-.012,.372],.012,teak,.012,5);
    heart(m,[0,-.023,.381],.063,coral);
  });
}

function lantern(m:Form,p:V){
  m.group(p,[0,0,0],()=>{
    m.rod([0,.131,0],[0,.441,0],.013,teak,.012,6);
    m.lathe([0,0,0],[[.069,-.199],[.122,-.133],[.145,-.049],[.145,.061],[.112,.15],[.075,.19]],0xffb255,14,glow);
    for(const s of [-1,1]){
      m.rod([0,.176*s,0],[0,.223*s,0],.107,prune,.098,10,plank);
      m.rod([0,.18*s,0],[0,.191*s,0],.109,honey,.109,10,brass);
    }
    for(let i=-3;i<=3;i++){
      const y=i*.042,r=.149-.027*(i/3)**2;
      m.rod([0,y-.004,0],[0,y+.004,0],r,apricot,r,14,enamel,false);
    }
    m.tube([[0,-.218,0],[0,-.25,0],[.022,-.309,0]],.011,honey,6,brass);
    m.rod([.022,-.283,0],[.042,-.402,0],.016,coral,.045,9,weave);
    m.ball([.022,-.291,0],[.03,.03,.03],honey,8,brass);
    blossom(m,[0,.006,.149],.094,ivory);
  });
}

function doorway(m:Form){
  m.group([-.886,.49,-.224],[0,0,0],()=>{
    m.box([0,.676,0],[1.348,1.517,.195],.23,ink,plank);
    m.box([0,.741,.104],[1.238,1.302,.064],.141,0x773c39,oak);
    for(let i=-3;i<=3;i++)m.box([i*.162,.691,.144],[.154,1.125,.049],.023,
      i%2?teak:0x974f41,oak,.008,1);
    m.frame([0,.695,.157],1.187,1.171,.105,[[.047,0,prune,oak],[.02,.036,maple,oak],[0,.034,honey,brass]],3);
    m.box([0,.889,.166],[.946,.734,.086],.242,prune,plank);
    m.box([0,.887,.212],[.825,.624,.017],.216,0xffb053,glow);
    for(const d of [-.14,.12]){
      m.face([d-.189,.693,.223],[d-.151,.693,.223],[d+.182,1.096,.223],[d+.147,1.096,.223],
        0xffc45d,glow,ivory);
    }
    m.frame([0,.887,.221],.828,.627,.215,[[.025,0,teak],[0,.014,honey,brass]],6);
    for(let i=-2;i<=2;i++){
      const d=abs(i)===2?.026:0;
      m.block([i*.152,.895,.236],[.023,.644-d*3,.036],prune,oak);
    }
    for(let j=0;j<2;j++)m.block([0,.776+.224*j,.238],[.813,.03,.043],teak,plank);
    m.box([0,.373,.182],[.925,.208,.073],.07,prune,plank);
    m.box([0,.377,.224],[.779,.117,.036],.045,ink,plank);
    m.box([.477,.576,.221],[.098,.268,.094],.037,honey,brass);
    m.ball([.477,.619,.318],[.084,.083,.094],0xbf7744,13,brass,honey);
    for(const s of [-1,1])m.ball([s*.493,.892,.214],[.025,.025,.019],honey,7,brass);
    m.block([0,.041,.168],[1.082,.021,.086],0xffbb54,glow);
    m.box([0,.109,.187],[1.231,.076,.082],.024,maple,plank);
  });
}

function stall(m:Form){
  m.box([.846,1.143,-.122],[1.58,1.485,.22],.156,prune,plank);
  m.box([.834,1.184,-.017],[1.441,1.223,.046],.111,0x1e2a41,glass);
  for(let i=0;i<8;i++){
    const x=.254+i*.165;
    m.block([x,1.214,.009],[.146,.758,.021],0xf49a4b,glow);
    if(i%2===0)m.block([x,1.221,.028],[.043,.772,.025],teak,oak);
  }
  for(let j=0;j<5;j++)m.box([.835,.799+j*.098,.047],[1.389,.093,.082],.025,j%2?navy:blue,plank,.006,1);
  m.box([.838,1.252,.061],[1.469,.082,.16],.029,maple,plank);
  m.block([.841,1.263,.148],[1.361,.017,.01],honey);
  // Apricot split curtains over the closed shutter.
  m.rod([.015,1.838,.134],[1.708,1.838,.134],.027,maple,.027,9,plank);
  for(let i=0;i<4;i++){
    const x=.067+i*.388,c=i%2?0xf47549:0xff9854;
    const at=(u:number,v:number):V=>[x+.377*u+.027*(1-v)*(i-1.5),
      1.419+.019*sin(i*4)+.43*v-.022*sin(PI*u),.154+.036*sin(tau*(u*1.38+.18*i))+.02*v];
    m.grid(m.low?7:13,6,(u,v)=>[at(u,v),mix(c,ivory,.15*(1-v)+.102*sin(PI*u))],weave);
    m.tube(curve(10,t=>at(t,.094)),.009,ivory,5,weave);
    const [u,y]=at(.5,.477);
    if(i%2===0)blossom(m,[u,y,.207],.104,ivory,i*.52);
    else{
      m.group([u,y,.213],[0,0,-.75],()=>{
        m.ball([0,0,0],[.054,.095,.012],ivory,9,enamel);
        m.tube([[0,-.072,.014],[-.017,.011,.014],[0,.073,.014]],.009,maple,5);
      });
    }
  }
}

export function teaHouse(m:Form){
  m.box([0,.122,-.847],[3.922,.241,1.483],.074,0x88636b,stone);
  m.box([0,1.022,-.904],[3.767,1.687,1.303],.073,0xffd59e,stone);
  m.box([0,.279,-.9],[3.878,.146,1.388],.052,prune,plank);
  m.box([0,1.719,-.91],[3.841,.167,1.363],.056,teak,plank);
  doorway(m);
  stall(m);
  for(const s of [-1,1]){
    const x=s*1.745;
    m.box([x,.984,-.161],[.179,1.724,.333],.057,teak,oak);
    m.box([x,.592,-.154],[.213,.429,.379],.046,prune,oak);
    for(const y of [.403,.806,1.736])m.box([x,y,-.147],[.233,.081,.387],.032,maple,plank);
    m.group([s*1.891,1.082,-.911],[0,s*PI/2,0],()=>{
      m.box([0,0,0],[1.13,.992,.074],.134,teak,plank);
      m.box([0,0,.047],[.968,.877,.067],.079,0xffbc70,glow);
      for(let i=-3;i<=3;i++)m.block([i*.118,0,.093],[.036,.915,.046],prune,oak);
      for(const q of [-1,1])m.block([0,q*.299,.114],[1.017,.041,.044],maple,plank);
      m.box([0,-.483,.095],[1.198,.081,.251],.024,prune,plank);
    });
    m.box([s*.934,1.033,-1.591],[1.501,1.095,.111],.095,prune,oak);
    for(let j=0;j<6;j++)m.block([s*(.358+j*.231),1.05,-1.655],[.205,.961,.039],teak,oak);
    m.block([s*.93,.788,-1.689],[1.406,.084,.055],maple,plank);
    m.rod([x,1.823,-.162],[x,1.823,.209],.038,prune,.046,7,plank);
    m.rod([x,1.628,-.017],[x-.223*s,1.838,-.044],.052,maple,.051,7,plank);
    lantern(m,[x,1.473,.174]);
  }
  roof(m);
  apricotBough(m);
  teapot(m);
}

export function branch(m:Form,p:V,height:number,s:number){
  m.group(p,[0,0,0],()=>{
    const shape=(x:number,y:number,z:number):V=>[s*x*height,y*height,z*height];
    const base=shape(0,0,0),elbow=shape(-.098,.35,.05),fork=shape(.013,.669,.026);
    m.rod(base,elbow,.032,prune,.026,7,oak);
    m.rod(elbow,fork,.027,teak,.019,7,oak);
    m.rod(fork,shape(.23,1,.003),.023,prune,.007,6,oak);
    for(const [x,y,z,scale] of [[-.29,.611,.064,.094],[-.107,.438,.162,.089],[-.075,.812,.051,.093],
      [.16,.695,.116,.102],[.231,1.011,.061,.119],[.055,.909,.157,.06],[-.354,.332,.038,.079]]){
      const t=shape(x,y,z);
      m.rod(y>.649?fork:elbow,t,.013,teak,.008,6,oak);
      for(const q of [-1,1]){
        const [u,v,w]=t;
        const a:V=[u+q*.051,v+.074,w-.038],tip:V=[u+q*.123,v+.108,w-.087];
        m.tri(t,[a[0]+.039,a[1]-.006,a[2]],tip,jade,0x83ba79,leaf);
        m.tri(t,tip,[a[0]-.031,a[1]+.009,a[2]],0x246663,0xb6bd69,leaf);
      }
      blossom(m,t,scale,y>.7?ivory:0xffad80,x*5);
    }
    gleam(m,shape(.012,.529,.268),.039,honey);
  });
}
