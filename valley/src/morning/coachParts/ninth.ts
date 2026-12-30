import {axis,bronze,coin,gilt,honey,ink,relief,roller,star,vermilion} from '../../street/shops/transit/fittings.ts';
import {azure,lapis,navy} from '../../street/shops/transit/observatory.ts';
import {paw} from '../../street/shops/transit/deputy.ts';
import {Form,brass,cream,curve,enamel,gleam,oak,weave,type Pair,type V} from './form.ts';

const {sin,cos,PI}=Math;
const white=0xfff9eb,fur=0xd2cdeb,blush=0xfd98a1,rose=0xbd445a;

// The cast wheels and upholstery colours match the movable chair at the
// ninth platform. Keep the old foot height and the same space for the actor.
export function undercarriage(m:Form){
  m.group([-1.507,0,.521],axis,()=>{
    const rear=-.837;
    for(const z of [0,rear]){
      const width=z===rear?.84:1.04;
      m.block([0,.025,z],[width,.027,.106],bronze,brass);
      m.block([0,.039,z],[width+.015,.011,.117],gilt,brass);
    }
    m.box([0,.204,-.436],[.954,.131,.906],.044,navy,enamel,.016);
    m.box([0,.218,.017],[.925,.046,.037],.022,honey,brass,.01);
    for(const s of [-1,1]){
      for(const z of [.011,rear])m.group([s*.332,.119,z],axis,()=>roller(m,.075,honey));
      m.rod([s*.332,.119,rear],[s*.332,.119,0],.024,bronze,.024,7,brass);
      m.box([s*.331,.194,.024],[.093,.091,.032],.032,bronze,brass,.011);
      coin(m,[s*.332,.194,.049],.020,gilt,brass,.016,9);
      m.rod([s*.431,.253,-.841],[s*.431,1.17,-.841],.026,honey,.021,8,brass);
      m.ball([s*.431,1.165,-.841],[.041,.042,.041],honey,8,brass,gilt);
    }
    m.box([0,.169,.034],[.273,.111,.021],.038,gilt,brass,.006);
    m.box([0,.169,.045],[.251,.089,.019],.029,navy,enamel,.006);
    star(m,[0,.169,.058],.037,cream);
    for(const s of [-1,1])m.rod([s*.047,.169,.057],[s*.095,.169,.057],.008,azure,.008,5);
  });
}

// The folded paper is attached only at its top rod. Its back curves away
// from the glass and its pencil weight moves with the lower edge.
export const chartPin:V=[-1.762,2.219,-.36];
export const knot:V=[-.127,.187,.004];
export function lampChart(m:Form){
  const w=.772,h=.486;
  m.grid(m.low?18:30,m.low?6:11,(u,v)=>{
    const fold=.029*(1-Math.abs(2*(3*u%1)-1));
    const z=.006+fold+.019*(1-v)+.005*sin(11*u-2*v);
    return [[w*(u-.5),-h*(1-v)+.006*cos(7*u)*(1-v),z],cream];
  },12);
  m.rod([-.411,0,.022],[.411,0,.022],.018,bronze,.018,8,oak);
  for(const s of [-1,1]){
    m.ball([s*.407,0,.022],[.026,.027,.026],gilt,8,brass);
    m.tube([knot,[s*.237,.087,.023],[s*.322,0,.024]],.009,bronze,5);
    m.box([s*.309,-.013,.042],[.051,.078,.04],.019,vermilion,enamel,.009,2);
    coin(m,[s*.309,-.013,.071],.013,gilt,brass,.01,7);
  }
  m.group([0,-.479,.051],[0,0,.021],()=>{
    m.rod([-.352,0,0],[.298,0,0],.019,vermilion,.019,6);
    m.rod([.298,0,0],[.353,0,0],.019,cream,.005,6);
    m.rod([.349,0,0],[.368,0,0],.006,ink,.001,6);
    m.rod([-.334,0,0],[-.298,0,0],.021,honey,.021,8,brass);
    for(const s of [-1,1])m.box([s*.22,.008,.015],[.046,.052,.024],.007,0x64a8ac,weave,.005,2);
  });
}
export function chartHook(m:Form){
  const [x,y,z]=chartPin;
  m.tube([[x,2.639,-.54],[x,2.566,z],[x,y,z]],.012,bronze,6);
  m.ball(chartPin,[.044,.042,.033],gilt,10,brass);
  star(m,[x,y,z+.035],.031,vermilion,enamel);
}

export function tornCushion(m:Form){
  m.group([-2.29,.753,-.17],[-.103,.156,.084],()=>{
    m.box(axis,[.666,.72,.245],.116,navy,weave,.082,5);
    m.box([0,0,.029],[.639,.692,.217],.113,0xb33d53,weave,.07,5);
    m.frame([0,0,.135],.534,.584,.067,[[.009,-.012,honey,weave],[0,.006,gilt,weave],[-.008,0,honey,weave]],4);
    // Cream cord round the torn ends and white wadding caught in a loose
    // thread. These marks belong to the cushion, behind the sleeping cat.
    for(let i=-1;i<=1;i++){
      const x=-.104+.069*i,y=.151-.018*i;
      m.foil([x,y,.141],[[-.065,-.097],[-.011,-.008],[-.018,.004],[.053,.087],[.023,.01],[.032,.012]],ink);
      m.tube([[x-.046,y-.09,.144],[x-.013,y-.033,.145],[x+.033,y+.018,.145],[x+.054,y+.081,.145]],.006,cream,5);
    }
    for(let i=0;i<5;i++){
      m.ball([-.05+.038*sin(i*3.97),.089+.025*cos(i*2.348),.16],[.032,.026,.03],fur,7,weave,white);
    }
    m.tube([[-.084,.081,.169],[-.09,.035,.173],[-.113,.029,.178],[-.131,.063,.182]],.004,cream,5);
    m.group([.136,.183,.149],[0,0,-.22],()=>paw(m,axis,.131,cream));
  });
  m.ball([-2.352,.499,.002],[.227,.132,.205],navy,14,weave,lapis);
  m.ball([-2.281,.512,.106],[.213,.096,.166],rose,13,weave,vermilion);
  const tail=curve(14,t=>[
    -2.418-.141*sin(PI*t*1.121),.468+.04*cos(3.67*t),-.115+.471*sin(PI*.5*t)
  ]);
  m.tube(tail,.049,white,7);
  m.ball(tail.at(-1)!,[.057,.052,.051],fur,9,0,white);
  for(const s of [-1,1]){
    m.ball([-2.207+.095*s,.444,.133],[.081,.067,.123],navy,9,weave,lapis);
    m.ball([-2.182+.108*s,.431,.263],[.073,.057,.102],fur,10,0,white);
    for(let j=-1;j<=1;j++)m.ball([-2.182+.108*s+.029*j,.412,.351],[.021,.025,.022],white,7);
  }
  m.tube([[-2.46,.54,.191],[-2.414,.502,.251],[-2.364,.524,.254]],.008,gilt,5,brass);
  m.group([-2.417,.5,.282],[0,-.17,-.193],()=>{
    coin(m,axis,.035,honey,brass,.041,10);
    coin(m,[0,0,.007],.027,gilt,brass,.012,10);
    m.box([.033,.016,-.016],[.063,.03,.031],.01,gilt,brass,.005,2);
    m.block([.043,.019,0],[.016,.015,.005],bronze);
  });
}

export function dozing(m:Form){
  m.ball(axis,[.215,.153,.162],fur,18,0,white);
  for(const s of [-1,1]){
    m.group([.138*s,.089,.032],[0,.165*s,-.141*s],()=>{
      const ear:Pair[]=[[-.093,-.068],[.072,-.059],[.066,.047],[.029,.142],[.018,.152],[-.002,.14],[-.081,.03]];
      relief(m,[0,0,.031],ear.map(([x,y])=>[s*x,y]),.09,white,0,.79);
      m.foil([0,0,.034],[[-.049*s,-.016],[.044*s,-.015],[.017*s,.105]],blush);
      m.foil([0,0,.036],[[-.039*s,-.008],[.032*s,-.009],[.018*s,.029]],rose);
    });
    m.ball([s*.136,-.023,.122],[.038,.018,.009],blush,8);
    m.ball([s*.035,-.048,.152],[.045,.031,.011],white,9);
    // Closed lids and the outer sweep of each eyelash are one arc.
    m.tube(curve(8,t=>[s*(.044+.082*t),.018-.022*sin(t*PI)+.005*t,.166-.038*t*t]),.008,ink,5);
    m.tube(curve(6,t=>[s*.042*t,-.043-.014*sin(PI*t),.166-.006*t]),.005,ink,5);
    for(const d of [-1,1]){
      m.tube([[.134*s,-.039,.135],[.191*s,-.041+.011*d,.139],[.24*s,-.04+.027*d,.134]],.0037,ink,4);
    }
  }
  m.ball([0,-.032,.166],[.021,.014,.009],rose,9,enamel,blush);
  m.rod([0,-.031,.164],[0,-.045,.166],.0044,ink,.0044,6);
  m.group([-.015,.139,.039],[.076,0,.167],()=>{
    m.ball([0,.003,.078],[.111,.017,.088],ink,12,enamel,navy);
    m.lathe(axis,[[.093,-.01],[.105,0],[.101,.023],[.13,.053],[.129,.069],[.094,.088],[0,.097]],lapis,16,weave);
    m.lathe(axis,[[.105,.004],[.109,.018],[.11,.031]],navy,16,enamel);
    m.lathe(axis,[[.109,.015],[.111,.022]],gilt,16,brass);
    coin(m,[0,.051,.141],.033,honey,brass,.03,11);
    star(m,[0,.051,.144],.027,cream);
    for(const s of [-1,1])gleam(m,[s*.078,.022,.084],.012,gilt);
  });
}
