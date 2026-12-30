import {type Form,type V,brass,curve,enamel,gleam,glow,mix,oak,plank,weave,gold,cream} from '../../block.ts';
import {amber,ivory,plum,star,walnut} from './trimmings.ts';
import {berry,midnight,rivet,saffron,sea,sky} from './coach.ts';

const {PI,sin,cos}=Math;

function scarf(m:Form){
  // One end of the scarf goes over the back and hangs low. The shorter
  // return crosses it on the cushion. Leave two conspicuous fringes.
  for(const front of [false,true]){
    const path=(u:number,v:number,lift=0):V=>{
      const a=PI*(u-.5),f=sin(PI*v),w=.245+.026*f,crease=.009*cos(PI*4*u+v*5);
      if(front)return [
        -.244+.283*v+w*(u-.5)+.023*sin(v*6.2),
        1.683-.427*v+.036*sin(a)+.017*sin(PI*u),
        -.217+.065*f+.121*v*v+crease+lift
      ];
      const bend=Math.min(PI/2,PI*v/.442);
      return [
        -.253+.032*sin(PI*3*v)+w*(u-.5),
        1.754-.075*(1-cos(bend))-.721*Math.max(0,v-.221)+.034*(u-.5)*v,
        -.491+.229*sin(bend)+.196*v*v+crease+lift
      ];
    };
    const n=m.low?7:12;
    m.grid(n,m.low?11:21,(u,v)=>[path(u,1-v),mix(front?0xffb126:0xfb9d22,0xffe676,.29+.24*cos(PI*4*u+v*5)+.19*v)],weave);
    for(const u of [.012,.978])m.tube(curve(n,v=>path(u,v,.003)),.009,0xe58d24,5,weave);
    for(const [v,w,c] of [[.763,.021,berry],[.818,.068,ivory],[.929,.024,berry]]){
      m.grid(n,2,(u,t)=>[path(u,v+w*(1-t),.007),c],weave);
    }
    for(let i=0;i<9;i++){
      const [x,y,z]=path((.5+i)/9,1);
      m.rod([x,y,z],[x+.021*sin(i*2)+.022,y-.071-.026*cos(5*i),z+.027],.009,saffron,.014,6,weave);
    }
  }
  m.group([-.245,1.652,-.227],[-.241,-.134,.21],()=>{
    m.ball([-.009,.013,0],[.184,.089,.109],0xf79727,16,weave,0xffdb54);
    m.ball([.121,-.018,.031],[.083,.083,.072],0xf39227,12,weave,0xffcb47);
    m.tube(curve(10,u=>[.106-.052*sin(PI*u),.063-.139*u,.093+.021*sin(PI*u)]),.008,ivory,5,weave);
  });
}

export function seat(m:Form){
  // A small upholstered seat in a warm compartment. No figure occupies it.
  m.box([0,1.37,-.889],[2.191,1.094,.116],.14,0x734037,plank,.031);
  for(let i=-5;i<=5;i++){
    m.block([i*.194,1.364,-.821],[.188,.955,.052],i%2?0xb96739:0xc7773f,plank);
  }
  m.box([0,1.426,-.768],[1.972,.614,.073],.109,walnut,oak,.029);
  m.box([0,1.426,-.724],[1.904,.549,.048],.099,0xffc773,glow,.018);
  for(const x of [-.601,.601])m.block([x,1.411,-.689],[.059,.574,.052],walnut,oak);
  for(const s of [-1,1]){
    m.block([s*.818,1.516,-.649],[.27,.048,.148],walnut,oak);
    m.block([s*.818,1.536,-.647],[.27,.02,.152],gold,brass);
    m.box([s*.512,1.24,-.435],[.071,.818,.082],.03,amber,oak,.018);
    m.ball([s*.512,1.663,-.436],[.066,.071,.064],gold,10,brass);
  }
  m.box([0,1.399,-.42],[1.015,.703,.144],.208,midnight,enamel,.039,7);
  m.box([0,1.417,-.358],[.965,.632,.144],.177,sea,weave,.064,7);
  m.frame([0,1.419,-.283],.855,.547,.144,[[0,0,sky,weave],[-.018,0,sky,weave]],6);
  for(const y of [1.289,1.522])for(const x of [-.225,0,.225]){
    m.ball([x,y,-.283],[.034,.034,.009],midnight,8,weave);
    rivet(m,x,y,-.273,.022);
  }
  m.box([0,.921,-.236],[1.104,.104,.672],.045,walnut,oak,.024);
  m.box([0,.997,-.219],[1.071,.152,.662],.074,sea,weave,.069,6);
  m.ball([0,1.04,-.222],[.524,.076,.335],sea,20,weave,sky);
  m.box([0,1.021,-.219],[1.074,.022,.667],.011,gold,weave,.006,3);
  for(const s of [-1,1]){
    m.rod([s*.517,.946,.03],[s*.517,1.217,.03],.033,amber,.025,10,brass);
    m.box([s*.518,1.188,-.131],[.122,.102,.479],.051,walnut,oak,.041,4);
    m.box([s*.518,1.221,-.134],[.126,.088,.494],.043,berry,weave,.033,4);
    rivet(m,s*.518,1.178,.116,.027);
  }
  scarf(m);
}

export function curtain(m:Form,s:number){
  // The folds run all the way down when drawn. Compressing the cloth
  // against the jamb opens the window without revealing a flat back panel.
  const p=(u:number,v:number,dz=0):V=>{
    const a=PI*9*u+.48*v+.31*sin(PI*v),ripple=cos(a);
    return [-s*1.136*u,v*1.089+.021*ripple*(1-v),.055*ripple+.025*sin(PI*v)+dz];
  };
  const n=m.low?16:25;
  m.grid(n,m.low?7:12,(u,v)=>{
    const q=s===1?1-u:u;
    return [p(q,v),mix(midnight,sea,.32+.14*cos(PI*9*q+.48*v)+.42*v)];
  },weave);
  for(const v of [.038,.078,.931]){
    m.tube(curve(n,u=>p(u,v,.007)),v===.038?.015:.007,v===.078?gold:sky,5,weave);
  }
  m.tube(curve(12,v=>p(.992,v,.015)),.017,gold,6,brass);
  for(const [i,j,r] of [[.21,.467,.067],[.427,.712,.074],[.668,.291,.067],[.839,.586,.095]]){
    star(m,p(i,j,.036),r,gold,brass,.42*s);
  }
  for(let j=0;j<9;j++){
    const u=.08+.093*j,v=.25+.496*(.5+.5*sin(j*2.8+.4));
    gleam(m,p(u,v,.026),j%2?.023:.039,ivory);
  }
}

function pencil(m:Form){
  m.group([-.119,.101,-.025],[0,-.174,0],()=>{
    const axis=(x:number):V=>[x,0,0];
    m.rod(axis(-.286),axis(.284),.044,berry,.044,6,enamel);
    m.rod(axis(-.421),axis(-.28),.008,0xffd490,.044,6,oak);
    m.rod(axis(-.443),axis(-.39),.002,plum,.016,6);
    m.rod(axis(.257),axis(.322),.046,gold,.046,10,brass);
    m.rod(axis(.311),axis(.377),.042,0xf69a88,.041,10,weave);
    m.ball(axis(.371),[.018,.041,.041],0xffab98,9,weave);
    m.rod([-.273,.032,.022],[.251,.032,.022],.007,cream,.007,5,weave);
    m.rod([-.273,.004,.041],[.251,.004,.041],.005,0x872e36,.005,5,weave);
    // A stitched loop keeps the pencil on the upright board.
    m.grid(2,11,(u,v)=>[[.111+.044*u,-.045+.101*sin(PI*v),.069*cos(PI*v)],mix(midnight,sky,u)],weave);
    for(const s of [-1,1])m.ball([.133,-.041,s*.069],[.026,.011,.019],gold,7,brass);
  });
}

function sweetPaper(m:Form){
  // A single twisted end. The other edge was torn across the printed star.
  m.group([.503,.099,.028],[.028,-.43,-.08],()=>{
    const q=(u:number,v:number,dz=0):V=>{
      const corner=(1-v)*.062,twist=.061*sin(PI*u*4+v*2),ridge=.048*cos(PI*v*1.81);
      return [-.159+.333*u+.022*sin(v*PI*5)*u**5,.042*sin(PI*u)+.02*cos(PI*6*u)*v+twist*.209+ridge+dz,.136*(v-.5)*2+corner*u];
    };
    const cols=[0xf99599,0xffefdb,0xdb3855,0xf84c62,0xe53054,ivory,0xf97576];
    for(let j=0;j<7;j++){
      m.grid(3,m.low?6:11,(u,v)=>[q((j+u)/7,1-v),mix(cols[j],ivory,.19*v)],enamel);
    }
    m.group(q(.533,.48,.029),[-1.29,0,.49],()=>star(m,[0,0,0],.068,gold,brass));
    m.grid(m.low?5:9,6,(u,v)=>{
      const fold=(1-u)*.064+.017,a=(v-1)*PI*1.46+.47+u*u*2.4;
      return [[-.146-.119*(1-u),-.019+fold*sin(a),fold*cos(a)],mix(0xe63852,0xffcc99,.5+.4*cos(v*PI*5))];
    },enamel);
    m.rod([-.177,-.019,0],[-.147,-.019,0],.036,gold,.032,9,brass);
    m.rod([-.16,-.077,0],[-.16,-.022,0],.021,amber,.013,7,brass);
  });
}

export function drawer(m:Form){
  m.box([0,0,0],[1.419,.069,.448],.033,walnut,oak,.022);
  m.box([0,.029,0],[1.406,.028,.432],.013,0xf9c36b,oak,.009);
  m.block([0,-.002,.224],[1.318,.018,.009],gold,brass);
  m.group([-.185,.051,-.004],[-PI/2,-.071,0],()=>{
    m.box([0,0,0],[.854,.343,.014],.022,ivory,weave,.004);
    m.block([-.335,0,.011],[.009,.322,.005],0xe6906a);
    for(let j=-2;j<=2;j++)m.block([.032,j*.056,.01],[.606,.005,.004],0x9cc5c0);
  });
  pencil(m);
  sweetPaper(m);
  // The underside is a small enamel plaque with the dining car's bowl.
  m.group([0,-.036,0],[PI/2,0,0],()=>{
    m.box([0,0,0],[1.338,.368,.016],.106,midnight,enamel,.006,5);
    m.frame([0,0,.01],1.259,.316,.084,[[0,0,gold,brass],[-.012,0,gold,brass]],6);
    for(const s of [-1,1]){
      rivet(m,s*.572,0,.012,.021);
      for(let k=0;k<3;k++){
        m.tube(curve(9,u=>[s*(.168+(.334-.052*k)*u),.044-.05*k+.043*u*u-.015*sin(PI*u),.014]),.009,k===1?sky:gold,5,brass);
      }
      gleam(m,[s*.131,.084,.015],.035,ivory);
    }
    m.foil([0,0,.015],[[-.137,.003],[.137,.003],[.102,-.068],[.046,-.088],[.046,-.103],[-.046,-.103],[-.046,-.088],[-.102,-.068]],sky,enamel);
    m.rod([-.137,.003,.019],[.137,.003,.019],.009,cream,.009,6,brass);
    star(m,[0,-.036,.022],.047,ivory,brass);
    for(const s of [-1,1])m.tube(curve(10,u=>[s*.034+.012*sin(u*2*PI),.031+.093*u,.019]),.008,gold,5,brass);
  });
}
