import type {Clay,Vec,XY,Series} from './workshop.ts';
import {cream,paper,gold,light,brass,scarlet,rose,blush,wine,orange,ink,blue,sea,sky,ice,pine,leaf,lime,
  plum,lilac,wood,tan,bark,snow,PI,turn,zero,flat,sides,sin,cos,line,disc,heart,diamond,
  tie,sprig,flower,fold} from './workshop.ts';

// 04. Ink bleeds below a line. The orange pencil retraces just the part that
// was lost in the rain; on the other slip the sentence still trails away.
const cursive:XY[]=[[-.447,0],[-.351,.043],[-.276,.092],[-.283,.15],[-.345,.15],
  [-.35,.086],[-.296,.015],[-.227,.012],[-.142,.071],[-.063,.021],[.048,.082],[.151,.055]];
function margin(c:Clay,dye:string,y:number,z:number){
  for(let j=0;j<6;j++)c.block(dye,[-.435+j*.174,y,z],[.113,.023,.017],.006);
}
function pencil(c:Clay){
  c.nest([.517,-.047,.133],[0,0,-.303],()=>{
    c.post(orange,[0,-.536,0],[0,.585,0],.089);
    for(const s of sides)c.post(light,[s*.049,-.531,.071],[s*.049,.56,.071],.009);
    // Small stitched loop fixed to the note, around the pencil barrel.
    c.block(wine,[-.05,-.167,-.081],[.177,.135,.074],.023);
    c.post(rose,[0,-.229,0],[0,-.111,0],.104);
    for(const y of [-.215,-.125])c.hoop(cream,[0,y,0],.104,.008,flat);
    c.post(brass,[0,.532,0],[0,.671,0],.096);
    for(const y of [.549,.609,.654])c.hoop(gold,[0,y,0],.096,.012,flat);
    c.post(rose,[0,.667,0],[0,.766,0],.091);
    c.orb(rose,[0,.756,0],[.183,.074,.183]);
    c.post(tan,[0,-.53,0],[0,-.703,0],.089,.032);
    c.post(orange,[0,-.701,0],[0,-.765,0],.033,.006);
  });
}
export const note:Series=(c,pick)=>{
  if(pick===2)return letter(c);
  c.nest(zero,[.076,-.125,pick?.086:-.155],()=>{
    const sheet:XY[]=[[-.596,.734],[.346,.734],[.593,.486],[.593,-.693],[.511,-.743],[-.574,-.716]];
    c.foil(paper,zero,sheet,.061);
    // Corner turned towards the reader. The back carries the shadow of the
    // pen strokes, just visible in the light, and a small forgotten heart.
    fold(c,blush,[.346,.73,.026],[.591,.486,.025],[.347,.483,.18],.026);
    c.foil(cream,[0,0,.032],[[.34,.726],[.581,.474],[.3,.432]],.012);
    for(const s of sides){
      for(let i=0;i<4;i++)c.block(s>0?blush:cream,[0,.315-.217*i,.032*s],[1.024,.012,.011],0);
      c.block(blush,[-.487,-.017,.032*s],[.017,1.309,.011],0);
      margin(c,rose,-.617,.034*s);
    }
    line(c,lilac,.044,.021,cursive.map(([x,y])=>[x,y+.35]));
    line(c,blue,.045,.021,cursive.map(([x,y])=>[.77*x-.081,y*.77+.129]));
    heart(c,rose,[.313,.419,.057],.077,-.19);
    line(c,lilac,-.041,.016,cursive.map(([x,y])=>[x,y+.132]));
    line(c,blush,-.041,.017,cursive.map(([x,y])=>[.82*x+.061,y*.8-.084]));
    heart(c,rose,[.309,-.068,-.057],.118,-.285);
    for(let j=0;j<3;j++)disc(c,plum,[-.43+.17*j,.625,-.04],.033,.021);
    if(!pick){
      // Small wooden laundry clip spanning both faces.
      c.nest([-.285,.73,0],[0,0,.14],()=>{
        for(const s of sides){
          c.block(tan,[0,0,.115*s],[.182,.426,.098],.018,[.27*s,0,0]);
          disc(c,brass,[0,0,.157*s],.067,.046);
          disc(c,gold,[0,0,.177*s],.04,.032);
        }
        c.post(wood,[0,0,-.171],[0,0,.171],.051);
      });
      c.foil(ice,[0,0,.038],[[-.445,-.057],[-.397,-.016],[-.249,-.027],[-.165,.014],[-.081,-.043],
        [.046,-.031],[.069,-.118],[.017,-.137],[-.103,-.122],[-.168,-.165],[-.298,-.135],[-.38,-.149]],.02);
      line(c,sea,.053,.022,cursive.slice(0,7).map(([x,y])=>[x,y-.077]));
      line(c,sky,.054,.016,[[-.17,-.06],[-.071,-.093],[.025,-.064],[.081,-.071]]);
      for(const [x,y,r] of [[-.34,-.171,.026],[-.123,-.233,.042],[.061,-.14,.017]]){
        c.orb(sky,[x,y,.043],[r,r*4,.032]);
        c.orb(sea,[x,y-r*1.82,.046],[r*1.76,r*1.983,.031]);
      }
      c.nest([.302,-.252,.166],[0,0,-.18],()=>{
        c.lathe(sky,zero,[[0,-.207],[.104,-.189],[.146,-.136],[.157,-.046],[.113,.049],[0,.227]]);
        c.orb(ice,[-.064,.01,.111],[.044,.11,.026],[0,0,-.439]);
      });
    }else{
      const trace:XY[]=[[-.331,-.052],[-.185,.019],[-.064,-.063],[.037,.015],[.138,-.074],
        [.086,-.167],[-.082,-.313],[-.246,-.157],[-.247,-.032],[-.167,.008],[-.071,-.084]];
      line(c,lilac,.044,.025,trace);
      line(c,orange,.069,.033,trace.map(([x,y])=>[x+.027,y-.022]));
      line(c,orange,.061,.025,[[-.335,-.45],[-.133,-.397],[.094,-.416],[.242,-.377]]);
      pencil(c);
    }
  });
};

function letter(c:Clay){
  c.nest(zero,[.038,0,-.132],()=>{
    c.foil(plum,[0,0,-.126],[[-.851,-.634],[.851,-.634],[.851,.336],[0,.906],[-.851,.336]],.09);
    c.foil(lilac,[0,0,-.081],[[-.816,-.589],[.816,-.589],[.816,.301],[0,.845],[-.816,.301]],.018);
    c.nest([-.047,.236,.006],[0,0,.197],()=>{
      c.block(paper,zero,[1.344,.921,.077],.017);
      margin(c,rose,.359,.041);
      line(c,plum,.049,.021,cursive.map(([x,y])=>[x-.092,y+.123]));
      line(c,lilac,.051,.023,cursive.slice(0,6).map(([x,y])=>[x+.289,y-.064]));
      for(let j=0;j<3;j++)disc(c,plum,[.096+.116*j,-.044,.051],.021,.024);
      // A paperclip holding down only the corner of the unfinished note.
      c.pipe(scarlet,[[.448,.137,.059],[.459,.512,.065],[.558,.563,.021],[.601,.506,-.068],
        [.582,.123,-.067],[.505,.128,-.067],[.503,.49,-.062],[.559,.517,.064],[.556,.218,.059]],.025);
    });
    for(const s of sides){
      c.foil(lilac,[0,0,.091],[[s*.849,.337],[-.091,-.314],[s*.849,-.624]],.079);
      c.block(plum,[.813*s,-.151,0],[.087,.914,.227],.023);
    }
    c.foil('#865eb4',[0,0,.148],[[-.852,-.63],[-.852,-.539],[0,-.086],[.852,-.539],[.852,-.63]],.079);
    for(const s of sides){
      c.post(light,[s*.84,-.532,.193],[0,-.083,.193],.014);
      c.post(rose,[s*.84,.31,-.184],[0,-.275,-.184],.026);
    }
    disc(c,wine,[0,-.194,.198],.203,.071);
    heart(c,blush,[0,-.19,.243],.139,.08);
    c.hoop(gold,[0,-.194,.236],.184,.015);
    c.block(cream,[.411,-.402,-.181],[.605,.178,.037],.018);
    heart(c,scarlet,[.624,-.402,-.209],.064);
    c.block(tan,[.326,-.408,-.207],[.304,.032,.026],.012);
    flower(c,[-.592,.101,-.197],.147,rose);
  });
}

// 05. A little winged seed is repeated on the sack, the mailbox and the
// stamp. The two leaves always point to opposite sides.
function kernel(c:Clay,at:Vec,r:number){
  c.nest(at,[0,0,-.19],()=>{
    c.orb(brass,[0,-.047*r,0],[1.077*r,1.417*r,.714*r]);
    c.orb(gold,[0,0,.077*r],[1.003*r,1.311*r,.733*r]);
    c.orb(light,[-.216*r,.169*r,.416*r],[.147*r,.356*r,.076*r],[0,0,-.262]);
    sprig(c,[0,.43*r,0],r,1.014,lime,leaf);
    sprig(c,[0,.401*r,0],1.252*r,-.735,leaf,pine);
  });
}
function wings(c:Clay,[x,y,z]:Vec,r:number,dye:string){
  for(const s of sides)c.nest([x,y,z],[0,-s*.199,0],()=>{
    const flap:XY[]=[[0,-.065],[.21,.278],[.55,.48],[.918,.804],[.927,.544],[.828,.271],
      [.678,.124],[.864,.168],[.776,-.024],[.577,-.161],[.701,-.199],[.524,-.351],[.331,-.39]];
    c.foil(dye,zero,flap.map(([u,v])=>[s*u*r,v*r]),.089);
    line(c,sky,.047,.022,[[s*.126*r,-.084*r],[s*.406*r,.019*r],[s*.642*r,.242*r]]);
  });
}
export const seeds:Series=(c,pick)=>{
  if(pick===1)return mailbox(c);
  if(pick===2)return stamp(c);
  wings(c,[0,-.184,-.194],1.142,paper);
  c.lathe(orange,[0,-.086,0],[[0,-.628],[.284,-.639],[.456,-.563],[.586,-.406],[.622,-.153],
    [.577,.113],[.411,.35],[.241,.434],[.214,.506],[0,.512]]);
  for(let j=0;j<7;j++)c.nest(zero,[0,turn*j/7,0],()=>{
    c.orb(j%2?gold:light,[0,.534,.192],[.219,.407,.164],[.521,0,.071]);
    c.pipe(gold,[[0,.331,.287],[0,.252,.427],[0,.175,.492],[0,.076,.548]],.017);
  });
  for(const y of [.345,.407])c.hoop(pine,[0,y,0],.272,.043,flat);
  tie(c,[-.013,.365,.286],.335,leaf,-.192);
  for(let j=0;j<4;j++){
    const a=j*PI/2;
    c.orb(brass,[.118*sin(a),.629,.118*cos(a)],[.149,.232,.161],[.094,0,.18]);
  }
  sprig(c,[0,.613,0],.514,.69);
  sprig(c,[0,.593,0],.695,-.897,leaf,pine);
  disc(c,pine,[0,-.197,.55],.373,.137);
  disc(c,cream,[0,-.197,.625],.335,.036);
  kernel(c,[0,-.254,.681],.256);
  for(const s of sides)c.orb(tan,[s*.105,-.171,-.596],[.207,.354,.069],[0,0,-s*.219]);
  c.pipe(cream,[[-.232,-.306,-.562],[0,-.393,-.601],[.232,-.306,-.562]],.019);
};

function mailbox(c:Clay){
  c.lathe(wood,[0,-.519,0],[[0,-.343],[.366,-.343],[.404,-.321],[.511,.204],[.47,.241],[0,.241]]);
  c.lathe(tan,[0,-.3,0],[[.481,-.091],[.546,-.091],[.561,-.078],[.561,.044],[.539,.071],[.482,.059],[.481,-.091]]);
  c.post(bark,[0,-.25,0],[0,-.231,0],.503);
  c.hoop(gold,[0,-.427,0],.494,.018,flat);
  c.post(brass,[0,-.23,0],[0,.27,0],.078);
  for(let j=0;j<8;j++){
    c.nest(zero,[0,turn*j/8,0],()=>{
      diamond(c,j%2?cream:light,[0,-.608,.46],.062,.091,.047);
      const a=j*turn/8;
      c.orb(pine,[0,-.164,.358],[.141,.337,.114],[.835,0,.239]);
      if(j!==0&&j!==4){
        c.pipe(pine,[[0,-.241,.248],[0,-.075,.328],[.079,.015+.064*sin(a),.443]],.021);
        sprig(c,[0,-.166,.291],.267,.794);
        flower(c,[.074,.026+.064*sin(a),.437],.101,j%3?blush:paper);
      }
    });
  }
  const arch:XY[]=[[-.41,-.304],[.41,-.304],[.41,.068]];
  for(let j=1;j<=16;j++)arch.push([.41*cos(j*PI/16),.068+.41*sin(j*PI/16)]);
  c.nest([0,.427,0],[0,-.485,0],()=>{
    c.foil(scarlet,zero,arch,.633);
    c.block(bark,[0,-.307,0],[.898,.075,.728],.024);
    for(const s of sides){
      c.foil(wine,[0,0,.312*s],arch.map(([x,y])=>[.944*x,.957*y]),.065);
      c.foil(orange,[0,0,.347*s],arch.map(([x,y])=>[.866*x,.86*y]),.033);
      c.post(gold,[.39*s,.041,0],[.44*s,.041,0],.078);
    }
    c.block(ink,[0,.186,.379],[.613,.116,.046],.021);
    c.block(brass,[0,.249,.401],[.632,.034,.091],.013);
    c.nest([-.04,.036,.456],[-.49,0,-.123],()=>{
      c.block(paper,zero,[.482,.314,.052],.014);
      line(c,tan,.031,.01,[[-.233,.135],[0,-.038],[.232,.135]],false);
      heart(c,scarlet,[0,-.027,.051],.056);
    });
    c.block(cream,[0,-.171,.38],[.263,.038,.024],.009);
    c.nest([.443,.038,0],[0,PI/2,-.226],()=>{
      c.block(gold,[0,.249,0],[.056,.516,.06],.012);
      c.foil(pine,[0,.454,0],[[0,.132],[.272,.132],[.234,.016],[.265,-.087],[0,-.087]],.058);
      disc(c,brass,[0,0,.044],.081);
      disc(c,light,[0,0,.063],.041);
    });
    disc(c,cream,[0,.042,-.371],.249,.036);
    c.nest([0,.004,-.407],[0,PI,0],()=>kernel(c,zero,.198));
  });
}

function stamp(c:Clay){
  c.nest(zero,[.02,-.094,-.149],()=>{
    const edge:XY[]=[];
    const corners:XY[]=[[-.706,-.821],[.706,-.821],[.706,.821],[-.706,.821]];
    for(let i=0;i<4;i++){
      const [x,y]=corners[i],[u,v]=corners[(i+1)%4],n=i%2?10:9;
      const dx=(u-x)/n,dy=(v-y)/n;
      for(let j=0;j<n;j++){
        for(let k=0;k<=5;k++){
          const p=.5-.344*cos(k*PI/5),q=.299*sin(k*PI/5);
          edge.push([x+dx*(j+p)-dy*q,y+dy*(j+p)+dx*q]);
        }
      }
    }
    c.foil(paper,zero,edge,.084);
    c.block(blue,[0,0,.038],[1.224,1.449,.044],.016);
    c.block(sea,[0,0,.064],[1.157,1.382,.037],.013);
    disc(c,light,[.316,.446,.089],.16);
    for(const [x,y] of [[-.398,.468],[-.151,.341],[.447,-.356],[-.278,-.479]])diamond(c,ice,[x,y,.093],.044);
    wings(c,[0,-.112,.128],.577,paper);
    kernel(c,[0,-.119,.179],.32);
    line(c,ice,.095,.018,[[-.482,-.392],[-.212,-.303],[.099,-.414],[.294,-.374]]);
    line(c,sky,.095,.018,[[-.023,-.526],[.276,-.496],[.486,-.572]]);
    // Blank return address. Only the postmark has been applied.
    for(let j=0;j<2;j++)c.block(blush,[.067,-.308-j*.153,-.043],[.914,.026,.019],0);
    c.hoop(plum,[-.262,.318,-.043],.276,.021);
    c.hoop(lilac,[-.262,.318,-.051],.213,.011);
    c.star(plum,[-.262,.318,-.054],.166,.018,[0,0,.182]);
    for(let j=0;j<3;j++){
      const y=.118+j*.118;
      line(c,plum,-.057,.015,[[.015,y],[.131,y+.044],[.363,y],[.511,y+.047]]);
    }
  });
}

// 06. The winding arbor has a flower on one side, and the last five minutes
// picked out in relief beside it. The two halves of the arrow enclose air.
export const clock:Series=(c,pick)=>{
  if(pick===1)return sundial(c);
  if(pick===2)return handover(c);
  c.nest([-.207,-.313,0],[0,0,-.619],()=>{
    for(const s of sides){
      c.foil(gold,zero,[[0,1.536],[s*.277,.887],[s*.174,.935],[s*.083,.125],[0,0],
        [0,.824],[s*.131,1.006],[0,1.279]],.115);
      c.foil(brass,[0,0,-.068],[[0,1.526],[s*.271,.88],[s*.164,.93],[s*.079,.162],[0,.124],
        [0,.839],[s*.14,1.006],[0,1.288]],.035);
      c.post(light,[0,1.497,.051],[s*.249,.918,.057],.015);
      line(c,pine,.06,.025,[[s*.057,.239],[s*.174,.503],[s*.111,.717],[s*.118,.818]],true);
      diamond(c,sea,[s*.122,.706,.081],.057,.165);
    }
    c.block(blue,[0,.524,.058],[.053,.536,.025],.008);
    c.post(brass,[0,0,0],[0,-.451,0],.067);
    diamond(c,gold,[0,-.413,0],.188,.256,.096);
    diamond(c,sea,[0,-.444,.052],.113,.16);
    diamond(c,light,[0,-.444,-.052],.103,.137);
    disc(c,brass,zero,.332,.151);
    disc(c,blue,[0,0,.081],.303,.044);
    c.hoop(gold,[0,0,.108],.296,.04);
    flower(c,[0,0,.122],.273,cream,gold,6);
    disc(c,light,[0,0,-.086],.278);
    disc(c,pine,[0,0,-.111],.205);
    c.star(gold,[0,0,-.141],.15,.047);
    for(let j=-2;j<=2;j++)c.nest(zero,[0,0,.309*j],()=>{
      c.block(j===0?cream:gold,[0,-.332,.136],[.038,j===0?.149:.086,.046],.014);
    });
  });
};

function sundial(c:Clay){
  // Enamel inlay on a slanting dial preserves the cast petal shadow even
  // under flat lighting or while turning the memento over.
  c.nest([0,-.251,0],[.651,0,0],()=>{
    c.lathe(brass,zero,[[0,-.124],[.609,-.124],[.679,-.094],[.736,-.035],[.742,.041],[.691,.087],[0,.087]]);
    c.post(blue,[0,.076,0],[0,.108,0],.654);
    c.hoop(gold,[0,.083,0],.687,.042,flat);
    c.hoop(light,[0,.109,0],.488,.011,flat);
    for(let j=0;j<24;j++){
      c.nest(zero,[0,j*turn/24,0],()=>{
        c.block(j%2?ice:gold,[0,.114,.569],[j%2?.016:.039,.019,j%2?.059:.114],.005);
      });
    }
    c.nest([0,.121,0],[-PI/2,0,0],()=>{
      c.foil(ink,zero,[[-.051,.09],[.056,-.087],[.261,-.177],[.368,-.157],[.172,-.037]],.019);
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        c.foil(ink,[.249+.122*sin(a),-.153+.098*cos(a),.004],[[0,-.124],[-.076,-.03],[-.076,.04],[-.045,.096],[.037,.096],[.083,.05],[.071,-.032]],.021,[0,0,-a]);
      }
      c.foil(gold,[0,0,.032],[[-.068,0],[.064,0],[.284,-.147]],.025);
    });
    discUnder(c);
  });
  c.pipe(pine,[[0,-.222,.067],[.012,.03,.09],[-.144,.214,.058],[-.196,.434,.019]],.043);
  c.orb(pine,[-.179,.395,-.009],[.21,.177,.157]);
  sprig(c,[-.05,.117,.05],.535,1.314);
  sprig(c,[-.048,.125,.071],.484,-1.036,leaf,pine,-.29);
  c.nest([-.182,.607,.024],[-.117,.127,.069],()=>{
    flower(c,[0,0,-.047],.423,rose,gold,6);
    flower(c,[0,0,.051],.376,cream,gold,6);
    for(let j=0;j<6;j++){
      const a=j*PI/3;
      c.orb(orange,[.089*sin(a),.089*cos(a),.194],[.036,.04,.028]);
    }
    disc(c,pine,[0,0,-.143],.137);
  });
}
function discUnder(c:Clay){
  c.hoop(gold,[0,-.126,0],.508,.024,flat);
  c.nest([0,-.126,0],flat,()=>{
    for(let j=0;j<8;j++){
      const a=turn*j/8;
      c.foil(tan,[.226*sin(a),.226*cos(a),.012],[[0,-.177],[.059,.058],[0,.175],[-.059,.058]],.031,[0,0,-a]);
    }
    disc(c,cream,[0,0,.029],.103);
  });
}
function handover(c:Clay){
  c.nest(zero,[.128,.022,0],()=>{
    for(const s of sides)c.nest([s*.405,0,s*.089],[0,0,s*.047],()=>{
      const hue=s<0?pine:plum;
      c.lathe(hue,zero,[[0,-.295],[.191,-.295],[.223,-.273],[.228,-.226],[.298,-.167],
        [.35,-.044],[.377,.214],[.371,.294],[.354,.309],[.325,.291],[.314,.107],[0,.101]]);
      c.hoop(gold,[0,-.274,0],.217,.019,flat);
      c.hoop(gold,[0,.296,0],.359,.019,flat);
      c.hoop(cream,[0,.227,0],.374,.012,flat);
      c.post(s<0?tan:bark,[0,.154,0],[0,.251,0],.326);
      c.hoop(s<0?light:wood,[0,.247,0],.301,.012,flat);
      c.pipe(hue,[[s*.334,.202,0],[s*.495,.219,0],[s*.574,.128,0],
        [s*.546,-.016,0],[s*.452,-.092,0],[s*.292,-.096,0]],.057);
      for(const a of [0,PI])c.nest(zero,[0,a,0],()=>{
        for(const x of sides)c.nest(zero,[0,x*.744,0],()=>diamond(c,gold,[0,.054,.351],.033,.059));
        c.nest([0,.029,.353],[.14,0,0],()=>{
          if(s<0)flower(c,zero,.139,cream,gold);
          else{
            c.star(gold,zero,.152,.051,[0,0,.14]);
            disc(c,rose,[0,0,.027],.052);
          }
        });
      });
      if(s<0){
        c.post(light,[.087,.241,.045],[.087,.263,.045],.156);
        for(let j=0;j<6;j++)c.nest([.087,.269,.045],[0,turn*j/6,0],()=>{
          c.foil(orange,zero,[[-.054,.113],[.054,.113],[0,.018]],.011,flat);
        });
      }else{
        c.orb(leaf,[.045,.253,.076],[.211,.04,.083],[0,-.499,0]);
        c.orb(lime,[-.038,.246,-.024],[.079,.036,.163],[0,-.629,0]);
      }
      c.pipe(snow,[[0,.339,0],[-s*.081,.459,0],[s*.016,.581,.028],[s*.011,.673,.061]],.018);
    });
  });
}
