import {type Form,type V,type Block,brass,cream,enamel,oak,weave,curve,soft} from '../../block.ts';
import {axis,sides,ink,gilt,honey,bronze,vermilion,PI,sin,cos,star,relief,rim,coin,screw} from './fittings.ts';
import {lapis,navy} from './observatory.ts';

const white=0xfff9eb,fur=0xd2cdeb,blush=0xfd98a1,rose=0xbd445a;
const seatX=1.573;

export function paw(m:Form,p:V,r:number,c:number){
  m.group(p,axis,()=>{
    m.ball([0,-.241*r,0],[.49*r,.355*r,.15*r],c,11,enamel);
    for(const s of sides)for(const i of [0,1]){
      m.group([s*(.202+.339*i)*r,(.422-.239*i)*r,0],[0,0,-s*(.16+.41*i)],()=>{
        m.ball(axis,[.162*r,.239*r,.128*r],c,8,enamel);
      });
    }
  });
}

function berth(m:Form){
  m.box([seatX,.555,.102],[.726,.333,.633],.076,navy,oak,.054);
  m.box([seatX,.639,.064],[.773,.103,.741],.047,honey,brass);
  m.box([seatX,.713,.125],[.782,.196,.724],.094,0x8f294d,weave,.086,5);
  m.box([seatX,.741,.118],[.753,.189,.72],.091,vermilion,weave,.077,6);
  m.box([seatX,.705,.496],[.716,.126,.039],.059,rose,weave,.012,5);
  rim(m,[seatX,.705,.499],.668,.097,.048,0xfaa671,weave,.013,.021);
  for(const s of sides)screw(m,[seatX+.276*s,.707,.524],.023);
  m.ball([seatX,.831,.128],[.293,.015,.246],rose,12,weave);
  // Ribbed officer's jersey, a red scarf and a tiny whistle on a chain.
  m.ball([seatX,1.012,.113],[.213,.227,.202],navy,17,weave,lapis);
  for(const s of sides)m.ball([seatX+s*.139,.876,.234],[.088,.068,.108],fur,12,0,white);
  m.ball([seatX,1.145,.119],[.221,.065,.211],rose,14,weave,0xff653e);
  for(const s of sides){
    m.tube(curve(6,u=>[seatX+.145*s*u,1.016+.103*u,.321-.047*u*u]),.009,gilt,6,brass);
    if(s>0)m.ball([seatX+.173,1.0,.288],[.074,.115,.073],fur,12,0,white);
  }
  m.group([seatX,1.024,.341],[0,-.17,-.193],()=>{
    coin(m,axis,.048,honey,brass,.056);
    coin(m,[0,0,.009],.039,gilt,brass,.017);
    m.box([.047,.023,-.023],[.091,.042,.043],.012,gilt,brass);
    m.block([.062,.027,0],[.023,.021,.007],bronze);
  });
}
function scuffs(m:Form){
  // The broken threads are pale at the torn ends, darker inside.
  for(const i of [-1,0,1]){
    const x=i*.074;
    m.foil([x,0,0],[[-.058,-.068],[.002,.028],[.053,.093],[.028,.025],[.045,.027],[-.042,-.049]],ink);
    m.tube([[x+.049,.092,.006],[x+.004,.014,.006],[x-.023,-.031,.006],[x-.061,-.068,.007]],.007,cream,5,weave);
  }
  for(let i=0;i<5;i++){
    const x=.099+.047*sin(i*2.7),y=.019+.031*cos(i*4.3);
    m.ball([x,y,.016],[.037,.032,.032],fur,8,weave,white);
  }
}

function face(m:Form){
  m.ball(axis,[.318,.246,.228],fur,24,0,white);
  for(const s of sides){
    m.group([.196*s,.148,.054],[0,.253*s,-.18*s],()=>{
      const outline:[number,number][]=[[-.132,-.096],[.093,-.102],[.094,.028],[.046,.198],[.028,.207],[.011,.198],[-.123,.026]];
      relief(m,[0,0,.034],outline,.149,white,0,.83);
      m.foil([0,0,.039],[[-.064,-.016],[.061,-.023],[.029,.156]],blush);
      m.foil([0,0,.04],[[-.057,.005],[.035,-.014],[.027,.058]],rose);
    });
    m.ball([s*.197,-.043,.174],[.053,.029,.017],blush,11);
    m.ball([s*.052,-.071,.207],[.069,.044,.018],white,12);
    for(const j of [-1,1]){
      m.tube([[.235*s,-.058,.156],[.301*s,-.059+.018*j,.178],[.365*s,-.058+.033*j,.166]],.0044,ink,5);
    }
    m.tube(curve(6,u=>[s*.056*u,-.066-.019*sin(3.25*u),.231-.006*u]),.007,ink,6);
  }
  m.ball([0,-.045,.229],[.027,.019,.014],rose,10,enamel,blush);
  m.rod([0,-.045,.227],[0,-.066,.229],.006,ink,.006,6);
  // Hat leans a little towards the hand giving the salute.
  m.group([-.021,.215,.049],[.073,0,.103],()=>{
    m.ball([0,.009,.112],[.159,.023,.118],ink,16,enamel,navy);
    m.lathe(axis,[[.135,-.016],[.154,.003],[.15,.039],[.188,.079],[.186,.099],[.13,.129],[0,.144]],lapis,20,weave);
    m.lathe(axis,[[.156,.012],[.159,.032],[.16,.045]],navy,20,enamel);
    m.lathe(axis,[[.158,.021],[.161,.032]],gilt,20,brass);
    coin(m,[0,.071,.196],.046,honey,brass,.044);
    star(m,[0,.071,.199],.041,cream);
    for(const s of sides)screw(m,[s*.122,.029,.109],.017);
  });
}
function eyes(m:Form){
  for(const s of sides)m.group([s*.118,0,0],[0,.275*s,0],()=>{
    m.ball(axis,[.042,.063,.022],ink,16,enamel,0x17214a);
    m.ball([0,-.027,.017],[.026,.024,.008],0x4360a5,10,enamel);
    m.ball([-.01,.021,.022],[.014,.017,.006],white,9);
    m.ball([.014,-.029,.025],[.007,.006,.004],cream,7);
  });
}
function salute(m:Form){
  m.ball(axis,[.06,.059,.061],fur,12,0,white);
  m.rod(axis,[-.071,-.177,.112],.058,white,.068,12);
  m.ball([-.071,-.177,.117],[.083,.081,.076],fur,16,0,white);
  paw(m,[-.071,-.177,.189],.067,blush);
}
function tail(m:Form){
  const furrow=curve(20,t=>[
    -.688*t-.049*sin(6.28*t),-.413*soft(t*1.52)+.061*soft((t-.86)*8),.426*soft(t*1.3)
  ]);
  m.tube(furrow,.055,white,11);
  m.ball(furrow[20],[.056,.057,.056],fur,12,0,white);
  if(!m.low)m.tube(furrow.slice(5,12).map(([x,y,z])=>[x,y-.017,z+.051]),.007,fur,5);
}
export function deputy(b:Block){
  const head=b.part('小满 · 值勤',[seatX,1.326,.192],face);
  const gaze=b.part('听到口令',[0,.013,.206],eyes,head);
  const pawUp=b.part('副官抗议',[seatX-.152,1.065,.227],salute);
  const plumed=b.part('卡在铜轨上的尾巴',[1.414,.909,.268],tail);
  const tufts=b.part('坐垫 · 证据',[1.593,.705,.526],scuffs);
  return {
    berth,
    pose(age:number,right:number,left:number,arrival:number){
      const protest=soft((right-.07)/.233)*(1-.82*soft((right-.67)/.29));
      const move=soft((right-.285)/.435),nod=sin(age*2.49);
      const blink=1-.947*Math.pow(Math.max(0,cos(age*1.752-2.61)),119);
      const look=soft(Math.max(right,left)*2.3);
      head.rotation.set(.077+.081*protest-.054*arrival,-.17-.36*look+.152*move+.043*nod,.034*nod-.205*protest+.08*left);
      head.position.y=1.326+.011*nod+.037*protest;
      gaze.scaling.y=blink*(1-.42*protest);
      pawUp.rotation.z=-1.75*protest-.076*nod;
      pawUp.scaling.y=1+.42*protest;
      pawUp.position.z=.227+.063*protest;
      // The tail first lifts clear of the flange, then whips round to the
      // outside of the cushion. The chair never has to go through the fur.
      plumed.rotation.z=-3.764*move+.021*nod;
      plumed.rotation.y=.417*sin(PI*soft((right-.195)/.417));
      plumed.scaling.set(1-.261*move,1,1-.69*move);
      plumed.position.z=.268-.19*soft(move*1.59);
      tufts.scaling.setAll(.001+1.08*soft(arrival*1.65)-.081*soft((arrival-.77)/.23));
      tufts.setEnabled(arrival>0);
    }
  };
}
