import {brass,curve,enamel,glass,gleam,glow,mix,oak,soft,water,weave,
  type Block,type Form,type Shop,type V} from '../block.ts';
import {alley} from './botanical/alley.ts';
import {disk,honey,ink,ivory,relief,tau,wheel} from './botanical/craft.ts';

const {PI,cos,sin,max}=Math;
const silver=0xcce7ef,blue=0x327aaf,lemon=0xffcc2f;

function laundry(m:Form){
  for(const s of [-1,1]){
    const x=s*1.84;
    m.rod([x,1.494,.01],[x,1.696,.347],.029,0x9f5841,.039,7,oak);
    m.tube(curve(10,t=>[s*(1.84-1.316*t),1.763-.068*sin(t*PI),.348-.575*t**4]),.014,0xad6a3b,6);
    m.rod([s*.524,1.763,-.227],[s*.524,1.978,-.227],.017,honey,.017,6,brass);
    // Miniature rainclouds sharing the two end pegs of the clothesline.
    for(const [a,y,w,h] of [[-.155,1.759,.135,.116],[.012,1.832,.161,.159],[.156,1.779,.119,.12],[.013,1.719,.232,.081]]){
      m.ball([x+s*a,y,.388],[w,h,.124],0x71abd5,11,enamel,0xffffff);
    }
    for(const dx of [-.054,.054])disk(m,[x+dx,1.791,.508],.014,.013,ink,0,8);
    m.tube([[x-.021,1.768,.511],[x,1.758,.513],[x+.021,1.768,.511]],.006,ink,5);
    for(const dx of [-.097,.097])m.ball([x+dx,1.76,.502],[.027,.015,.009],0xff9385,7);
  }
  for(const x of [-1.545,-.942,.757,1.03,1.337,1.61]){
    const t=(1.84-Math.abs(x))/1.316;
    m.group([x,1.756-.068*sin(PI*t),.348-.575*t**4],[.13,0,x*.075],()=>{
      m.box([0,0,.033],[.041,.144,.042],.013,0xe9944a,oak,.004,2);
      disk(m,[0,.002,.059],.016,.01,ivory,brass,8);
    });
  }
}

function sheet(m:Form){
  const p=(u:number,v:number,d=0):V=>[(u-.5)*.724-.047*v,-.546*v-.034*sin(u*PI)+.024*v*cos(u*7),
    -.097*u*u+.033*sin(PI*(5*u+.36*v))+.087*v+d];
  m.grid(m.low?10:20,m.low?4:8,(u,v)=>[p(u,v),mix(0xfff4d1,0xffe3b2,v)],weave);
  for(const [start,h,dye] of [[.1,.028,0xff8450],[.794,.052,blue],[.874,.015,blue]]){
    m.grid(m.low?10:20,1,(u,v)=>[p(u,start+v*h,.004),dye],weave);
  }
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    m.grid(1,1,(u,v)=>{
      const r=.172+v*(.062+i%2*.034),k=(u-.5)*.049;
      return [p(.5+r*cos(a)-k*sin(a),.468+(r*sin(a)+k*cos(a))*1.25,.012),0xff9a3f];
    },weave);
  }
  m.grid(m.low?15:26,4,(u,v)=>[p(.5+.139*(.002+v)*cos(tau*u),.465+.174*(.002+v)*sin(tau*u),.015),lemon],weave);
}

function stocking(m:Form,s:number,c:number){
  // A rounded heel, ribbed cuff and an embroidered patch. -Y turns towards
  // the player as the stocking tumbles down onto the bench.
  m.group([0,0,0],[0,0,.072*s],()=>{
    const edge=mix(c,ink,.37);
    relief(m,[0,0,.037],[[-.076,0],[.076,0],[.076,-.196],[.069,-.235],[.074,-.274],
      [.066,-.308],[.047,-.319],[-.052,-.317],[-.074,-.279]],.072,c,edge,weave);
    m.group([s*.038,-.286,0],[0,0,.159*s],()=>{
      m.box([0,0,0],[.225,.124,.086],.059,c,weave,.018,4);
      m.box([s*.078,0,.002],[.092,.12,.087],.044,ivory,weave,.016,3);
    });
    m.box([0,-.02,0],[.182,.073,.1],.019,ivory,weave,.01,2);
    for(let i=0;i<2;i++)m.block([0,-.078-.027*i,.038],[.152,.012,.004],ivory,weave);
    if(!m.low)for(let i=-3;i<=3;i++)m.block([.019*i,-.021,.051],[.004,.047,.003],0xffc987,weave);
    disk(m,[0,-.168,.04],.041,.006,ivory,weave,12);
    gleam(m,[0,-.168,.046],.029,c);
    for(const a of [-1,1])m.ball([a*.038,-.274+.014*s*a,.047],[.013,.018,.011],0x54bad9,7,glass,0xd3fcff);
  });
}

const spacing=[.221,.255];
function drizzle(m:Form,i:number){
  // Each set repeats after exactly one drop spacing. Only its top and
  // bottom drops appear and disappear, under the cloud and at the pavement.
  for(const side of [-1,1])for(let j=0;j<7-i;j++){
    const x=side*(2.053-.079*i),z=.411-.083*i,y=.046+j*spacing[i];
    m.ball([x,y,z],[.013+.004*i,.031+.013*i,.016],0x3ea8dd,7,glass,0xb0faff);
    m.rod([x,y+.019,z],[x+.006,y+.068+i*.035,z],.009,0xb0faff,.003,5,glass,false);
  }
}

function spoon(m:Form){
  // A single deep, double-walled silver bowl with a rolled golden lip.
  const rim=(u:number,v:number,d=0):V=>[.324*v*cos(tau*u),.177*(v*v-1)-d,.277*v*sin(tau*u)*(1-.13*cos(tau*u))];
  const n=m.low?23:40;
  for(const d of [0,.031])m.grid(n,m.low?5:9,(u,v)=>{
    const r=.001+.999*v;
    return [rim(u,r,d),d?mix(0x4982b4,silver,r):mix(0xe6feff,0x4d9ac5,r*r)];
  },glass);
  m.tube(curve(n,t=>rim(t,1,.015)),.024,honey,8,brass);
  m.tube(curve(n,t=>rim(t,.935,.034)),.009,silver,6,enamel);
  m.tube(curve(m.low?8:15,t=>rim(.499+.244*t,.775,-.006)),.008,0xffffff,6,glow);
  // A chased reflection on the convex side. It faces the wet slats only
  // during the rightward wipe, while the hollow side picks up the sun.
  const back=(u:number,r:number):V=>{
    const x=r*cos(tau*u),z=.281+r*sin(tau*u);
    return [.324*x,.177*(x*x+z*z-1)-.038,.277*z*(1-.13*x)];
  };
  m.grid(m.low?14:22,3,(u,v)=>[back(u,.002+.199*v),mix(0xffffb6,lemon,v)],glow);
  for(let i=0;i<10;i++){
    const p=back(i*.1,.381+(i%2)*.101);
    m.tri(back(i*.1-.021,.242),back(i*.1+.021,.242),p,honey,0xfffcdb,glow);
  }
  for(const a of [.116,.593]){
    m.tube(curve(m.low?7:12,t=>rim(a+t*.291,.818,.037)),.009,ivory,6,glow);
  }
  for(const side of [-1,1])m.tube(curve(8,t=>[.217+.196*t,-.08+.239*t**1.49,side*.063*sin(t*PI)]),.025,honey,7,brass);
  m.group([.32,.039,0],[0,0,.834],()=>{
    m.rod([-.12,0,0],[.762,0,0],.036,silver,.035,12,glass);
    for(const [x,r] of [[-.053,.066],[.04,.05],[.702,.055],[.756,.068]]){
      m.rod([x-.018,0,0],[x+.018,0,0],r,honey,r,10,brass);
    }
    wheel(m,[.851,0,0],.096,.025,honey,brass,20);
    disk(m,[.849,0,0],.066,.038,blue,glass,16);
    gleam(m,[.849,0,.029],.053,ivory);
  });
}

function sweet(m:Form){
  for(let i=0;i<10;i++)m.group([0,0,0],[0,0,tau*i/10+.08],()=>{
    const h=.227+.023*(i%2);
    m.rod([0,.14,0],[0,h,0],.039,0xff9224,.013,8,glow);
    m.ball([0,h,0],[.014,.016,.014],0xffd652,7,glow);
  });
  m.ball([0,0,0],[.183,.176,.17],0xff8722,22,glow,0xffff85);
  for(const s of [-1,1]){
    m.ball([s*.059,.013,.159],[.014,.024,.012],0x742b21,9);
    m.ball([s*.061,.022,.171],[.005,.006,.004],ivory,6,glow);
    m.ball([s*.094,-.024,.145],[.027,.014,.008],0xf46c48,8);
  }
  m.tube(curve(8,t=>[.062*t-.031,-.015-.026*sin(PI*t),.17]),.007,0x963e2a,6);
  m.ball([-.077,.097,.122],[.025,.015,.012],ivory,7,glow);
}

export function sunny(b:Block):Shop{
  b.part('晾晴巷 · 青瓦与太阳伞',[0,0,0],m=>{alley(m);laundry(m);});
  const drops=[0,1].map(i=>b.part('云团下的小雨',[0,0,0],m=>drizzle(m,i)));
  const quilt=b.part('半张晴天',[-1.213,1.728,.368],sheet);
  quilt.scaling.x=.943;
  const socks=[.757,1.03,1.337,1.61].map((x,i)=>b.part('一只湿袜子',[x,0,0],
    m=>stocking(m,i%2?1:-1,i<2?0xee5358:0xf7a319)));
  const wet=b.part('蓝条凳 · 湿漉漉的一半',[1.88,.514,.474],m=>{
    for(let j=0;j<3;j++){
      const z=(j-1)*.212;
      m.grid(m.low?3:6,m.low?6:10,(u,v)=>{
        const w=.725+.069*sin(2*PI*v+j)+.038*sin(6*PI*v);
        return [[-w*u+.016*cos(3*PI*v),.003,z+.18*(v-.5)],mix(0x23659b,0x50cbdf,u**4)];
      },water);
      m.tube(curve(m.low?5:9,t=>[-.395-.147*t,.007,z+.036*sin(3.45*t+j)]),.005,0x87f2ec,5,glass);
      for(let i=0;i<4;i++){
        const r=.025+.014*sin(i*7.2+j*3);
        m.ball([-.079-.143*i,.011,z+.031*cos(j+i*5)],[r*1.4,r,r],0x2884d0,9,glass,0xb9ffff);
      }
    }
  });
  const steam=b.part('蒸走的最后一滴水',[0,0,0],m=>{
    for(let i=0;i<8;i++){
      const p:V=[.39*sin(i*2.4),.083+.141*sin(i*3.76),.14*cos(i*2.4)];
      if(i%2===0)gleam(m,p,.04+.018*sin(i*4),0xffef77);
      else m.ball(p,[.019,.024,.019],0xfff9bf,8,glow);
    }
  });
  const ladle=b.part('暖手的小银勺',[-.173,.875,.594],spoon);
  const beads=[0xea4152,0x17be9f,0x706beb].map(c=>b.part('三色琉璃珠',[0,0,0],m=>{
    m.ball([0,0,0],[.077,.077,.077],mix(c,ink,.47),13,glass,mix(c,ivory,.42));
    m.ball([-.026,.028,.066],[.013,.013,.011],0xffffff,7,glow);
    m.ball([.013,-.044,.061],[.021,.008,.005],mix(c,ivory,.6),7,glass);
  },ladle));
  const sun=b.part('咕噜咕噜 · 太阳丸子',[-1.15,.515,.611],sweet);
  const flash=b.part('勺里的小晴天',[0,0,0],m=>{
    for(let i=0;i<7;i++)gleam(m,[.34*cos(i*.69-.42),.333*sin(i*.69-.42),.043],
      .035+.014*cos(i*4),0xffec77);
  },sun);

  return {grip:[-.173,.875,.594],pose:({age,lift,slide,side,settle})=>{
    // Quick drags and a reset can overlap the pickup. Keep the bowl down
    // until it has cleared the rim on the way back to its idle position.
    lift=max(lift,soft(Math.abs(slide)/.28));
    const left=max(-slide,0),right=max(slide,0),sit=side===2?settle:0,keep=side===1?settle:0;
    const catchUp=soft((left-.55)/.245),scoop=soft((left-.749)/.251),returning=soft(sit*1.89);
    const liftOut=soft(right*2.57);
    const x=-.173-.956*left+1.324*right-1.264*returning;
    const y=.875-.449*lift+.035*sin(age*2.17)*(1-lift)+.573*scoop-.112*keep+
      .39*liftOut+.036*sin(PI*right)+.225*sin(PI*returning)-.219*returning;
    ladle.position.set(x,y,.594+.026*lift+.143*liftOut-.143*returning);
    ladle.rotation.x=.483-.349*lift+.201*scoop-1.151*liftOut+1.32*returning;
    ladle.rotation.z=.039*cos(age*1.88)*(1-lift)+.046*sin(keep*PI*4)*sin(PI*keep)+.115*right*(1-returning);
    for(let i=0;i<3;i++){
      const dist=.207+i*.202-(.061+.044*i)*soft(lift);
      beads[i].position.set(.32+dist*cos(.834),.039+dist*sin(.834),0);
      beads[i].rotation.z=(.207+i*.202-dist)*10;
    }
    const swim=1-catchUp;
    sun.position.set(swim*(-1.19+.263*sin(age*1.23))+
      catchUp*(x+.057*sin(age*2.5+keep*9)*scoop),swim*(.503+.022*sin(age*3.18))+
      catchUp*(y+.052+.026*scoop+.075*sin(keep*PI)),.634+swim*.086*cos(age*1.23));
    sun.rotation.z=.128*sin(age*2.5)+.24*sin(keep*10)*sin(keep*PI);
    sun.rotation.x=-.238;
    flash.scaling.setAll(.002+scoop*(.94+.074*cos(age*3.1)));
    flash.setEnabled(scoop>.003);
    flash.rotation.z=.169*sin(age*1.5);
    const dry=soft((right-.39)/.611);
    wet.scaling.set(.002+.998*(1-dry),1-dry*.998,.002+.998*(1-dry));
    wet.setEnabled(dry<.998);
    const warmth=soft((right-.25)/.75)*(1-soft((sit-.19)/.579));
    steam.setEnabled(warmth>.003);
    steam.position.set(.717+right*.447,.639+.549*sit+.04*sin(age*4),.835);
    steam.scaling.setAll(.001+warmth);
    for(let i=0;i<4;i++){
      const fall=soft((sit-.267-.069*i)*2.263),arc=sin(fall*PI);
      const bounce=sin(PI*soft((sit-.709-.069*i)*12.3));
      const x=socks[i].position.x,t=(1.84-x)/1.316;
      socks[i].position.y=1.755-.068*sin(PI*t)-fall*(1.195-.068*sin(PI*t))+.035*arc+.023*bounce;
      socks[i].position.z=.349-.575*t**4+fall*(.032+.575*t**4)+arc*.133;
      socks[i].rotation.x=-1.565*fall-.116*arc+.074*sin(age*2.62+i*.64)*(1-fall);
      socks[i].rotation.z=.048*cos(age*2.62+i*.64)*(1-fall)+arc*(i%2?.25:-.25);
    }
    quilt.rotation.x=-.104+.098*sin(age*1.563);
    quilt.rotation.z=.023*cos(age*1.33);
    for(let i=0;i<2;i++){
      drops[i].position.y=spacing[i]*(1-(age*(4.73-.381*i)+.42*i)%1);
      drops[i].position.x=.027*sin(age*1.75+1.72*i);
    }
  }};
}
