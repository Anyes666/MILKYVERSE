import {type Form,type V,type Pair,brass,curve,enamel,gleam,glow,mix,oak,plank,weave,gold,cream} from '../../block.ts';
import {amber,ivory,oval,plum,sage,star,teal,walnut} from './trimmings.ts';

const {PI,cos,sin,sqrt,abs}=Math,tau=2*PI;
export const sill=-.816,door=1.20;

// The rounded walls narrow to a heel like the tip of an acorn. On the
// small tower the forward sector is open below the rim for the rolling lamp.
function shell(m:Form,x:number,z:number,w:number,d:number,h:number,tunnel:boolean){
  const n=m.low?22:36;
  const profile:[number,number,number][]=[
    [.02,.69,plum],[.085,.79,walnut],[.20,.88,amber],[.4,.96,0xffcb79],
    [.65,1,0xffdf9b],[.79,1,0xffeab8],[.98,.948,0xc5763d],[1,.94,walnut]
  ];
  const start=tunnel?.80:0;
  const wall=(a:number,r:number,v:number):V=>[x+w*r*sin(a),h*v,z+d*r*cos(a)];
  m.grid(n,profile.length-1,(u,v)=>{
    const [level,r,c]=profile[Math.round(v*(profile.length-1))],a=start+u*(tau-start*2);
    return [wall(a,r,level),mix(c,walnut,.057*(1-cos(14*a)))];
  },plank);
  for(let i=0;i<14;i++){
    const a=(i+.5)*tau/14;
    if(a<start||a>tau-start||cos(a)<-.48||m.low)continue;
    m.tube(profile.map(([v,r])=>wall(a,r,v)),.012,0xb57345,4,oak);
  }
  m.tube(curve(n,u=>wall(start+u*(tau-start*2),.888,.199)),.024,0xb75e33,6,oak);
  if(tunnel){
    m.box([x,.695,z],[1.22,1.26,.20],.28,plum,oak,.02,5);
    for(const s of [-1,1])m.block([x+s*.54,.693,-.24],[.13,1.232,.726],0x824332,plank);
  }
}

function sprout(m:Form,at:V,size:number,angle:number){
  m.group(at,[0,angle,.36],()=>{
    m.tube(curve(8,u=>[.21*size*u,.21*size*(u-.36*u*u),0]),.04*size,walnut,8,oak);
    for(const s of [-1,1]){
      m.group([.123*size,.091*size,0],[.48,s*.22,-s*.23],()=>{
        const p=(u:number,v:number):V=>[s*(.43-.058*v*v)*u*size,size*(sin(u*PI)*(.109-.055*v*v)-.046*u*u),size*.13*sin(PI*(.018+u*.962))*v];
        m.grid(m.low?6:10,4,(u,v)=>[p(u,(1-2*v)*s),mix(teal,0xbfe467,.18+.82*u)],weave);
        m.tube(curve(7,u=>p(u,0)),.008,0xeddf80,5);
      });
    }
  });
}

// Three offset rows of overlapping scales. Each lip dips in the middle,
// throws an umber shadow underneath and carries a honey-coloured highlight.
function cap(m:Form,x:number,z:number,w:number,d:number,h:number,rise:number,green:boolean){
  const n=m.low?24:38;
  const dye=green?[0x20575b,0x358077,0x549879]:[0x8b4335,0xa95936,0xcd7642];
  const p=(a:number,u:number,extra=0):V=>{
    const r=cos(u*PI*.5)+extra;
    return [x+w*r*sin(a),h+rise*sin(u*PI*.5),z+d*r*cos(a)];
  };
  m.grid(n,5,(u,v)=>[p(tau*u,v*.992),mix(plum,dye[0],v)],oak);
  m.grid(n,2,(u,v)=>[p(tau*u,0,-.98*(1-v)),mix(plum,walnut,v)],oak);
  m.tube(curve(n,u=>p(u*tau,.035,.011)),.022,amber,6,brass);
  for(let row=0;row<3;row++){
    const count=(green?[12,10,7]:[17,14,9])[row];
    for(let i=0;i<count;i++){
      const ac=tau*(i+(row%2)*.5)/count;
      const at=(u:number,v:number):V=>{
        const k=2*u-1,a=ac+k*PI/count;
        const curveLip=.142*k*k*(1-v);
        return p(a,.067+.214*row+v*.327+curveLip,.012+.071*(1-v)*(.98-.82*k*k));
      };
      const tone=mix(dye[row],green?0xcddd73:0xffb458,.067+.065*cos(5*i+row));
      m.grid(m.low?3:5,m.low?2:3,(u,v)=>{
        const shade=mix(tone,plum,.58*v*v+.22*abs(u*2-1)**3);
        return [at(u,v),mix(shade,green?0xbde487:0xffc274,.59*(1-v)**5)];
      },oak);
    }
  }
  m.ball([x,h+rise*.947,z],[.27*w,.093*rise,.26*d],dye[2],16,oak);
  m.ball([x,h+rise,z],[.14*w,.095*rise,.139*d],dye[0],12,oak);
  sprout(m,[x,h+rise,z],green?.76:1.05,green?-.49:.18);
}

function cottage(m:Form){
  shell(m,-.535,-.743,1.305,.89,1.837,false);
  cap(m,-.535,-.743,1.437,.927,1.808,.589,false);
  shell(m,door,-.688,.774,.737,1.31,true);
  cap(m,door,-.688,.839,.818,1.295,.477,true);
  // Bedside view: a deep projecting window and night-blue reveals.
  m.box([sill,1.235,-.035],[1.508,1.192,.416],.334,walnut,oak,.03,7);
  m.box([sill,1.235,.166],[1.362,1.085,.04],.293,0xffbc58,glow,.011,7);
  m.frame([sill,1.235,.157],1.296,1.052,.236,[
    [.124,-.161,walnut,oak,1.57],[.124,.024,walnut,oak,1.27],[.096,.060,amber,oak,.42],
    [.075,.069,gold,brass],[.049,.06,teal,enamel],[.015,.062,sage,enamel],
    [0,.043,teal,enamel,-.74],[-.008,.020,plum,oak,-1.51]
  ],7);
  m.box([sill,.676,.193],[1.63,.094,.328],.035,walnut,oak,.021);
  m.box([sill,.709,.191],[1.62,.035,.356],.014,amber,oak,.01);
  for(const s of [-1,1]){
    m.ball([sill+s*.728,1.729,.308],[.062,.062,.059],gold,9,brass);
    m.rod([sill+s*.661,1.709,.204],[sill+s*.661,1.728,.327],.026,walnut,.026,8,oak);
  }
  m.rod([sill-.737,1.728,.31],[sill+.737,1.728,.31],.021,gold,.021,9,brass);
  for(const [u,v,r] of [[-.342,.225,.079],[.288,.262,.046],[.401,-.015,.068],[-.21,.309,.044],[-.37,-.132,.037]]){
    gleam(m,[sill+u,1.235+v,.19],r,ivory);
  }
  // Curved brass bracket puts the lamp over the bed's footboard.
  m.rod([.057,1.872,.84],[.057,1.96,.84],.042,gold,.046,11,brass);
  m.box([.057,1.713,.038],[.166,.341,.231],.073,amber,oak,.026,4);
  m.rod([.057,1.602,.124],[.057,1.602,.176],.065,gold,.052,10,brass);
  m.tube([[.057,1.597,.13],[.057,1.733,.353],[.057,1.821,.617],[.057,1.99,.804]],.032,walnut,8,oak);
  m.tube(curve(15,t=>[.057,1.878+.198*sin(t*PI),.016+.824*t]),.045,amber,8,oak);
  m.tube(curve(12,t=>[.057,1.92+.198*sin(t*PI),.016+.824*t]),.009,gold,5,brass);
  m.lathe([.057,1.739,.84],[[.034,-.194],[.075,-.169],[.081,-.141],[.063,-.124],[.143,-.074],[.155,.034],[.099,.088]],0xd68842,18,brass);
  m.lathe([.057,1.739,.84],[[.014,.005],[.17,.008],[.181,.023],[.154,.092],[.089,.134],[.045,.143],[.045,.211],[0,.211]],teal,19,enamel);
  m.rod([.057,1.743,.84],[.057,1.765,.84],.181,gold,.184,18,brass);
  m.rod([.057,1.555,.84],[.057,1.58,.84],.072,gold,.086,16,brass);
}

export function alcove(m:Form){
  oval(m,[0,.005,-.45],2.055,1.248,0x5a3544,0x875045);
  m.group([-.058,.049,-.295],[-PI/2,0,0],()=>{
    m.box([0,0,0],[3.971,2.287,.085],.68,0x733a37,oak,.03,9);
    m.box([0,0,.042],[3.945,2.271,.043],.675,0xb8683d,oak,.013,9);
    m.box([-.474,-.538,.067],[2.846,1.406,.035],.551,teal,weave,.013,7);
    m.frame([-.474,-.538,.087],2.665,1.29,.492,[[0,0,sage,weave],[-.032,0,cream,weave]],8);
  });
  oval(m,[-.923,.133,.45],1.085,.476,plum,0x336269);
  oval(m,[door,.113,.393],.724,.581,0x9f573a,0xf8b868);
  oval(m,[door,.121,.393],.656,.522,0xc36a45,cream);
  cottage(m);
  passage(m);
  for(const [x,z] of [[-1.762,.06],[1.827,.381],[.49,.38]]){
    m.ball([x,.205,z],[.168,.108,.165],teal,12,weave,sage);
    for(let i=0;i<5;i++){
      const a=(i-2)*.419;
      m.group([x,.205,z+.037*cos(i*5)],[.215*sin(i*2),.23*cos(i),a],()=>{
        const size=.113+.041*sin(3.7*i);
        m.ball([0,size,.026],[.067,size*1.21,.038],teal,8,weave,i%2?0xc1d873:0x7ab977);
        m.rod([0,0,.054],[0,size*1.88,.055],.008,0xf3dc8e,.003,5,0,false);
      });
    }
    for(let i=0;i<3;i++)m.ball([x+.091*(i-1),.264+.072*(i%2),z+.126],[.049,.047,.046],0xb54433,8,enamel,0xff9958);
  }
}

const arch=(r:number,a:number,z:number):V=>[door+r*sin(a),.562+r*cos(a),z];
function passage(m:Form){
  const n=m.low?14:21;
  m.box([door,.96,.054],[1.211,.628,.283],.152,0x995233,plank,.026,6);
  for(const s of [-1,1]){
    m.rod([door+s*.527,.533,.18],[door+s*.491,1.22,.148],.132,amber,.107,14,oak);
    m.rod([door+s*.527,1.149,.169],[door+s*.506,1.216,.157],.116,gold,.117,12,brass);
    gleam(m,[door+s*.517,1.063,.298],.059,cream);
  }
  m.grid(n,2,(u,v)=>[arch(.479,PI*(u-.5),.32-.86*v),mix(0x925337,plum,v)],plank);
  for(const s of [-1,1]){
    m.block([door+.536*s,.347,-.102],[.122,.459,.826],walnut,oak);
    m.box([door+.562*s,.352,.258],[.185,.491,.188],.035,teal,plank,.019);
    m.box([door+.566*s,.174,.294],[.231,.139,.201],.031,amber,oak,.013);
    m.box([door+.561*s,.565,.279],[.204,.083,.204],.02,gold,brass,.01);
    m.rod([door+s*.481,.175,.344],[door+s*.481,.561,.344],.023,gold,.023,8,brass);
  }
  m.grid(n,3,(u,v)=>[arch(.48+.178*v,PI*(u-.5),.315+.018*sin(v*PI)),mix(sage,teal,v)],oak);
  for(const [r,t,c] of [[.477,.028,gold],[.59,.065,teal],[.652,.024,amber]]){
    m.tube(curve(n,u=>arch(r,PI*(u-.5),.33)),t,c,7,c===gold?brass:oak);
  }
  for(let i=-4;i<=4;i++)m.ball(arch(.59,PI*i/9,.39),[.024,.024,.015],cream,7,brass);
}

export function shutter(m:Form){
  const loop:Pair[]=[[-.48,0],[.48,0]];
  for(let i=0;i<=22;i++)loop.push([.48*cos(PI*i/22),.44+.48*sin(PI*i/22)]);
  m.foil([0,0,-.08],loop,walnut,oak);
  m.foil([0,0,-.018],loop,walnut,oak);
  for(let i=0;i<9;i++){
    const x=(i-4)*.106;
    m.grid(4,2,(u,v)=>{
      const k=x+.102*(u-.5);
      return [[k,v*(.44+sqrt(.48**2-k**2)),0],mix(i%2?0x27736e:teal,sage,v*.581)];
    },plank);
  }
  m.box([0,.036,-.011],[.965,.083,.123],.03,walnut,oak,.009);
  m.block([0,.055,.057],[.933,.013,.019],gold,brass);
  for(const s of [-1,1]){
    for(const y of [.166,.579]){
      m.box([s*.36,y,.013],[.19,.052,.042],.024,plum,brass,.01);
      m.ball([s*.316,y,.043],[.023,.023,.012],gold,8,brass);
    }
    gleam(m,[s*.309,.387,.011],.065,cream);
  }
}

export function doorStar(m:Form){
  star(m,[0,0,0],.296,plum,brass,.08);
  star(m,[0,0,.055],.252,gold,brass,.08);
  star(m,[0,0,.102],.187,0xffd876,glow,.08);
}
