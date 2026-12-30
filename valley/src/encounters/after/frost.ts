import type {Clay,Vec,XY} from '../../voyage/pocket/recipe.ts';
import type {Moment,Remnant} from './prop.ts';

const {PI,sin,cos}=Math,zero:Vec=[0,0,0],flat:Vec=[PI/2,0,0],sides=[-1,1];
const milk='#fff4d4',light='#fffddf',gold='#ffcd53',brass='#c17739',coral='#f06154',
  wood='#88433b',oak='#cd7145',tea='#138d96',deep='#14476a',ice='#dffeff',jade='#399d78';

function beat(m:Moment,start:number,length:number){
  if(m.still)return 1;
  const t=Math.min(1,Math.max(0,(m.age-start)/length));
  return t*t*(3-2*t);
}
const breath=(m:Moment)=>m.still?0:m.near*sin(3*m.time)*(1-beat(m,0,2));

function leaf(c:Clay,at:Vec,turn:Vec,l:number,tint:string,vein:string){
  c.nest(at,turn,()=>{
    c.foil(tint,zero,[[0,0],[l*.26,l*.19],[l*.58,l*.21],[l,l*.04],[l*.56,-l*.17],[l*.24,-l*.15]],.029);
    for(const d of sides)c.post(vein,[0,0,d*.014],[l*.84,l*.04,d*.014],.009,.002);
  });
}

// The kettle table is just high enough to tuck a cat-ear patch beneath the rota.
function table(c:Clay){
  for(const d of sides){
    for(const s of sides){
      const x=d*.48,z=s*.213;
      c.post(wood,[x,.023,z],[x*.85,.57,z*.86],.05,.073);
      c.post(brass,[x,0,z],[x,.078,z],.059,.062);
    }
    c.block(wood,[0,.444,d*.19],[.89,.185,.073],.024);
    c.block(oak,[0,.556,d*.151],[1.187,.1,.298],.024);
    c.block(gold,[0,.54,d*.298],[1.136,.017,.014],.005);
    c.block(tea,[0,.425,d*.245],[.822,.227,.056]);
    c.block(deep,[0,.345,d*.269],[.834,.058,.024],.008);
    for(let i=-3;i<=3;i++)c.foil(gold,[i*.113,.349,d*.282],[[0,.023],[.031,0],[0,-.023],[-.031,0]],.008);
    for(const x of [-.418,.418])c.post(brass,[x,.43,d*.223],[x,.43,d*.245],.025);
  }
  c.block(tea,[0,.608,0],[.83,.018,.604],.006);
  for(const x of [-.385,.385])c.block(gold,[x,.617,0],[.018,.006,.605],0);
}

function cocoa(c:Clay,x:number,d:number,own:boolean){
  const glaze=own?tea:milk,edge=own?gold:tea;
  c.nest([x,.618,0],zero,()=>{
    c.post(deep,zero,[0,.043,0],.144,.153);
    c.post(brass,[0,.026,0],[0,.052,0],.154,.168);
    c.hoop(edge,[d*.203,.178,0],.109,.031);
    c.lathe(glaze,zero,[[.116,.033],[.164,.045],[.198,.091],[.217,.168],[.222,.318],
      [.209,.326],[.193,.318],[.188,.164],[.154,.072],[.116,.033]]);
    c.hoop(gold,[0,.32,0],.213,.012,flat);
    c.hoop(edge,[0,.094,0],.198,.009,flat);
    c.post('#934529',[0,.06,0],[0,.177,0],.161,.193);
    c.hoop('#ec9a55',[0,.177,0],.17,.009,flat);
    for(const s of sides){
      c.post(deep,[0,.197,.187*s],[0,.197,.233*s],.085,.082);
      c.hoop(gold,[0,.197,s*.235],.078,.009);
      c.foil(own?gold:milk,[0,.197,.236*s],[[-.006,.054],[-.043,.034],[-.052,-.005],
        [-.029,-.042],[.013,-.051],[.048,-.023],[.009,-.025],[-.015,-.004],[-.018,.023]],.012);
      c.star(light,[.027,.22,.236*s],.024,.014);
    }
    for(let i=0;i<8;i++){
      const a=i*PI/4+PI/8;
      c.star(edge,[.22*sin(a),.284,.22*cos(a)],.021,.012,[0,a,0]);
    }
  });
}

export const mio:Remnant=(add,answer)=>{
  add('可可摊',zero,c=>{
    table(c);
    cocoa(c,.256,1,answer===1);
    if(answer===2){cocoa(c,-.256,-1,true);return;}
    c.block(milk,[-.204,.634,.024],[.412,.026,.568],.008);
    c.post(milk,[-.414,.635,.313],[.006,.635,.313],.022);
    c.block(deep,[-.207,.652,-.196],[.248,.026,.071],.007);
    for(let i=0;i<4;i++)c.block(tea,[-.227,.649,-.105+i*.099],[.26,.007,.017],0);
    // The pink lining and broken silhouette read as one folded ear.
    c.foil('#f9a55b',[-.211,.39,.285],[[-.133,0],[-.094,.075],[-.101,.099],[-.067,.092],
      [.026,.179],[.061,.17],[.089,.108],[.083,.073],[.106,.09],[.102,.046],[.13,.013],[.043,-.014]],.042);
    c.foil('#ffced0',[-.211,.39,.308],[[-.073,.018],[.033,.138],[.058,.103],[.062,.02]],.01);
    c.post(brass,[.022,.936,0],[.072,.936,0],.036);
  });
  if(answer===1){
    add('卷边班表',[-.204,.642,.329],c=>{
      c.block(milk,[0,-.131,0],[.412,.273,.022],.007);
      c.post('#efbd78',[-.222,-.26,.012],[.222,-.26,.012],.033);
      c.post(milk,[-.21,-.26,.012],[.21,-.26,.012],.036);
      for(let i=0;i<3;i++){
        const y=-.057-i*.065;
        c.star(i===2?coral:gold,[-.143,y,.013],.029,.01);
        c.block(deep,[-.032,y,.014],[.133,.014,.008],0);
        c.block(tea,[.11,y,.014],[.098-i*.018,.014,.008],0);
      }
    },m=>({turn:[-.036-.025*breath(m)-2.32*beat(m,.04,1.13),0,0]}));
    add('合盖',[.04,.94,0],c=>{
      c.lathe(tea,[.216,0,0],[[.04,.011],[.215,.003],[.234,.017],[.224,.045],[.152,.083],[.04,.109],[.04,.011]]);
      c.hoop(gold,[.216,.017,0],.229,.013,flat);
      c.post(brass,[.216,.01,0],[.216,.129,0],.052,.05);
      c.hoop(gold,[.216,.153,0],.053,.018);
      c.star(coral,[.216,.154,0],.037,.025);
    },m=>({turn:[0,0,.65*(1-beat(m,.88,.55))+.076*sin(PI*beat(m,1.43,.26))]}));
    return;
  }
  for(const d of sides)add(d<0?'左杯热气':'右杯热气',[.233*d,.946,0],c=>{
    const curl:XY[]=[[0,-.019],[-.049,.074],[-.056,.135],[-.034,.189],[.025,.26],[.038,.315],
      [.026,.358],[.066,.315],[.065,.253],[.024,.19],[-.014,.134],[-.018,.078]];
    c.foil(milk,zero,curl.map(([x,y])=>[x*d,y]),.025);
    c.star(light,[.095*d,.24,0],.029,.019);
    c.star(gold,[-.074*d,.364,0],.019,.017);
  },m=>({turn:[0,0,d*(.057+.048*breath(m)+.72*beat(m,.18,2.17))]}));
  add('月柄小勺',[.256,.795,0],c=>{
    c.post(brass,[.098,0,0],[.252,.324,0],.016,.022);
    c.star(gold,[.25,.329,0],.052,.028,[0,PI/4,0]);
    c.post(milk,[.228,.329,0],[.27,.329,0],.015);
  },m=>({turn:[0,.48-PI*beat(m,.4,1.84),0]}));
};

// The three lamps follow the path down from the nest. The glass can light
// independently of the cap, handle and stalk.
function acorn(c:Clay,[x,y,z]:Vec,r:number){
  c.nest([x,y,z],zero,()=>{
    c.pipe(wood,[[r*.66,.028-y,-r*.86],[r*.7,-.24*r,-r*.86],[r*.66,r*1.19,-r*.86],
      [r*.23,1.58*r,-r*.36],[0,r*1.49,0]],.028);
    c.hoop(gold,[0,r*1.22,0],.305*r,.016);
    c.lathe('#82b242',zero,[[.095*r,.252*r],[1.07*r,.259*r],[1.04*r,.571*r],
      [.77*r,.871*r],[.38*r,1.038*r],[.095*r,1.045*r],[.095*r,.252*r]]);
    c.post(wood,[0,r*.92,0],[-.17*r,1.29*r,0],.031,.024);
    c.hoop(gold,[0,r*.29,0],r*1.052,.015,flat);
    leaf(c,[0,r,0],[.36,-.3,2.77],r*1.17,jade,'#aaf189');
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      c.foil('#f9f390',[.988*r*sin(a),.568*r,.988*r*cos(a)],
        [[0,-.022],[.02,0],[0,.035],[-.02,0]],.022,[-.43,a,0]);
    }
    shell(c,.946*r,'#995044');
    c.post(gold,[0,-1.29*r,0],[0,-1.067*r,0],.012,.037);
  });
}

function shell(c:Clay,r:number,dye:string){
  c.lathe(dye,zero,[[.091*r,-1.217*r],[.493*r,-.951*r],[.782*r,-.594*r],
    [.946*r,-.13*r],[.972*r,.313*r],[.091*r,.313*r],[.091*r,-1.217*r]]);
}

function glass(c:Clay,r:number){
  shell(c,r,'#ffaa27');
  for(const s of sides){
    c.star(light,[0,-.31*r,.921*r*s],r*.472,.027,[.27*s,0,0]);
    c.hoop(gold,[0,-.31*r,.887*r*s],.51*r,.008,[.27*s,0,0]);
    for(const d of sides)c.post(gold,[d*.7*r,.302*r,.7*r*s],[d*.49*r,-.683*r,.512*r*s],.009,.007);
  }
}

function nest(c:Clay){
  c.nest([-.363,0,-.133],zero,()=>{
    c.post(wood,zero,[0,.167,0],.179,.285);
    c.post('#673742',[0,.167,0],[0,.194,0],.271,.267);
    for(let i=0;i<3;i++)c.hoop(i===1?oak:'#ffbc53',[0,.079+i*.058,0],.22+i*.028,.036,flat);
    for(let i=0;i<11;i++){
      const a=2*PI*i/11;
      c.nest(zero,[0,a,0],()=>{
        c.post('#f6a447',[-.088,.048,.221],[.068,.191,.289],.017,.011);
        if(i>2&&i<9)leaf(c,[0,.106,.225],[.31,-.41,1.16+i%2*.68],.228+i%3*.027,
          i%2?'#8ac44a':jade,'#f1ed84');
      });
    }
    c.hoop('#ffcc77',[0,.208,0],.278,.024,flat);
    c.block('#f68657',[0,.191,.011],[.38,.089,.309],.041,[0,.38,0]);
    for(const d of sides)leaf(c,[-.091,.173,.268],[0,.13,d>0?.545:2.368],.178,jade,'#d5f093');
    c.star(milk,[-.087,.165,.306],.061,.032);
    c.post(coral,[-.087,.165,.314],[-.087,.165,.337],.023);
  });
}

function paw(c:Clay,at:Vec,i:number,dye:string,k:number){
  c.nest(at,[-1.216,0,0],()=>c.nest(zero,[0,0,-.88+i*.29],()=>{
    c.post(dye,[0,-.031,0],[0,-.031,.013],.058*k);
    for(let j=-1;j<=1;j++){
      const y=j?.033:.062;
      c.post(dye,[j*.061,y,0],[j*.061,y,.014],.026*k);
    }
  }));
}

export const milu:Remnant=(add,answer)=>{
  const crossing=answer===1;
  const lamps:Vec[]=crossing?[[.069,.915,-.107]]:[[-.36,.945,-.127],[.047,.717,.01],[.436,.501,.161]];
  const steps:Vec[]=[[.001,.173,.245],[.338,.253,.136]];
  const r=crossing?.244:.15;
  add('草窝与灯架',zero,c=>{
    nest(c);
    for(const p of lamps)acorn(c,p,r);
    // Her broad shade for the kit, or three knots on the last lantern.
    if(crossing)c.nest(lamps[0],zero,()=>{
      c.lathe('#557031',zero,[[.251,.076],[.294,.019],[.291,.002],[.248,.044],[.251,.076]]);
      c.hoop(gold,[0,.01,0],.292,.009,flat);
    });
    else c.nest(lamps[2],zero,()=>{
      c.pipe(wood,[[.134,.055,.036],[.184,.022,.051],[.185,-.093,.065],[.161,-.174,.072]],.008);
      for(let j=0;j<3;j++)c.orb(j===1?coral:gold,[.188-.007*j*j,-.065-j*.054,.068],[.047,.052,.047]);
    });
    if(crossing)steps.forEach(([x,y,z],i)=>{
      c.block('#635874',[x,y/2-.021,z-.036],[.372,y-.042,.358],.063,[0,.26-i*.4,0]);
      c.block('#8ca4a0',[x,y-.055,z-.02],[.361,.11,.352],.047,[.355,0,0]);
      paw(c,[x,y,z],i,deep,1.19);
    });
    for(const d of sides)leaf(c,[.49,.039,-.096],[-.36,.14,d===1?.91:2.037],.274,
      d===1?'#a7c94b':jade,'#fffb95');
    c.block('#8b777a',[.485,.055,-.118],[.235,.11,.211],.048);
  });
  for(const [i,p] of lamps.entries()){
    add('橡果灯'+(i+1),p,c=>glass(c,r),m=>{
      const lit=crossing?1:beat(m,.12+i*.69,.53);
      return {scale:.78+.22*lit+.016*breath(m)};
    });
  }
  if(crossing)steps.forEach((p,i)=>{
    add('小糯的脚印'+(i+1),p,c=>{
      paw(c,[0,.011,.004],i,gold,1);
    },m=>{
      const lit=beat(m,.04+i*.58,.305);
      return {visible:lit>0,scale:.14+.86*lit+.177*sin(PI*beat(m,.245+i*.58,.38))};
    });
  });
  add('追光',zero,c=>{
    c.star(light,zero,.061,.035);
    c.star(gold,[-.053,.063,-.012],.029,.024);
    c.star(milk,[-.085,.109,-.019],.016,.021);
  },m=>{
    const a=beat(m,crossing?.86:0,.67),b=beat(m,crossing?1.55:.67,.7),e=beat(m,1.37,.63);
    const move:Vec=crossing
      ?[.069*(1-a)+.338*b,.676-.35*a+.119*b+.115*sin(PI*b),.09+.206*a-.158*b]
      :[-.36+.407*b+.389*e,.327+.583*a-.23*b-.224*e+.09*sin(PI*(b+e)),.075+.144*b+.145*e];
    return {move,scale:.84+.16*breath(m)};
  });
};

const bark='#483857',silver='#9edafb',blue='#427aca';
function bough(c:Clay){
  // A split root and an offset crown leave clear air around the chimes.
  c.pipe(bark,[[.487,.059,-.114],[.428,.454,-.133],[.534,.894,-.137],[.455,1.222,-.042],
    [.248,1.316,0],[-.18,1.318,0],[-.51,1.322,0]],.059);
  c.pipe('#9f6173',[[.456,.057,-.077],[.395,.447,-.097],[.494,.889,-.104],[.439,1.176,.006],
    [.245,1.284,.039],[-.166,1.286,.047],[-.479,1.288,.042]],.012);
  c.post(bark,[.484,.015,-.113],[.428,.457,-.133],.108,.065);
  for(const d of sides){
    c.pipe(bark,[[.445,.284,-.114],[.492+.054*d,.1,-.114+.081*d],[.482+.157*d,.032,-.087+.137*d]],.032);
    c.block('#6699a7',[.443+.085*d,.055,-.102-.102*d],[.241,.11,.201],.044);
    leaf(c,[.458,.063,-.081],[.24,-.44,1.52+d*.67],.306,jade,'#ccfb93');
    c.post(bark,[-.433,1.32,0],[-.593,1.33+d*.097,.011],.04,.015);
    leaf(c,[-.521,1.337+.059*d,.006],[.33,.52*d,PI-.38*d],.184,tea,ice);
    leaf(c,[.357,1.283,-.025],[0,.56*d,.83+d*.66],.267,d<0?jade:tea,'#a4fcdd');
  }
  c.post(bark,[.513,.893,-.136],[.631,1.072,-.192],.043,.022);
  leaf(c,[.581,1.002,-.167],[.23,.34,1.27],.217,tea,ice);
  leaf(c,[.595,1.035,-.173],[.27,-.58,-.538],.164,jade,'#c7fdde');
  for(let i=0;i<3;i++)c.hoop(i===1?gold:coral,[.474+.009*i,1.147-.03*i,-.079-.01*i],.061,.013,flat);
}

function bell(c:Clay,x:number){
  c.nest([x,1.314,0],zero,()=>{
    c.hoop(gold,zero,.073,.014,[0,PI/2,0]);
    c.post(gold,[0,-.043,0],[0,-.183,0],.016);
    c.post(brass,[0,-.134,0],[0,-.183,0],.044,.066);
    c.lathe(blue,zero,[[.035,-.154],[.117,-.179],[.17,-.241],[.199,-.39],[.245,-.449],
      [.225,-.463],[.182,-.42],[.147,-.269],[.035,-.198],[.035,-.154]]);
    c.hoop(ice,[0,-.235,0],.162,.016,flat);
    c.hoop(gold,[0,-.446,0],.236,.016,flat);
    c.hoop(silver,[0,-.421,0],.215,.012,flat);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      c.nest(zero,[0,a,0],()=>{
        c.star(i%2?silver:milk,[0,-.328,.188],i%2?.037:.067,.019,[-.184,0,0]);
        if(!(i%2))c.post(tea,[0,-.328,.188],[0,-.328,.212],.02);
      });
    }
    c.post(gold,[0,-.181,0],[0,-.57,0],.012);
    c.post(silver,[0,-.528,0],[0,-.591,0],.019,.064);
    c.post(tea,[0,-.591,0],[0,-.671,0],.064,.007);
    c.hoop(gold,[0,-.591,0],.063,.008,flat);
  });
}

function plume(c:Clay){
  c.hoop(gold,zero,.072,.013,[0,PI/2,0]);
  c.post(gold,[0,-.041,0],[0,-.219,0],.012);
  c.hoop(gold,[0,-.219,0],.044,.012);
  c.post(blue,[0,-.219,-.023],[0,-.219,.023],.031);
  c.foil(silver,zero,[[0,-.265],[-.064,-.338],[-.093,-.414],[-.051,-.395],
    [-.102,-.463],[-.093,-.543],[-.067,-.633],[-.036,-.603],[-.039,-.673],
    [.024,-.794],[.102,-.878],[.089,-.716],[.12,-.594],[.101,-.481],[.057,-.507],
    [.092,-.434],[.066,-.347]],.039);
  for(const d of sides){
    c.foil(ice,[0,0,.022*d],[[0,-.289],[.046,-.356],[.074,-.434],[.02,-.546],[.092,-.507],
      [.101,-.585],[.068,-.715],[.085,-.828],[.017,-.692],[-.012,-.517]],.009);
    c.pipe('#538dbc',[[0,-.255,.025*d],[-.018,-.444,.025*d],[.007,-.639,.025*d],[.074,-.819,.025*d]],.009);
    c.star(light,[.048,-.588,.03*d],.036,.012);
  }
}

function wheat(c:Clay){
  c.pipe(brass,[[0,0,0],[-.047,-.129,.031],[-.068,-.293,.053],[-.052,-.558,.067]],.013);
  for(const d of sides){
    leaf(c,[-.059,-.217,.045],[.06,.14*d,-1.57+.94*d],.212,'#deb343',milk);
    for(let j=0;j<4;j++){
      const x=-.06+.039*d,y=-.301-j*.063;
      c.orb(j%2?gold:'#ffac44',[x,y,.064],[.063,.111,.071],[0,0,.612*d]);
      c.post(milk,[x,y,.072],[x+.056*d,y-.099,.071],.007,.002);
    }
  }
  c.orb(gold,[-.055,-.558,.06],[.069,.115,.076]);
  c.hoop(coral,zero,.069,.013,[0,PI/2,0]);
}

export const serenna:Remnant=(add,answer)=>{
  add('林下栖枝',zero,c=>{
    bough(c);
    bell(c,answer===1?-.067:-.213);
    if(answer===1)c.nest([.308,1.314,0],[0,-.26,.012],()=>plume(c));
  });
  if(answer===1){
    add('左侧银羽',[-.424,1.314,0],plume,m=>{
      const t=beat(m,.08,1.52);
      return {turn:[0,.199,-.045-.027*breath(m)-.337*t-.127*sin(PI*t)]};
    });
    return;
  }
  add('垂麦',[-.49,1.317,.024],wheat,m=>{
    const t=beat(m,.18,1.49);
    return {turn:[-.14,0,-.285-.027*breath(m)+.24*t+.084*sin(PI*t)]};
  });
  add('让座的尾羽',[.145,1.314,0],plume,m=>{
    const t=beat(m,.62,1.91);
    return {move:[.196*t,-.014*t,0],turn:[0,-.297,.013+.026*breath(m)-.137*t-.093*sin(2*PI*t)]};
  });
};


// Before the rescue there is neither a resident nor the finished crossing.
// A single search light illuminates three incoming prints on the damp earth.
export const emptyNest:Remnant=(add)=>{
  const lamp:Vec=[-.27,.83,-.115],r=.196;
  add('寻路灯架',zero,c=>{
    acorn(c,lamp,r);
    c.block(wood,[-.17,.049,-.225],[.36,.089,.31],.036);
    c.post(jade,[-.17,.07,-.225],[-.17,.165,-.225],.109,.077);
    for(let i=0;i<3;i++){
      const x=.11+i*.197,z=i%2?.21:.014;
      c.block('#89664e',[x,.032,z],[.192,.064,.194],.039,[0,-.17*i,0]);
      paw(c,[x,.085,z],i,light,.86);
    }
  });
  add('寻路灯',lamp,c=>glass(c,r),m=>({scale:.95+.04*breath(m)}));
};

