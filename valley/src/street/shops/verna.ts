import {brass,glow,gleam,soft,weave,type Block,type Form,type Shop} from '../block.ts';
import {origin,rim,sides} from './courts/carving.ts';
import {door,fortress,towerX} from './courts/gate.ts';
import {bronzeBell,dial,dinner,earlyGuest,impression,key,kiosk,lockBase,umbrellaStand} from './courts/lock.ts';

const {cos,sin,PI,hypot}=Math;
function spark(m:Form){
  m.ball(origin,[.052,.063,.051],0xff8851,10,glow,0xffeda5);
  gleam(m,[0,0,.055],.108,0xfff7b1);
  gleam(m,[-.079,.047,0],.038,0xffb361);
  gleam(m,[.063,-.082,0],.023,0xffd18b);
}

export function verna(b:Block):Shop{
  b.part('double-watch',origin,m=>{fortress(m);lockBase(m);umbrellaStand(m);});
  const doors=sides.map(s=>b.part('open-jamb',[s*.735,.008,-.328],m=>door(m,s)));
  const drum=b.part('fingerprint-drum',[0,.761,.632],dial);
  const hands=sides.map(s=>b.part('seal',[0,0,s===1?.011:0],m=>impression(m,s),drum));
  const brassKey=b.part('brass-key',[0,0,.182],key,drum);

  const bell=b.part('relay-bell',[-towerX,1.899,.075],bronzeBell);
  const tongue=b.part('clapper',[0,-.203,0],m=>{
    m.rod(origin,[0,-.41,0],.012,0x7f4742,.021,8,brass);
    m.ball([0,-.391,0],[.069,.081,.069],0x6f3d48,12,brass,0xffbe6d);
  },bell);
  const cords=sides.map(()=>b.part('red-lanyard',[0,0,.417],m=>{
    m.rod(origin,[0,1,0],.016,0xeb3c49,.016,8,weave);
  }));
  const knot=b.part('lanyard-weight',origin,m=>{
    for(const s of sides)rim(m,[s*.046,.016,0],.043,.033,.013,0xd73445,12,weave);
    m.ball(origin,[.036,.041,.033],0xe89e4f,10,brass,0xffed93);
    m.lathe(origin,[[.034,-.167],[.04,-.142],[.021,-.078],[.019,-.034]],0xd63646,9,weave);
    m.rod([0,-.071,0],[0,-.046,0],.027,0xffcf74,.027,8,brass);
  });
  const sparks=sides.map(()=>b.part('watch-signal',origin,spark));
  const lanterns=b.part('evening-lights',[0,1.286,.16],m=>{
    for(const s of sides){
      m.ball([s*.846,0,.114],[.107,.15,.049],0xff8448,16,glow,0xffdd88);
      gleam(m,[s*.846,0,.164],.077,0xfff9cd);
    }
  });
  const soup=b.part('dinner-bell',[-1.294,0,.535],dinner);
  const pigeon=b.part('early-guest',[.29,.736,.033],earlyGuest,soup);
  const shelter=b.part('umbrella-canopy',[1.368,.686,.412],kiosk);

  const shop:Shop={grip:[0,.909,.89],pose({age,lift,slide,side,settle}){
    const left=Math.max(0,-slide),right=Math.max(0,slide);
    const call=side===1?settle:0,open=side===2?settle:0;
    const clear=soft((open-.07)/.83);
    drum.position.y=.761-.196*clear;
    brassKey.position.z=.182-.077*lift;
    // The inner and outer engraved rings travel in opposite directions.
    const converge=soft(right/.72);
    brassKey.rotation.z=1.136*(left-converge);
    for(let i=0;i<2;i++){
      hands[i].rotation.z=-sides[i]*(1.224*(1-converge)+left*.63);
      doors[i].rotation.y=-sides[i]*(.766*soft((right-.71)/.29)+.66*soft(open/.68));
    }

    const ring=soft((left-.225)/.543);
    const oscillate=sin(PI*4*call)*(1-call)**2;
    const angle=.519*ring*(1-.16*soft((left-.77)/.23))*(1-soft(call/.72))-.64*oscillate+.027*sin(age*2.1)*(1-lift);
    bell.rotation.z=angle;
    tongue.rotation.z=.425*sin(PI*soft((left-.439)/.52)*1.37)*ring*(1-soft(call/.79))+.73*oscillate;
    // Two links agree exactly at the elbow. The bell end follows the cleat
    // on the rotating yoke and the slack is taken up before the first strike.
    const bx=-towerX+.143*cos(angle)+.078*sin(angle);
    const by=1.899+.143*sin(angle)-.078*cos(angle);
    const sag=.234*(1-soft(left/.51)+.72*soft(call));
    const mx=(bx-.481)*.5-.55*sag,my=(by+.645)*.5-sag*.76;
    knot.position.set(mx,my,.417);
    knot.rotation.z=.103*sin(age*3.14)+.362*oscillate;
    for(let i=0;i<2;i++){
      const a=i?mx:-.481,c=i?my:.645;
      const dx=(i?bx:mx)-a,dy=(i?by:my)-c;
      cords[i].position.set(a,c,.417);
      cords[i].rotation.z=-Math.atan2(dx,dy);
      cords[i].scaling.y=hypot(dx,dy);

      const fire=.48*soft((left-.66)/.34)+.52*soft(call/.52);
      sparks[i].position.set(sides[i]*.862*sin(fire*1.47),.994+.867*cos(fire*1.29),.304);
      sparks[i].scaling.setAll(.001+soft(fire/.17)*(1-soft((call-.47)/.18)));
    }
    lanterns.position.z=.042+soft((call-.29)/.23)*(.131+.008*sin(age*3.9));
    soup.scaling.setAll(.001+soft((call-.235)/.684)+.052*sin(PI*soft((call-.665)/.33)));
    pigeon.rotation.z=.063+.48*(.5+.5*sin(age*4.13))**5+.044*cos(age*2.2);
    shelter.scaling.setAll(.001+soft((open-.22)/.695)+.057*sin(PI*soft((open-.672)/.328)));
  }};
  shop.pose({age:0,lift:0,slide:0,side:0,settle:0});
  return shop;
}
