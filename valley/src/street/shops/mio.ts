import {type Block,type Shop,type Form,type V,brass,cream,weave,curve,soft,gleam} from '../block.ts';
import {track} from '../hand.ts';
import {axis,sides,PI,sin,cos,bronze,gilt,honey,vermilion,star,screw} from './transit/fittings.ts';
import {station,violet} from './transit/station.ts';
import {controlDesk,carriagePosition,points,lantern,handle,shaft} from './transit/switch.ts';
import {teaCar,pivot,chocolate,marshmallow,steam,alarm,dial,minute} from './transit/trolleys.ts';

function curtain(m:Form,s:number){
  const point=(u:number,v:number):V=>[
    -s*.669*u, v*(-.639+.023*sin(20*u))-.006*sin(24*u),
    .025*cos(25*u+.27*v)+.003*v
  ];
  m.grid(m.low?16:30,5,(u,v)=>[point(u,v),v>.8?violet:u<.49?0x384166:0x374b78],weave);
  for(const v of [.091,.857,.912]){
    m.tube(curve(m.low?16:30,u=>{const [x,y,z]=point(u,v);return [x,y,z+.004];}),.007,gilt,5,weave);
  }
  for(let j=0;j<5;j++){
    const x=-s*j*.164;
    screw(m,[x,0,.019],.021,honey);
    if(j>0)gleam(m,[x,-.123-.23*(j%2),.034],.034,gilt);
  }
  star(m,[-s*.335,-.245,.041],.094,honey,brass,s*.314);
  m.tube([[-s*.651,-.008,.02],[-s*.651,-.618,.025]],.012,gilt,6,weave);
}
function awning(m:Form){
  for(let j=0;j<9;j++){
    const x=(j-4)*.164,dye=j%2?cream:vermilion;
    m.grid(2,5,(u,v)=>[[x+.164*(u-.5),-.133*v-.031*sin(PI*v)+.006*sin(PI*u),.387*v],dye],weave);
    m.box([x,-.18,.388],[.164,.133,.023],.062,dye,weave,.01,4);
    if(j%2===0)gleam(m,[x,-.181,.402],.035,cream);
  }
  for(const s of sides){
    m.rod([s*.704,0,0],[s*.704,-.142,.387],.017,bronze,.012,8,brass);
    screw(m,[s*.704,-.139,.407],.019);
  }
}

export function mio(b:Block):Shop{
  b.part('十五分站 · 日落前交班',axis,m=>{station(m);controlDesk(m);});
  const signal=b.part('向日葵色 · 七下',[0,1.466,.223],lantern);
  const drapes=sides.map(s=>b.part('休息室 · '+s,[1.049+s*.659,1.657,-.075],m=>curtain(m,s)));
  const shade=b.part('一杯可可的窗口',[-1.029,1.66,-.114],awning);
  const warm=b.part('窗口的热气',[-.952,1.127,-.035],steam);
  const car=b.part('越过天桥 · 送饮料的小车',axis,teaCar);
  const drink=b.part('平衡托盘 · 热可可',[0,pivot,0],chocolate,car);
  const cloud=b.part('可可上的白云',[-.026,.328,0],marshmallow,drink);
  const scent=b.part('杯沿的热气',[-.035,.335,0],steam,drink);
  const clock=b.part('从支线进站 · 猫咪闹钟',axis,alarm);
  const bringCocoa=carriagePosition(car,-1),bringAlarm=carriagePosition(clock,1);
  const hand=b.part('再睡一刻',[dial[0],dial[1],dial[2]+.056],minute,clock);
  const fork=b.part('手动道岔',[0,.562,.593],points);
  const arm=b.part('值班室 · 连杆',[0,.344,.89],shaft);
  const grip:V=[0,.955,.89];
  const lever=b.part('交班手柄',grip,handle);
  const shop:Shop={grip,pose({age,lift,slide,side,settle}){
    const travel=track('mio',slide).x;
    const left=Math.max(0,-travel),right=Math.max(0,travel);
    const serve=side===1?settle:0,rest=side===2?settle:0;
    const down=soft(Math.max(lift,Math.abs(slide)/.18)),pull=.463*travel;
    const height=.611-.322*down-.116*travel*travel;
    arm.rotation.z=-Math.atan2(pull,height);
    arm.scaling.y=Math.hypot(pull,height);
    lever.position.set(pull,.344+height,.89);
    lever.rotation.z=-.133*travel;
    fork.rotation.y=-.971*travel;
    bringCocoa(left);
    // The tray swings on an axle. Only the carriage follows the incline.
    drink.rotation.z=-car.rotation.z;
    bringAlarm(right);

    const sugar=soft(serve*1.49),bounce=.183*sin(PI*soft((serve-.358)/.443));
    cloud.setEnabled(serve>0);
    cloud.scaling.set(.001+sugar-bounce*.41,.001+sugar+bounce,.001+sugar);
    cloud.rotation.z=-.194+.098*sin(serve*9.7)*(1-serve);
    scent.position.set(-.035+.023*sin(2.37*age),.335+.163*sugar+.014*sin(age*2.83),.006);
    scent.rotation.z=.113*sin(age*2.619);
    shade.setEnabled(serve>0);
    const open=soft(serve*1.73);
    shade.scaling.set(1,.002+.998*open,.002+.998*open);
    warm.setEnabled(serve>0);
    warm.scaling.setAll(.001+soft((serve-.219)/.536));
    warm.position.x=-.952+.017*sin(1.829*age);
    warm.rotation.z=.146*sin(age*2.141);

    // A single quarter-turn of the minute hand. The station clock stays put.
    hand.rotation.z=-PI*.5*soft(rest*1.36);
    const dark=soft((rest-.213)/.597);
    for(let i=0;i<2;i++){
      drapes[i].scaling.x=.158+.847*dark+.019*sin(6.28*dark);
      drapes[i].position.z=-.075+.005*sin(age*2+i);
    }
    const count=Math.max(0,age)*1.91;
    const blink=count<7?1-.84*Math.pow(.5-.5*cos(count*PI*2),2):1;
    const lit=(1-dark)*blink;
    signal.setEnabled(lit>.001);
    signal.scaling.setAll(.001+lit);
  }};
  shop.pose({age:0,lift:0,slide:0,side:0,settle:0});
  return shop;
}
