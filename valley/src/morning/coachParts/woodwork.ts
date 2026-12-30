import {
  Form,blanket,blue,brass,copper,cream,curve,deep,enamel,gleam,gold,lace,mix,oak,plank,weave,
  type V,type Pair
} from './form.ts';
import {random,tau} from '../../voyage/base.ts';

const {sin,cos,PI}=Math;
const walnut=0x7b4033,ink=0x37283a,honey=0xcd7941,velvet=0xb64942,navy=0x17384e;

function stud(m:Form,x:number,y:number,z:number,r=.023){
  m.ball([x,y,z],[r,r,.48*r],gold,8,brass);
  if(!m.low&&r>.018)m.rod([x-r*.46,y-r*.24,z+.424*r],[x+r*.46,y+r*.24,z+.424*r],.002,copper,.002,4,0,false);
}

function swallow(m:Form,p:V,s:number,k:number){
  const shape:Pair[]=[
    [-1,.34],[-.68,.24],[-.47,.18],[-.31,.15],[-.68,.68],[-.84,.99],
    [-.61,.89],[-.31,.70],[.04,.31],[.22,.17],[.42,.21],[.65,.18],
    [.93,.025],[.56,-.005],[.26,-.13],[.10,-.29],[-.24,-.61],[-.66,-.8],
    [-.47,-.58],[-.25,-.27],[-.20,-.11],[-.94,-.29],[-.55,.01]
  ];
  m.foil(p,shape.map(([x,y])=>[s*k*x,k*y]),cream,brass);
}
function crest(m:Form){
  m.group([0,2.627,-.454],[0,0,0],()=>{
    m.box([0,0,-.023],[1.125,.215,.078],.083,copper,brass,.015,6);
    m.box([0,0,.017],[1.112,.192,.036],.078,gold,brass,.01,4);
    m.box([0,0,.038],[1.053,.161,.027],.068,deep,enamel,.007,5);
    for(const s of [-1,1]){
      swallow(m,[.225*s,-.004,.053],-s,.081);
      stud(m,.5*s,0,.055,.015);
      m.tube(curve(10,u=>[s*(.316+.138*u),-.009+.018*sin(6.28*u),.055]),.006,gold,5,brass);
      gleam(m,[.127*s,.022,.056],.019);
    }
    m.ball([0,0,.035],[.138,.138,.044],copper,16,brass);
    m.ball([0,.001,.054],[.124,.124,.046],gold,20,brass);
    m.ball([0,.001,.066],[.105,.105,.042],navy,18,enamel);
    gleam(m,[0,.002,.11],.090,cream);
    m.ball([0,.000,.111],[.025,.025,.014],0xe76837,10,enamel);
  });
}

function walnutWall(m:Form){
  const randomize=random(17843);
  // The opening is a real hole. The gold lip covers the joint between the
  // frame and the separate upper, lower and two side walls.
  for(const s of [-1,1]){
    m.block([s*3.88,1.43,-.96],[3.96,3.7,.24],walnut,plank);
    for(let j=0;j<14;j++){
      const x=s*(2.022+j*.278);
      m.block([x,1.45,-.845],[.271,3.28,.046],mix(0x9b4d31,0xe89a52,randomize()*.72),plank);
      if(j%3===2)m.block([x+.128,1.37,-.810],[.023,3.3,.026],0xefaa62,plank);
    }
    for(let j=0;j<3;j++){
      const x=s*(2.43+j*1.08);
      m.box([x,1.63,-.793],[.955,1.64,.049],.11,0x713831,plank,.012);
      m.box([x,1.63,-.76],[.902,1.584,.043],.076,0xd6894d,plank,.009);
      m.box([x,1.63,-.74],[.850,1.532,.031],.066,0x995337,plank,.008);
      m.box([x,1.63,-.72],[.785,1.478,.014],.062,0xc67545,plank,.004);
    }
    for(const y of [.8,2.47])m.block([s*3.81,y,-.80],[3.42,.083,.10],honey,oak);
    for(let i=0;i<3;i++){
      const x=s*(2.938+i*1.08);
      m.box([x,1.57,-.66],[.127,2.34,.19],.045,walnut,plank,.018);
      m.box([x,1.57,-.56],[.078,2.23,.029],.028,honey,plank,.011);
      for(const y of [.795,2.391])m.box([x,y,-.563],[.167,.095,.063],.023,gold,brass,.011);
    }
  }
  m.block([0,.291,-.968],[4.13,1.043,.263],walnut,oak);
  m.block([0,2.92,-.964],[4.13,.836,.262],honey,oak);
  for(let j=0;j<3;j++)m.block([0,2.596+j*.203,-.842],[4.26,.198,.044],j===1?honey:0xaa5836,oak);
  for(let j=0;j<13;j++)m.block([(j-6)*.307,.374,-.83],[.30,.786,.066],j%2?honey:0xb76237,plank);
  m.block([0,.57,-.786],[11,.124,.123],walnut,oak);
  m.block([0,.587,-.718],[11,.043,.032],copper,brass);
  m.block([0,.143,-.733],[11,.28,.25],0x68372f,oak);
  for(let j=0;j<8;j++){
    m.block([0,2.94+j*.01,-.68+j*.485],[11,.19,.48],j%2?0x85432f:0x975033,oak);
    m.block([0,-.055,-.759+j*.476],[11,.099,.472],j%2?0x803e30:0x904f38,oak);
  }
  m.block([0,2.819,-.506],[11,.146,.433],0x552e2a,oak);
  m.block([0,2.787,-.273],[11,.045,.048],honey,oak);
  m.block([0,2.864,.83],[11,.25,.15],0x67372c,oak);
  m.block([0,.004,1.02],[7.6,.011,1.54],0x974438,weave);
  for(const z of [.298,.342,.41,1.66,1.708]){
    m.block([0,.011,z],[7.51,.006,.021],0xdf9452,weave);
  }
}

function sash(m:Form){
  const o:V=[0,1.665,-.808],w=3.75,h=1.644,r=.213;
  const frame=(left:number,right:number,depth:number,c:number,f:number,bevel:number)=>{
    m.frame(o,w,h,r,[[right,-.071,c,f,1.57],[right,depth-bevel,c,f,1.22],
      [right-bevel,depth,mix(c,cream,.095),f,.24],[left+bevel,depth,c,f,-.05],
      [left,depth-bevel,c,f,-1.23],[left,-.087,mix(c,ink,.33),f,-1.57]],8);
  };
  frame(.109,.259,.064,0x55302a,oak,.017);
  frame(.18,.243,.105,0xe29b4d,brass,.012);
  frame(.058,.206,.143,deep,oak,.022);
  frame(.050,.171,.163,blue,oak,.015);
  frame(.085,.096,.169,0x7dc5d4,enamel,.003);
  frame(.028,.066,.150,gold,brass,.009);
  frame(-.017,.040,.113,navy,enamel,.01);
  frame(-.036,-.003,.08,0x533a3a,oak,.008);
  for(const s of [-1,1])for(const v of [-1,1]){
    const x=s*1.927,y=1.665+v*.867;
    stud(m,x,y,-.64,.028);
    stud(m,x*.888,y+v*.072,-.64,.017);
  }
  for(const s of [-1,1]){
    for(const y of [1.064,1.674,2.198])stud(m,s*2.005,y,-.64,.019);
    gleam(m,[s*1.993,1.85,-.64],.054);
  }
  // The brass lip stays behind the channels in both upholstered backs.
  m.box([0,.812,-.647],[4.253,.134,.348],.056,0x7c4130,oak,.033,4);
  m.box([0,.837,-.637],[4.195,.102,.362],.043,0xc37a44,oak,.019,4);
  m.box([0,.82,-.456],[4.059,.022,.019],.008,gold,brass,.004,2);
  m.box([0,.912,-.712],[3.567,.048,.185],.019,deep,enamel,.012);
  // The pull snaps into its two little brass keepers.
  for(const x of [-.30,.30]){
    m.box([x,.93,-.647],[.071,.09,.094],.021,copper,brass,.009);
    stud(m,x,.915,-.594,.015);
  }
  m.rod([-.321,.964,-.596],[.321,.964,-.596],.021,gold,.021,10,brass);
  m.rod([-.22,.964,-.596],[.22,.964,-.596],.027,walnut,.027,10,oak);
  crest(m);
}

function cloth(m:Form,s:number){
  const folds=4;
  const edge=(u:number,t:number):V=>{
    const fold=cos(tau*folds*u);
    const width=.175+.295*(1-t)**2+.116*sin(t*PI)**2;
    const x=1.955+.19*sin(t*PI*.93)-.14*t+(u-.5)*width;
    const y=2.602-.942*t+.064*Math.pow(t,8)*sin(3.34*u)+.009*fold;
    const z=-.557+.047*fold-.023*u-.043*t;
    return [s*x,y,z];
  };
  m.grid(m.low?20:36,m.low?9:16,(u,v)=>[edge(u,1-v),mix(0xd18646,0xffdda0,(cos(tau*folds*u)+1)*.5)],blanket);
  m.tube(curve(24,u=>edge(u,1)),.009,0xc26038,5);
  for(let i=0;i<=4;i++){
    const [x,y,z]=edge(.25*i,0);
    m.tube(curve(10,u=>[x,y+.04+.044*cos(u*tau),z+.043*sin(u*tau)]),.009,gold,5,brass);
  }
  m.rod([1.60*s,2.64,-.54],[2.36*s,2.64,-.54],.021,copper,.021,10,brass);
  for(const x of [1.60,2.37])m.ball([x*s,2.64,-.54],[.057,.045,.045],gold,10,brass);
  const [x,y,z]=edge(.5,.72);
  m.tube(curve(16,t=>[x+s*.208*(t-.5),y+.018*cos(tau*t),z+.073*sin(PI*t)]),.025,0xb24b34,7,weave);
  m.ball([x,y-.005,z+.097],[.04,.043,.033],gold,10,brass);
  m.rod([x,y-.038,z+.094],[x-.028*s,y-.175,z+.109],.016,gold,.013,6,brass);
  m.rod([x-.028*s,y-.154,z+.109],[x-.042*s,y-.255,z+.098],.014,0xc74d30,.042,8,weave);
  m.ball([x-.028*s,y-.157,z+.109],[.026,.027,.023],gold,8,brass);
}

function clock(m:Form){
  m.group([-2.39,1.923,-.565],[0,0,-.033],()=>{
    for(const [r,z,c] of [[.295,-.112,ink],[.27,-.085,copper],[.245,-.061,gold],[.218,-.039,navy],[.196,-.012,cream]]){
      m.rod([0,0,z],[0,0,z+.036],r,c,r*.989,32,c===cream?enamel:brass);
    }
    for(let j=0;j<12;j++){
      const a=tau*j/12;
      m.group([.166*sin(a),.166*cos(a),.03],[0,0,-a],()=>{
        m.block([0,0,0],[j%3?.011:.019,j%3?.021:.034,.005],navy);
      });
    }
    m.rod([0,0,.042],[-.025,-.092,.042],.014,copper,.009,7);
    m.rod([0,0,.047],[.113,.073,.047],.010,navy,.006,7);
    m.ball([0,0,.051],[.022,.022,.009],gold,10,brass);
    for(const s of [-1,1]){
      gleam(m,[s*.081,-.057,.036],.02,copper);
      stud(m,s*.228,0,.001,.012);
    }
  });
}

function routeCard(m:Form){
  m.group([2.383,1.986,-.63],[0,0,-.059],()=>{
    m.box([0,0,0],[.382,.486,.083],.039,walnut,plank,.016);
    m.box([0,0,.046],[.346,.45,.022],.027,gold,brass,.009);
    m.box([0,0,.061],[.305,.411,.019],.019,cream,0,.006);
    m.box([0,.151,.072],[.285,.083,.015],.017,deep,enamel,.004,2);
    swallow(m,[0,.149,.082],1,.043);
    for(const s of [-1,1])gleam(m,[.089*s,.153,.081],.023);
    m.tube(curve(17,t=>[-.114+.228*t,-.029+.056*cos(t*tau),.078]),.006,0xac5d3d,5);
    for(const [x,y,c] of [[-.113,.027,blue],[0,-.085,0xd34c38],[.113,.027,0x418d67]]){
      m.ball([x,y,.081],[.022,.022,.009],c,9,enamel);
      m.ball([x,y,.089],[.01,.01,.005],cream,6);
    }
    for(let i=0;i<2;i++)m.block([0,-.148-i*.019,.076],[.194-i*.066,.006,.004],copper);
    for(const d of [-1,1])stud(m,.144*d,-.222,.046,.01);
  });
}

function seats(m:Form,s:number,reserved:boolean){
  const x=s*1.887;
  const base=reserved?x-.4965:x;
  m.box([base,.102,-.06],[reserved?.718:1.71,.204,.959],.053,0x5c312f,oak,.02);
  m.box([base,.164,-.014],[reserved?.779:1.798,.082,.966],.035,honey,oak,.018);
  m.box([x,.26,-.507],[1.76,.396,.23],.084,walnut,oak,.033);
  m.box([x,.724,-.588],[1.752,.932,.188],.17,walnut,oak,.043,5);
  if(reserved){
    m.box([x-.497,.754,-.527],[.702,.86,.25],.128,velvet,weave,.084,4);
    m.box([x+.353,.754,-.527],[.99,.86,.25],.133,0x203465,weave,.084,4);
  }else m.box([x,.754,-.527],[1.696,.86,.25],.163,velvet,weave,.084,6);
  for(let i=-2;i<=2;i++){
    const dx=x+i*.317,blueSeat=reserved&&i>=0;
    m.box([dx,.772,-.446],[.328,.763,.176],.139,blueSeat?0x3057a1:mix(velvet,0xf88267,.12),weave,.084,5);
    for(const y of [.641,.911]){
      m.ball([dx,y,-.357],[.035,.037,.014],blueSeat?0x203465:0x812f35,8,weave);
      m.ball([dx,y,-.347],[.023,.025,.014],blueSeat?0xffda86:0xde7755,8,enamel);
    }
  }
  const top=s<0?.38:.35;
  m.group([x,top-.112,0],[-PI*.5,0,0],()=>{
    const pad=(dx:number,w:number,dye:number)=>{
      m.box([dx,0,0],[w,1.045,.224],.128,dye,weave,.074,5);
      for(const t of [-1,1])m.frame([dx,0,t*.067],w-.029,1.016,.117,[[0,-.012,0xe98e55],[.005,0,0xffbc78],[0,.012,0xd97a46]],4);
    };
    if(reserved){pad(-.4965,.775,velvet);pad(.392,.984,0x3057a1);}
    else pad(0,1.768,velvet);
  });
  // Crochet antimacassars drape over the rolled edge of the seat.
  for(const dx of [-.356,.356]){
    m.grid(m.low?10:18,7,(u,v)=>{
      const t=1-v;
      return [[x+dx+.57*(u-.5),1.20-.256*t*t+.008*cos(4*PI*u),-.554+.23*Math.sin(PI*.60*t)+.009*sin(6*PI*u)],cream];
    },lace);
  }
  for(const v of [-1,1]){
    const side=x+v*.863;
    m.box([side,.356,-.038],[.104,.403,.926],.048,walnut,plank,.022);
    m.box([side,.514,-.008],[.138,.122,.956],.056,honey,oak,.034);
    m.box([side,.56,-.008],[.121,.063,.939],.03,0x832f36,weave,.024);
    stud(m,side,.498,.47,.033);
  }
}

function suitcase(m:Form,x:number,y:number,z:number,w:number,h:number,c:number,s:number){
  m.group([x,y,z],[0,s*.093,s*.014],()=>{
    m.box([0,0,0],[w,h,.45],.072,c,weave,.041);
    m.box([0,h*.28,0],[w+.009,.127,.455],.055,c,weave,.019);
    m.box([0,h*.28-.059,.013],[w+.01,.023,.444],.010,walnut,oak,.005);
    for(const v of [-1,1]){
      const a=w*.306*v;
      m.box([a,.012,0],[.059,h+.015,.467],.026,0x743833,oak,.012);
      m.box([a,.024,.241],[.09,.103,.021],.017,gold,brass,.008);
      m.box([a,.02,.256],[.052,.061,.014],.013,copper,brass,.004);
      for(const l of [-1,1]){
        m.box([v*(w*.5-.059),l*(h*.5-.055),.213],[.113,.106,.03],.036,copper,brass,.012);
        stud(m,v*(w*.5-.059),l*(h*.5-.055),.233,.013);
      }
    }
    m.tube(curve(10,u=>[(u-.5)*.262,h*.5+.073*sin(PI*u)**.52,0]),.021,walnut,7,oak);
    m.group([-.097,-.047,.248],[0,0,.22],()=>{
      m.box([0,0,0],[.173,.084,.009],.024,cream,0,.003,2);
      swallow(m,[0,0,.007],1,.032);
    });
  });
}

function rack(m:Form,s:number){
  m.rod([s*2.68,2.246,-.098],[s*5.24,2.246,-.098],.039,walnut,.04,10,oak);
  for(let j=0;j<4;j++){
    const dz=-.203-j*.134;
    m.rod([s*2.68,2.26,dz],[s*5.24,2.26,dz],.022,honey,.022,8,brass);
  }
  for(let i=0;i<4;i++){
    const x=s*(2.694+i*.815);
    m.rod([x,2.178,-.739],[x,2.267,-.076],.035,copper,.027,8,brass);
    m.tube(curve(12,u=>[x,1.901+.307*Math.sin(PI*.5*u),-.676+.55*(1-cos(PI*.5*u))]),.021,gold,6,brass);
    stud(m,x,2.242,-.065,.047);
  }
  suitcase(m,s*3.097,2.46,-.375,.75,.328,s>0?0xa1463b:0x387475,s);
  suitcase(m,s*3.96,2.506,-.365,.877,.389,s>0?0x286567:0xd18b42,-s);
  const x=s*3.29;
  m.box([x,1.76,-.632],[.113,.489,.122],.044,copper,brass,.019);
  m.rod([x,1.68,-.621],[x,1.764,-.291],.026,gold,.021,7,brass);
  m.lathe([x,1.754,-.292],[[.021,0],[.125,.036],[.119,.057],[.083,.078]],gold,16,brass);
  m.ball([x,1.918,-.294],[.111,.154,.11],0xffecaf,12,enamel,0xfffbdf);
  m.rod([x,2.038,-.296],[x,2.094,-.296],.093,copper,.04,10,brass);
  m.ball([x,2.092,-.296],[.044,.041,.044],gold,8,brass);
  // The sides of the carriage are also visible in the 2.8:1 phone crop.
  m.group([3.739*s,2.233,-.098],[0,.103*s,.106*s],()=>{
    m.box([0,-.127,0],[.068,.334,.088],.028,walnut,plank,.017);
    m.box([0,-.253,.026],[.092,.09,.076],.024,copper,brass,.016);
    stud(m,0,-.249,.069,.015);
    const grip:V[]=[[0,-.274,0],[.039,-.286,0],[.129,-.432,0],[.126,-.462,0],[.104,-.473,0],
      [-.103,-.473,0],[-.126,-.462,0],[-.129,-.432,0],[-.039,-.286,0],[0,-.274,0]];
    m.tube(grip,.025,cream,8,enamel);
    m.rod([-.101,-.473,0],[.101,-.473,0],.031,0xe99e4c,.031,9,oak);
  });
  m.group([3.496*s,.971,-.58],[0,0,0],()=>{
    m.box([0,-.116,-.041],[.755,.293,.084],.042,walnut,oak,.012);
    for(const [a,c,y] of [[-.149,0xb84e38,.088],[.117,deep,.061],[.013,cream,.128]]){
      m.group([a,y,c===cream?.021:0],[.084,0,-a*.671],()=>{
        m.box([0,0,0],[.261,.338,.025],.014,c,weave,.008,2);
        m.box([0,.107,.019],[.193,.027,.013],.012,c===cream?deep:cream,0,.003,2);
        if(c===cream){
          for(const t of [-1,1])m.block([t*.046,0,.017],[.004,.156,.008],0xc7955c);
          m.tube(curve(11,u=>[-.095+.19*u,.064*sin(u*6.5),.031]),.006,0xb55436,5);
          gleam(m,[.054,-.047,.039],.022,copper);
        }
      });
    }
    m.box([0,-.133,.045],[.712,.186,.169],.055,s>0?deep:0x4b7568,weave,.023);
    m.rod([-.374,-.031,.118],[.374,-.031,.118],.018,gold,.018,9,brass);
    for(const t of [-1,1]){
      m.box([t*.253,-.117,.124],[.052,.207,.036],.022,honey,oak,.009);
      stud(m,t*.253,-.067,.144,.016);
    }
  });
}
export function interior(m:Form,seat:0|1|2=0){
  walnutWall(m);
  sash(m);
  clock(m);
  routeCard(m);
  for(const s of [-1,1]){
    cloth(m,s);
    seats(m,s,!!seat&&s<0);
    rack(m,s);
  }
  if(seat!==2)suitcase(m,-2.267,.607,.124,.677,.447,0x387571,-1);
}

// Axis at the centre of the housing. Keeping the grip above the seat at
// every angle makes reversal safe at the two limits of the crank.
export function handlePlate(m:Form){
  for(const [z,r,h,c] of [[-.18,.197,.066,walnut],[-.137,.18,.053,gold],[-.088,.154,.038,navy],[-.052,.094,.037,copper],[-.016,.081,.031,gold]]){
    m.rod([0,0,z],[0,0,z+h],r,c,r*.96,30,c===walnut?plank:brass);
  }
  for(let i=0;i<16;i++){
    const a=tau*i/16;
    stud(m,.126*sin(a),.126*cos(a),-.052,i%4?.007:.017);
  }
  for(let i=0;i<4;i++){
    const a=i*PI*.5;
    gleam(m,[.083*cos(a),.083*sin(a),-.043],.022,cream);
  }
}
export function crank(m:Form){
  m.box([0,-.092,.035],[.082,.208,.056],.039,0xe2a454,brass,.016);
  m.box([0,-.093,.066],[.043,.149,.023],.018,0x973b2a,oak,.007);
  m.rod([0,0,.01],[0,0,.083],.074,gold,.062,22,brass);
  m.ball([0,0,.083],[.052,.052,.023],deep,12,enamel);
  gleam(m,[0,0,.108],.034);
  m.group([0,-.158,.058],[PI/2,0,0],()=>{
    m.lathe([0,0,0],[[.04,0],[.052,.014],[.052,.031],[.038,.037],[.036,.12],[.054,.13]],gold,16,brass);
    m.lathe([0,0,0],[[.052,.104],[.063,.132],[.066,.185],[.058,.209],[.042,.222],[.028,.227],[0,.23]],0xd66332,20,oak);
    m.rod([0,.121,0],[0,.136,0],.064,gold,.067,16,brass);
    m.rod([0,.198,0],[0,.213,0],.064,gold,.058,16,brass);
    m.ball([0,.226,0],[.033,.013,.033],cream,10,brass);
  });
}

export function mailbag(m:Form){
  m.group([2.267,.611,.092],[0,-.196,-.077],()=>{
    m.tube(curve(23,t=>[.219*cos(t*PI),.177+.348*sin(t*PI),-.087+.064*cos(PI*t)]),.028,walnut,8,oak);
    m.box([0,.005,-.018],[.524,.52,.297],.106,deep,weave,.073,5);
    m.box([0,-.184,-.008],[.533,.164,.302],.077,0x673934,oak,.037,5);
    for(const s of [-1,1]){
      m.box([s*.21,-.009,.087],[.053,.459,.122],.023,0xac5538,oak,.019);
      m.box([s*.196,.184,.06],[.092,.147,.174],.038,0xd98446,oak,.028);
      stud(m,s*.197,.158,.157,.022);
    }
    m.box([0,.109,.117],[.338,.183,.097],.069,0xb64e3d,weave,.028);
    m.box([0,.055,.165],[.066,.202,.033],.032,honey,oak,.013);
    m.box([0,.039,.19],[.116,.099,.024],.025,gold,brass,.009);
    m.box([0,.041,.21],[.083,.064,.014],.018,navy,enamel,.006);
    gleam(m,[0,.041,.22],.026);
    for(const s of [-1,1]){
      swallow(m,[.108*s,.104,.169],-s,.044);
      m.rod([.046*s,-.07,.146],[.143*s,-.07,.146],.007,gold,.007,5);
    }
    if(!m.low)for(let i=0;i<9;i++){
      const x=(i-4)*.046;
      m.rod([x-.013,-.151,.148],[x+.012,-.151,.148],.003,cream,.003,5,0,false);
    }
  });
}

// An addressed envelope, initially tucked into the top of the satchel.
// It carries a tiny second impression of the stamp on the passenger's ticket.
export function envelope(m:Form){
  m.box([0,0,0],[.392,.219,.018],.019,cream,0,.006,3);
  for(const s of [-1,1]){
    m.rod([.181*s,.096,.011],[0,-.004,.011],.005,0xcc6c43,.005,5);
    m.rod([.181*s,-.094,.012],[.061*s,.016,.012],.003,0xd79e65,.003,5);
    for(let j=0;j<5;j++){
      m.group([s*.177,.062-j*.032,.011],[0,0,-.41],()=>{
        m.block([0,0,0],[.017,.013,.004],j%2?0xb74936:deep);
      });
    }
  }
  m.ball([0,-.004,.014],[.037,.034,.008],0xc43438,12,enamel);
  gleam(m,[0,-.003,.024],.021,cream);
  m.face([.068,.021,.018],[.145,.021,.018],[.145,.098,.018],[.068,.098,.018],cream,11);
}
