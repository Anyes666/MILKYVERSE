import type {Clay,Vec,XY,Series} from './workshop.ts';
import {cream,paper,gold,light,brass,scarlet,rose,blush,wine,orange,ink,blue,sea,sky,ice,
  plum,wood,tan,bark,snow,PI,zero,flat,sides,sin,cos,line,disc,heart,diamond,
  paw,pad,tie,sprig,flower,fold} from './workshop.ts';

// 01. A folded afternoon. Keep the open hull, spine and the four points
// separate on purpose. The cocoa ring is broken at the dry edge of the cup.
export const boat:Series=(c,pick)=>{
  if(pick===2)return lunch(c);
  const moored=pick===1;
  c.nest([0,0,0],[.07,-.08,moored?-.035:.09],()=>{
    const peak:Vec=[-.08,.645,0];
    for(const s of sides){
      const rail=(a:number):Vec=>[a*.65,.085,s*.328];
      const foot=(a:number):Vec=>[a*.5,-.335,s*.247];
      const keel:Vec=[-.08,-.115,s*.225];
      fold(c,cream,[-.59,-.145,0],keel,peak);
      fold(c,paper,[.55,-.145,0],keel,peak);
      for(const a of sides){
        const tip:Vec=[a*1.01,.235,0];
        fold(c,moored?sky:orange,foot(a),rail(a),tip);
        fold(c,moored?ice:light,[.5*a,-.335,0],foot(a),tip);
        c.post(moored?sea:scarlet,rail(a),tip,.023,.012);
        c.post(paper,foot(a),tip,.014);
      }
      c.nest([0,-.125,.287*s],[s*.19,0,0],()=>{
        c.foil(paper,zero,[[-.65,.214],[.65,.214],[.50,-.214],[-.50,-.214]],.03);
        c.foil(moored?sea:scarlet,[0,.163,s*.017],[[-.655,.055],[.655,.055],[.616,-.055],[-.616,-.055]],.01);
        c.block(moored?ice:light,[0,.188,s*.025],[1.246,.019,.012],0);
        for(let j=0;j<3;j++)c.block(moored?sky:blush,[-s*.18,-.01-.064*j,s*.018],[.53-j*.085,.022,.009],0);
        if(s===1){
          for(const [start,width,r] of [[.22,3.45,.154],[3.84,2.2,.148],[3.96,1.6,.117]]){
            const arc:Vec[]=Array.from({length:15},(_,i)=>{
              const a=start+width*i/14;
              return [.257+r*cos(a),-.045+r*sin(a),.03];
            });
            c.pipe(bark,arc,r>.12?.016:.007,false,false);
          }
          for(const [x,y,r] of [[.115,-.135,.045],[.058,-.176,.012],[.431,.046,.022]])disc(c,bark,[x,y,.03],r,.021);
        }else{
          disc(c,gold,[-.255,-.04,-.028],.13);
          heart(c,wine,[-.255,-.03,-.048],.078,.18);
        }
      });
    }
    c.foil(cream,[0,-.336,0],[[-.5,-.247],[.5,-.247],[.5,.247],[-.5,.247]],.017,flat);
    c.post(brass,[-.084,.34,0],[-.084,.775,0],.015);
    c.foil(moored?sea:scarlet,[-.079,.74,0],[[0,0],[.32,.036],[.205,-.057],[.287,-.137],[0,-.13]],.02);
    c.orb(gold,[-.084,.775,0],[.067,.067,.067]);
  });
  if(!moored)return;
  // A rope wrapped twice around a short jetty bollard; the other end
  // follows the folds at the bow. A spray of riverside flowers leans in.
  c.nest([.97,-.06,-.22],[0,0,-.13],()=>{
    c.post(bark,[0,-.45,0],[0,.34,0],.123,.106);
    c.post(tan,[0,.332,0],[0,.366,0],.105);
    for(const r of [.043,.077])c.hoop(wood,[0,.367,0],r,.006,flat);
    for(const h of [.10,.17])c.hoop(gold,[0,h,0],.127,.038,flat);
    sprig(c,[0,.18,0],.39,-.72);
    sprig(c,[0,.18,0],.337,.61);
    flower(c,[.001,.353,.099],.156,rose);
  });
  c.pipe(gold,[[.616,.044,.371],[.715,.105,.365],[.894,.052,.327],[1.081,.044,.154],[1.117,.087,-.187]],.029);
  c.orb(brass,[.632,.062,.369],[.107,.115,.088]);
  for(const s of sides){
    c.pipe(sky,[[-.80,-.32,s*.17],[-.48,-.411,s*.331],[-.14,-.373,s*.35],
      [.24,-.437,s*.36],[.544,-.402,s*.281],[.682,-.308,s*.236],[.674,-.208,s*.215],[.597,-.179,s*.2]],.042);
    c.orb(ice,[-.791,-.254,s*.183],[.17,.094,.098],[0,0,-.48]);
  }
};

function lunch(c:Clay){
  const board:XY[]=[[-.89,.244],[-.72,.421],[.72,.421],[.89,.244],[.89,-.255],
    [.72,-.421],[-.72,-.421],[-.89,-.255]];
  c.pipe(wine,[[-.587,.279,0],[-.512,.472,0],[-.03,.863,0],[.03,.863,0],[.512,.472,0],[.587,.279,0]],.035,false,false);
  c.hoop(gold,[0,.85,0],.097,.024);
  c.foil(bark,zero,board,.19);
  for(const s of sides){
    c.foil(tan,[0,0,s*.102],board.map(([x,y])=>[x*.972,y*.951]),.028);
    c.foil(s>0?scarlet:plum,[0,0,s*.126],board.map(([x,y])=>[x*.896,y*.801]),.028);
    for(const x of [-.613,.613]){
      disc(c,gold,[x,.231,.149*s],.049);
      c.orb(bark,[x,.231,.161*s],[.046,.014,.015],[0,0,.32]);
    }
    c.nest([0,0,s*.15],[0,s>0?0:PI,0],()=>{
      for(const a of sides){
        diamond(c,light,[.58*a,-.054,0],.069,.102);
        diamond(c,cream,[.67*a,-.145,0],.027);
      }
    });
  }
  c.foil(cream,[0,-.045,.165],[[-.392,.02],[.392,.02],[.368,-.065],[.27,-.16],
    [.151,-.211],[.142,-.242],[-.142,-.242],[-.151,-.211],[-.27,-.16],[-.368,-.065]],.057);
  c.block(gold,[0,-.012,.181],[.844,.063,.084],.022);
  for(const s of sides){
    c.orb(rose,[s*.193,-.158,.199],[.088,.044,.03]);
    line(c,bark,.21,.015,[[s*.063,-.104],[s*.119,-.123],[s*.17,-.096]]);
  }
  for(const x of [-.165,0,.165])line(c,paper,.169,.022,[[x,.066],[x+.036,.13],[x,.203],[x+.011,.27]]);
  // The reverse is the night face of the hanging sign.
  disc(c,light,[-.12,0,-.157],.273);
  disc(c,plum,[-.007,.05,-.177],.221);
  for(const [x,y,r] of [[.234,.015,.085],[.386,.146,.054],[.389,-.15,.04]])c.star(gold,[x,y,-.2],r,.024);
  c.hoop(brass,[0,-.441,0],.082,.02,[0,PI/2,0]);
  c.lathe(gold,[0,-.639,0],[[0,.13],[.077,.108],[.121,.053],[.137,-.057],[.18,-.10],[.182,-.136],[0,-.136]]);
  c.hoop(scarlet,[0,-.665,0],.134,.016,flat);
  c.orb(wine,[0,-.763,0],[.125,.131,.125]);
  tie(c,[.431,.526,.05],.217,orange,-.36);
}

// 02. The blank strip on the right is a detachable stub. The actual punched
// ticket is cut across the toes and the heel, keeping all five holes open.
function punched(c:Clay){
  const upper:XY[]=[],lower:XY[]=[];
  for(const x of [-.692,-.242,.242,.692]){
    const outer=Math.abs(x)>.5;
    for(let j=0;j<=8;j++){
      const a=PI*j/8,u=x-(outer?.17:.185)*cos(a),v=outer?.31:.58,h=(outer?.224:.252)*sin(a);
      upper.push([u,v+h]);lower.push([u,v-h]);
    }
  }
  const edge=(row:XY[]):XY[]=>[[-.777,.437],...row.map(([x,y]):XY=>[x*.51-.224,y*.51]),[.373,.438]];
  const bottom=(row:XY[]):XY[]=>[[-.777,-.257],...row.map(([x,y]):XY=>[x*.51-.224,y*.51]),[.373,-.259]];
  const head=edge(upper),toes=edge(lower);
  const sole=bottom(pad.slice(4,11)),heel=bottom([...pad.slice(0,5).reverse(),...pad.slice(10).reverse()]);
  const sheets:XY[][]=[
    [...head,[.373,.577],[-.777,.577]],
    [...toes,...sole.reverse()],
    [...heel,[.373,-.577],[-.777,-.577]]
  ];
  for(const part of sheets)c.foil(cream,zero,part,.099);
  c.foil(cream,zero,[[-.777,.577],[-.868,.577],[-.934,.504],[-.934,.123],
    [-.866,.061],[-.852,0],[-.866,-.061],[-.934,-.123],[-.934,-.504],[-.868,-.577],[-.777,-.577]],.099);
}

// A one-way line, stamped on the reverse.
function route(c:Clay,z:number,dye:string){
  line(c,dye,z,.025,[[-.276,-.089],[-.082,-.089],[.067,.086],[.219,.086]],false);
  for(const [x,y] of [[-.276,-.089],[-.082,-.089],[.067,.086]]){
    disc(c,dye,[x,y,z],.063,.044);
    disc(c,paper,[x,y,z-.022],.03,.019);
  }
  c.foil(dye,[.217,.086,z],[[-.034,.079],[.103,0],[-.034,-.079]],.052);
}

export const ticket:Series=(c,pick)=>{
  if(pick===1)return blanket(c);
  c.nest(zero,[0,-.12,.139],()=>{
    const hole=pick===2,dye=hole?cream:ice,trim=hole?scarlet:sea;
    if(hole)punched(c);
    else c.foil(dye,zero,[[-.934,-.125],[-.839,-.061],[-.819,.012],[-.839,.061],[-.934,.125],
      [-.934,.5],[-.86,.577],[.373,.577],[.373,-.577],[-.86,-.577],[-.934,-.5]],.099);
    c.foil(trim,zero,[[.372,.577],[.838,.577],[.929,.502],[.929,.129],[.847,.069],[.82,0],
      [.847,-.069],[.929,-.129],[.929,-.503],[.838,-.577],[.372,-.577]],.098);
    for(const s of sides){
      for(const v of sides)c.block(trim,[-.234,.503*v,.05*s],[1.255,.048,.024],.004);
      for(let j=-3;j<=3;j++)c.block(paper,[.411,j*.151,s*.052],[.032,.084,.021],0);
      for(const y of [-.36,-.293,.302])c.block(light,[.63,y,s*.052],[.234,.032,.024],.005);
      if(hole)continue;
      disc(c,blue,[-.227,0,s*.052],.46,.025);
      disc(c,paper,[-.227,0,s*.068],.414,.02);
      c.star(gold,[.631,.048,s*.072],.157,.042,[0,0,s*.15]);
    }
    if(!hole){
      paw(c,[-.227,0,.094],.413,scarlet,-.21);
      c.nest([-.239,0,0],[0,0,.13],()=>route(c,-.109,sea));
      return;
    }
    // A short blue pass cord, fastened through a brass eyelet.
    disc(c,ink,[.639,0,0],.139,.131);
    for(const s of sides)c.hoop(gold,[.639,0,s*.059],.134,.026);
    c.pipe(blue,[[.639,0,0],[.677,.076,.141],[.973,.275,.172],[1.126,.201,.119],
      [1.17,.012,0],[1.09,-.152,-.144],[.813,-.116,-.159],[.651,-.052,-.141]],.038,true);
    tie(c,[.925,.166,.187],.167,sky,-.223);
  });
};

function blanket(c:Clay){
  c.nest(zero,[.035,-.08,-.066],()=>{
    c.block(blue,[0,.041,-.12],[1.72,1.04,.235],.117);
    c.block(sea,[0,-.059,.05],[1.77,1.068,.25],.119);
    c.block(cream,[0,.085,.148],[1.678,.729,.113],.054);
    for(const s of sides){
      paw(c,[.391*s,.084,.22],.344,s<0?wine:blue,-s*.16);
      c.block(gold,[s*.779,0,.208],[.036,.657,.031],.015);
      c.block(light,[s*.779,.026,-.225],[.039,.883,.036],.013);
      for(let i=0;i<11;i++)c.block(rose,[-.691+i*.138,s*.313+.085,.203],[.084,.027,.025],.012);
    }
    for(const y of [-.402,-.494])c.block(ice,[0,y,.159],[1.585,.037,.03],.012);
    for(let j=-5;j<=5;j++){
      const x=j*.138;
      c.pipe(j%2?sky:light,[[x-.035,-.542,.061],[x-.043,-.683+j*.005,.127],
        [x+.012,-.741+j*.005,.111],[x+.045,-.686,.054],[x+.035,-.531,-.005]],.023);
    }
    for(let j=-2;j<=2;j++){
      for(const s of sides){
        diamond(c,j%2?sky:ice,[.241*j,s*.114,-.237],.091,.098);
        diamond(c,j%2?ice:sky,[.241*j,s*.339,-.237],.091,.098);
      }
    }
  });
}

// 03. Keep the two layers apart at the opening so the lining shows.
export const pocket:Series=(c,pick)=>{
  if(pick===1)return medal(c);
  const occupied=pick===2,cloth=occupied?sea:rose,edge=occupied?blue:wine,lining=occupied?sky:blush;
  const pattern:XY[]=[[-.726,.398],[-.691,-.367],[-.647,-.503],[-.527,-.627],[-.317,-.709],
    [0,-.748],[.317,-.709],[.527,-.627],[.647,-.503],[.691,-.367],[.726,.398]];
  c.nest(zero,[.116,-.081,.07],()=>{
    c.foil(edge,[0,.046,-.121],pattern,.14);
    c.foil(lining,[0,.043,-.054],pattern,.075);
    c.foil(cloth,[0,-.062,.12],pattern,.224);
    c.foil(edge,[0,-.03,-.017],pattern.map(([x,y])=>[x*.988,Math.min(y,.137)]),.113);
    for(const s of sides)c.block(edge,[s*.688,.207,-.013],[.047,.349,.148],.021);
    c.block(lining,[0,.292,.162],[1.509,.228,.257],.072);
    c.block(cream,[0,.368,.292],[1.437,.035,.026],.008);
    c.block(edge,[0,.228,.284],[1.407,.032,.022],.008);
    c.block(lining,[0,.398,-.107],[1.469,.173,.219],.077);
    // Short raised stitches, slightly irregular tension around the curves.
    const rim:Vec[]=pattern.map(([x,y])=>[x,y-.062,.217]);
    c.pipe(edge,rim,.043,false,false);
    for(let j=0;j<pattern.length-1;j++){
      const [x,y]=pattern[j],[u,v]=pattern[j+1];
      const steps=Math.max(1,Math.round(Math.hypot(u-x,v-y)/.137));
      for(let i=0;i<steps;i++){
        const point=(t:number):Vec=>[(x+(u-x)*t)*.877,(y+(v-y)*t)*.883-.056,.238];
        c.post(cream,point((i+.12)/steps),point((i+.72)/steps),.016);
      }
    }
    if(occupied){
      // The fifth pocket has been signed for.
      paw(c,[0,-.208,.256],.411,blush,.12);
      c.nest([-.095,.616,.03],[0,0,.137],()=>{
        for(const s of sides){
          c.foil(snow,[s*.253,.161,0],[[-.151,0],[.155,0],[s*.104,.32]],.204);
          c.foil(rose,[s*.253,.214,.105],[[-.079,0],[.079,0],[s*.08,.183]],.019);
        }
        c.orb(snow,zero,[.914,.679,.548]);
        for(const s of sides){
          line(c,ink,.243,.019,[[s*.079,.053],[s*.16,.012],[s*.23,.044]]);
          c.orb(blush,[s*.259,-.024,.221],[.122,.068,.05]);
        }
        heart(c,wine,[0,-.003,.284],.052);
        line(c,bark,.277,.013,[[-.076,-.064],[-.044,-.081],[0,-.048],[.047,-.08],[.076,-.064]]);
      });
      for(const s of sides){
        c.orb(snow,[s*.313,.379,.267],[.267,.218,.249]);
        for(const v of sides)c.orb(blush,[s*.313+v*.055,.331,.364],[.025,.073,.021]);
      }
      c.pipe(cream,[[.565,.321,-.064],[.79,.546,-.128],[.86,.79,-.214],[.74,.855,-.224],[.649,.772,-.179]],.071);
      disc(c,tan,[.106,-.136,-.216],.359,.073);
      disc(c,cream,[.106,-.136,-.254],.311,.041);
      paw(c,[.106,-.136,-.29],.287,scarlet,-.21);
    }else{
      c.pipe(wine,[[.649,.245,.228],[.88,.403,.073],[.832,.649,.105],[.663,.692,.11],
        [.603,.572,.152],[.784,.524,.227],[.879,.614,.24],[.958,.686,.16]],.021);
      // A translucent-looking sugar button, sewn across the reversible flap.
      disc(c,plum,[0,-.093,.236],.401,.046);
      disc(c,sky,[0,-.093,.268],.371,.048);
      c.hoop(ice,[0,-.093,.29],.302,.039);
      for(const x of [-.102,.102]){
        for(const y of [-.193,.007])disc(c,blue,[x,y,.301],.05,.025);
        c.pipe(cream,[[x,-.193,.297],[0,-.093,x<0?.356:.33],[-x,.007,.296]],.024);
      }
      tie(c,[-.453,.266,.319],.234,gold,.37);
      for(let j=-2;j<=2;j++){
        c.block(blush,[.206*j,-.067,-.192],[.063,.921,.024],.009);
        c.block(blush,[0,j*.147,-.201],[1.218,.05,.021],.008);
      }
      c.foil(cream,[0,-.02,-.231],[[-.293,.2],[.31,.2],[.31,-.156],[.11,-.156],[0,-.224],[-.293,-.156]],.049,[0,0,.112]);
      heart(c,scarlet,[0,-.028,-.261],.137,.124);
    }
  });
};

function medal(c:Clay){
  for(const s of sides)c.nest([.141*s,.451,s*.013],[0,0,-.32*s],()=>{
    c.block(blue,zero,[.456,.687,.118],.029);
    for(const v of sides){
      c.block(scarlet,[0,0,v*.06],[.217,.639,.019],0);
      for(const x of [-.153,.153])c.block(gold,[x,0,v*.061],[.027,.643,.022],0);
    }
  });
  c.block(brass,[0,.789,0],[1.058,.152,.181],.039);
  c.block(gold,[0,.79,.077],[.977,.086,.065],.02);
  c.nest([0,-.274,.056],[0,0,-.15],()=>{
    disc(c,brass,zero,.556,.165);
    disc(c,plum,[0,0,.088],.485,.034);
    c.hoop(gold,[0,0,.088],.529,.049);
    const pts:Vec[]=Array.from({length:10},(_,j)=>{
      const a=j*PI/5+(j===0?.088:0),r=j%2?.308:.697;
      return [r*sin(a),r*cos(a),.14];
    });
    for(let j=0;j<pts.length;j++)fold(c,j%2?light:gold,pts[j],pts[(j+1)%10],[0,0,.313],.045);
    c.orb(scarlet,[0,0,.317],[.256,.256,.145]);
    c.orb(paper,[-.042,.042,.38],[.046,.052,.023]);
    c.hoop(light,[0,0,.315],.143,.022);
    disc(c,tan,[0,0,-.085],.467,.05);
    c.hoop(gold,[0,0,-.11],.41,.018);
    diamond(c,brass,[0,0,-.127],.208,.337);
    c.block(bark,[.26,0,-.142],[.101,.181,.125],.032);
    c.pipe(cream,[[.274,.03,-.181],[.274,-.01,-.195],[-.246,-.01,-.191],[-.296,.041,-.149],
      [-.196,.052,-.112]],.022,false,false);
  });
}
