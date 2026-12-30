import {tau} from '../base.ts';
import {Ink,type V} from '../trail/ink.ts';
import {brass,bronze,dark,day,gold,ice,jade,lagoon,night,pearl,rose} from './glass.ts';

const plum=0x893b67,moss=0x51aa89,silk=0xffcf94;
function floret(m:Ink,x:number,y:number,z:number,s:number,c:number){
  m.beam([x,y,z],[x+.09*s,y+.69*s,z],.036*s,moss,.026*s);
  m.oval(x-.08*s,y+.22*s,z,.18*s,.057*s,.11*s,jade,6);
  m.oval(x+.16*s,y+.39*s,z,.15*s,.048*s,.092*s,moss,6);
  for(let i=0;i<5;i++){
    const a=i*tau/5;
    m.oval(x+s*(.09+.16*Math.cos(a)),y+s*(.72+.16*Math.sin(a)),z,.14*s,.13*s,.07*s,c,6);
  }
  m.oval(x+.09*s,y+.72*s,z-.07*s,.129*s,.13*s,.085*s,day);
}
function clock(m:Ink,x:number,y:number,z:number,r:number){
  m.beam([x,y,z+.09],[x,y,z],r,brass,r,24);
  m.beam([x,y,z],[x,y,z-.05],r*.88,pearl,r*.88,24);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    const q=(l:number):V=>[x+r*l*Math.sin(a),y+r*l*Math.cos(a),z-.064];
    m.beam(q(.72),q(.81),.024*r,bronze);
  }
  for(const [a,l] of [[tau*17/60,.66],[tau*(4+17/60)/12,.44]]){
    m.beam([x,y,z-.086],[x+r*l*Math.sin(a),y+r*l*Math.cos(a),z-.086],r*.056,dark,r*.038);
  }
  m.oval(x,y,z-.116,.08*r,.08*r,.046*r,rose,6);
}
function suitcase(m:Ink,x:number,y:number,z:number,c:number){
  m.box(x,y+.41,z,1.14,.77,.52,c);
  for(const side of [-1,1]){
    const u=x+side*.36;
    m.box(u,y+.41,z,.106,.82,.56,bronze);
    m.box(u,y+.42,z-.29,.16,.137,.053,gold);
    m.box(u,y+.42,z-.319,.088,.059,.021,bronze);
    m.beam([x+side*.18,y+.81,z],[x+side*.18,y+.97,z],.044,brass);
  }
  m.beam([x-.18,y+.97,z],[x+.18,y+.97,z],.05,gold);
  m.beam([x+.12,y+.97,z],[x+.24,y+.61,z-.37],.022,pearl);
  m.box(x+.24,y+.52,z-.36,.24,.31,.039,pearl);
  m.ring(x+.24,y+.581,z-.389,.043,.018,rose,8,true);
  m.box(x+.24,y+.465,z-.393,.129,.023,.012,brass);
}
export function stamp(m:Ink){
  m.box(0,.06,0,1.21,.12,.75,plum);
  m.box(0,.17,0,1.28,.135,.79,brass);
  m.box(0,.26,0,1.08,.072,.66,bronze);
  m.lathe(0,.28,0,[[0,.38,gold],[.08,.33,bronze],[.16,.19,brass],[.28,.122,bronze],
    [.43,.13,gold],[.52,.21,rose],[.74,.27,plum],[.89,.18,rose],[.92,0,pearl]],12);
  m.ring(0,.19,-.409,.098,.034,pearl,12,true);
  for(const i of [-1,0,1]){
    m.oval(i*.19,1.09,-.18,.109,.205,.114,silk);
    m.oval(i*.19,1.26,-.15,.114,.105,.127,pearl);
  }
  m.oval(.06,1.32,.04,.427,.24,.26,silk);
  m.oval(.34,1.13,.03,.143,.21,.169,pearl);
  m.lathe(.04,1.38,.04,[[0,.41,jade],[.09,.42,lagoon],[.17,.37,pearl],[.21,.38,brass],[.29,.37,jade],[.46,.24,lagoon],[.52,0,night]],10,.81);
}
export function wheat(m:Ink,x:number,y:number,z:number,s:number,ripe:boolean,distant=false){
  const stalk=ripe?day:moss,seed=ripe?gold:jade;
  m.beam([x,y,z],[x+.12*s,y+1.42*s,z],.026*s,stalk,.02*s);
  if(distant){
    // Small on the far bank. Shape the ear as a whole, with three pairs
    // of pointed awns instead of modelling each individual grain.
    m.lathe(x+.086*s,y,z,[[.54*s,.047*s,stalk],[.83*s,.149*s,seed],[1.23*s,.106*s,seed],[1.51*s,0,stalk]],4);
    for(const k of [-1,1])for(let j=0;j<3;j++){
      const v=y+(.59+j*.236)*s,u=x+(.08+.096*k)*s;
      m.tri([u,v,z],[u+.16*s*k,v+.438*s,z],[u,v+.164*s,z-.071*s],seed,stalk);
    }
  }else for(let j=0;j<5;j++){
    const a=y+(.44+j*.15)*s;
    for(const k of [-1,1]){
      const u=x+(.08+k*.075)*s;
      m.oval(u,a+.23*s,z,.065*s,.13*s,.086*s,seed,6);
      m.beam([u,a+.23*s,z],[u+.11*s*k,a+.5*s,z],.013*s,seed,.002*s,4);
    }
  }
  for(const k of [-1,1])m.tri([x,y,z],[x+.1*s,y+.28*s,z],[x+k*.37*s,y+.72*s,z],moss,jade);
}
export function cloud(m:Ink,x:number,y:number,z:number,s:number,c=ice){
  for(const [u,v,r] of [[0,0,.72],[-.69,-.14,.44],[.67,-.11,.48],[-.36,.16,.48],[.28,.24,.44]])
    m.oval(x+u*s,y+v*s,z,r*s,r*.78*s,r*.62*s,c,8);
}
export function sun(m:Ink,x:number,y:number,z:number,r:number){
  for(let i=0;i<12;i++){
    const angle=tau*i/12;
    const v=(l:number,a:number):V=>[x+r*l*Math.cos(a),y+r*l*Math.sin(a),z];
    m.tri(v(1.08,angle-.17),v(1.08,angle+.17),v(i%2?1.39:1.58,angle),day,pearl);
  }
  m.oval(x,y,z,r,r,.39*r,day,16);
  m.ring(x,y,z-.12*r,1.05*r,.056*r,pearl,32,true);
}
function openBook(m:Ink){
  for(const side of [-1,1]){
    const q=(x:number,y:number,z:number):V=>[x*side,y,z+.073*x];
    m.quad(q(0,0,0),q(.77,.085,0),q(.77,.96,0),q(0,.86,0),bronze,brass);
    m.quad(q(.03,.069,-.05),q(.716,.15,-.05),q(.716,.911,-.05),q(.03,.823,-.05),silk,pearl);
    m.beam(q(.14,.726,-.079),q(.57,.78,-.079),.029,rose);
    for(let j=0;j<5;j++)for(let i=0;i<5;i++){
      const p=(k:number)=>q(.141+k*.088,.586-.104*j+(k%2===0?.02:-.012)+.017*k,-.08);
      m.beam(p(i),p(i+1),.014,j%2?lagoon:dark,.015,4);
    }
    m.beam(q(.27,.19,-.13),q(.68,1.38,-.089),.023,gold);
    m.tri(q(.48,.78,-.11),q(.79,1.05,-.091),q(.68,1.46,-.085),side===1?rose:lagoon,pearl);
    m.tri(q(.48,.78,-.11),q(.452,1.19,-.112),q(.68,1.46,-.085),side===1?plum:jade,gold);
  }
}
function cat(m:Ink){
  m.oval(.019,.48,.07,.353,.42,.307,pearl);
  for(const s of [-1,1]){
    m.oval(s*.209,.23,-.24,.127,.11,.138,silk);
    m.tri([s*.34,.87,0],[s*.13,.96,0],[s*.34,1.19,.046],silk,pearl);
  }
  m.oval(0,.76,-.04,.39,.313,.31,pearl,10);
  for(const s of [-1,1])m.oval(s*.136,.78,-.327,.034,.061,.038,dark);
  m.oval(0,.699,-.35,.043,.03,.035,rose);
  m.oval(0,.499,-.31,.081,.084,.056,day);
}

// Models are built at the same scale as the rider. Each is anchored on
// the shelf of the receiving mirror; development reveals it from below.
export function relic(station:number,id=0){
  const m=new Ink();
  switch(station){
    case 3:{
      clock(m,-.32,.846,.16,.437);
      const side=id%2===0?1:-1;
      m.box(.25,.411,0,1.07,.734,.124,silk);
      m.box(.25,.698,-.076,1.075,.105,.034,plum);
      m.box(.25,.154,-.076,1.075,.047,.034,bronze);
      m.ring(.225,.402,-.099,.157,.035,lagoon,16,true);
      m.oval(.225,.399,-.106,.081,.081,.035,day);
      for(let i=0;i<6;i++)m.box(.25+.36*side,.21+.076*i,-.079,.022,.043,.017,bronze);
      for(let i=0;i<6;i++)m.tri([.25-.535*side,.054+i*.118,0],[.25-.535*side,.171+i*.118,0],
        [.25-.626*side,.078+i*.118,0],silk,pearl);
      break;
    }
    case 9:{
      m.lathe(0,0,0,[[0,.25,bronze],[.053,.32,silk],[.49,.456,brass],[.5,.501,pearl],[.59,.517,rose],[.61,.427,silk],[.57,.419,dark],[.565,0,dark]],12);
      m.box(0,.33,-.42,.373,.221,.031,pearl);
      m.box(0,.34,-.442,.225,.03,.013,bronze);
      floret(m,-.29,.56,0,.72,ice);floret(m,.19,.56,.05,.81,rose);
      floret(m,0,.56,-.01,.94,id%2?pearl:day);
      break;
    }
    case 11:{
      m.box(0,.61,.087,1.178,1.23,.091,night);
      for(const side of [-1,1]){
        m.box(side*.637,.619,0,.095,1.3,.176,brass);
        m.box(side*.85,.594,.079,.35,1.103,.073,lagoon);
        for(let i=0;i<7;i++)m.box(side*.85,.17+i*.13,.017,.35,.054,.054,jade);
      }
      for(const y of [.03,.73,1.22])m.box(0,y,0,1.316,.069,.146,gold);
      m.box(0,.604,0,.051,1.206,.142,gold);
      sun(m,.16,1.147,-.046,.267);
      clock(m,-.285,.399,-.123,.282);
      break;
    }
    case 13:{
      for(const s of [-1,1]){
        const x=s*.33;
        m.box(x,.081,-.13*s,.51,.139,.86,dark);
        m.oval(x,.207,-.24*s,.26,.185,.389,plum);
        m.lathe(x,.17,.057*s,[[0,.247,bronze],[.254,.237,plum],[.78,.326,bronze],[.812,.35,brass],[.913,.347,gold],[.933,.29,pearl],[.907,.263,dark],[.906,0,dark]],8,.94);
        m.ring(x,.443,-.22,.117,.031,gold,12,true);
        m.oval(x,.444,-.215,.086,.087,.043,ice);
      }
      break;
    }
    case 21:{
      m.box(0,.021,0,1.49,.079,.86,pearl);
      m.ring(0,.07,0,.426,.042,rose);
      const pencil=(t:number):V=>[-.68+.47*t,.106+t,.09];
      m.beam(pencil(0),pencil(.19),.009,bronze,.113);
      m.beam(pencil(.19),pencil(1.39),.113,0xec3d5d,.114);
      m.beam(pencil(1.39),pencil(1.52),.12,gold,.12);
      m.beam(pencil(1.52),pencil(1.63),.114,rose,.113);
      m.place(.302,.06,-.08,.9);cat(m);m.place();
      break;
    }
    case 27:{
      if(id!==0){stamp(m);break;}
      m.lathe(0,.04,0,[[0,.3,bronze],[.08,.38,pearl],[.6,.44,ice],[.7,.45,gold],[.74,.378,pearl],[.71,0,brass]],16);
      m.ring(.446,.415,0,.252,.071,pearl,16,true);
      for(let j=0;j<3;j++)m.oval(-.14+.13*j,.9+.18*j,0,.085,.155,.102,ice);
      break;
    }
    case 29:{
      m.box(0,.713,0,1.48,1.35,.459,lagoon);
      for(const s of [-1,1]){
        m.box(0,.713+s*.303,-.222,1.237,.45,.13,dark);
        const c=s>0?day:night;
        for(let j=-1;j<=1;j++)m.oval(.336*j,.713+s*.303,-.308,.119,.128,.043,c);
      }
      for(const y of [.072,.705,1.359])m.box(0,y,0,1.516,.079,.5,brass);
      m.beam([-.28,1.373,0],[.28,1.373,0],.049,pearl);
      break;
    }
    case 33:{
      m.oval(0,.583,0,.514,.64,.393,moss,10);
      m.oval(0,.846,-.117,.407,.37,.314,silk);
      m.place(0,.357,-.246,.722);cat(m);m.place();
      m.oval(0,.381,-.309,.484,.379,.234,lagoon);
      m.oval(0,.567,-.439,.46,.086,.097,jade);
      m.oval(0,.576,-.542,.064,.065,.041,day);
      sun(m,0,.261,-.539,.1);
      break;
    }
    case 38:{
      m.oval(0,.107,0,.718,.19,.482,ice);
      for(let i=-2;i<=2;i++)wheat(m,i*.202,.219,.056*(i%2),.93-.1*Math.abs(i),i===0||id===0);
      break;
    }
    case 41:suitcase(m,0,.053,0,id%2?lagoon:plum);break;
    case 43:openBook(m);break;
    case 45:{
      sun(m,0,.905,0,.446);cloud(m,0,.437,-.163,.73);
      for(let i=-3;i<=3;i++)m.box(i*.173,.185,-.49,.082,.221,.051,i%2?ice:gold);
      break;
    }
  }
  return m;
}
