import type {Clay,Vec,XY} from '../../voyage/pocket/recipe.ts';
import type {Moment,Remnant} from './prop.ts';

const {PI,sin,cos,min,max}=Math,zero:Vec=[0,0,0],flat:Vec=[PI/2,0,0],sides=[-1,1];
const milk='#fff2ce',white='#ffffef',honey='#ffbd50',light='#ffea91',bronze='#b26234';
const timber='#944732',cedar='#c77143',peach='#ffae67',berry='#ce3b44',coral='#ff7252';
const blue='#2557a3',water='#3bbaee',ice='#96f6ff',mint='#abe66a',jade='#19876d';
const ink='#292447',night='#303768',teal='#2879a1',rose='#f07b93',ruby='#923754';
const plum='#492e65',iris='#815096',lilac='#d695fa',mauve='#663654';

function ease(x:number){
  const t=min(1,max(0,x));
  return t*t*(3-2*t);
}
const age=(m:Moment)=>m.still?6:m.age;
const wind=(m:Moment)=>m.still?0:sin(2.6*m.time)*(.25+.75*m.near);

// Turn a profile with small flat end faces. Keep all rings away from the
// rotation axis, including the tip of each drop and the toes of the feet.
function turned(c:Clay,dye:string,at:Vec,profile:XY[],rot=zero){
  c.nest(at,rot,()=>{
    const [a,y]=profile[0],[b,h]=profile[profile.length-1];
    const core=min(.008,a*.65,b*.65);
    c.lathe(dye,zero,[[core,y],...profile,[core,h]]);
    c.post(dye,[0,y,0],[0,h,0],core);
  });
}
function bead(c:Clay,dye:string,at:Vec,r:number,h=r){
  turned(c,dye,at,[[.22*r,-h],[.74*r,-.68*h],[r,0],[.74*r,.68*h],[.22*r,h]]);
}
function sparkle(c:Clay,dye:string,at:Vec,r:number,rot=zero){
  const w=r*.24;
  c.foil(dye,at,[[0,r],[w,w],[r*.78,0],[w,-w],[0,-r],[-w,-w],[-r*.78,0],[-w,w]],r*.24,rot);
}
function waterPearl(c:Clay,r:number){
  turned(c,water,zero,[[.24*r,-r],[.78*r,-.73*r],[r,-.16*r],[.9*r,.39*r],[.18*r,1.48*r],[.07*r,1.58*r]]);
  bead(c,ice,[-.38*r,.26*r,.79*r],r*.26,r*.38);
  bead(c,white,[.3*r,-.42*r,r*.88],.14*r);
  sparkle(c,white,[.26*r,.24*r,-.91*r],.36*r);
}
function wing(c:Clay,at:Vec,s:number){
  c.nest(at,[0,s<0?PI:0,0],()=>{
    c.foil(honey,zero,[[0,.05],[.12,.065],[.22,.115],[.31,.21],[.29,.11],[.235,.035],
      [.273,.045],[.239,-.011],[.155,-.058],[.2,-.06],[.132,-.105],[.042,-.11],[0,-.075]],.065);
    for(const f of sides){
      c.foil(milk,[0,0,f*.034],[[.025,.022],[.13,.038],[.262,.135],[.195,.044],[.108,-.003],[.04,-.019]],.012);
      c.foil(peach,[0,0,f*.034],[[.031,-.04],[.11,-.032],[.205,.005],[.128,-.051],[.045,-.073]],.012);
    }
  });
}

export const sunny:Remnant=(add,answer)=>{
  if(answer===1){
    add('晴铃·汤埠',zero,c=>{
      // A narrow ledge fixed to two rear posts, with a striped canvas roof.
      for(const s of sides){
        const x=s*.425;
        c.block(timber,[x,.685,-.206],[.097,1.37,.098],.012);
        c.block(cedar,[x,.154,.193],[.094,.308,.094],.012);
        for(const z of [-.206,.193]){
          c.block(blue,[x,.055,z],[.126,.11,.127],.016);
          c.block(honey,[x,.105,z],[.131,.023,.13],.006);
        }
        c.post(cedar,[x,1.02,-.21],[x,1.284,.198],.033);
        c.block(timber,[x,1.303,0],[.08,.072,.63],.01);
        for(const y of [1.015,1.066])c.block(coral,[x,y,-.206],[.124,.046,.123],.014);
      }
      c.block(cedar,[0,.231,-.015],[.925,.103,.447],.014);
      c.block(peach,[0,.308,0],[1.11,.09,.69],.024);
      c.block(blue,[0,.29,0],[1.116,.03,.695],.008);
      c.block(cedar,[0,1.3,.055],[1.073,.076,.075],.015);
      for(let i=-3;i<=3;i++){
        const x=i*.16,dye=i%2?milk:honey;
        c.block(dye,[x,1.396,-.042],[.161,.054,.753],.012,[.227,0,0]);
        c.foil(i%2?'#ffdfab':'#f98432',[x,1.323,.323],
          [[-.08,.018],[.08,.018],[.08,-.057],[.056,-.099],[0,-.118],[-.056,-.099],[-.08,-.057]],.042);
        if(!(i%2))c.star(milk,[x,1.269,.345],.036,.012);
      }
      c.post(blue,[-.57,1.479,-.408],[.57,1.479,-.408],.033);
      // The deep bowl has a pale interior and a visible dark foot.
      c.post(blue,[0,.353,.044],[0,.402,.044],.144,.136);
      c.hoop(honey,[0,.382,.044],.14,.011,flat);
      c.lathe(milk,[0,0,.044],[[.072,.386],[.163,.4],[.241,.458],[.293,.54],[.32,.615],
        [.305,.631],[.279,.58],[.237,.504],[.126,.437],[.072,.434],[.072,.386]]);
      c.post(milk,[0,.386,.044],[0,.434,.044],.086);
      c.hoop(blue,[0,.613,.044],.309,.023,flat);
      c.hoop(blue,[0,.547,.044],.296,.012,flat);
      c.hoop(honey,[0,.523,.044],.282,.008,flat);
      c.post(water,[0,.558,.044],[0,.575,.044],.27,.28);
      for(let i=0;i<8;i++){
        const t=i*PI/4;
        sparkle(c,blue,[.26*sin(t),.478,.044+.26*cos(t)],.033,[-.6,t,0]);
      }
      c.hoop(berry,[0,1.222,.055],.061,.018);
    });
    const hinge:Vec=[0,1.173,.055];
    const chime=(m:Moment)=>{
      const t=age(m)-.47;
      return t<0?.029*wind(m):t<1.55?.366*sin(4*PI*t/1.55)*(1-ease(t/1.55)):0;
    };
    add('铜铃',hinge,c=>{
      c.hoop(honey,zero,.039,.012,[0,PI/2,0]);
      c.lathe('#f29833',zero,[[.032,-.022],[.094,-.046],[.126,-.104],[.145,-.212],[.202,-.28],
        [.193,-.301],[.166,-.271],[.124,-.203],[.092,-.101],[.029,-.053],[.032,-.022]]);
      c.hoop(honey,[0,-.283,0],.198,.019,flat);
      c.hoop(bronze,[0,-.224,0],.156,.012,flat);
      c.hoop(light,[0,-.081,0],.117,.012,flat);
      for(const f of sides)c.star(milk,[0,-.155,f*.137],.057,.017,[-f*.18,0,0]);
    },m=>({turn:[0,0,chime(m)]}));
    add('铃舌',hinge,c=>{
      c.post(bronze,zero,[0,-.332,0],.017);
      bead(c,berry,[0,-.332,0],.058);
      c.hoop(honey,[0,-.329,0],.057,.008,flat);
    },m=>({turn:[0,0,.79*chime(m)-.67*chime({...m,age:m.age-.12})]}));
    add('檐雨',[.214,1.153,.304],c=>waterPearl(c,.055),m=>{
      const t=ease((age(m)-.1)/.42);
      return {move:[0,-.498*t*t,-.037*t],scale:1-.56*ease((age(m)-.49)/.13)+.055*wind(m)*(1-t)};
    });
    add('涟漪',[.126,.581,.156],c=>{
      c.hoop(ice,zero,.103,.009,flat);
      c.hoop(white,[-.007,.002,-.007],.06,.006,flat);
    },m=>({visible:age(m)>.49,scale:.08+.92*ease((age(m)-.49)/.66)}));
    return;
  }
  add('晴铃·雨后',zero,c=>{
    c.foil('#45b8d9',[0,.016,0],[[-.58,.19],[-.54,.04],[-.4,-.067],[-.41,-.196],[-.187,-.36],
      [.158,-.29],[.39,-.145],[.595,.03],[.622,.203],[.54,.327],[.415,.341],[.357,.44],
      [.177,.488],[.068,.432],[-.075,.468],[-.283,.393],[-.477,.403],[-.593,.326]],.032,flat);
    for(const s of sides){
      c.hoop(ice,[s*.248,.037,.293],.135,.009,flat);
      sparkle(c,white,[s*.464,.038,.204],.054,flat);
    }
    c.nest([-.063,0,-.076],zero,()=>{
      turned(c,coral,zero,[[.225,.03],[.252,.067],[.315,.452],[.315,.472]]);
      c.post(berry,[0,.424,0],[0,.514,0],.365,.373);
      c.hoop(peach,[0,.52,0],.348,.032,flat);
      c.post(timber,[0,.507,0],[0,.53,0],.321);
      c.hoop(honey,[0,.385,0],.307,.017,flat);
      c.hoop(peach,[0,.117,0],.261,.015,flat);
      for(let i=0;i<10;i++){
        const a=i*PI/5;
        c.nest([.29*sin(a),.262,.29*cos(a)],[0,a,0],()=>{
          c.foil(milk,zero,[[0,.086],[.054,.003],[0,-.08],[-.054,.003]],.014,[.16,0,0]);
          sparkle(c,berry,[0,0,.011],.042,[.16,0,0]);
        });
      }
      c.post(jade,[0,.51,0],[.05,.826,.009],.036,.03);
      c.post(jade,[.05,.823,.009],[-.056,1.123,.021],.032,.024);
      for(const s of sides){
        leaf(c,[.027,.676+s*.058,0],s,.43);
        c.nest([0,.547,.06],[0,s*.8,0],()=>leaf(c,zero,-s,.32));
      }
      c.post(jade,[.02,.576,-.068],[.376,.935,-.09],.021);
      bead(c,berry,[.383,.955,-.09],.095,.121);
      c.hoop(peach,[.383,.956,-.09],.093,.012,flat);
    });
  });
  add('晴天花',[-.119,1.123,-.055],c=>{
    c.nest(zero,[-.4,-.13,.11],()=>{
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        c.nest(zero,[0,0,a],()=>{
          c.foil(i%2?milk:light,[0,.006,0],[[-.048,.043],[-.101,.178],[-.1,.26],[-.058,.311],[0,.295],
            [.046,.32],[.103,.266],[.105,.193],[.05,.052]],.092,[.13,0,0]);
          sparkle(c,honey,[0,.179,.077],.062,[.13,0,0]);
        });
      }
      bead(c,jade,[0,0,-.051],.134,.126);
      bead(c,honey,[0,0,.068],.133,.133);
      for(let i=0;i<7;i++)bead(c,'#f58724',[.081*sin(i*.898),.081*cos(i*.898),.167],.019);
      sparkle(c,milk,[0,0,.201],.041);
    });
  },m=>({turn:[0,.12*wind(m),.06*wind(m)+.09*sin(5*age(m))*ease(age(m)/.4)*(1-ease(age(m)/3))]}));
  for(const s of sides){
    add('嫩芽'+s,[s*.245,.04,.315],c=>{
      c.post(jade,zero,[0,.241,0],.019,.014);
      for(const k of sides)leaf(c,[0,.158,0],k,.161);
      c.post(mint,[0,.212,0],[0,.242,0],.044,.089);
      c.hoop(jade,[0,.244,0],.077,.013,flat);
      c.nest([0,.319,0],zero,()=>waterPearl(c,.082));
    },m=>{
      const t=ease((age(m)-(s+1)*.235)/1.25);
      return {scale:.45+.55*t,turn:[0,0,-s*(.9-.84*t)+.074*wind(m)]};
    });
  }
};

function leaf(c:Clay,at:Vec,s:number,l:number){
  c.nest(at,[0,s<0?PI:0,0],()=>{
    const shape:XY[]=[[0,0],[.12,.26],[.35,.43],[.65,.448],[1,.34],[.74,.081],[.44,-.03],[.16,-.052]];
    c.foil(s>0?'#68bf46':'#37ae79',zero,shape.map(([x,y])=>[x*l,y*l]),l*.133);
    for(const f of sides)c.foil(mint,[0,0,f*l*.068],[[0,0],[.44*l,.216*l],[.86*l,.318*l],[.43*l,.139*l]],l*.021);
  });
}

// The station uses the same winged dial for the seat and the lanterns.
function compass(c:Clay,at:Vec){
  c.nest(at,zero,()=>{
    c.post(night,[0,0,-.045],[0,0,.045],.252);
    c.hoop(honey,zero,.244,.026);
    for(const s of sides){
      wing(c,[s*.209,0,0],s);
      c.hoop(peach,[0,0,s*.045],.217,.009);
      c.hoop(teal,[0,0,s*.046],.146,.009);
      for(let i=0;i<12;i++){
        const t=i*PI/6;
        sparkle(c,i%3?light:rose,[.183*sin(t),.183*cos(t),s*.048],i%3?.017:.034,[0,0,-t]);
      }
      sparkle(c,milk,[0,0,s*.055],.105,[0,0,.78]);
      c.foil(s===1?honey:rose,[0,0,s*.081],[[0,.201],[.039,.016],[0,-.125],[-.039,.016]],.021,[0,0,-s*.5]);
      c.post(ruby,[0,0,.08*s],[0,0,.106*s],.04);
    }
  });
}

export const eve:Remnant=(add,answer)=>{
  if(answer===1){
    add('伊芙琳·歇脚',zero,c=>{
      for(const s of sides){
        const x=s*.42;
        for(const f of sides){
          const z=-.133+f*.176;
          c.post(night,[x*1.114,.016,z],[x,.418,z],.049,.066);
          c.post(honey,[x*1.11,0,z],[x*1.11,.079,z],.065,.058);
          c.hoop(peach,[x*1.045,.265,z],.061,.012,flat);
        }
        c.post(night,[x,.341,-.303],[s*.375,.828,-.345],.05,.038);
        bead(c,honey,[s*.375,.824,-.345],.06,.071);
        c.hoop(light,[s*.375,.824,-.345],.059,.011,flat);
        c.post(honey,[s*.382,.755,-.328],[s*.136,.927,-.328],.024);
      }
      c.block(night,[0,.375,-.135],[1.108,.114,.529],.043);
      c.block(honey,[0,.429,-.135],[1.135,.039,.542],.019);
      c.block(teal,[0,.489,-.135],[1.121,.121,.538],.057);
      c.block('#67c7d8',[0,.476,-.135],[1.131,.019,.546],.009);
      c.block(night,[0,.685,-.342],[.838,.122,.087],.023);
      for(let i=-3;i<=3;i++){
        sparkle(c,honey,[.136*i,.373,.134],.037);
        c.star(ice,[.126*i,.551,-.14+.053*sin(i*1.6)],.034,.009,flat);
        sparkle(c,light,[.116*i,.685,-.388],.03);
      }
      compass(c,[0,.958,-.33]);
      // Low tilted stones make all three slots legible from a shallow angle.
      for(let i=-1;i<=1;i++){
        c.nest([i*.378,.124,.326],[-.97,0,0],()=>{
          c.block(ink,zero,[.365,.34,.08],.038);
          c.block(honey,[0,0,.041],[.343,.319,.026],.013);
          c.block(night,[0,0,.053],[.307,.282,.026],.013);
          c.hoop(i?teal:peach,[0,0,.067],.111,.01);
          if(i)c.star(i===-1?peach:teal,[0,0,.072],.093,.017);
        });
      }
    });
    for(const s of sides){
      add('候星'+s,[s*.378,.196,.376],c=>{
        c.nest(zero,[-.97,0,0],()=>{
          c.star(honey,zero,.099,.019);
          c.star(milk,[0,0,.011],.074,.019);
          for(const f of sides)sparkle(c,light,[f*.124,.096,0],.031);
        });
      },m=>{
        const t=age(m)-(s<0?.1:2.38),jump=t>=.83?0:sin(PI*ease(t/.83));
        return {visible:t>=0,scale:.13+.87*ease(t/.42)+jump*.18,
          move:[0,(.118+.06*m.near)*jump,0],turn:[0,2*PI*ease(t/.83),0]};
      });
    }
    return;
  }

  // A street of three individual roof lanterns follows the bend in the path.
  // The right-hand pane is physically closer to the traveller.
  const panes:Vec[]=[[-.421,.76,-.207],[0,1.037,-.03],[.421,.689,.204]];
  function arch(c:Clay,dye:string,r:number,d:number){
    const outline:XY[]=[[-r,-.184],[r,-.184]];
    for(let i=0;i<=10;i++)outline.push([r*cos(PI*i/10),.064+r*sin(PI*i/10)]);
    c.foil(dye,zero,outline,d);
  }
  add('伊芙琳·窗灯',zero,c=>{
    for(const [x,y,z] of panes){
      turned(c,night,[x,0,z],[[.155,0],[.157,.037],[.113,.068],[.085,.142],[.052,.171],[.048,y-.29],[.095,y-.237],[.095,y-.202]]);
      c.hoop(honey,[x,.068,z],.117,.016,flat);
      c.hoop(honey,[x,y-.254,z],.083,.018,flat);
      c.post(teal,[x,.149,z],[x,y-.29,z],.059,.055);
      c.nest([x,y,z],zero,()=>{
        arch(c,night,.188,.204);
        arch(c,honey,.161,.226);
        arch(c,'#643c68',.137,.235);
        c.block(rose,[0,-.192,0],[.408,.055,.274],.019);
        c.block(honey,[0,-.167,0],[.413,.023,.28],.01);
        for(const s of sides){
          c.block(bronze,[0,-.047,s*.134],[.299,.023,.028],.004);
          c.block(bronze,[0,.005,s*.134],[.021,.346,.028],.005);
          c.post(teal,[s*.133,.194,0],[0,.312,0],.04);
          c.post(night,[s*.212,.157,0],[0,.321,0],.04);
          c.block(honey,[s*.11,.235,0],[.292,.034,.294],.009,[0,0,-s*.641]);
          c.block(teal,[s*.115,.265,0],[.318,.05,.277],.021,[0,0,-s*.641]);
          sparkle(c,milk,[s*.182,-.052,0],.078,[0,PI/2,0]);
        }
        c.hoop(honey,[0,.38,0],.055,.014);
        sparkle(c,light,[0,.386,0],.043);
      });
    }
    for(const s of sides){
      const [x,,z]=panes[1+s];
      c.pipe(honey,[[x,.391,z],[s*.25,.327,z*.5],[s*.13,.336,-.029],[0,.496,-.03],[s*.23,.462,z*.5]],.021,true);
      c.hoop(rose,[s*.227,.39,z*.5],.07,.016);
      sparkle(c,milk,[s*.227,.39,z*.5],.059);
    }
  });
  for(const [i,at] of panes.entries()){
    add('暖窗'+i,at,c=>{
      arch(c,'#ffce61',.133,.242);
      for(const s of sides){
        for(const f of sides)c.block(light,[.063*f,-.106,s*.122],[.095,.081,.008],.003);
        c.star(white,[.059,.059,.13*s],.049,.017);
      }
    },m=>({visible:age(m)>.41+i*1.09}));
  }
  add('金点',zero,c=>{
    bead(c,honey,zero,.049);
    sparkle(c,white,[0,0,.038],.092);
    sparkle(c,light,[-.079,.036,.003],.025);
    sparkle(c,milk,[.058,-.064,-.011],.03);
  },m=>{
    const t=max(0,(age(m)-.41)/1.09),i=min(1,Math.floor(t)),u=ease((t-i-.2)/.8);
    const [x,y,z]=panes[i],[a,b,d]=panes[i+1],lift=sin(u*PI);
    return {move:[x+(a-x)*u-.063,y+(b-y)*u+.055+.205*lift+.018*wind(m),z+(d-z)*u+.181+.054*lift],
      scale:.8+.25*lift+.07*wind(m)};
  });
};

function sword(c:Clay,lit:boolean){
  // A brass chape and two long inlaid edges follow the tapered sheath.
  const metal=lit?light:bronze,z=lit?.053:.049;
  if(!lit){
    c.foil(plum,zero,[[0,0],[.061,.073],[.082,.677],[-.082,.677],[-.061,.073]],.096);
    c.foil(honey,zero,[[0,-.016],[.066,.052],[.067,.129],[0,.09],[-.067,.129],[-.066,.052]],.108);
    c.block(iris,[0,.649,0],[.191,.065,.127],.015);
    c.post(ink,[0,.699,0],[0,.994,0],.042);
    for(let i=0;i<6;i++)c.hoop(i%2?ruby:rose,[0,.746+i*.038,0],.041,.012,[1.39,0,0]);
    c.post(honey,[0,.956,0],[0,1.005,0],.058,.05);
    c.hoop(honey,[0,1.046,0],.056,.017);
    sparkle(c,lilac,[0,1.046,0],.051);
    for(const s of sides){
      c.foil(honey,zero,[[0,.726],[s*.085,.717],[s*.192,.769],[s*.166,.685],[s*.087,.659],[0,.666]],.115);
      sparkle(c,ruby,[0,.694,s*.064],.082);
      sparkle(c,rose,[0,.694,s*.076],.053);
      c.foil(iris,[0,0,s*.049],[[0,.131],[.034,.446],[0,.59],[-.034,.446]],.013);
      for(let i=0;i<3;i++)sparkle(c,peach,[0,.282+i*.117,s*.055],i===1?.051:.025);
    }
    c.hoop(honey,[.15,.717,0],.039,.011,[.15,.23,0]);
    c.post(rose,[.172,.712,0],[.244,.47,.053],.011);
    bead(c,honey,[.244,.47,.053],.029);
    c.post(ruby,[.244,.457,.053],[.288,.335,.079],.018,.05);
    c.post(honey,[.247,.45,.055],[.252,.427,.06],.026,.028);
  }
  for(const f of sides)for(const s of sides){
    c.foil(metal,[0,0,f*z],[[s*.048,.092],[s*.063,.089],[s*.085,.635],[s*.063,.638]],.011);
    if(lit){
      sparkle(c,white,[s*.074,s>0?.511:.203,f*.066],s>0?.072:.041);
      sparkle(c,light,[0,.4,f*.063],.052);
    }
  }
}

export const verna:Remnant=(add,answer)=>{
  if(answer===1){
    const tip:Vec=[-.08,.491,.026],angle:Vec=[-.51,0,.437];
    add('薇尔娜·空位',zero,c=>{
      for(const s of sides){
        for(const f of sides){
          const x=s*.497,z=-.098+f*.176;
          c.block(timber,[x,.197,z],[.1,.394,.094],.013);
          c.block(mauve,[x,.066,z],[.12,.132,.113],.018);
          c.block(honey,[x,.121,z],[.127,.025,.118],.006);
        }
        c.block(mauve,[s*.497,.656,-.277],[.089,.602,.09],.016);
        c.post(peach,[s*.497,.94,-.277],[s*.497,.984,-.277],.07,.062);
        bead(c,ruby,[s*.497,1.008,-.277],.06);
        c.block(timber,[0,.32,-.098+.173*s],[1.085,.09,.087],.012);
        c.block(cedar,[0,.421,-.098+.143*s],[1.288,.11,.278],.022);
        c.block(peach,[0,.403,-.098+.143*s],[1.293,.022,.284],.009);
      }
      c.block(cedar,[0,.754,-.266],[1.103,.21,.084],.023);
      c.block(peach,[0,.817,-.266],[1.111,.022,.093],.006);
      for(const f of sides){
        for(let i=-3;i<=3;i++)sparkle(c,i%2?timber:honey,[i*.14,.733,-.266+f*.045],.049);
        c.post(honey,[f*.486,.742,-.316],[f*.486,.742,-.205],.024);
      }
      // The cloth marks the occupied half. The second half stays bare.
      c.block(iris,[-.319,.486,-.094],[.411,.038,.588],.017);
      c.foil(plum,[-.319,.487,.195],[[-.209,.01],[.203,.01],[.203,-.169],[.035,-.298],[-.203,-.223]],.033);
      c.foil(iris,[-.319,.487,.215],[[-.177,.012],[.175,.012],[.175,-.155],[.027,-.259],[-.177,-.198]],.012);
      sparkle(c,honey,[-.313,.372,.222],.084);
      for(const s of sides)sparkle(c,lilac,[-.313+s*.108,.37,.222],.037);
      c.nest(tip,angle,()=>sword(c,false));
    });
    add('剑鞘描金',tip,c=>c.nest(zero,angle,()=>sword(c,true)),m=>({visible:age(m)>.28}));
    add('剑光',tip,c=>{
      sparkle(c,white,zero,.091);
      sparkle(c,light,[.084,.064,0],.035);
    },m=>{
      const t=ease((age(m)-.2)/1.1);
      return {visible:t>0&&t<1,move:[.022-.218*t,.148+.48*t,.035-.288*t],
        scale:.08+sin(t*PI)*(.82+.18*m.near),turn:[0,0,t*PI]};
    });
    for(const s of sides){
      add('相倚'+s,[s*.239,s<0?.018:.031,-.166],c=>{
        c.foil(s<0?ink:plum,zero,[[-.074,-.12],[.08,-.12],[.067,.194],[.132,.356],[.096,.352],
          [.14,.495],[.091,.459],[.103,.578],[.066,.631],[.026,.648],[-.056,.646],[-.11,.594],
          [-.093,.485],[-.145,.521],[-.093,.388],[-.136,.409],[-.064,.198]],.022,flat);
        c.foil(s<0?plum:iris,[0,.012,0],[[-.074,.351],[0,.453],[.086,.357],[.016,.393]],.005,flat);
        sparkle(c,lilac,[0,.016,.544],.045,flat);
      },m=>{
        const t=ease((age(m)-.67-(s+1)*.196)/1.94);
        return {turn:[0,s*(.294-.532*t),0]};
      });
    }
    return;
  }

  add('薇尔娜·晚汤',zero,c=>{
    // Cross-legged supper table with a plum-coloured runner.
    for(const s of sides){
      for(const f of sides){
        const z=.206*s;
        c.post(timber,[f*.478,.048,z],[-f*.322,.443,z],.046,.048);
        c.block(mauve,[f*.473,.041,z],[.155,.082,.142],.022);
      }
      c.post(iris,[0,.275,.144*s],[0,.275,.272*s],.076,.07);
      sparkle(c,honey,[0,.275,.275*s],.063);
      c.block(cedar,[0,.43,s*.208],[1.102,.064,.121],.012);
    }
    c.block(timber,[0,.494,0],[1.29,.092,.668],.034);
    c.block(peach,[0,.512,0],[1.306,.026,.676],.01);
    c.block(iris,[0,.542,0],[1.12,.021,.692],.009);
    for(const s of sides){
      c.block(ruby,[0,.451,.342*s],[1.119,.188,.026],.011);
      c.block(honey,[0,.391,.342*s],[1.118,.021,.03],.008);
      for(let i=-3;i<=3;i++)sparkle(c,i%2?peach:milk,[i*.147,.465,s*.357],.043);
    }
    for(const s of sides)c.nest([s*.306,.55,.018*s],zero,()=>{
      const bowl=s<0?plum:milk,trim=s<0?lilac:ruby;
      c.post(trim,[0,0,0],[0,.043,0],.129,.113);
      turned(c,bowl,zero,[[.083,.038],[.149,.055],[.203,.11],[.249,.19],[.258,.244],[.248,.252]]);
      c.hoop(honey,[0,.219,0],.255,.013,flat);
      c.hoop(trim,[0,.253,0],.243,.016,flat);
      turned(c,bowl,zero,[[.242,.26],[.233,.284],[.184,.309],[.127,.327],[.082,.356],[.044,.364]]);
      c.hoop(honey,[0,.288,0],.225,.011,flat);
      c.post(trim,[0,.346,0],[0,.384,0],.071,.049);
      c.hoop(honey,[0,.424,0],.052,.016);
      sparkle(c,trim,[0,.424,0],.043);
      for(let i=0;i<10;i++){
        const t=i*PI/5;
        c.nest([.232*sin(t),.16,.232*cos(t)],[0,t,0],()=>{
          sparkle(c,trim,zero,i%2?.033:.056,[-.483,0,0]);
        });
      }
    });
  });
  // The violet wisp rounds the near rim, climbs above the lids, then drops
  // through the second handle. Each bead follows the same path with a lag.
  for(let i=0;i<3;i++){
    add('紫影'+i,zero,c=>{
      const r=i===0?.069:.041;
      bead(c,i===0?plum:iris,zero,r);
      sparkle(c,i===0?lilac:milk,[0,0,r],r*.94);
      sparkle(c,i===0?lilac:milk,[0,0,-r],r*.94);
      if(!i)for(const s of sides)c.foil(iris,zero,[[s*.012,.046],[s*.073,.106],[s*.056,.024]],.062);
    },m=>{
      const t=age(m)-.11*i,loop=ease(t/1.64),flight=ease((t-1.64)/1.16),a=1.39+loop*PI*1.56;
      const r=.164+.145*ease(t/.69);
      const x=-.306+r*cos(a),z=-.018+r*sin(a);
      return {move:[x+(.306-x)*flight,.578+.365*loop+.028*flight+.243*sin(PI*flight),z+(.018-z)*flight],
        scale:(.33+.67*ease(t/.41)-.4*flight)*(1+.07*wind(m)),visible:!i||flight<1};
    });
  }
  for(const s of sides){
    add('热汤'+s,[s*.306,.84,s*.018],c=>{
      c.foil('#fff2d8',zero,[[-.018,0],[.027,.071],[.099,.153],[.103,.189],[.06,.253],
        [.009,.318],[.005,.376],[.051,.478],[-.036,.397],[-.051,.337],[-.038,.282],
        [.038,.19],[.035,.156],[-.019,.077]],.032);
      sparkle(c,white,[.098,.365,0],.047);
    },m=>{
      const t=ease((age(m)-2.25-.71*s)/1.51);
      return {visible:t>0,scale:.09+.91*t,turn:[0,.13*s+.27*wind(m),.06*wind(m)]};
    });
  }
};
