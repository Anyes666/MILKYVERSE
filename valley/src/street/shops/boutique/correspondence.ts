import {brass,curve,enamel,glass,gleam,glow,oak,plank,stone,type Form,type V} from '../../block.ts';
import {blossom,heart,honey,ivory,tau} from './details.ts';
import {apricot,blue,branch,coral,ink,maple,navy,prune,teak} from './teaHouse.ts';

const {sin,cos,PI}=Math;
export const hinge:V=[0,1.226,.632],crimson=0xcf344a;
export const mirror:V=[-1.353,.946,.318];
export const paper:V=[-.829,.462,.672];

function lookingGlass(m:Form){
  const [x,y,z]=mirror;
  m.lathe([x,.451,z-.079],[[0,0],[.18,.008],[.195,.026],[.112,.058],
    [.064,.069],[.038,.116],[.038,.261]],maple,15,brass);
  m.group([x,y,z-.075],[-.08,0,0],()=>{
    m.box([0,0,0],[.576,.757,.093],.271,teak,oak);
    m.box([0,0,.044],[.484,.677,.018],.239,0x6eb6ce,glass);
    m.frame([0,0,.052],.495,.682,.24,[[.038,-.019,prune,oak],[.024,.006,honey,brass],
      [.013,.008,ivory,brass],[0,.002,maple,brass]],5);
    m.face([-.177,-.192,.056],[-.138,-.242,.056],[.182,.178,.056],[.147,.24,.056],0xa6dae0,glass,0xe4f4d9);
    m.rod([-.206,-.097,.057],[.076,.273,.057],.009,0xdde9dc,.009,6,glass);
    gleam(m,[-.114,.147,.062],.053,ivory);
    gleam(m,[.101,-.18,.062],.029,ivory);
    blossom(m,[.007,.356,.069],.075,ivory,.26);
  });
}

function postbox(m:Form){
  // The enamel letter box has a separate latch, brass hinges and a shadow
  // in the slot. Keep the lip ahead of the wood so the ticket can disappear.
  m.box([0,.115,.282],[.542,.201,.467],.079,ink,stone,.029);
  m.box([0,.368,.274],[.323,.509,.273],.065,blue,enamel);
  for(const y of [.223,.493])m.box([0,y,.266],[.373,.087,.34],.039,maple,brass);
  m.box([0,.911,.28],[.873,.862,.603],.169,navy,enamel,.037,5);
  m.box([0,.93,.568],[.824,.786,.061],.154,blue,enamel,.019);
  m.frame([0,.93,.586],.788,.747,.136,[[0,0,ink,enamel],[-.019,.024,honey,brass],
    [-.036,.023,apricot,brass],[-.049,.018,navy,enamel]],5);
  m.box([0,.921,.592],[.681,.604,.029],.081,navy,enamel);
  for(const s of [-1,1]){
    m.box([s*.433,.942,.288],[.038,.547,.444],.016,blue,enamel);
    m.box([s*.247,1.229,.615],[.087,.114,.049],.028,teak,brass);
    m.rod([s*.129,1.228,.633],[s*.326,1.228,.633],.03,honey,.03,9,brass);
    m.ball([s*.268,.712,.619],[.022,.022,.019],honey,8,brass);
    for(let j=0;j<3;j++){
      const x=.103*s,y=.768-.037*j;
      m.rod([x,y,.618],[x+s*(.136-.031*j),y+.032,.618],.011,honey,.008,6,brass);
    }
  }
  m.box([0,1.075,.612],[.642,.18,.022],.056,teak,brass);
  m.box([0,1.075,.624],[.614,.142,.016],.048,honey,brass);
  m.box([0,1.075,.633],[.576,.111,.015],.035,ink);
  m.rod([0,.745,.611],[0,.745,.633],.11,honey,.098,15,brass);
  m.rod([0,.745,.634],[0,.745,.65],.073,prune,.077,14,brass);
  m.rod([0,.756,.652],[0,.756,.658],.028,ink,.028,9);
  m.foil([0,.744,.66],[[-.012,0],[-.023,-.04],[.023,-.04],[.012,0]],ink);
  m.rod([-.272,.632,.62],[.273,.632,.62],.012,0x60819e,.012,7,enamel);
  m.rod([0,1.313,.264],[0,1.369,.264],.043,honey,.051,11,brass);
  m.ball([0,1.382,.264],[.056,.046,.056],maple,10,brass,honey);
}

export function flap(m:Form){
  m.rod([-.149,0,0],[.149,0,0],.026,maple,.026,9,brass);
  m.box([0,-.162,.023],[.689,.31,.051],.064,maple,brass,.016);
  m.box([0,-.162,.052],[.649,.281,.027],.05,apricot,enamel,.009);
  m.foil([0,-.159,.068],[[-.272,.105],[.272,.105],[0,-.026]],ivory,enamel);
  for(const s of [-1,1]){
    m.rod([s*.28,-.055,.068],[0,-.191,.068],.011,teak,.011,6);
    m.rod([s*.282,-.264,.068],[s*.063,-.152,.068],.009,honey,.009,6,brass);
  }
  m.ball([0,-.198,.075],[.112,.095,.033],0xffb549,12,brass,honey);
  heart(m,[0,-.2,.109],.085,crimson);
  m.tube([[-.134,-.264,.055],[-.125,-.279,.104],[-.069,-.287,.123],
    [.069,-.287,.123],[.125,-.279,.104],[.134,-.264,.055]],.019,honey,7,brass);
  m.box([0,-.166,-.004],[.583,.205,.015],.049,blue,enamel);
  gleam(m,[0,-.16,-.015],.057,honey);
}

export function letter(m:Form){
  // Its lower edge stays against the step, so the open flap and note lift
  // together as the letter slips farther from the closed door.
  const top=.372;
  m.box([0,.185,0],[.744,top,.027],.027,apricot);
  m.foil([0,top,.008],[[-.365,0],[0,.246],[.365,0]],0xfb9952);
  m.foil([0,top,.011],[[-.321,0],[0,.213],[.321,0]],0xffc369);
  m.box([0,.318,.024],[.616,.283,.024],.023,ivory);
  m.box([0,.385,.038],[.516,.011,.003],.004,0xffdfa6);
  m.foil([0,0,.043],[[-.368,.352],[0,.17],[.369,.352],[.369,.015],[-.368,.015]],0xffb563);
  m.foil([0,0,.047],[[-.357,.011],[0,.225],[.357,.011]],0xffca82);
  for(const s of [-1,1]){
    m.rod([s*.347,.018,.048],[s*.048,.197,.048],.005,maple,.005,6);
    m.rod([s*.368,.35,.044],[s*.041,.184,.044],.006,maple,.006,6);
    for(let i=0;i<5;i++)m.block([s*(.045+.066*i),.034,.053],[.036,.011,.005],i%2?blue:coral);
  }
  heart(m,[0,.325,.057],.139,crimson,1);
  gleam(m,[.224,.278,.055],.026,honey);
}

function urn(m:Form,p:V,s:number){
  m.lathe(p,[[.103,0],[.125,.026],[.124,.051],[.164,.142],[.132,.215],
    [.099,.245],[.117,.258],[.111,.286],[.079,.29],[.078,.218],[0,.218]],blue,15,enamel);
  const [x,y,z]=p;
  m.rod([x,y+.268,z],[x,y+.283,z],.118,honey,.117,15,brass,false);
  m.rod([x,y+.105,z],[x,y+.126,z],.162,ivory,.164,15,enamel,false);
  branch(m,[x,y+.228,z],.481,s);
}

export function thresholds(m:Form){
  for(const s of [-1,1]){
    const x=s*1.196;
    m.box([x,.108,.291],[1.502,.209,.874],.068,0x87636b,stone);
    m.box([x,.226,.299],[1.421,.197,.911],.053,prune,plank);
    m.box([x,.326,.342],[1.471,.083,.968],.036,teak,plank);
    m.box([x,.4,.349],[1.581,.099,.971],.038,maple,plank);
    m.block([x,.413,.841],[1.455,.023,.015],honey);
    m.box([x,.041,.687],[1.545,.079,.506],.027,0x745761,stone,.016,2);
    for(let i=0;i<4;i++){
      const u=x-.55+i*.366;
      m.box([u,.159,.753],[.313,.179,.031],.037,teak,plank,.013,1);
      m.block([u,.16,.772],[.222,.018,.013],maple,plank);
      gleam(m,[u,.164,.782],.049,honey);
    }
    m.block([x,.315,.828],[1.344,.027,.018],prune,plank);
  }
  lookingGlass(m);
  // Small tongue of paper still caught in the threshold.
  m.box([-.829,.454,.338],[.682,.012,.786],.005,0xffcd88);
  m.box([-.829,.46,.209],[.568,.01,.511],.004,ivory);
  m.ball([-1.335,.451,.247],[.234,.009,.211],teak,11);
  m.ball([-1.752,.451,.613],[.158,.007,.148],teak,11);
  urn(m,[-1.768,.451,.61],1);
  m.box([1.136,.502,.477],[1.476,.109,.817],.049,prune,plank);
  m.box([1.137,.571,.479],[1.505,.064,.843],.029,honey,brass);
  m.box([1.137,.618,.481],[1.472,.046,.84],.02,teak,plank);
  m.box([1.137,.488,.904],[.507,.117,.061],.039,navy,enamel,.007,2);
  for(const s of [-1,1]){
    m.ball([1.137+s*.174,.489,.935],[.022,.022,.015],honey,7,brass);
    m.block([1.137+s*.098,.488,.941],[.094,.012,.01],honey,brass);
  }
  gleam(m,[1.137,.49,.946],.043,ivory);
  m.group([1.137,.645,.481],[-PI/2,0,0],()=>{
    m.box([0,0,0],[1.391,.738,.014],.095,navy,enamel);
    m.frame([0,0,.009],1.346,.684,.091,[[0,0,honey,brass],[-.015,0,honey,brass]],4);
    for(const s of [-1,1])for(const j of [-1,1])gleam(m,[s*.574,j*.263,.013],.044,ivory);
  });
  for(const s of [-1,1]){
    m.rod([1.136+s*.751,.54,.289],[1.136+s*.751,.54,.681],.026,honey,.026,8,brass);
    for(const z of [.383,.605])m.rod([1.136+s*.641,.561,z],[1.136+s*.76,.54,z],.019,teak,.017,7,brass);
  }
  postbox(m);
}

export function stand(m:Form){
  m.box([0,0,.033],[.558,.044,.111],.021,ink);
  m.box([0,.025,.087],[.558,.057,.041],.025,apricot,brass);
  m.box([0,.046,-.07],[.493,.088,.034],.015,blue);
}

export function letterlight(m:Form){
  for(let j=0;j<6;j++){
    const a=j*tau/6;
    gleam(m,[.195*cos(a),.178*sin(a),.016],j%2?.049:.027,ivory);
  }
  m.tube(curve(24,t=>[sin(tau*t)*.175,cos(tau*t)*.175,0]),.006,honey,5,glow);
}
