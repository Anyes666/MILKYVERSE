import {type Block,type Shop,type Form,type V,brass,cream,enamel,glow,plank,weave,soft,curve,gleam} from '../block.ts';
import {track} from '../hand.ts';
import {axis,ink,honey,gilt,bronze,vermilion,PI,sin,sides,roller,rim,screw,coin,star} from './transit/fittings.ts';
import {observatory,lamps,navy,lapis,lake,azure} from './transit/observatory.ts';
import {deputy,paw} from './transit/deputy.ts';

const seal=0xbb2345,leather=0x853838,wheel=.085;
function seat(m:Form){
  // The front and rear wheels share an axle. The two brass uprights go
  // through the frame and lock the upholstered back to the lower chassis.
  m.ball([0,-.047,0],[.337,.006,.137],0x934639,16);
  m.box([0,.165,0],[.585,.077,.408],.03,navy,enamel);
  m.box([0,.276,0],[.649,.103,.442],.046,bronze,plank,.023);
  m.box([0,.305,0],[.674,.052,.458],.025,gilt,brass,.021);
  m.box([0,.356,-.011],[.663,.107,.432],.053,lapis,weave,.046,6);
  m.ball([0,.388,-.007],[.326,.067,.217],lapis,20,weave,azure);
  for(const s of sides){
    m.box([.229*s,.187,0],[.083,.194,.316],.038,lake,enamel);
    m.rod([.229*s,wheel,-.19],[.229*s,wheel,.19],.031,bronze,.031,9,brass);
    m.lathe([.297*s,0,-.176],[[.039,.31],[.035,.442],[.027,.663],[.035,.797]],bronze,10,brass);
    m.ball([.297*s,.791,-.176],[.043,.047,.043],honey,11,brass,gilt);
    m.tube([[s*.295,.317,.14],[s*.295,.449,.14],[s*.295,.515,.097],[s*.295,.515,-.171]],.022,honey,8,brass);
    m.box([.296*s,.521,-.014],[.088,.062,.292],.03,leather,weave,.025);
    for(const z of [-.113,.085])screw(m,[.296*s,.55,z],.012);
  }
  m.box([0,.641,-.182],[.602,.452,.101],.142,navy,plank,.034,5);
  m.box([0,.646,-.124],[.56,.404,.071],.128,lapis,weave,.03,5);
  rim(m,[0,.648,-.098],.493,.346,.101,gilt,brass,.014,.016);
  for(const s of sides){
    m.tube(curve(10,u=>[s*(.149+.069*u),.649-.046*sin(PI*u),-.071]),.007,azure,6);
    gleam(m,[.188*s,.687,-.072],.028,cream);
  }
  coin(m,[0,.646,-.07],.137,honey,brass,.023,24);
  coin(m,[0,.646,-.059],.118,cream,enamel,.013,24);
  paw(m,[0,.646,-.056],.113,seal);
  m.box([0,.199,.178],[.406,.081,.117],.031,ink,enamel);
}

function brake(m:Form){
  m.rod([-.23,0,0],[.23,0,0],.029,bronze,.029,10,brass);
  m.box([0,.132,0],[.396,.274,.044],.061,ink,enamel,.016,4);
  m.box([0,.143,.023],[.385,.251,.026],.057,honey,brass);
  m.box([0,.144,.036],[.344,.211,.023],.043,vermilion,enamel);
  for(const s of sides){
    m.rod([.166*s,0,0],[.211*s,0,0],.034,gilt,.034,10,brass);
    for(let i=0;i<3;i++)m.box([s*.117,.096+.044*i,.049],[.059,.018,.01],.008,leather,enamel,.004,1);
  }
  m.foil([0,.147,.052],[[-.074,.033],[0,-.024],[.074,.033],[.074,-.012],[0,-.072],[-.074,-.012]],cream,glow);
  m.block([0,.206,.052],[.144,.019,.007],cream,glow);
  // A different tread and a green check appear on the reverse as the
  // pedal drops. They are hidden again when the brake is reset.
  m.group([0,.129,-.021],[PI,0,0],()=>{
    m.box(axis,[.345,.234,.014],.049,navy,enamel);
    for(const s of sides)for(let j=-1;j<=1;j++){
      m.box([.117*s,j*.062,.008],[.059,.023,.009],.01,honey,brass,.003,1);
    }
    m.foil([0,0,.009],[[-.071,-.001],[-.049,.018],[-.018,-.021],[.05,.077],[.074,.058],[-.014,-.076]],0x9af2ba,glow);
  });
}

function pencilMap(m:Form){
  // Small hand-drawn zigzag, punched destinations and a crossed-out lamp.
  m.box([0,-.21,0],[.55,.421,.023],.028,bronze,plank);
  m.box([0,-.208,.015],[.531,.404,.013],.023,cream,weave);
  m.grid(10,1,(u,v)=>[[-.238+.467*u,-.305+.067*sin(6.283*u+1)+.078*v,.023],v?azure:lake]);
  for(const x of [-.084,.11])m.block([x,-.217,.024],[.007,.36,.002],0xe7c098);
  const route:V[]=[[-.197,-.281,.026],[-.113,-.18,.026],[-.153,-.115,.026],[-.022,-.079,.026],[.023,-.147,.026],[.131,-.157,.026],[.201,-.296,.026]];
  m.tube(route,.011,seal,6);
  for(const [x,y,z] of route){
    coin(m,[x,y,z+.008],.023,navy,enamel,.007,10);
    coin(m,[x,y,z+.012],.013,cream,0,.005,8);
  }
  for(const s of sides)m.rod([.131-.045*s,-.206,.042],[.131+.045*s,-.108,.042],.008,vermilion,.008,6);
  star(m,[.198,-.298,.043],.054,honey);
  m.box([0,.004,.009],[.106,.069,.04],.026,vermilion,enamel);
  screw(m,[0,.006,.034],.017);
  m.group([-.19,-.39,.043],[0,0,.217],()=>{
    m.rod([0,0,0],[.286,0,0],.016,vermilion,.016,8,plank);
    m.rod([.286,0,0],[.323,0,0],.016,honey,.004,8);
    m.rod([.316,0,0],[.328,0,0],.006,ink,.002,8);
  });
}

export function aster(b:Block):Shop{
  const cat=deputy(b);
  b.part('第九席 · 听星列车',axis,m=>{observatory(m);cat.berth(m);});
  const wicks=lamps.map(([x,y,z],i)=>b.part('窗外 · 第'+(i+1)+'盏路灯',[x,y,z+.118],m=>{
    m.ball(axis,[.056,.066,.038],0xff9829,14,glow,0xffffbb);
    gleam(m,[0,.009,.041],.091,cream);
    for(const s of sides){
      m.rod([s*.075,.052,0],[s*.108,.084,0],.006,gilt,.003,5,glow);
      m.rod([s*.078,0,0],[s*.113,0,0],.005,gilt,.003,5,glow);
    }
  }));
  const chair=b.part('小晚 · 没排进表的椅子',[0,.431,.577],seat);
  const axles=sides.map(s=>b.part('车轮 · '+s,[.229*s,wheel,0],m=>{
    for(const z of [-.19,.19])m.group([0,0,z],axis,()=>roller(m,wheel,honey));
  },chair));
  const pedal=b.part('解除刹车',[0,.178,.172],brake,chair);
  const map=b.part('小晚 · 白班路线图',[0,.827,-.031],pencilMap,chair);
  const shop:Shop={grip:[0,.74,.844],pose({age,slide,lift,side,settle}){
    const travel=track('aster',slide).x;
    const left=Math.max(0,-travel),right=Math.max(0,travel);
    const report=side===1?settle:0,scratch=side===2?settle:0;
    const x=right*.902-left*1.215;
    chair.position.x=x;
    for(const a of axles)a.rotation.z=-x/wheel;
    const pressed=soft(Math.max(lift,Math.abs(slide)*10));
    pedal.rotation.x=.36+1.197*pressed+.023*(1-pressed)*sin(3.7*age);
    cat.pose(age,right,left,scratch);
    for(let i=0;i<wicks.length;i++){
      const f=soft((left-.078-.294*i)/.243);
      wicks[i].setEnabled(f>0);
      wicks[i].scaling.setAll(.002+f*(1+.04*sin(age*3.5-i))+.17*sin(PI*f));
    }
    map.setEnabled(report>0);
    map.scaling.y=.001+.999*soft(report*1.74);
    map.rotation.x=-.223-.441*(1-report)-.104*sin(8*report)*(1-report);
    map.rotation.z=-.066+.13*sin(PI*report);
  }};
  shop.pose({age:0,lift:0,slide:0,side:0,settle:0});
  return shop;
}
