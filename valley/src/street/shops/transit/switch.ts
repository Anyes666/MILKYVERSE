import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {type Form,type V,brass,cream,enamel,glow,oak,plank,stone,water,weave,soft,curve,gleam} from '../../block.ts';
import {axis,ink,honey,gilt,bronze,vermilion,PI,sin,cos,sides,screw,coin,star} from './fittings.ts';
import {pine,jade,mint,leaf,cocoa,cinnamon,violet} from './station.ts';

const halfGauge=.133,run=1.179,axle=.178,stop=axle/run;
// Leave a wheelbase of flat rail at both stops so both wagons sit level.
export function track(s:number,t:number,d=0,p:V=[0,0,0]):V{
  const u=(t-stop)/(1-2*stop);
  const arch=u>0&&u<1?sin(PI*u)**2:0;
  const turn=Math.atan(1.044*Math.max(0,t*(1-t))/run);
  p[0]=s*(1.599-run*t+d*sin(turn));
  p[1]=.55+(s<0?.143:-.039)*arch;
  p[2]=.312+.174*soft(t)+d*cos(turn);
  return p;
}
// Fit the chord between the axles to the very same curve as the rails.
// Babylon applies roll about the car's local Z before turning about Y.
export function carriagePosition(car:Mesh,s:number){
  const a:V=[0,0,0],b:V=[0,0,0];
  return (t:number)=>{
    let h=stop;
    for(let i=0;i<3;i++){
      track(s,t-h,0,a);track(s,t+h,0,b);
      h*=2*axle/Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    }
    track(s,t+h*s,0,a);track(s,t-h*s,0,b);
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    car.position.set(.5*(a[0]+b[0]),.5*(a[1]+b[1]),.5*(a[2]+b[2]));
    car.rotation.set(0,-Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)));
  };
}

function desk(m:Form){
  m.box([0,.061,.023],[4.077,.121,1.842],.058,cocoa,oak,.048);
  m.box([0,.166,.022],[3.997,.236,1.793],.085,pine,oak,.055);
  m.box([0,.254,.02],[4.119,.097,1.847],.042,cinnamon,oak,.028);
  m.box([0,.309,.022],[4.087,.054,1.831],.024,jade,enamel);
  m.block([0,.286,.947],[4.018,.024,.019],honey,brass);
  for(const s of sides){
    m.box([1.237*s,.163,.917],[1.338,.124,.041],.052,jade,plank,.017);
    for(let i=0;i<5;i++){
      const x=s*(.737+.248*i);
      if(i%2)gleam(m,[x,.167,.942],.045,gilt);
      else screw(m,[x,.167,.938],.021);
    }
    m.box([1.257*s,.337,.823],[1.445,.006,.089],.002,pine,enamel,.001,1);
    m.block([1.257*s,.341,.823],[1.33,.005,.013],gilt,brass);
    for(let i=0;i<6;i++){
      const x=s*(.621+i*.25);
      m.rod([x,.342,.823],[x,.35,.823],i===0?.047:.023,honey,i===0?.047:.023,10,brass);
    }
  }
  // Inlaid split track and two deep stops for the handle.
  m.box([0,.216,.917],[1.186,.353,.127],.151,pine,enamel,.045);
  m.box([0,.224,.976],[1.06,.278,.034],.117,bronze,brass);
  m.box([0,.224,.994],[.987,.213,.028],.101,jade,enamel);
  for(const s of sides){
    m.tube([[0,.178,1.012],[s*.105,.178,1.012],[s*.233,.263,1.012],[s*.351,.263,1.012]],.012,gilt,7,brass);
    coin(m,[s*.381,.263,1.023],.041,gilt,brass,.02,12);
    coin(m,[s*.381,.263,1.028],.027,s<0?vermilion:mint,enamel,.012,12);
  }
  star(m,[0,.203,1.029],.074,cream);
  for(const s of sides)m.box([.478*s,.353,.873],[.116,.071,.155],.03,cocoa,oak);
}

function stream(m:Form){
  // A ribbon of blue enamel inlaid into the dispatcher's desk.
  const edge=(v:number)=>-1.022+.098*sin(6.17*v);
  m.grid(4,14,(u,v)=>[[edge(v)+(u-.5)*(.43+.086*sin(11*v)),.34,.762-.876*v],u>.2&&u<.8?0x63bdc7:0x278d9e],water);
  for(const s of sides){
    m.tube(curve(14,v=>[edge(v)+s*(.215+.043*sin(11*v)),.34,.762-.876*v]),.009,honey,5,brass);
    for(let i=0;i<4;i++){
      const z=.74-i*.147,scale=.041+.019*sin(i+2*s);
      m.ball([edge(i*.147)+s*.244,.345,z],[scale,.019,.034],i%2?mint:leaf,7,stone);
    }
  }
  for(let i=0;i<3;i++){
    m.tube(curve(6,u=>[-1.206+.146*u+.069*i,.344,.725-.048*i+.008*sin(5*u)]),.006,mint,5,enamel);
  }
}
function bridge(m:Form,s:number){
  const n=m.low?18:32;
  for(const side of sides){
    const d=halfGauge*side;
    const line=curve(n,u=>track(s,u*1.442-.229,d));
    m.tube(line.map(([x,y,z])=>[x,y-.041,z]),.038,pine,7,enamel);
    m.tube(line.map(([x,y,z])=>[x,y-.016,z]),.017,gilt,7,brass);
    if(side<0)continue;
    const beam=(u:number,v:number):V=>{
      const [x,y,z]=track(s,u*1.442-.229,d+.018);
      return [x,y-.043-v*.082,z];
    };
    m.grid(n,1,(u,v)=>[beam(u,v),s<0?vermilion:leaf],enamel);
    m.tube(curve(n,u=>beam(u,1)),.012,honey,6,brass);
    if(s<0){
      m.tube(curve(n,arch),.023,cocoa,8,oak);
      m.tube(curve(n,u=>{const [x,y,z]=arch(u);return [x,y+.011,z+.02];}),.008,honey,6,brass);
    }
  }
  function arch(u:number):V{
    const [x,,z]=track(s,u*1.12-.064,.162);
    return [x,.351+.179*sin(PI*u)**1.6,z];
  }
  for(let j=0;j<=12;j++){
    const t=j*.117-.202;
    const [x,y,z]=track(s,t);
    const back=track(s,t,-.182),front=track(s,t,.182);
    m.rod([back[0],y-.039,back[2]],[front[0],y-.039,front[2]],.027,cocoa,.027,6,oak);
    if(j%3===0||s<0){
      const t0=(t+.064)/1.12;
      const a=t0>=0&&t0<=1&&s<0?arch(t0)[1]:.337;
      m.rod([front[0],a,front[2]],[front[0],y-.078,front[2]],.027,bronze,.024,7,brass);
      if(j%3===0&&(s>0||j!==6))m.block([x,.337+(y-.39)*.5,z-.102],[.116,y-.39,.094],pine,plank);
    }
    screw(m,[front[0],y-.079,front[2]],.019);
  }
  const [x,y,z]=track(s,-.23);
  m.box([x,y+.018,z],[.086,.166,.391],.032,cocoa,plank);
  m.box([x,y+.027,z+.194],[.073,.121,.019],.018,vermilion,enamel);
}

function signal(m:Form){
  m.box([0,1.094,-.167],[.367,1.714,.329],.107,pine,oak,.042);
  m.box([0,1.149,-.012],[.252,1.391,.053],.087,jade,oak);
  for(const s of sides)m.block([s*.136,1.08,.014],[.019,1.313,.026],honey,brass);
  m.box([0,1.433,.057],[.518,.71,.211],.22,pine,enamel,.051,6);
  m.box([0,1.433,.162],[.448,.632,.034],.201,ink,enamel,.011,5);
  m.box([0,1.714,.107],[.592,.091,.324],.043,jade,enamel,.034);
  m.box([0,1.741,.263],[.533,.043,.043],.019,gilt,brass);
  coin(m,[0,1.466,.196],.212,bronze,brass,.061,24);
  coin(m,[0,1.466,.218],.192,honey,brass,.042,24);
  m.ball([0,1.466,.207],[.162,.162,.079],violet,18,enamel,0x6e6c85);
  for(let j=0;j<7;j++)screw(m,[.046*(j-3),1.216,.179],.016,honey);
  m.box([0,.973,.027],[.329,.144,.087],.051,cocoa,oak);
  for(const s of sides)screw(m,[s*.121,.971,.078],.017);
  star(m,[0,.975,.078],.061,gilt);
}
export function lantern(m:Form){
  m.ball(axis,[.161,.161,.085],0xff9628,20,glow,0xffee73);
  m.ball([-.023,.025,.055],[.079,.079,.033],0xffd33b,12,glow,cream);
  gleam(m,[-.042,.046,.09],.063,0xfff8bf);
}
export function points(m:Form){
  // The tongue turns about the forward frog in plan view. Both rails and
  // their ties move together while the actuator below is pulled sideways.
  for(const s of sides){
    m.rod([.076*s,0,0],[.109*s,0,-.244],.021,honey,.017,8,brass);
  }
  for(const z of [0,-.104,-.218])m.block([0,-.037,z],[.258,.056,.044],cocoa,oak);
  m.foil([0,-.036,.025],[[-.088,.039],[.083,0],[-.088,-.041]],gilt);
}
export function shaft(m:Form){
  m.rod(axis,[0,1,0],.048,bronze,.034,12,brass);
  for(const y of [.259,.682,.841])m.rod([0,y,0],[0,y+.062,0],.051,gilt,.047,12,brass);
}
export function handle(m:Form){
  m.group(axis,[0,0,-PI/2],()=>{
    m.lathe(axis,[[0,-.253],[.071,-.25],[.081,-.201],[.069,-.127],[.063,0],[.069,.127],[.081,.201],[.071,.25],[0,.253]],vermilion,18,enamel);
    for(const s of sides){
      m.rod([0,s*.184,0],[0,s*.211,0],.082,gilt,.084,16,brass);
      m.ball([0,s*.243,0],[.073,.053,.072],bronze,13,brass,honey);
      if(!m.low)for(let i=0;i<3;i++){
        const y=s*(.092+.027*i);
        m.rod([0,y,0],[0,y+s*.009,0],.072,cocoa,.072,12,weave);
      }
    }
  });
  coin(m,[0,0,.069],.075,bronze,brass,.031);
  coin(m,[0,0,.077],.064,gilt,brass,.018);
  m.foil([0,0,.079],[[-.044,.017],[0,-.042],[.045,.017]],vermilion);
}

export function controlDesk(m:Form){
  desk(m);stream(m);bridge(m,-1);bridge(m,1);signal(m);
  m.box([0,.416,.491],[.464,.154,.361],.066,pine,enamel);
  m.rod([0,.475,.597],[0,.55,.597],.074,bronze,.074,10,brass);
  m.ball([0,.344,.89],[.094,.081,.081],bronze,12,brass,honey);
  for(const d of [-.133,.133])m.block([0,.531,.486+d],[.352,.035,.034],gilt,brass);
}
