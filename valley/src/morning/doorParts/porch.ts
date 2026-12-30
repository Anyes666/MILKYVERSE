import {add,Joinery,seeded,surface as S,tau,effect as E,type Point} from './joinery.ts';

const dark=0x49343a,wood=0x8d5035,rust=0xb8653b,cedar=0xd08653,gold=0xe9b165;
const paint=0x377696,cream=0xffebbc;
const iron=0x313e48,teal=0x447679;
function lamp(b:Joinery,fx:Joinery){
  const o:Point=[-1.58,1.89,.39],p=(x:number,y:number,z:number)=>add(o,[x,y,z]);
  b.box(p(0,.334,-.386),.157,.211,.089,wood,S.oak,.017);
  b.tube([p(0,.273,-.344),p(0,.411,-.245),p(0,.454,-.081),p(0,.418,.014),p(0,.331,0)],.018,iron,S.copper,9);
  b.tube([p(0,.392,-.338),p(0,.456,-.225),p(0,.458,-.102)],.011,gold,S.copper);
  b.hoop(p(0,.293,0),.038,.057,.009,gold,S.copper,15);
  b.turn(o,[[.046,-.265],[.063,-.233],[.103,-.221],[.119,-.193],[.124,-.175],[.098,-.157]],iron,S.china,20);
  b.turn(o,[[.111,-.177,0xff9a45],[.155,-.136,0xffba51],[.178,-.067,0xffdc76],[.176,.061,0xffec9c],
    [.158,.131,0xffd76d],[.113,.176,0xffb145]],gold,S.glow,26);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    const ribs=[[-.175,.112],[-.132,.161],[-.062,.18],[.059,.18],[.132,.16],[.173,.11]];
    b.tube(ribs.map(([y,r]):Point=>p(Math.cos(a)*r,y,Math.sin(a)*r)),.0048,0xa6532d,S.copper,4);
  }
  b.turn(o,[[.108,.155],[.172,.179],[.175,.19],[.122,.202],[.08,.237],[.041,.252],[.03,.27],[0,.27]],teal,S.copper,24);
  for(const [y,r,w,c] of [[-.221,.091,.009,gold],[-.177,.115,.008,gold],[-.129,.162,.004,0xe78937],
    [0,.18,.0029,0xe99941],[.131,.159,.004,0xe88831],[.173,.154,.007,gold],[.236,.084,.006,gold]])
    b.hoop(p(0,y,0),r,r,w,c,S.copper,21,false);
  b.pearl(p(0,-.273,0),.029,.031,.029,gold,S.copper);
  b.turn(p(0,-.32,0),[[.033,-.095],[.023,-.033],[.016,.014],[0,.025]],0xdb4a29,S.china,12);
  b.hoop(p(0,-.323,0),.018,.019,.006,gold,S.copper,11,false);
  fx.mist(p(0,0,.191),.552,.599,0xffb341,E.halo,.29);
  fx.mist(p(0,0,.193),.253,.294,0xffef8e,E.halo,.25);
}
export const chimeAt:Point=[1.642,2.496,.484];
export function windBell(b:Joinery){
  const q=(x:number,y:number,z:number)=>add(chimeAt,[x,y,z]);
  b.tube([q(0,0,0),q(0,-.597,0)],.0047,0xa1472d,0,5);
  b.turn(q(0,-.267,0),[[.124,-.044],[.111,-.02],[.10,.064],[.077,.116],[.042,.142],[0,.15]],0x65ada7,S.china,24);
  b.hoop(q(0,-.306,0),.121,.121,.009,gold,S.copper,24,false);
  b.hoop(q(0,-.226,0),.104,.105,.005,cream,S.china,20,false);
  b.pearl(q(0,-.122,0),.017,.022,.017,gold,S.copper,8);
  b.pearl(q(0,-.343,0),.023,.028,.023,gold,S.copper,8);
  b.box(q(0,-.57,0),.086,.298,.009,0xf9d996,0,.002,.053);
  b.box(q(-.007,-.436,.008),.081,.021,.004,0xdb512c,0,0,.053);
  b.box(q(.007,-.694,.008),.081,.013,.004,0xdb512c,0,0,.053);
  b.pearl(q(0,-.555,.011),.019,.036,.008,0xde4b2f,S.china,10);
  b.tri(q(0,-.581,.012),q(-.024,-.617,.012),q(.029,-.611,.012),0xcd432b);
  b.pearl(q(.004,-.547,.019),.004,.005,.003,0x33313a,0,6);
}
function casement(b:Joinery,x:number){
  const y=1.586;
  b.box([x,y,.007],1.51,1.529,.121,dark,S.oak,.014);
  b.print([x,y,.073],1.401,1.377,x>0?[446,1324,564,696]:[18,1301,610,733]);
  for(const s of [-1,1]){
    b.box([x+s*.733,y,.081],.103,1.538,.127,wood,S.oak,.014);
    b.box([x,y+s*.723,.092],1.502,.091,.145,wood,S.lintel,.011);
    b.box([x+s*.704,y,.131],.036,1.411,.037,cedar,S.oak,.005);
    b.box([x+s*.229,y,.095],.042,1.391,.041,paint,S.oak,.004);
    b.box([x,y+s*.256,.097],1.361,.037,.047,paint,S.lintel,.005);
    // Open storm shutters and a diagonal rail.
    b.box([x+s*.984,y,.048],.391,1.421,.124,teal,S.oak,.011);
    for(let j=0;j<9;j++)b.box([x+s*.984,y-.58+j*.142,.119],.359,.115,.047,paint,S.lintel,.008);
    b.box([x+s*1.173,y,.118],.063,1.443,.091,wood,S.oak,.009);
  }
  b.box([x,.862,.151],1.826,.086,.364,cedar,S.lintel,.012);
  b.box([x,.733,.185],1.358,.195,.29,wood,S.lintel,.016);
  b.box([x,.798,.339],1.424,.064,.064,cedar,S.lintel,.009);
  b.box([x,.661,.326],1.417,.041,.052,0x57332b,S.lintel,.007);
  for(const s of [-1,1])b.box([x+s*.449,.706,.344],.05,.206,.051,iron,S.copper,.008);
  // The hem hangs in shallow scallops below its stitched band.
  for(let i=0;i<11;i++){
    const l=x-.674+i*.1226,r=l+.1226,c=i%2?0xe8a25f:0xffefbc;
    b.face([l,1.994,.121],[r,1.994,.121],[r,2.285,.118],[l,2.285,.118],c);
    b.tri([l,1.997,.121],[r,1.997,.121],[(l+r)/2,1.957,.132],c);
  }
  b.box([x,2.035,.127],1.35,.013,.01,0xbb5a41);
}
function facade(b:Joinery,outdoors:boolean){
  for(const s of [-1,1]){
    b.box([s*3.414,1.547,-.123],4.796,3.416,.246,0xffe1a9,S.chalk);
    b.box([s*3.442,.246,.017],4.814,.531,.095,0x774437,S.lintel);
    b.box([s*3.445,.53,.089],4.813,.076,.165,wood,S.lintel,.011);
    b.box([s*3.445,.565,.129],4.814,.026,.087,cedar,S.lintel,.004);
    for(let j=0;j<18;j++){
      const x=s*(1.27+j*.252);
      b.box([x,.224,.061],.245,.446,.085,j%2?0xac633c:0xb66e42,S.oak,.008);
      b.box([x,.098,.104],.241,.18,.11,j%3?0x866d5f:0x977d66,S.slate,.014);
    }
    for(const x of [1.984,3.841,4.957])b.box([s*x,1.513,.039],.124,3.028,.19,wood,S.oak,.014);
    for(let j=0;j<3;j++){
      b.box([s*(1.814-j*.187),.653,.004],.171,.077,.017,0xd27950,S.slate,.006);
      if(j!==2)b.box([s*(1.741-j*.187),.742,.004],.164,.072,.016,0xb86746,S.slate,.004);
    }
    casement(b,s*2.892);
    b.box([s*3.48,2.431,.087],4.869,.14,.283,wood,S.lintel,.014);
    b.box([s*3.556,2.572,.354],4.763,.208,.823,dark,S.lintel,.019);
    for(let j=0;j<10;j++){
      const x=s*(1.387+j*.487);
      b.box([x,2.431,.271],.123,.113,.692,wood,S.oak,.013);
      b.box([x,2.46,.604],.169,.11,.127,rust,S.lintel,.017);
    }
    for(let j=0;j<20;j++){
      const x=s*(1.27+j*.231);
      b.hoop([x,2.458,.711],.119,.068,.019,0x557478,S.china,10,true,0,Math.PI,5);
    }
    b.box([s*3.497,2.432,.672],4.648,.056,.127,0x2e4c55,S.china,.007);
  }
  if(outdoors){
    b.box([0,2.854,-.153],2.25,.8,.361,0xebbd86,S.chalk);
    // A continuous eave caps the wall in the wide, outdoor opening shot.
    b.box([0,2.565,.293],2.69,.208,.83,dark,S.lintel,.02);
    b.box([0,2.45,.677],2.36,.051,.127,teal,S.china,.01);
    b.box([0,2.443,.71],2.09,.082,.045,rust,S.lintel,.01);
    b.box([0,3.204,-.11],11.84,.152,.51,dark,S.lintel,.012);
    b.face([-6,2.61,.81],[6,2.61,.81],[6,3.4,-.38],[-6,3.4,-.38],0x356376,S.china,0x84bdaf);
    for(let i=-25;i<=25;i++){
      const x=i*.235;
      b.tube([[x,2.6,.825],[x,3.401,-.38]],.034,i%3?teal:0x4a8580,S.china,6);
      b.pearl([x,2.607,.824],.042,.042,.037,0xe0af6f,S.copper,6);
    }
    b.box([0,3.399,-.378],12.14,.15,.22,0x3a6d76,S.china,.028);
    for(const s of [-1,1])b.box([s*5.76,1.54,-1.75],.17,3.4,3.23,cream,S.chalk);
  }else b.box([0,3.161,-.153],2.25,1.479,.361,0xebbd86,S.chalk);
}
function heightMarks(b:Joinery){
  const x=1.079;
  for(let i=0;i<17;i++){
    const w=i%4===0?.082:.028;
    b.box([x-.042+w/2,.8+i*.053,.18],w,.003,.006,0xeec88b,0,0,.032*Math.sin(i));
  }
  for(let j=0;j<4;j++){
    const y=.84+j*.214+.029*Math.sin(j*2.3);
    const c=[0x92dace,0xffd878,0xf6986b,0xffe8bb][j];
    b.box([x+.015,y,.183],.113,.006,.005,c,0,0,.028);
    b.pearl([x+.035,y+.048,.184],.021,.025,.005,c,0,8);
    b.pearl([x+.033,y+.017,.184],.016,.008,.006,c,0,7);
  }
}
function jamb(b:Joinery){
  for(const s of [-1,1]){
    b.box([s*1.103,1.227,-.024],.225,2.526,.359,wood,S.oak,.015);
    b.box([s*1.087,1.226,.146],.167,2.466,.063,rust,S.oak,.01);
    b.box([s*1.009,1.211,.16],.034,2.441,.061,cedar,S.oak,.006);
    b.box([s*1.198,1.217,.127],.048,2.468,.109,dark,S.oak,.009);
    b.box([s*1.092,.174,.058],.241,.343,.329,0x7a645b,S.slate,.022);
    b.box([s*1.092,.352,.063],.256,.057,.346,gold,S.copper,.009);
    b.box([s*1.105,2.351,.078],.277,.132,.332,0x813e2a,S.lintel,.019);
    b.box([s*1.097,2.296,.1],.258,.041,.343,cedar,S.lintel,.007);
    for(const y of [.411,1.89,2.21])b.pearl([s*1.108,y,.179],.018,.018,.011,gold,S.copper,8);
  }
  b.box([0,2.513,0],2.674,.186,.49,wood,S.lintel,.017);
  b.box([0,2.444,.219],2.591,.026,.089,cedar,S.lintel,.008);
  b.box([0,2.596,.124],2.82,.076,.408,0x2f5966,S.lintel,.013);
  b.box([0,2.638,.151],2.873,.048,.459,0x699396,S.china,.009);
  b.box([0,.012,-.053],1.984,.032,.38,0xb16642,S.lintel,.007);
  b.box([0,.024,.111],1.984,.009,.037,gold,S.copper,.002);
  heightMarks(b);
}
function shoe(b:Joinery,o:Point,a:number,c:number){
  const p=(u:number,v:number):Point=>add(o,[u*Math.cos(a)+v*Math.sin(a),0,v*Math.cos(a)-u*Math.sin(a)]);
  function sole(center:number,rx:number,rz:number){
    for(let i=0;i<12;i++){
      const u=tau*i/12,v=tau*(i+1)/12;
      b.tri(p(0,center),p(Math.sin(u)*rx,center+Math.cos(u)*rz),p(Math.sin(v)*rx,center+Math.cos(v)*rz),c,S.foot);
    }
  }
  sole(.041,.049,.071);sole(-.077,.039,.035);
}
function paving(b:Joinery){
  const rng=seeded(523);
  b.box([0,-.137,2.348],13.72,.17,5.218,0x625959);
  for(let j=0;j<7;j++)for(let i=-6;i<=6;i++){
    const x=(i+(j%2)*.5)*.86,z=.302+j*.639;
    const c=[0xb69476,0x9e826e,0xcaa885,0xbca28d,0xaf998b,0xb99e7e][Math.floor(rng()*6)];
    b.box([x,-.044,z],.854,.087,.632,c,S.stone,b.low?0:.017);
  }
  for(let i=0;i<6;i++){
    const x=.20+.13*(i%2),z=.263+i*.289;
    shoe(b,[x,.002,z],.076,0x718489);
    shoe(b,[-x-.241,.002,z+.08],Math.PI-.17,0xb08963);
  }
}
function fish(b:Joinery,x:number,y:number,z:number,s:number,col:number){
  const p=(u:number,v:number,d=0)=>add([x,y,z],[s*u,Math.abs(s)*v,Math.abs(s)*d]);
  const k=S.fish,r=Math.abs(s);
  b.pearl([x,y,z],.121*r,.054*r,.031*r,col,k,10);
  b.tri(p(-.095,0),p(-.223,.084),p(-.191,-.01),col,k,0x98d6d7);
  b.tri(p(-.088,0),p(-.225,-.082),p(-.188,.011),col,k,0x76bfc9);
  b.tri(p(-.064,.033),p(-.034,.071),p(.053,.045),col,k,0x89d5dc);
  b.tri(p(.012,.016,.032),p(-.039,-.071,.041),p(.051,-.008,.032),0xe9c977,k,cream);
  b.pearl(p(.076,.013,.025),.007*r,.007*r,.003*r,0x173b47,k,6);
}
function water(b:Joinery,outdoors:boolean){
  // The rippling pool stops at the bank. The valley supplies the horizon.
  if(outdoors){
    const center:Point=[0,-.092,.25],n=40;
    const rim=(a:number,r:number,h:number):Point=>[Math.cos(a)*(5.45+r),h,.25+Math.sin(a)*(2.51+r)];
    for(let i=0;i<n;i++){
      const a=tau*i/n,t=tau*(i+1)/n;
      const stone=[0x75848c,0x5b707a,0x8c9596,0x6e8891][i%4];
      b.tri(center,rim(t,.03,-.092),rim(a,.03,-.092),0x126277,S.water);
      b.face(rim(a,0,-.14),rim(t,0,-.14),rim(t,0,.064),rim(a,0,.064),stone,S.slate);
      b.face(rim(a,0,.064),rim(t,0,.064),rim(t,.23,.064),rim(a,.23,.064),stone,S.slate,0xa6bf9d);
      b.face(rim(t,.23,-1.1),rim(a,.23,-1.1),rim(a,.23,.064),rim(t,.23,.064),stone,S.slate);
      b.tube([rim(a,.003,.064),rim(a,.23,.064)],.009,0x455962,S.slate,5);
    }
  }else b.box([0,-.136,1.6],20,.088,16,0x126277,S.water);
  if(!outdoors)b.box([0,3.663,-3.637],24,8.417,.059,0x072849,S.sky);
  // The lantern is still attached even though the wall has disappeared.
  b.box([-1.389,2.263,.023],.591,.106,.127,wood,S.lintel,.011);
  b.box([-1.358,2.138,.021],.414,.063,.068,wood,S.lintel,.012,.81);
  for(const [x,y,z,size] of [[2.298,1.966,-.714,-1.24],[2.639,2.22,-.826,-.64],[2.732,1.843,-.706,-.56]])
    fish(b,x,y,z,size,0xffac62);
  for(let i=0;i<19;i++){
    const side=i%2===0?-1:1,a=i*2.39;
    fish(b,side*(3.18+.65*Math.sin(a)+.098*i),1.8+.41*Math.cos(a)+.051*i,-2.38+.38*Math.sin(a),-side*(.34+i%4*.16),0x299597);
  }
  b.box([0,1.133,-.318],2.184,2.656,.047,0xffbd63,S.glow);
  b.box([0,-.013,-.044],2.552,.062,.453,0x5b4a41,S.oak,.012);
  for(let i=0;i<4;i++){
    const z=.34+i*.383;
    for(const s of [-1,1]){
      b.pearl([s*.57,-.087,z],.029,.012,.038,0xf9d37d,S.glow,9);
      b.hoop([s*.57,-.087,z],.074,.069,.0032,0x8addd7,S.glow,15,false);
    }
    shoe(b,[i%2?-.11:.11,-.089,z],Math.PI-.12,0x84bcb5);
  }
}
export const stepAt=(i:number):Point=>[0,.002,.34+i*.383];
export function board(b:Joinery,i:number){
  const o=stepAt(i);
  b.box(o,1.29,.072,.323,[0x9e6845,0xb0774f,0x996745,0xb17b5b][i],S.lintel,.016);
  b.box(add(o,[0,.029,-.137]),1.059,.018,.019,0xdca261,S.lintel,.004);
  b.box(add(o,[0,.022,.147]),1.055,.025,.019,0x643c32,S.lintel,.003);
  for(const s of [-1,1]){
    b.box(add(o,[s*.569,.034,0]),.088,.012,.311,0xb87e49,S.copper,.004);
    for(const z of [-.109,.109])b.pearl(add(o,[s*.569,.043,z]),.018,.012,.019,gold,S.copper,7);
  }
  shoe(b,add(o,[i%2?-.11:.11,.038,0]),Math.PI-.12,0xcdad7c);
}
export function entry(b:Joinery,fx:Joinery,early:boolean,outdoors=false){
  if(early)water(b,outdoors);
  else{paving(b);facade(b,outdoors);}
  jamb(b);lamp(b,fx);
  if(!early)b.tube([[1.642,2.503,.111],chimeAt],.013,iron,S.copper);
  const rng=seeded(71),m=b.low?58:105;
  for(let j=0;j<m;j++){
    const x=9*(rng()-.5),z=rng()*1.37+.287;
    if(Math.abs(x)<.83&&rng()<.73)continue;
    const r=.005+.011*rng();
    fx.mist([x,rng()*2.84,z],r,r,early?0xc7faff:0xffedbc,E.pollen,.73,rng());
    if(early&&j%2===0){
      const size=.014+rng()**2*.065;
      fx.mist([x,-.255,z],size,size,0xbffbff,E.bubble,.71,rng());
    }
  }
}
