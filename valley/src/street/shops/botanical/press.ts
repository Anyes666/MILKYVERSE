import {brass,curve,enamel,glass,gleam,glow,oak,plank,weave,type Form,type Pair,type V} from '../../block.ts';
import {blade,bloom,disk,honey,ink,ivory,line,relief,wheel} from './craft.ts';
import {bronze,jade,pine,rose,walnut} from './conservatory.ts';

const {PI,sin,cos}=Math;
const vellum=0xffedbc,edge=0xb97442,carbon=0x36293d,petal=0x4779e4;
export const binding:V=[-.826,.846,.435],board:V=[1.09,.844,.511];
export const bookTilt=-1.244,boardTilt=-.786;
const page=.781;

function hand(m:Form,x:number,y:number,z:number){
  m.group([x,y,z],[0,0,-.21],()=>{
    m.ball([0,-.045,0],[.116,.102,.005],carbon,16);
    m.ball([-.014,-.124,0],[.078,.047,.005],carbon,12);
    for(const [a,b,r,h,t] of [[-.136,.014,.032,.077,.83],[-.084,.09,.028,.083,.285],
      [-.023,.109,.027,.101,.116],[.043,.102,.027,.09,-.131],[.1,.072,.022,.062,-.278]]){
      m.group([a,b,0],[0,0,t],()=>m.ball([0,0,0],[r,h,.004],carbon,10));
    }
    for(let i=0;i<19;i++){
      const a=i*2.41,r=.146+.039*sin(7*i),w=.005+.004*cos(i*1.377);
      m.ball([r*cos(a),r*sin(a),.001],[w,w*.92,.002],i%5?walnut:carbon,5);
    }
    for(let i=0;i<5;i++){
      const x=.093*cos(i*4),y=.041*sin(i*4)-.038;
      m.tri([x,y,.006],[x+.031,y+.014,.006],[x+.003,y+.01,.006],0xab9383);
    }
  });
}

// These thin dry specimens sit flat on the page. Their light veins and
// the two paper bands survive the turn from the book to the window.
function specimen(m:Form,[x,y,z]:V,s:number){
  const p=(a:number,b:number,d=0):V=>[x+s*a,y+s*b,z+d];
  m.tube([p(-.078,-.22),p(-.012,-.094),p(.021,.04),p(-.006,.163)],.008*s,pine,5);
  for(const [a,b,d,e] of [[-.032,-.117,-.101,.136],[-.013,-.069,.153,.087],[.015,.028,-.084,.058]]){
    blade(m,p(a,b),[s*d,s*e,.002],s*.032,0x519654,0);
  }
  for(const [a,b,r] of [[-.006,.158,.079],[-.107,.083,.064],[.096,.079,.07]]){
    m.rod(p(.014,.033),p(a,b),.005*s,pine,.003*s,5);
    bloom(m,p(a,b,.008),s*r,petal,5,a*3);
  }
  m.group(p(-.05,-.151,.006),[0,0,-.42],()=>m.block([0,0,0],[.114*s,.041*s,.004],0xf0b876,weave));
}

export function exhibit(m:Form,pressed:boolean){
  for(const s of [-1,1])m.box([s*.209,-.042,.019],[.056,.117,.036],.011,bronze,oak,.006,1);
  m.box([0,-.39,0],[.697,.73,.014],.026,pressed?0xffebb7:0xc2dcce,weave,.004,3);
  m.frame([0,-.39,.009],.634,.668,.042,[[0,0,bronze],[.008,0,bronze]],3);
  if(pressed){
    specimen(m,[-.045,-.39,.017],1.15);
    for(const y of [-.595,-.626,-.657])m.block([.167,y,.016],[.152,.007,.004],bronze);
    m.foil([.21,-.044,.019],[[-.057,0],[.057,0],[.057,-.198],[0,-.144],[-.057,-.198]],rose,weave);
    gleam(m,[.21,-.139,.026],.032,ivory);
  }else{
    hand(m,.022,-.39,.018);
    for(const [x,y,r] of [[-.191,-.219,.081],[.192,-.538,.064],[-.175,-.629,.046]]){
      wheel(m,[x,y,.02],r,.008,0x4d747e,enamel,14);
      m.tube(curve(6,t=>[x+.78*r*cos(1.76+t),y+.78*r*sin(1.76+t),.028]),.007,ivory,5,glow);
    }
  }
}

export function desk(m:Form){
  for(const x of [-1.485,-.268,.299,1.462])for(const z of [.225,.841]){
    m.ball([x,.013,z],[.126,.013,.127],ink,9);
    m.lathe([x,.011,z],[[.081,0],[.091,.032],[.091,.058],[.056,.1],[.043,.235],[.075,.276],
      [.077,.316],[.056,.353],[.094,.452]],walnut,10,oak);
    for(const y of [.08,.306])m.rod([x,y,z],[x,y+.023,z],.081,honey,.081,8,brass,false);
  }
  m.box([0,.437,.498],[3.233,.154,.808],.044,walnut,plank,.014,2);
  m.box([0,.514,.501],[3.443,.077,.946],.023,bronze,plank,.011,2);
  m.box([0,.562,.501],[3.571,.055,1.016],.021,0xa85840,plank,.011,2);
  m.block([0,.546,1.013],[3.48,.014,.012],honey,brass);
  for(const x of [-1.021,-.503,.503,1.021]){
    m.box([x,.437,.903],[.477,.128,.053],.028,0x973f3e,plank,.009,2);
    m.frame([x,.437,.936],.429,.097,.023,[[0,0,bronze],[.008,0,honey,brass]],2);
    m.ball([x,.437,.952],[.042,.026,.031],bronze,8,brass,honey);
  }
  bloom(m,[0,.427,.922],.089,rose,8);
  // Loose petals outside the press, still waiting to be pasted in.
  for(const [x,z,a,c] of [[.063,.715,.76,rose],[.116,.761,-.61,0xffb364],
    [.351,.858,2.68,rose],[.298,.837,-.77,0xff976e],[-.211,.837,.52,petal]]){
    m.group([x,.591,z],[-PI/2,a,0],()=>{
      m.grid(3,4,(u,t)=>{
        const v=u*2-1;
        return [[v*(.002+.028*sin(PI*t)),.085*t,.016*t+.012*v*v],t>.5?c:0xfcd1a1];
      });
    });
  }
  m.group([binding[0],.697,binding[2]-.04],[bookTilt,0,0],()=>{
    m.box([0,0,0],[1.595,.722,.04],.062,walnut,plank,.007,3);
    m.box([0,0,.024],[1.527,.69,.018],.049,0x894c50,weave,.004,3);
    m.frame([0,0,.034],1.444,.617,.057,[[0,0,honey],[.012,0,honey]],4);
    for(const x of [-.41,.41]){
      wheel(m,[x,0,.035],.169,.009,bronze,brass,18);
      gleam(m,[x,0,.037],.114,honey);
    }
  });
  for(const x of [-1.399,-.246])m.rod([x,.568,.187],[x,.759,.139],.043,bronze,.038,7,brass);
  m.group(board,[boardTilt,0,0],()=>{
    m.box([0,0,0],[1.235,.703,.076],.089,walnut,plank,.016,4);
    m.box([0,0,.049],[1.154,.664,.03],.073,pine,weave,.009,3);
    m.frame([0,0,.066],1.077,.593,.048,[[0,0,honey,brass],[.01,0,honey,brass]],2);
    for(const s of [-1,1]){
      m.box([s*.498,0,.073],[.034,.493,.029],.016,bronze,brass,.005,2);
      for(const y of [-.266,.266])disk(m,[s*.512,y,.075],.019,.01,honey,brass,7);
    }
    for(let i=0;i<4;i++)m.block([0,-.159+.091*i,.067],[.616,.005,.003],jade);
    for(const i of [-.173,0,.173])gleam(m,[i,.206,.071],.028,honey);
    // The angled saddles carry the pencil clear of the felt.
    for(const [x,y,z] of [[.399,-.057,.107],[.504,.189,.14]]){
      m.rod([x,y,.062],[x,y,z],.037,bronze,.023,8,brass);
      m.rod([x-.047,y+.019,z],[x+.047,y-.019,z],.014,honey,.014,7,brass);
    }
  });
  for(const x of [.626,1.539]){
    m.rod([x,.567,.148],[x,.998,.292],.031,bronze,.029,8,brass);
  }
}

export function folio(m:Form,turn:boolean){
  const s=turn?1:-1,x=s*page*.5;
  m.box([x,0,-.111],[page,.79,.057],.044,pine,oak,.011,4);
  m.box([x,0,-.064],[page-.032,.738,.071],.022,vellum,weave,.009,2);
  for(const z of [-.083,-.062,-.045]){
    m.block([x,-.37,z],[page-.082,.005,.006],edge);
    m.block([s*(page-.016),0,z],[.007,.676,.005],edge);
  }
  m.frame([x,0,-.027],page-.106,.674,.029,[[0,0,bronze],[.007,0,bronze]],2);
  if(turn){
    specimen(m,[x-.055,.003,-.021],1.012);
    for(const y of [.213,.187,.161])m.block([x+.184,y,-.021],[.152,.007,.004],bronze);
    disk(m,[x+.221,-.205,-.02],.069,.009,rose,weave,12);
    gleam(m,[x+.222,-.205,-.011],.044,honey);
    // The reverse is bound in green leather and gilded all the way around.
    m.group([x,0,-.142],[0,PI,0],()=>{
      m.frame([0,0,0],.674,.699,.064,[[0,0,honey,brass],[.018,0,honey,brass]],4);
      disk(m,[0,0,.004],.228,.013,0x236b69,weave,27);
      wheel(m,[0,0,.017],.226,.011,honey,brass,24);
      bloom(m,[0,0,.021],.188,0x6ea9ff,5,.37);
      for(const i of [-1,1])for(const j of [-1,1])gleam(m,[i*.256,j*.259,.012],.048,honey);
    });
  }else{
    for(let i=0;i<6;i++){
      const y=.217-.084*i;
      m.block([x,y,-.021],[.519,.005,.004],0xd79872);
      m.block([x-.119,y+.024,-.019],[.24+.091*sin(i*4),.009,.004],0xa47556);
    }
    bloom(m,[x+.154,.007,-.018],.137,rose,7,.54);
    m.rod([0,-.398,-.041],[0,.398,-.041],.059,walnut,.059,10,oak);
    for(let i=-2;i<=2;i++){
      const y=i*.155;
      m.rod([0,y-.019,-.041],[0,y+.019,-.041],.065,honey,.065,9,brass);
    }
  }
}

export function bookmark(m:Form){
  relief(m,[0,0,.009],[[-.058,0],[.058,0],[.058,-.302],[0,-.258],[-.058,-.302]],.016,rose,walnut,weave);
  for(const s of [-1,1])m.block([s*.046,-.133,.012],[.007,.264,.005],honey);
  bloom(m,[0,-.159,.018],.051,0x659df2,5);
}

// The glyphs are strands of cast type, read from +Z. A stamped timepiece
// and a row of perforations identify the receipt even after it is flipped.
const sorts:Pair[][][]=[
  [[[4,9],[1,8],[0,8]],[[0,6],[10,6]],[[3,8],[3,.5],[2,0],[1,.5]],
    [[0,2],[5,4]],[[5.6,10],[6,6],[7,3],[8.4,1],[9.6,.3],[10,2.2]],[[9.3,5],[7.6,3],[4.8,.7]],[[7.3,9.4],[9,7.9]]],
  [[[.6,9.2],[9.4,9.2]],[[5,9.2],[5,0]],[[1,7.6],[2.75,5.25]],[[9,7.7],[7.25,5.15]],[[0,4],[10,4]]],
  [[[4.5,10],[5.5,9]],[[.9,8.6],[.6,6.8]],[[.9,8.3],[9.6,8.3],[9.1,6.9]],[[0,5.5],[10,5.5]],
    [[4.65,7.6],[2.25,3.23],[5.8,2.3],[9.5,.2]],[[7.95,5.6],[6.39,2.98],[4.07,1.34],[.6,.23]]],
];
export function typeSlug(m:Form,i:number){
  m.box([0,0,0],[.119,.132,.035],.013,0x44364a,enamel,.006,2);
  m.box([0,0,.017],[.112,.125,.014],.011,0x776778,glass,.004,2);
  m.box([0,0,.023],[.105,.118,.008],.008,0x3e344d,enamel,.002,2);
  for(const stroke of sorts[i]){
    const path:Pair[]=stroke.map(([x,y])=>[(x-5)*.0085,(y-5)*.0091]);
    line(m,[0,0,.031],path,.0053,ivory);
  }
}

export function ticket(m:Form){
  const loop:Pair[]=[[-.35,-.176],[-.325,-.204],[.218,-.204],[.35,-.072],[.35,.027],[.334,.044],
    [.35,.061],[.35,.172],[.321,.204],[-.325,.204],[-.35,.176],[-.35,.051],[-.332,.027],[-.35,.009]];
  relief(m,[0,0,0],loop,.012,vellum,0xeac99b,weave);
  m.block([-.257,0,.002],[.124,.393,.006],0xf28366,weave);
  for(let j=0;j<10;j++)m.block([-.184,-.182+j*.041,.005],[.009,.022,.006],bronze);
  disk(m,[-.254,.063,.009],.057,.009,ivory,weave,16);
  line(m,[-.254,.063,.016],[[0,.042],[0,0],[.03,-.019]],.008,walnut);
  for(const y of [-.071,-.103,-.135])m.block([-.257,y,.011],[.076,.009,.003],ivory);
  m.block([.069,.157,.006],[.428,.014,.006],rose);
  m.block([.012,.118,.007],[.319,.008,.005],bronze);
  m.block([.03,-.135,.007],[.346,.006,.005],bronze);
  gleam(m,[.294,.12,.011],.031,bronze);
  // Three little recesses in the paper under the lead type.
  for(let i=0;i<3;i++)m.box([-.082+.133*i,-.016,.007],[.124,.14,.007],.016,0xb89075,weave,.003,2);
  m.group([0,0,-.016],[0,PI,0],()=>{
    for(const y of [-.161,-.096,-.031,.034,.099,.164])m.block([.009,y,0],[.555,.005,.004],0xce9378);
    for(const [x,y,r] of [[.028,.002,.144],[.204,-.077,.068],[.233,.051,.028],[-.178,.075,.049]]){
      wheel(m,[x,y,.007],r,.008,0x5c9aad,glass,20);
      m.tube(curve(6,t=>[x+.82*r*cos(1.7+t),y+.82*r*sin(1.7+t),.012]),.006,ivory,6,glow);
    }
  });
}

export function corner(m:Form){
  relief(m,[0,0,0],[[0,0],[.132,0],[.132,.132]],.012,ivory,0xe7a979,weave);
  m.rod([0,0,.003],[.132,.132,.003],.004,bronze,.004,5);
}

export function pencil(m:Form){
  m.lathe([0,0,0],[[.002,0],[.011,.043],[0,.046]],carbon,8);
  m.lathe([0,0,0],[[.01,.04],[.034,.124],[.031,.13]],0xf4ad76,8,oak);
  m.rod([0,.117,0],[0,.632,0],.037,carbon,.037,8,oak);
  m.rod([0,.153,.035],[0,.551,.035],.004,0xa28e91,.004,5);
  for(const y of [.128,.527,.567])m.rod([0,y,0],[0,y+.017,0],.039,honey,.039,8,brass);
  m.ball([0,.63,0],[.038,.032,.038],bronze,9,brass,honey);
}

const script:Pair[][][]=[
  [[[-.079,.061],[-.009,.062],[-.01,.002],[-.08,0],[-.079,.061]],[[-.045,.105],[-.045,-.081]],
    [[-.097,-.088],[-.005,-.073]],[[-.019,-.049],[-.003,-.096]]],
  [[[.016,.067],[.101,.067]],[[.058,.103],[.058,.017]],[[.003,.018],[.113,.018]]],
  [[[.014,-.036],[.101,-.036]],[[.058,.004],[.058,-.088]],[[.002,-.087],[.114,-.087]]],
];
export function rubbing(m:Form,i:number){
  for(const stroke of script[i])line(m,[.008,0,0],stroke,.0073,i===2?0x695862:carbon);
  if(i===0)for(let j=0;j<3;j++){
    const y=.078-.045*j;
    line(m,[-.215,y,0],[[0,0],[.036,.01],[.072,-.01],[.109,.004]],.004,0x745460);
  }
}
