import {type Form,brass,curve,enamel,gleam,glow,mix,oak,plank,weave,gold,cream} from '../../block.ts';
import {amber,ivory,plum,ring,star,walnut} from './trimmings.ts';
import {berry,midnight,rivet,saffron,sea,trim} from './coach.ts';

const {sin,cos,PI}=Math,tau=2*PI;

function hangingSpoons(m:Form){
  m.box([-1.49,1.406,.203],[.603,.806,.129],.122,walnut,oak,.034,6);
  m.box([-1.49,1.406,.249],[.563,.756,.048],.085,0x924638,plank,.018);
  trim(m,[-1.49,1.406,.292],.507,.663,.079);
  m.rod([-1.778,1.662,.388],[-1.205,1.662,.388],.021,gold,.021,8,brass);
  for(const s of [-1,1]){
    const x=-1.49+s*.268;
    m.rod([x,1.661,.243],[x,1.661,.389],.025,amber,.021,7,brass);
    rivet(m,x,1.661,.407,.029);
  }
  for(let i=-1;i<=1;i++){
    m.group([-1.49+i*.154,1.666,.418],[0,0,i*.109],()=>{
      const c=i===1?amber:gold;
      ring(m,[0,0,0],.036,.01,c,brass,11);
      m.rod([0,-.038,0],[0,-.171,0],.019,walnut,.017,8,oak);
      m.rod([0,-.138,0],[0,-.273+.034*i,0],.011,c,.01,7,brass);
      if(i===1){
        m.box([0,-.281,0],[.093,.128,.019],.033,c,brass,.009,3);
        for(const x of [-.024,0,.024])m.block([x,-.292,.012],[.008,.071,.007],walnut);
      }else{
        m.ball([0,-.288+.034*i,0],[.067,.072,.024],c,12,brass);
        m.ball([0,-.289+.034*i,.016],[.048,.056,.011],amber,9,brass,gold);
      }
    });
  }
}

function kettle(m:Form){
  m.group([-1.391,.862,.574],[0,-.031,0],()=>{
    m.rod([0,0,0],[0,.047,0],.243,midnight,.229,22,enamel);
    m.rod([0,.035,0],[0,.061,0],.222,saffron,.221,19,glow);
    m.lathe([0,0,0],[[.104,.051],[.175,.053],[.211,.098],[.224,.17],[.199,.236],[.13,.279],[.102,.289],[0,.294]],berry,21,enamel);
    m.lathe([0,0,0],[[.211,.093],[.217,.111]],ivory,21,enamel);
    m.lathe([0,0,0],[[.225,.153],[.227,.169],[.224,.179]],ivory,21,enamel);
    m.lathe([0,0,0],[[.166,.259],[.145,.272]],ivory,21,enamel);
    m.lathe([0,0,0],[[.149,.271],[.158,.286],[.102,.316],[0,.322]],gold,16,brass);
    m.ball([0,.346,0],[.052,.043,.049],midnight,11,enamel);
    m.tube(curve(16,u=>[.214*cos(PI*u),.209+.244*sin(PI*u),0]),.021,gold,8,brass);
    m.tube(curve(9,u=>[.214*cos(PI*(.292+.416*u)),.209+.244*sin(PI*(.292+.416*u)),0]),.031,walnut,8,oak);
    m.tube([[-.153,.145,0],[-.249,.164,0],[-.32,.277,0],[-.378,.283,0]],.048,berry,9,enamel);
    m.rod([-.36,.283,0],[-.397,.284,0],.049,gold,.054,11,brass);
    m.rod([-.389,.283,0],[-.398,.284,0],.036,plum,.038,11);
    star(m,[0,.165,.227],.065,ivory,enamel);
  });
}

function stack(m:Form){
  m.group([1.379,.857,.573],[0,0,0],()=>{
    m.lathe([0,0,0],[[.167,0],[.192,.007],[.277,.048],[.276,.062],[.179,.048],[0,.046]],ivory,21,enamel);
    m.lathe([0,0,0],[[.262,.039],[.281,.049],[.281,.056]],sea,21,enamel);
    for(let i=0;i<3;i++){
      const x=.013*sin(i*4.5),z=.018*cos(3.6*i);
      m.lathe([x,.041+i*.047,z],[[.152,0],[.181,.007],[.184,.032],[.162,.047],[0,.051]],i===2?0xef9a3c:0xd78235,16);
      m.lathe([x,.041+i*.047,z],[[.186,.021],[.186,.033]],0xffcd78,16);
    }
    m.group([-.013,.204,.03],[0,.433,0],()=>m.box([0,0,0],[.101,.036,.089],.011,0xffe17b,enamel,.007,3));
    for(let i=0;i<4;i++)m.ball([.074+.05*cos(4*i),.202+.017*i,-.029+.034*sin(3*i)],[.032,.034,.031],i%2?midnight:berry,9,enamel);
    m.tube(curve(10,u=>[.096+.069*u-.02*sin(7*u),.204-.142*u,.154-.068*u]),.014,0xcc5323,6,enamel);
    m.rod([.147,.028,-.073],[.288,.275,-.108],.009,amber,.009,6,oak);
    star(m,[.286,.29,-.11],.072,berry,enamel,.246);
  });
}

export function kitchen(m:Form){
  hangingSpoons(m);kettle(m);stack(m);
  for(const x of [-.527,.962]){
    m.box([x,.914,.409],[.064,.128,.102],.026,walnut,oak,.017);
    m.rod([x-.057,.983,.408],[x+.057,.983,.408],.043,gold,.043,9,brass);
    rivet(m,x,.983,.449,.02);
  }
  // A short channel lets the lit lamp slide aside without leaving the counter.
  for(const z of [.679,.806])m.rod([-.996,.864,z],[-.322,.864,z],.012,midnight,.012,8,enamel);
  for(const x of [-.969,-.331])m.box([x,.878,.742],[.031,.047,.18],.012,amber,brass,.008,3);
}

export function starLamp(m:Form){
  m.lathe([0,-.289,0],[[.109,0],[.157,.005],[.165,.022],[.141,.054],[.064,.072],[.05,.116],[.054,.159],[0,.163]],midnight,18,enamel);
  m.lathe([0,-.289,0],[[.168,.022],[.151,.048]],gold,18,brass);
  for(const s of [-1,1]){
    m.tube([[0,-.22,0],[s*.168,-.183,0],[s*.225,-.077,0],[s*.228,.017,0]],.014,amber,7,brass);
    m.rod([s*.203,0,0],[s*.239,0,0],.032,midnight,.034,10,enamel);
    rivet(m,.225*s,0,.034);
  }
  ring(m,[0,0,0],.214,.021,amber);
  ring(m,[0,0,.027],.202,.011,gold);
  star(m,[0,0,.019],.219,midnight,enamel);
  star(m,[0,0,.049],.197,0xd58043,brass);
  star(m,[0,0,.075],.171,0xf0ab57,enamel);
  m.ball([0,.221,0],[.033,.039,.032],gold,10,brass);
  ring(m,[0,.269,0],.041,.011,walnut,brass,14);
}

export function flame(m:Form){
  star(m,[0,0,0],.193,0xffe264,glow);
  gleam(m,[0,0,.061],.095,ivory);
  for(let i=-3;i<=3;i++){
    const a=i*.561;
    gleam(m,[.269*sin(a),.301*cos(a),.026],i%2?.046:.029,ivory);
    if(i!==0)m.rod([.258*sin(a),.244*cos(a),-.01],[.319*sin(a),.289*cos(a),-.01],.011,saffron,.003,5,glow);
  }
}

export function steam(m:Form){
  m.grid(2,18,(u,v)=>{
    const w=(.005+.014*sin(v*PI))*(1-v**3);
    return [[.051*sin(v*tau)+w*(2*u-1),.279*v,.025*cos(v*6)],mix(cream,ivory,v)];
  },weave);
  gleam(m,[.033,.198,.068],.031,ivory);
}
