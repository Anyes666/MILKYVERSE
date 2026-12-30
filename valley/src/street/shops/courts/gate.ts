import {brass,curve,enamel,gleam,glow,mix,oak,plank,stone,weave,type Form,type Pair,type V} from '../../block.ts';
import {origin,relief,rim,shadow,shingles,sides,tau} from './carving.ts';

const {sin,cos,PI,sqrt}=Math;
const plum=0x4c345e,ink=0x332146,grape=0x755292,lavender=0xc395cb;
const honey=0xffce79,rust=0xae6140,apricot=0xffb066;
export const towerX=1.355;

// Each brick follows the tower's radius. The tiny chamfer along the top edge
// catches the warm light and leaves the recessed mortar visible from the side.
function masonry(m:Form){
  const rows=m.low?6:8,n=m.low?11:14;
  m.lathe(origin,[[.578,0],[.615,.065],[.607,.16],[.563,.205],[.563,1.105],[.612,1.152],[.658,1.194],[.658,1.262],[0,1.262]],plum,26,stone);
  const colors=[0x88609b,0x765191,0x915e98,0x965fa1,0x795598,0x996ea9,0x835394];
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
    const a=(i+(j%2)*.5)*tau/n,b=a+tau/n;
    const y=.205+j*.9/rows,h=.9/rows-.007;
    const col=colors[(j*37+i*19+i*j)%colors.length];
    const point=(t:number,r:number,dy:number):V=>[r*sin(t),y+dy,r*cos(t)];
    const lo=a+.009,hi=b-.009;
    const mid=m.low?1:2;
    for(let k=0;k<mid;k++){
      const u=lo+(hi-lo)*k/mid,v=lo+(hi-lo)*(k+1)/mid;
      m.face(point(u,.581,0),point(v,.581,0),point(v,.581,h-.012),point(u,.581,h-.012),mix(col,ink,.22),stone,col);
      m.face(point(u,.581,h-.012),point(v,.581,h-.012),point(v,.57,h),point(u,.57,h),col,stone,mix(col,lavender,.48));
    }
    if(!m.low)for(const t of [lo,hi]){
      m.face(point(t,.557,0),point(t,.581,0),point(t,.581,h-.012),point(t,.557,h),plum,stone,col);
    }
  }
  m.lathe(origin,[[.606,.11],[.624,.126],[.624,.166],[.593,.191]],0xb38bb6,28,stone);
  m.lathe(origin,[[.642,1.174],[.686,1.218],[.686,1.264],[.665,1.278],[.41,1.278]],0xaa7eac,28,stone);
  m.lathe(origin,[[.679,1.214],[.692,1.229],[.692,1.242],[.679,1.252]],honey,28,brass);
  for(let i=0;i<10;i++){
    m.group(origin,[0,i*tau/10,0],()=>{
      relief(m,[0,1.124,.62],[[-.06,.012],[-.038,-.08],[0,-.127],[.038,-.08],[.06,.012]],.08,0x986d9d,stone);
      if(!m.low)gleam(m,[0,1.062,.624],.033,honey);
    });
  }
}

function pennant(m:Form){
  m.rod([-.207,.986,.616],[.207,.986,.616],.019,honey,.019,8,brass);
  for(const x of [-.146,.146])m.rod([x,.98,.555],[x,.98,.622],.032,plum,.026,7,brass);
  function point(u:number,v:number):V{
    const y=.257+.126*(1-Math.abs(2*u-1));
    return [(u-.5)*.335+.018*(1-v),y+(.978-y)*v,.624+.019*sin(u*9+v*2)+.016*(1-v)];
  }
  m.grid(m.low?6:12,5,(u,v)=>[point(u,v),mix(0x9f284e,0xe05764,v)],weave);
  for(const u of [.055,.945])m.tube(curve(6,v=>point(u,v)),.008,honey,5,brass);
  m.tube(curve(8,u=>point(u,.045)),.008,honey,5,brass);
  relief(m,[0,.68,.668],[[0,.171],[.049,.039],[.132,.048],[.071,-.005],[0,-.204],[-.052,-.013],[-.124,.04],[-.042,.039]],.012,honey,brass);
  gleam(m,[0,.684,.672],.073,plum);
}

// The watchman's profile is a cut-out in the illuminated lookout, with the
// empty hand held clear of the sword at his side.
function watchman(m:Form){
  const c=0x3e2b56;
  m.ball([.013,1.7,.411],[.323,.398,.067],0xe3786a,16,glow,0xffcf83);
  rim(m,[.013,1.7,.43],.331,.408,.023,rust,24);
  relief(m,[0,1.29,.497],[
    [-.144,0],[-.115,.134],[-.102,.272],[-.169,.332],[-.148,.385],[-.062,.416],[-.06,.459],
    [-.113,.478],[-.117,.52],[-.142,.529],[-.117,.574],[-.095,.634],[-.016,.65],
    [.063,.611],[.072,.549],[.042,.49],[.02,.433],[.112,.375],[.142,.298],[.121,.204],
    [.168,.052],[.126,.066],[.122,0]
  ],.03,c);
  relief(m,[0,1.29,.522],[[-.181,.555],[-.135,.586],[-.105,.657],[-.035,.682],[.043,.668],[.094,.624],[.117,.542],[.048,.503],[.008,.567]],.037,0x4e375f,brass);
  m.tube([[-.152,1.862,.526],[-.033,1.882,.53],[.065,1.863,.531]],.009,honey,5,brass);
  relief(m,[0,1.29,.51],[[-.092,.396],[-.145,.355],[-.183,.239],[-.261,.22],[-.279,.197],[-.192,.196],[-.15,.211],[-.095,.285]],.02,c);
  if(!m.low)for(let i=0;i<3;i++)m.rod([-.224,1.503,.513],[-.277+i*.007,1.516-i*.015,.512],.007,c,.005,5);
  m.tube([[.098,1.653,.52],[.033,1.599,.541],[-.08,1.56,.52]],.013,0xab5477);
  m.rod([.145,1.326,.526],[.201,1.681,.526],.021,ink,.013,6,brass);
  m.rod([.139,1.588,.527],[.229,1.573,.527],.009,honey,.009,6,brass);
  m.ball([.202,1.678,.528],[.019,.027,.019],honey,8,brass);
}

function turret(m:Form,side:number){
  m.group([side*towerX,0,-.744],origin,()=>{
    shadow(m,[0,.006,0],.702,.702,0x574060,24);
    masonry(m);
    m.group(origin,[0,-side*.34,0],()=>pennant(m));
    m.lathe(origin,[[.391,1.248],[.391,1.987],[.596,2.021],[0,2.021]],ink,18,stone);
    if(side>0)watchman(m);
    for(const t of [.77,1.83,PI,-1.83,-.77]){
      m.group(origin,[0,t,0],()=>{
        m.lathe([0,1.255,.519],[[.091,0],[.091,.093],[.061,.13],[.059,.612],[.104,.671],[.104,.737]],grape,8,stone);
        m.lathe([0,1.365,.519],[[.067,0],[.071,.027],[.067,.039]],honey,8,brass);
      });
    }
    m.lathe(origin,[[.41,1.91],[.677,1.956],[.712,2.011],[.645,2.066]],plum,24,stone);
    m.lathe(origin,[[.68,1.948],[.707,1.97],[.707,1.988]],honey,24,brass);
    // Overlapping eaves bow out toward the street.
    const colors=[0x432f68,0x523976,0x694589,0x53336c];
    const n=m.low?10:16;
    shingles(m,n,[[.713,2.055],[.558,2.082],[.394,2.191],[.29,2.273]],.022,colors,honey,enamel);
    shingles(m,n,[[.484,2.197],[.318,2.274],[.207,2.382]],.019,colors,0xab78a7,enamel);
    shingles(m,n,[[.293,2.349],[.158,2.441],[.062,2.615]],.016,colors,honey,enamel);
    m.lathe(origin,[[.123,2.515],[.124,2.539],[.072,2.568],[.067,2.625],[.028,2.662],[0,2.77]],honey,12,brass);
    m.ball([0,2.651,0],[.051,.061,.051],0xc35367,10,enamel,0xff9d79);
    if(!m.low)for(let i=0;i<n;i+=2){
      const a=tau*i/n;
      m.rod([.469*sin(a),2.2,.469*cos(a)],[.283*sin(a),2.34,.283*cos(a)],.008,0xbd8e8a,.006,5,brass);
    }
  });
}

const spring=.95, span=.735;
const arc=(a:number,r:number,z:number):V=>[r*cos(a),spring+r*sin(a),z];

function gateArch(m:Form){
  const count=m.low?13:19;
  // There is a full height pocket behind the stone soffit so the curved tops
  // of the doors clear the arch even when swung all the way against the wall.
  m.block([0,.05,-.786],[1.71,.1,1.46],plum,stone);
  m.block([0,1.793,-.841],[2.17,.2,1.398],grape,stone);
  for(const side of sides){
    m.block([.897*side,.876,-.862],[.149,1.75,1.43],plum,stone);
    m.block([.781*side,.516,-.187],[.095,.946,.147],plum,stone);
    for(let i=0;i<6;i++)m.box([side*.821,.106+i*.155,-.134],[.182,.15,.157],.02,i%2?0xb487b3:0x946da0,stone,.012,1);
    m.block([side*.84,.951,-.132],[.226,.08,.203],lavender,stone);
  }
  for(let i=0;i<count;i++){
    const a=i*PI/count,b=(i+1)*PI/count;
    const brick=i===(count>>1)?honey:i%2?0xb988bb:0xa47daf;
    const p=arc(a,span,-.17),q=arc(b,span,-.17);
    m.face(p,q,arc(b,span,-.254),arc(a,span,-.254),ink,stone,0x604062);
    for(const z of [-.168,-1.565]){
      m.face(arc(a,span,z),arc(a,.929,z),arc(b,.929,z),arc(b,span,z),plum,stone,grape);
      m.face(arc(a,.84,z),[.84*cos(a),1.813,z],[.84*cos(b),1.813,z],arc(b,.84,z),grape,stone);
    }
    m.face(arc(a,span+.02,-.068),arc(a+.007,.915,-.068),arc(b-.007,.915,-.068),arc(b-.007,span+.02,-.068),brick,stone,mix(brick,0xffb6b3,.4));
    m.face(p,q,arc(b,span+.02,-.068),arc(a,span+.02,-.068),plum,stone,brick);
    m.face(arc(a,.915,-.068),arc(a,.915,-.176),arc(b,.915,-.176),arc(b,.915,-.068),plum,stone,brick);
    if(!m.low)m.rod(arc((a+b)/2,.852,-.075),arc((a+b)/2,.852,-.047),.017,honey,.012,7,brass);
  }
  rim(m,[0,spring,-.056],.752,.752,.018,honey,28,brass,0,PI);
  m.box([0,1.91,-.851],[2.116,.1,1.52],.044,plum,stone,.022,2);
  m.box([0,1.951,-.847],[2.078,.035,1.54],.014,honey,brass,.008,1);
  for(const z of [-.264,-1.41])for(let i=-2;i<=2;i++){
    const x=.302*i,y=(i%2===0?.018:0);
    m.box([x,2.033+y,z],[.206,.158+y*2,.216],.024,grape,stone,.014,2);
    m.box([x,2.103+2*y,z],[.23,.043,.238],.017,0xbd91bd,stone,.008,1);
  }
  // Two small horns like the crescent on the lock.
  relief(m,[0,1.897,.008],[[-.175,.179],[-.152,.027],[-.099,-.056],[0,-.144],[.099,-.056],[.152,.027],[.175,.179],[.094,.052],[.035,.013],[0,.112],[-.035,.013],[-.094,.052]],.201,honey,brass);
  gleam(m,[0,1.857,.019],.075,0xb53956);
  m.rod([0,2.08,-.271],[0,2.325,-.271],.016,rust,.023,8,brass);
  m.ball([0,2.325,-.271],[.032,.032,.032],honey,8,brass);
  m.grid(m.low?6:12,3,(u,v)=>{
    const notch=1-Math.abs(2*v-1);
    return [[.012+u*(.495-.14*notch),2.092+.205*v+.035*sin(7*u),-.276+.048*sin(9*u)],v?0xef6459:0x9d304c];
  },weave);
  // The light at the far entrance can be seen as soon as the two leaves part.
  m.block([0,.984,-1.619],[1.692,1.898,.11],ink,stone);
  for(let i=0;i<10;i++)for(let j=0;j<6;j++){
    const x=(j-2.5)*.274+.025*(i%2);
    m.block([x,.141+i*.183,-1.683],[.264,.174,.025],(j*2+i)%3?grape:0x815896,stone);
  }
  for(const s of sides){
    m.box([s*.414,1.136,-1.706],[.462,.889,.021],.184,plum,stone,.01,3);
    for(const j of sides)m.box([s*.414+j*.088,1.124,-1.723],[.143,.641,.019],.071,apricot,glow,.008,4);
    m.block([s*.414,1.264,-1.731],[.346,.029,.016],honey,brass);
  }
  m.box([0,.902,-1.546],[1.411,1.665,.068],.514,0x995466,plank,.017,6);
  m.box([0,.934,-1.503],[1.296,1.424,.018],.434,apricot,glow,.006,7);
  for(const s of sides){
    m.grid(m.low?8:16,8,(u,v)=>{
      const edge=.19+.213*(1+cos(v*PI*2))**2;
      return [[s*(.694-.484*u*edge),.138+1.466*v,-1.419+.034*sin(15*u)],mix(0x9b3851,0xdd5b56,.424+.337*sin(u*15))];
    },weave);
    m.rod([s*.697,.877,-1.357],[s*.563,.874,-1.357],.021,honey,.019,7,brass);
    m.rod([s*.283,1.633,-1.191],[s*.283,1.342,-1.191],.009,rust,.009,5,brass);
    m.lathe([s*.283,1.318,-1.191],[[.124,-.027],[.126,0],[.053,.069],[0,.086]],0xb64754,12,enamel);
    m.ball([s*.283,1.275,-1.191],[.075,.057,.075],0xffedab,10,glow);
  }
  m.box([0,.726,-1.297],[1.156,.088,.39],.031,rust,plank);
  for(const s of sides){
    m.block([s*.438,.39,-1.294],[.081,.649,.302],0x81465a,oak);
    m.lathe([s*.293,.768,-1.263],[[.065,0],[.07,.043],[.126,.082],[.143,.155],[.128,.168],[.103,.106],[0,.082]],0x3d827e,12,enamel);
    m.ball([s*.293,.931,-1.263],[.116,.059,.116],0xffce96,10,0,0xfff0be);
  }
  m.lathe([0,.774,-1.286],[[.055,0],[.107,.023],[.101,.152],[.044,.216],[.056,.252],[0,.276]],0xb64754,12,enamel);
  rim(m,[.102,.882,-1.286],.062,.068,.018,0xb64754,12,enamel);
  for(let i=0;i<7;i++)m.block([0,.102,-.167-i*.203],[1.466,.017,.196],i%2?0xe5a47e:0xc38572,plank);
}

export function door(m:Form,side:number){
  const toCentre=-side;
  const x=(u:number)=>toCentre*u;
  const y=(u:number)=>spring+sqrt(Math.max(0,span**2-(span-u)**2))-.006;
  const top:Pair[]=Array.from({length:13},(_,i)=>{
    const u=.731*(1-cos(PI/2*i/12));
    return [x(u),y(u)];
  });
  relief(m,origin,[[0,.107],[x(.731),.107],...top.reverse()],.07,ink,oak);
  for(let i=0;i<5;i++){
    const a=.008+i*.144,b=a+.139,mid=(a+b)/2;
    relief(m,[0,0,.024],[[x(a),.122],[x(b),.122],[x(b),y(b)-.022],[x(mid),y(mid)-.022],[x(a),y(a)-.022]],.027,i%2?0x694267:0x794365,oak);
  }
  m.block([x(.704),.868,.034],[.045,1.49,.035],rust,oak);
  for(const h of [.274,.85]){
    relief(m,[0,h,.061],[[0,-.055],[x(.402),-.023],[x(.49),0],[x(.402),.023],[0,.055]],.045,0xba805d,brass);
    m.rod([0,h-.091,.035],[0,h+.091,.035],.042,honey,.042,10,brass);
    for(let i=1;i<=3;i++)m.ball([x(i*.115),h,.061],[.02,.02,.012],honey,7,brass);
  }
  const angle=side===1?-PI/2:PI/2;
  rim(m,[side*-.735,1.178,.044],.314,.314,.019,honey,20,brass,angle+.019,angle+PI-.019);
  for(let i=0;i<5;i++){
    const a=(i+.5)*PI/5;
    gleam(m,[x(.735-.247*sin(a)),1.178+.247*cos(a),.052],.033);
  }
  relief(m,[x(.735),1.178,.058],[[x(-.011),.202],[x(-.173),-.024],[x(-.011),-.194]],.042,0xffbd73,brass);
  relief(m,[x(.735),1.178,.063],[[x(-.014),.122],[x(-.113),-.019],[x(-.014),-.126]],.008,0xda4454,enamel);
  m.foil([x(.735),1.178,.066],[[x(-.003),.072],[x(-.042),.047],[x(-.045),.019],[x(-.023),-.009],[x(-.058),-.082],[x(-.003),-.082]],ink);
}

export function fortress(m:Form){
  for(const side of sides)turret(m,side);
  gateArch(m);
  for(const side of sides){
    // Chain and frame for two hand-painted lamps along the arch.
    const x=side*.846;
    m.rod([x,1.662,-.372],[x,1.662,.197],.021,rust,.026,8,brass);
    m.rod([x,1.662,.16],[x,1.485,.16],.014,ink,.014,6,brass);
    m.lathe([x,1.286,.16],[[.045,-.192],[.082,-.167],[.125,-.103],[.134,0],[.12,.109],[.089,.161],[.041,.187]],0xd95a4e,14,enamel);
    for(let j=0;j<8;j++){
      const a=(j+.5)*PI/4;
      m.tube(curve(7,u=>{
        const r=.089+.055*sin(u*PI);
        return [x+r*sin(a),1.126+.32*u,.16+r*cos(a)];
      }),.006,0xffac60,5,brass);
    }
    for(const t of sides){
      m.lathe([x,1.286+.176*t,.16],[[.061,-.027],[.101,-.016],[.096,.019],[.069,.029],[0,.029]],honey,10,brass);
    }
    m.rod([x,1.112,.16],[x,.957,.16],.016,0xab2843,.037,7,weave);
    m.ball([x,1.066,.16],[.031,.036,.031],honey,7,brass);
  }
  for(const x of [-1.61,-1.1])m.rod([x,1.911,-.425],[x,1.969,.122],.036,plum,.046,8,oak);
  m.box([-towerX,1.949,.078],[.637,.09,.092],.02,0x875569,plank);
  m.rod([-towerX,1.935,.075],[-towerX,1.833,.075],.031,honey,.031,8,brass);
}
