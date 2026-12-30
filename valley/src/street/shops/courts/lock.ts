import {brass,curve,enamel,glow,gleam,mix,oak,plank,stone,weave,type Form,type V} from '../../block.ts';
import {origin,relief,rim,shadow,shingles,sides,tau,turn} from './carving.ts';

const {cos,sin,PI}=Math;
const honey=0xffce79,amber=0xd68646,flax=0xffeaae,berry=0xc43c55,umber=0x6f4251,dark=0x382342;

export function lockBase(m:Form){
  shadow(m,[0,.008,.515],.705,.486,0x673b5b);
  for(const [y,w,h,d,c] of [[.066,1.241,.122,.677,0x77577d],[.153,1.133,.056,.621,0xc48572],[.235,.996,.126,.508,0x9b6a8a]]){
    m.box([0,y,.526],[w,h,d],.049,c,stone,.018,3);
  }
  for(const s of sides){
    m.lathe([s*.329,.292,.544],[[.118,0],[.121,.039],[.091,.086],[.087,.324],[.136,.411]],umber,10,brass);
    m.lathe([s*.329,.317,.544],[[.12,0],[.124,.035],[.106,.051]],honey,10,brass);
    m.rod([s*.327,.653,.358],[s*.498,.653,.358],.078,amber,.065,8,brass);
    gleam(m,[s*.416,.235,.786],.048,honey);
  }
  m.rod([-.481,.645,.375],[-.481,.629,.43],.069,berry,.053,9,weave);
}

export function dial(m:Form){
  turn(m,origin,[[0,-.269],[.341,-.269],[.437,-.196],[.457,-.134],[.457,-.044],[.432,.008],[.404,.029],[0,.029]],umber,40);
  turn(m,origin,[[.442,-.149],[.471,-.124],[.471,-.095],[.447,-.079]],amber,40);
  turn(m,origin,[[.449,-.041],[.458,-.022],[.428,.032],[.416,.046],[.388,.045],[.379,.032]],honey,40);
  turn(m,origin,[[.397,.026],[.395,.043],[0,.044]],0x493057,40,enamel);
  for(let i=0;i<24;i++){
    m.group(origin,[0,0,i*tau/24],()=>{
      if(i%3===0)gleam(m,[0,.364,.05],.027,honey);
      else m.block([0,.37,.048],[.009,.023,.005],amber,brass);
    });
  }
  turn(m,origin,[[.23,.043],[.222,.058],[.214,.058],[.208,.049],[0,.049]],amber,32);
  turn(m,origin,[[.206,.044],[.199,.058],[0,.058]],0x6d354f,32,enamel);
  turn(m,origin,[[.102,.056],[.096,.084],[.077,.096],[0,.096]],dark,20);
  for(const s of sides){
    m.group(origin,[0,0,s*1.136],()=>{
      relief(m,[0,.405,.057],[[-.032,-.016],[0,-.081],[.032,-.016],[0,.016]],.021,berry,enamel);
    });
    m.tube(curve(9,t=>[s*(.123+.045*sin(t*PI)),.067-.134*t,.06]),.007,honey,5,brass);
  }
}

export function impression(m:Form,side:number){
  const c=side<0?0xe7b7ac:0xff9d6c;
  // Engraved shadow below each finger, shallower on the smaller print.
  for(const f of [0,1]){
    const z=.052+.009*f;
    const col=f?c:dark;
    const k=side<0?.83:1;
    m.ball([0,.262,z],[.053*k,.043*k,.006],col,10,f&&side>0?glow:enamel);
    for(let i=0;i<5;i++){
      const a=(i-1.875)*.51;
      m.group([.058*k*sin(a),.261+.057*k*cos(a),z],[0,0,-a*.8],()=>{
        const l=i===4?.021:.028-.004*Math.abs(i-2);
        m.ball([0,0,0],[.0118*k,l*k,.006],col,7,enamel);
      });
    }
  }
}

export function key(m:Form){
  turn(m,origin,[[0,-.114],[.058,-.114],[.072,-.026],[.086,-.019],[.086,.026],[.064,.051],[0,.051]],amber,22);
  // Chunky clover bow with an actual hole and a tapered stem and two wards.
  m.box([0,-.077,.054],[.066,.467,.069],.028,amber,brass,.014,3);
  m.box([-.004,-.077,.084],[.034,.457,.024],.012,honey,brass,.007,2);
  relief(m,[0,-.293,.087],[[.014,-.011],[.148,-.011],[.148,.03],[.104,.03],[.104,.08],[.133,.08],[.133,.114],[.017,.114]],.063,honey,brass);
  for(const y of [-.162,-.13,.103]){
    m.rod([0,y-.011,.054],[0,y+.011,.054],.053,flax,.053,10,brass);
  }
  for(const side of sides){
    rim(m,[side*.069,.217,.053],.086,.089,.032,honey,20);
    if(!m.low)rim(m,[side*.069,.217,.076],.091,.094,.009,flax,20);
  }
  rim(m,[0,.295,.056],.087,.091,.031,honey,22);
  m.ball([0,.215,.084],[.055,.062,.037],amber,14,brass,flax);
  m.ball([0,.217,.106],[.038,.046,.021],0xb1244e,12,enamel,0xff7660);
  gleam(m,[-.009,.233,.127],.014,flax);
  m.ball(origin,[.076,.079,.108],amber,14,brass,flax);
  m.ball([0,0,.099],[.058,.058,.024],0xa61746,12,enamel,0xff8164);
  m.group([0,0,.124],[0,0,1.136],()=>{
    m.ball([0,.013,0],[.021,.021,.006],dark,11,enamel);
    m.foil(origin,[[0,.009],[-.023,-.032],[.023,-.032]],dark);
  });
}

export function bronzeBell(m:Form){
  rim(m,origin,.047,.056,.019,honey,16);
  m.lathe(origin,[[0,-.049],[.091,-.049],[.164,-.124],[.186,-.216],[.203,-.321],[.255,-.388],[.273,-.416],[.273,-.451],[.244,-.461],[.22,-.418],[.17,-.331],[.136,-.215],[0,-.138]],amber,28,brass);
  m.lathe(origin,[[.133,-.109],[.174,-.134],[.176,-.154],[.166,-.157]],honey,26,brass);
  m.lathe(origin,[[.265,-.411],[.287,-.423],[.286,-.452],[.263,-.466]],honey,28,brass);
  m.lathe(origin,[[.19,-.305],[.212,-.328],[.214,-.343]],umber,26,brass);
  for(let i=0;i<8;i++)m.group(origin,[0,i*tau/8,0],()=>gleam(m,[0,-.242,.197],.062,flax));
  m.rod([-.063,-.062,.053],[.161,-.062,.053],.024,berry,.024,8,weave);
  rim(m,[.151,-.069,.069],.05,.043,.018,berry,14,weave);
  m.rod([.141,-.083,.063],[.143,-.078,.342],.019,berry,.019,8,weave);
}

function pigeon(m:Form,p:V,angle:number){
  const c=0x827397;
  m.group(p,[0,angle,0],()=>{
    for(const s of sides){
      m.rod([s*.044,.008,.042],[s*.044,.083,0],.012,amber,.011,6);
      for(const toe of sides)m.rod([s*.044,.009,.042],[s*.044+.017*toe,.007,.079],.008,amber,.004,5);
    }
    m.ball([0,.137,-.03],[.112,.108,.155],c,12,0,0xf5e5ec);
    m.ball([0,.22,.065],[.088,.091,.086],0x57517d,12,0,0xa48fb0);
    m.ball([0,.177,.074],[.078,.052,.081],0x30606d,10,enamel,0x69a4a2);
    for(const s of sides){
      m.ball([s*.09,.141,-.073],[.048,.076,.133],0x655d88,10,0,0xb7b2d6);
      for(let i=0;i<2;i++){
        m.tube([[s*.125,.118,-.103-.029*i],[s*.137,.147,-.079-.03*i],[s*.13,.169,-.049-.03*i]],.008,0x615882,5);
      }
      m.ball([s*.054,.238,.128],[.016,.016,.013],dark,8,enamel);
      m.ball([s*.052,.244,.14],[.004,.005,.004],flax,6,glow);
    }
    m.rod([0,.216,.131],[0,.197,.219],.029,amber,.002,7,enamel);
    m.rod([0,.142,-.112],[0,.185,-.293],.051,0x615476,.026,8);
  });
}

export function dinner(m:Form){
  shadow(m,[0,.007,0],.592,.45,0x68394e);
  m.lathe(origin,[[.418,0],[.463,.045],[.463,.116],[.414,.14],[.395,.332],[.459,.375],[.459,.416],[0,.416]],0x91555a,22,oak);
  m.lathe(origin,[[.461,.373],[.477,.388],[.477,.408],[.46,.424],[0,.424]],honey,22,brass);
  shadow(m,[0,.425,0],.22,.198,0xbc794b);
  for(let i=0;i<5;i++){
    const a=.44*i-.7;
    m.ball([.354*sin(a),.435,.354*cos(a)],[.018,.014,.023],i%2?0xca6f3b:0xa74b39,7,oak,0xffb86f);
  }
  m.lathe(origin,[[.154,.426],[.154,.469],[.247,.52],[.309,.634],[.324,.713],[.307,.762],[.294,.737],[.282,.644],[0,.517]],0xa92d48,24,enamel);
  m.lathe(origin,[[.316,.706],[.336,.713],[.335,.738],[.313,.755],[.302,.752]],honey,24,brass);
  m.lathe(origin,[[.305,.725],[.239,.736],[0,.736]],0xffa74e,22,enamel);
  for(const s of sides)rim(m,[s*.319,.629,0],.087,.058,.018,honey,16);
  for(let i=0;i<8;i++){
    m.ball([.196*cos(i*2.4),.728,.153*sin(i*2.4)],[.035,.031,.043],i%2?0x6f9a4e:flax,7);
  }
  m.rod([-.11,.715,-.092],[-.355,1.11,-.096],.02,0xc58250,.031,8,oak);
  m.ball([-.357,1.111,-.096],[.044,.041,.043],honey,10,brass);
  gleam(m,[0,.645,.322],.051,honey);
  pigeon(m,[-.359,.425,.156],.96);
}

export function earlyGuest(m:Form){pigeon(m,origin,-1.18);}

export function umbrellaStand(m:Form){
  shadow(m,[1.363,.009,.487],.558,.423,0x64465f);
  m.box([1.368,.033,.594],[.66,.061,.144],.019,0x965253,plank);
  m.lathe([1.466,.057,.607],[[.052,0],[.065,.015],[.068,.063],[.058,.07],[.042,.033],[0,.033]],amber,10,brass);
  for(const s of sides){
    const x=1.368+s*.334;
    m.box([x,.354,.412],[.083,.699,.095],.021,umber,oak);
    m.box([x,.065,.467],[.16,.119,.434],.024,0xae6f59,plank);
    m.rod([x,.635,.41],[x,.703,.41],.074,honey,.065,10,brass);
  }
  m.box([1.368,.578,.405],[.823,.094,.089],.023,0xb27257,plank);
  m.box([1.368,.219,.41],[.784,.129,.093],.023,0x824153,plank);
  for(let i=-1;i<=1;i++){
    m.rod([1.368+i*.231,.622,.441],[1.368+i*.231,.622,.495],.021,amber,.017,7,brass);
    rim(m,[1.368+i*.231,.581,.495],.049,.049,.013,honey,11);
  }
  m.group([1.474,.063,.607],[0,0,.254],()=>{
    m.rod(origin,[0,1.007,0],.016,honey,.022,8,brass);
    rim(m,[.068,1.004,0],.068,.081,.025,0xbc6f41,16,oak,-.4,PI);
    m.ball([.132,.975,0],[.031,.031,.031],honey,8,brass);
    // Pleats gather at the ferrule and fan out below the crook.
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      const edge=(u:number,t:number):V=>{
        const r=.027+.095*t+.075*t**5+.021*t*sin(u*PI);
        return [r*sin(a+u*tau/10),.072+.786*t-.048*sin(PI*u)*t**5,r*cos(a+u*tau/10)];
      };
      m.grid(m.low?2:4,5,(u,v)=>[edge(u,v),mix(0x1c5269,i%2?0x69ddca:0x57aeb3,v)],weave);
      m.tube(curve(4,u=>edge(u,1)),.008,flax,4,brass);
    }
    m.lathe(origin,[[.018,.013],[.049,.121],[.053,.152],[.025,.171]],amber,10,brass);
    m.lathe(origin,[[.104,.515],[.112,.566],[.105,.577]],berry,12,weave);
    m.ball([0,.547,.109],[.023,.025,.014],honey,8,brass);
  });
}

export function kiosk(m:Form){
  for(const s of sides){
    const x=s*.334;
    m.rod([x,0,0],[x,.533,0],.04,umber,.04,8,oak);
    m.lathe([x,.478,0],[[.054,0],[.067,.047],[.067,.083]],honey,9,brass);
  }
  m.lathe(origin,[[.124,.673],[.559,.583],[.559,.55],[0,.55]],umber,20,plank);
  shingles(m,12,[[.565,.603],[.39,.691],[.245,.867],[.063,.928]],.02,[0x297576,0xf6d38d],honey,weave);
  m.lathe(origin,[[.109,.909],[.059,.964],[.027,.964],[.025,1.02],[0,1.044]],honey,10,brass);
  for(let i=0;i<12;i++){
    const a=(i+.5)*tau/12;
    m.ball([.562*sin(a),.534,.562*cos(a)],[.016,.041,.016],honey,7,brass);
  }
}
