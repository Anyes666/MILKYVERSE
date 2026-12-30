import {type Form,type V,brass,curve,enamel,glass,glow,mix,oak,plank,weave,gold,cream} from '../../block.ts';
import {amber,ivory,oval,ring,star,walnut} from './trimmings.ts';

const {PI,sin,cos}=Math,tau=2*PI;
export const midnight=0x1f3b59,sea=0x287789,sky=0x65b9bd,berry=0xce423c,saffron=0xffb13c;
const iron=0x3c3040,claret=0x843443;

export function rivet(m:Form,x:number,y:number,z:number,r=.021){
  m.ball([x,y,z],[r,r,r*.56],gold,7,brass);
}

// The cast rim carries weight on the rail, and the eccentric crank joins
// the pair of wheels. Only the wheels facing the player have hub etching.
function wheel(m:Form,x:number,front:boolean){
  const z=front?.136:-1.342,y=.414;
  m.group([x,y,z],[0,front?0:PI,0],()=>{
    m.group([0,0,0],[PI/2,0,0],()=>{
      m.lathe([0,0,0],[[.223,-.093],[.302,-.103],[.313,-.08],[.309,.061],[.295,.084],[.231,.084],[.223,.062],[.223,-.093]],iron,24,enamel);
      m.lathe([0,0,0],[[.253,.072],[.276,.084],[.271,.10],[.222,.098],[.218,.055]],amber,23,brass);
      m.rod([0,-.065,0],[0,.11,0],.122,berry,.12,15,enamel);
      m.rod([0,.109,0],[0,.134,0],.101,gold,.084,16,brass);
    });
    for(let k=0;k<10;k++){
      const a=tau*k/10;
      m.rod([.092*sin(a),.092*cos(a),0],[.246*sin(a),.246*cos(a),0],.033,berry,.023,7,enamel,false);
      if(front&&!m.low&&k%2===0)rivet(m,.248*sin(a),.248*cos(a),.101,.013);
    }
    if(front)star(m,[0,0,.161],.078,midnight,enamel,.12);
  });
}

function rails(m:Form){
  oval(m,[0,.003,-.596],2.062,1.042,0x4c3041,0x96694a);
  for(let i=-5;i<=5;i++){
    const x=i*.361;
    m.block([x,.037,-.583],[.173,.062,1.915],i%2?0x7b4235:0x94543c,oak);
    if(!m.low)m.rod([x,.061,.289],[x,.083,.289],.023,iron,.023,6,brass);
  }
  for(const z of [.136,-1.342]){
    m.block([0,.082,z],[4.176,.067,.054],iron,enamel);
    m.box([0,.108,z],[4.21,.032,.121],.014,amber,brass,.006);
  }
  m.box([0,.453,-.6],[3.814,.272,1.365],.119,iron,enamel,.046,6);
  for(const x of [-1.274,1.274]){
    m.rod([x,.414,-1.389],[x,.414,.207],.072,iron,.072,12);
    for(const front of [true,false])wheel(m,x,front);
    m.rod([x,.414,.244],[x-.126,.302,.263],.062,claret,.056,10,enamel);
    m.rod([x-.126,.302,.245],[x-.126,.302,.327],.057,amber,.049,11,brass);
    rivet(m,x-.126,.302,.323,.037);
  }
  m.box([-.126,.302,.292],[2.654,.087,.034],.043,0xb99777,brass,.01,4);
  m.box([-.126,.302,.311],[2.332,.025,.012],.009,walnut,brass,.004,2);
  for(const s of [-1,1]){
    m.box([s*1.859,.50,-.621],[.19,.116,1.52],.044,berry,enamel,.022);
    for(const z of [-1.065,-.105]){
      m.rod([1.892*s,.475,z],[2.031*s,.475,z],.068,iron,.051,10,enamel);
      m.rod([2.006*s,.475,z],[2.073*s,.475,z],.109,iron,.103,14,enamel);
    }
    // Steps recessed between the wheels.
    m.tube([[s*.442,.52,.095],[s*.442,.419,.428],[s*.442,.289,.44],[s*.442,.172,.638]],.028,iron,6,enamel);
  }
  for(let i=0;i<2;i++){
    m.box([0,.169+i*.266,.669-i*.194],[1.121,.071,.326],.034,walnut,oak,.019);
    m.block([0,.18+i*.266,.837-i*.194],[1.021,.025,.018],gold,brass);
    for(let k=-2;k<=2;k++)m.block([k*.16,.207+i*.266,.669-i*.194],[.098,.007,.226],iron,enamel);
  }
}

// Thin complementary layers keep the sashes distinct when the whole car
// is visible. The centre is left entirely open to the passenger compartment.
export function trim(m:Form,p:V,w:number,h:number,r:number){
  m.frame(p,w,h,r,[
    [.095,-.086,claret,oak,1.54],[.095,.004,walnut,oak,1.29],[.083,.023,amber,oak,.53],
    [.064,.037,gold,brass],[.052,.032,cream,brass],[.043,.026,midnight,enamel],
    [.022,.039,sea,enamel],[.004,.029,midnight,enamel,-.79],[-.012,.018,gold,brass,-.89],[-.012,-.061,walnut,oak,-1.56]
  ],6);
}

function carBody(m:Form){
  // Closed back, inset cabin, and rounded shoulders left and right.
  m.box([0,1.294,-1.301],[3.766,1.621,.584],.393,midnight,enamel,.186,9);
  m.box([0,1.318,-1.073],[3.568,1.269,.309],.232,walnut,oak,.05,6);
  m.box([0,.647,-.654],[3.848,.361,1.758],.133,sea,enamel,.074,6);
  m.box([0,.729,-.671],[3.891,.081,1.816],.035,midnight,enamel,.024);
  m.box([0,.756,-.671],[3.923,.031,1.833],.014,gold,brass,.012);
  m.box([0,1.972,-.662],[3.727,.292,1.657],.159,0xfadc99,enamel,.079,7);
  for(const s of [-1,1]){
    m.box([1.509*s,1.337,-.652],[.806,1.455,1.684],.248,ivory,enamel,.147,7);
    m.box([1.148*s,1.318,-.525],[.144,1.236,1.501],.055,walnut,oak,.026,4);
    m.box([1.824*s,1.331,-.644],[.174,1.22,1.473],.071,0xf1b670,plank,.064,4);
    // Rounded side and rear windows, each one fitted into the wall.
    m.group([1.913*s,1.336,-.647],[0,s*PI/2,0],()=>{
      m.box([0,0,.002],[.914,.737,.066],.24,midnight,enamel,.015,6);
      m.box([0,0,.033],[.838,.663,.038],.208,0x4496ae,glass,.013,6);
      if(!m.low)trim(m,[0,0,.036],.821,.654,.21);
      m.box([0,.117,.078],[.857,.039,.035],.016,gold,brass,.006,2);
      m.block([0,0,.08],[.037,.676,.036],midnight,enamel);
      for(const y of [-.533,.527])m.rod([-.52,y,.017],[.52,y,.017],.021,amber,.021,7,brass);
    });
    m.group([s*.882,1.337,-1.584],[0,PI,0],()=>{
      m.box([0,0,.022],[1.441,.701,.044],.202,0x5299ac,glass,.016,5);
      if(!m.low)trim(m,[0,0,.048],1.391,.661,.196);
      m.block([0,.01,.086],[.052,.662,.042],midnight,enamel);
    });
  }
  // The two wood jambs and the thick window seat go all the way back.
  m.box([0,.818,-.146],[2.42,.128,1.534],.048,walnut,oak,.024);
  m.box([0,1.908,-.27],[2.341,.119,1.105],.058,walnut,oak,.04);
  trim(m,[0,1.348,.267],2.168,1.02,.17);
  for(const s of [-1,1])for(const y of [.817,1.888])rivet(m,1.097*s,y,.305);
  // The serving board has a deep bullnose and a thin brass rail.
  m.group([0,.804,.499],[-PI*.5,0,0],()=>{
    m.box([0,0,-.021],[3.696,.755,.109],.201,walnut,oak,.032,6);
    m.box([0,0,.022],[3.674,.736,.053],.193,amber,oak,.013,6);
    m.frame([0,0,.05],3.563,.649,.165,[[0,0,walnut,oak],[-.012,0,cream,oak]],6);
  });
  for(const s of [-1,1]){
    m.tube([[1.697*s,.518,.135],[1.675*s,.551,.39],[1.653*s,.761,.688]],.038,midnight,8,enamel);
    m.box([1.689*s,.606,.186],[.118,.225,.097],.035,walnut,oak,.02);
    rivet(m,1.69*s,.632,.247);
  }
}

function canopy(m:Form){
  // The roof is rolled over both ends of the coach like an enamel pot lid.
  m.group([0,1.982,-.68],[-PI/2,0,0],()=>{
    m.box([0,0,0],[3.981,1.786,.143],.405,claret,enamel,.063,8);
    m.box([0,0,.026],[4.009,1.824,.071],.436,gold,brass,.029,8);
    m.box([0,0,.116],[3.974,1.814,.179],.441,berry,enamel,.083,9);
    m.box([0,0,.193],[3.813,1.679,.147],.413,0xe86443,enamel,.067,9);
  });
  // Short striped awning keeps the whole seat visible from street level.
  for(let i=0;i<13;i++){
    const c=i%2?ivory:berry;
    const at=(u:number,v:number):V=>[(i+u-6.5)*.231,2.064-.121*v-.032*sin(PI*v),.119+.399*v];
    m.grid(1,5,(u,v)=>[at(u,v),mix(c,amber,.174*v)],weave);
    m.grid(m.low?5:8,1,(u,v)=>{
      const [x,y,z]=at(u,1);
      return [[x,y-(1-v)*(.038+.064*sin(PI*u)),z+.014*(1-v)],mix(c,walnut,.132*(1-v))];
    },weave);
    if(!m.low)m.tube(curve(7,u=>[(i+u-6.5)*.231,1.91-.063*sin(PI*u),.535]),.008,gold,5,weave);
  }
  // The transom carries a fine running line, visible over the awning.
  if(!m.low)for(const s of [-1,1]){
    m.tube(curve(18,t=>[s*(.095+1.402*t),2.116+.023*sin(t*PI),.227-.031*t**8]),.009,gold,5,brass);
    for(let i=0;i<3;i++)rivet(m,s*(1.485+i*.064),2.108,.224-.043*i,.015);
  }
  star(m,[0,2.12,.234],.073,gold,brass);
  m.rod([-1.533,1.94,.5],[1.533,1.94,.5],.034,walnut,.034,10,oak);
  for(const s of [-1,1]){
    m.rod([s*1.464,1.741,.192],[s*1.464,1.942,.493],.021,amber,.021,8,brass);
    m.ball([s*1.534,1.947,.517],[.051,.051,.05],gold,10,brass);
  }
  // A clerestory for the nine houses and the family stove's capped flue.
  m.box([.093,2.313,-.637],[2.364,.329,.843],.159,midnight,enamel,.079,7);
  m.box([.093,2.464,-.637],[2.414,.097,.867],.047,amber,brass,.028,5);
  m.box([.093,2.514,-.641],[2.378,.096,.85],.047,sea,enamel,.042,6);
  for(let i=-4;i<=4;i++){
    const x=.093+.234*i;
    m.block([x,2.336,-.21],[.197,.164,.046],amber,brass);
    m.box([x,2.336,-.188],[.164,.137,.027],.043,i%2?0xffc254:0xffe494,glow,.009,2);
  }
  m.lathe([-1.38,2.214,-.623],[[.225,0],[.196,.086],[.137,.125],[.128,.293],[.212,.414],[.21,.444],[.144,.455],[.144,.331]],midnight,18,enamel);
  for(const [r,h] of [[.212,.071],[.145,.261],[.221,.411]])m.rod([-1.38,2.212+h,-.623],[-1.38,2.241+h,-.623],r,gold,r,18,brass);
  m.rod([-1.38,2.57,-.623],[-1.38,2.585,-.623],.149,iron,.15,18);
  m.lathe([1.504,2.149,-.617],[[.19,0],[.199,.096],[.133,.146],[.13,.233],[.096,.281],[.044,.299],[.044,.338],[0,.338]],saffron,16,brass);
  m.ball([1.504,2.496,-.617],[.057,.067,.057],berry,10,enamel);
}

// Four seventeen. The kitchen clock remembers the time of the last boat.
function clock(m:Form){
  const x=1.485,y=1.452;
  m.rod([x,y,.135],[x,y,.259],.304,midnight,.305,24,enamel);
  m.rod([x,y,.257],[x,y,.288],.274,ivory,.271,24);
  ring(m,[x,y,.284],.269,.024,gold);
  for(let i=0;i<12;i++){
    const a=tau*i/12,r=i%3?.208:.187;
    m.rod([x+r*sin(a),y+r*cos(a),.294],[x+.229*sin(a),y+.229*cos(a),.294],.011,walnut,.009,6,oak);
  }
  for(const [angle,r,c] of [[tau*17/60,.181,berry],[tau*(4+17/60)/12,.116,midnight]]){
    m.rod([x,y,.309],[x+r*sin(angle),y+r*cos(angle),.309],.018,c,.012,7,enamel);
  }
  rivet(m,x,y,.329,.031);
  for(const s of [-1,1]){
    m.group([x+s*.244,1.714,.208],[0,0,-s*.672],()=>{
      m.ball([0,0,0],[.097,.052,.081],berry,10,enamel);
      m.rod([0,-.021,0],[0,.009,0],.103,gold,.101,10,brass);
    });
  }
}

export function carriage(m:Form){
  rails(m);
  carBody(m);
  canopy(m);
  clock(m);
}
