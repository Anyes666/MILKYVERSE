import {Ink,type V} from '../trail/ink.ts';
import type {Lamp} from './rooms.ts';
import {brass,bronze,dark,day,gold,ice,jade,lagoon,night,pearl,rose} from './glass.ts';
import {cloud,relic,sun,wheat} from './relics.ts';

const red=0xd53255,cream=0xffcf94;
function letter(m:Ink){
  m.box(0,.492,0,1.33,.893,.126,cream);
  m.tri([-.653,.914,-.081],[.659,.914,-.081],[0,.281,-.086],pearl,cream);
  for(const s of [-1,1]){
    m.beam([s*.653,.914,-.091],[0,.274,-.091],.018,brass,.018,4);
    m.beam([s*.653,.061,-.084],[s*.223,.434,-.084],.016,bronze,.016,4);
  }
  m.oval(0,.368,-.097,.153,.164,.046,red);
  m.ring(0,.365,-.15,.091,.019,gold,12,true);
  m.box(.442,.778,-.098,.222,.271,.036,rose);
}
function ruler(m:Ink,height:number){
  m.box(0,height/2,0,.483,height,.216,brass);
  for(let i=0;i<height*8;i++){
    const long=i%4===0;
    m.box(long?0:-.103,.071+i*.126,-.122,long?.432:.169,.026,.035,pearl);
  }
  m.box(.239,height-.192,-.156,.713,.101,.082,red);
  m.box(.421,height-.348,-.147,.091,.423,.102,rose);
}
function paw(m:Ink){
  m.oval(0,.384,0,.421,.311,.187,ice);
  for(const s of [-1,1]){
    m.oval(s*.183,.882,0,.147,.208,.126,pearl);
    m.oval(s*.463,.704,0,.132,.151,.113,pearl);
  }
}
function spool(m:Ink){
  m.lathe(0,.092,0,[[0,.527,bronze],[.079,.531,gold],[.138,.377,red],[.78,.389,rose],[.811,.549,brass],[.89,.527,pearl],[.89,0,cream]],16);
  for(let i=0;i<7;i++)m.ring(0,.273+i*.072,0,.397,.05,i%2?rose:red,16);
  m.beam([0,.594,-.42],[.706,.147,-.437],.044,red,.043,5);
}
function mailbox(m:Ink){
  m.box(0,.25,0,.34,.474,.32,bronze);
  m.box(0,.721,0,.82,.63,.562,red);
  m.beam([0,1,-.274],[0,1,.271],.408,red,.409,16);
  m.box(0,1.006,-.292,.601,.163,.083,gold);
  m.box(0,1.017,-.334,.554,.103,.023,dark);
  m.box(0,.681,-.296,.522,.26,.069,pearl);
  m.box(0,.702,-.344,.361,.047,.025,bronze);
}
function lamp(m:Ink,hot:boolean){
  const c=hot?day:night;
  m.ring(0,1.113,0,.259,.046,brass,15,true);
  m.lathe(0,.287,0,[[-.22,.261,bronze],[-.111,.31,gold],[.063,.36,c],[.339,.411,pearl],
    [.581,.357,c],[.647,.419,bronze],[.724,.497,brass],[.846,.324,bronze],[.859,0,gold]],12);
  for(const s of [-1,1])m.beam([s*.271,.161,-.167],[s*.347,.97,-.201],.027,brass);
}
function passenger(m:Ink,c:number){
  m.lathe(0,0,0,[[0,.301,dark],[.069,.32,lagoon],[.416,.272,c],[.58,.167,bronze]],9);
  m.oval(0,.78,0,.399,.36,.336,cream,10);
  m.lathe(0,.857,0,[[0,.41,bronze],[.049,.497,gold],[.097,.39,c],[.289,.276,c],[.322,0,pearl]],9);
  for(const s of [-1,1]){
    m.oval(s*.138,.745,-.316,.038,.046,.034,dark,6);
    m.beam([s*.214,.414,-.017],[s*.369,.23,-.145],.074,c,.078);
    m.oval(s*.362,.23,-.148,.087,.09,.069,cream,6);
  }
  m.oval(0,.595,-.328,.094,.034,.017,rose,6);
}
function streetGate(m:Ink){
  for(const s of [-1,1]){
    m.box(s*.469,.549,0,.341,1.069,.215,bronze);
    m.box(s*.479,1.03,0,.401,.171,.301,gold);
    m.ring(s*.372,.446,-.143,.08,.022,day,12,true);
  }
  m.box(0,1.134,0,1.554,.179,.549,lagoon);
  m.box(0,1.213,0,1.727,.056,.552,brass);
}
function beam(m:Ink){
  for(const s of [-1,1]){
    const a:V=[s*.26,.12,-.412],b:V=[s*.26,1.053,.31];
    m.beam(a,b,.172,bronze,.172,8);
    m.beam([s*.26,.708,.041],[s*.26,.83,.139],.192,gold,.193,8);
  }
  m.box(0,.341,-.281,1.156,.119,.115,brass);
}

// On an unlit island even these actors are invisible. The player can see
// which owner has been returned, or which parcel is still without a light.
export function keepsake(station:number,p:Lamp){
  const m=new Ink(),name=p.name;
  if(p.corner&&station!==27)return relic(station,0);
  if(station===3){
    if(name==='邮筒')mailbox(m);
    else if(name.endsWith('尺'))ruler(m,name==='高尺'?1.89:1.037);
    else if(name==='面粉印')paw(m);
    else if(name==='红绳'||name==='围巾')spool(m);
    else if(name==='歪砖'){
      m.box(0,.18,0,1.12,.33,.682,bronze,.26);
      m.place(.141,.203,-.116,.672);paw(m);m.place();
    }else if(name==='小晚'){
      passenger(m,lagoon);
      m.oval(0,.498,0,.349,.093,.29,jade);
    }else return relic(station,p.id);
  }else if(station===9&&p.needs.length){
    passenger(m,p.day?rose:lagoon);
    m.place(-.319,.07,-.28,.26);
    sun(m,0,.61,0,.316);
  }else if(station===11&&/花|枕|睡/.test(name))return relic(9,p.id);
  else if(station===13){
    if(name.includes('门')&&name!=='守门靴'||name==='矮墙')streetGate(m);
    else if(name==='灯花')lamp(m,true);
    else if(name==='巡夜人'||name==='影卫')passenger(m,0x905b9c);
    else return relic(station,p.id);
  }else if(station===21&&name.includes('印'))paw(m);
  else if(station===27){
    if(name.endsWith('印'))return relic(27,1);
    if(/退信|杏色纸|字迹|折角|真信|信封|代笔/.test(name))letter(m);
    else if(name==='手影')paw(m);
    else return relic(27,0);
  }else if(station===29&&name.includes('灯')||station===33&&/灯|芯/.test(name)||station===38&&name==='星灯')lamp(m,p.day);
  else if(station===38&&name.includes('药')){
    m.oval(0,.48,0,.49,.471,.361,0x72a185);
    m.oval(0,.937,0,.46,.098,.207,jade);
    m.box(0,.513,-.351,.138,.469,.072,pearl);
    m.box(0,.513,-.351,.469,.139,.072,pearl);
    wheat(m,.043,.879,0,.544,false);
  }else if(station===41&&name.includes('门'))streetGate(m);
  else if(station===41&&/旧影|奔影|影子|小晚/.test(name))passenger(m,0x82a2cf);
  else if(station===45){
    if(name.endsWith('线'))spool(m);
    else if(/木梁|凳腿/.test(name))beam(m);
    else if(name==='金灯')lamp(m,true);
    else if(name==='碎云')cloud(m,0,.54,0,.61);
    else if(name==='掌纹')paw(m);
    else if(name==='小晚')passenger(m,lagoon);
    else return relic(station,p.id);
  }else return relic(station,p.id);
  return m;
}
