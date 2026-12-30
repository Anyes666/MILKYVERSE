import type {Clay,Vec,XY} from '../../voyage/pocket/recipe.ts';
import {ease} from '../objects.ts';
import type {Moment,Remnant} from './prop.ts';

const {sin,cos,PI}=Math,zero:Vec=[0,0,0],front:Vec=[PI/2,0,0],sides=[-1,1];
const cream='#fff2cf',snow='#fffafa',gold='#ffc14a',butter='#ffea9f',oak='#a25439',bark='#743444',pine='#e99855';
const rose='#e84e78',blush='#ff9eae',berry='#ac305c',ink='#182749',blue='#3156ab',sky='#80cfff';
const seal='#de3653',lake='#1f667e',sea='#3eb4bd',apricot='#ff9f63',paper='#fff1ba';
const step=(m:Moment,start:number,duration:number)=>m.still?1:ease((m.age-start)/duration);
const breeze=(m:Moment,f:number)=>m.still?0:m.near*sin(m.time*f);

// A turned bead has a narrow flat at each pole, like the end of a spindle.
function bead(c:Clay,dye:string,at:Vec,r:number,h=r,angles:Vec=zero){
  c.nest(at,angles,()=>{
    c.lathe(dye,zero,[[.23*r,-h],[.64*r,-.78*h],[.91*r,-.44*h],[r,0],[.91*r,.44*h],[.64*r,.78*h],[.23*r,h]]);
    c.post(dye,[0,-h,0],[0,h,0],.28*r);
  });
}
function stud(c:Clay,dye:string,x:number,y:number,z:number,r:number,d=.022){
  c.post(dye,[x,y,z-d/2],[x,y,z+d/2],r);
}
function stitch(c:Clay,dye:string,x:number,y:number,z:number,w:number,h:number,a=0){
  c.block(dye,[x,y,z],[w,h,.009],0,[0,0,a]);
}
function heart(c:Clay,dye:string,at:Vec,r:number){
  const shape:XY[]=[[0,.52],[.32,.79],[.67,.8],[.96,.54],[1,.21],[.87,-.12],[0,-.96],[-.84,-.16],[-1,.18],[-.94,.53],[-.65,.81],[-.3,.78]];
  c.foil(dye,at,shape.map(([x,y])=>[x*r,y*r]),.014);
}
function fruit(c:Clay){
  for(const s of sides){
    bead(c,s>0?rose:'#ff768e',[s*.043,0,0],.092,.107,[0,0,-s*.3]);
    bead(c,s>0?'#469569':'#9cce61',[s*.068,.12,0],.034,.084,[0,0,-s*1.13]);
  }
  bead(c,cream,[-.08,.043,.075],.017,.028,[0,0,-.43]);
}
function rack(c:Clay){
  for(const s of sides){
    const x=s*.514;
    c.block(bark,[x,.043,0],[.16,.086,.59],.028);
    c.block(oak,[x,.694,0],[.107,1.272,.111]);
    for(const t of sides)c.post(pine,[x,.074,t*.231],[x,.4,t*.024],.033);
    c.post(gold,[x,1.31,0],[x,1.36,0],.073,.054);
    bead(c,pine,[x,1.377,0],.065);
  }
  for(const y of [.391,1.198]){
    c.block(oak,[0,y,-.062],[1.226,.127,.092]);
    c.block(pine,[0,y+.021,-.056],[1.239,.091,.096]);
    for(const s of sides)stud(c,bark,s*.512,y,-.112,.023);
  }
  c.post(pine,[-.654,1.218,.08],[.654,1.218,.08],.047);
}
function mitten(c:Clay,s:number){
  c.hoop(cream,[0,-.044,0],.109,.017,[0,PI/2,0]);
  bead(c,rose,[0,-.351,0],.164,.254);
  bead(c,blush,[s*.15,-.391,0],.074,.127,[0,0,-s*.55]);
  for(const t of sides){
    for(let i=-1;i<=1;i++){
      c.nest([i*.079,-.34,t*(i?.142:.164)],[0,t*i*.505,0],()=>{
        for(const d of sides)stitch(c,cream,d*.015,0,0,.048,.017,d*.66);
      });
    }
    heart(c,butter,[0,-.235,.15*t],.039);
  }
  c.block(berry,[0,-.524,0],[.344,.122,.242],.06);
  c.block(cream,[0,-.577,0],[.38,.125,.279],.06);
  c.block(blush,[0,-.566,0],[.388,.038,.284],.017);
  bead(c,berry,[0,-.631,0],.098,.017);
}
function scarf(c:Clay){
  // Leave space between the two layers so the letter slides inside.
  c.block(berry,[0,.816,.086],[.748,.94,.144],.069);
  c.block(blush,[0,.826,.103],[.739,.936,.139],.066);
  for(const t of sides){
    const z=t>0?.174:.012;
    for(const x of [-.26,0,.26]){
      stitch(c,rose,x,.811,z,.08,.821);
      stitch(c,cream,x+.051,.811,z,.014,.806);
    }
    for(const y of [.47,.69,.91,1.13]){
      stitch(c,rose,0,y,z+t*.003,.718,.055);
      stitch(c,cream,0,y+.04,z+t*.003,.714,.011);
    }
  }
  for(let i=-4;i<=4;i++){
    const x=i*.073;
    bead(c,i%2?rose:blush,[x,.274+.017*cos(i),.113],.031,.12,[0,0,.053*i]);
    bead(c,cream,[x,.357,.113],.036,.032);
  }
  c.block(berry,[0,.66,.28],[.6,.452,.111],.051);
  c.block('#ffcf97',[0,.656,.32],[.567,.413,.083],.04);
  c.block(rose,[0,.836,.33],[.626,.101,.118],.045);
  for(let i=-4;i<=4;i++)stitch(c,cream,.061*i,.841,.39,.035,.012);
  for(const s of sides){
    c.block(berry,[.275*s,.654,.213],[.053,.38,.112],.02);
    for(let i=0;i<5;i++)stitch(c,berry,.241*s,.514+i*.057,.362,.012,.031);
    stud(c,gold,.247*s,.842,.388,.033);
  }
  c.block(berry,[0,.468,.213],[.523,.058,.115],.022);
  // The ladybird patch from the last square of Peach's scarf.
  stud(c,ink,0,.719,.369,.057);
  stud(c,seal,0,.609,.375,.108);
  stitch(c,ink,0,.61,.389,.013,.194);
  for(const s of sides)for(const y of [.575,.645])stud(c,ink,s*.052,y,.388,.018,.012);
}

export const peach:Remnant=(add,answer)=>{
  add('野炊灶 · 晾架',zero,c=>{rack(c);if(answer===2)scarf(c)});
  if(answer===1){
    for(const s of sides){
      const hook:Vec=[.281*s,1.218,.08];
      const angle=(m:Moment)=>s*(.16-.302*step(m,0,1.23)+.028*breeze(m,3.8));
      add(s<0?'左手套':'右手套',hook,c=>mitten(c,s),m=>({turn:[0,0,angle(m)]}));
      for(const i of [0,1]){
        add('绒口 · '+s+' · '+i,hook,c=>{
          for(const t of sides){
            const x=t*(i?.122:.041);
            c.hoop(cream,[x,-.575,.139],.038,.011);
            c.hoop(cream,[x,-.575,-.139],.038,.011);
          }
        },m=>{
          const a=angle(m),lift=.046*sin(PI*step(m,.52+.25*i,.92));
          return {turn:[0,0,a],move:[-sin(a)*lift,cos(a)*lift,0]};
        });
      }
    }
    add('绒口里的桃子',[0,.682,.082],c=>{
      c.hoop('#639c60',[0,.159,-.048],.077,.014,[.57,0,0]);
      c.post('#639c60',[-.06,.204,-.084],[-.118,.207,-.134],.014);
      fruit(c);
    },m=>{
      const q=step(m,.97,1.1);
      return {move:[0,-.18*q,.228*q],scale:.05+.95*q,turn:[0,0,.139*breeze(m,4)]};
    });
  }else{
    for(const s of sides){
      add('活结 · '+s,[s*.247,.841,.393],c=>{
        c.post(cream,zero,[-s*.219,-.036,.012],.013);
        c.hoop(cream,[-s*.146,.007,.025],.062,.012);
        bead(c,gold,[-s*.22,-.035,.01],.031);
      },m=>({turn:[0,0,s*(1.085*step(m,0,.94)+.063*breeze(m,4))]}));
    }
    add('半截纸条',[0,.681,.206],c=>{
      c.block(paper,zero,[.317,.382,.018],.008);
      c.foil(apricot,[0,0,.012],[[.065,.192],[.158,.101],[.066,.103]],.008);
      for(const [x,y,w] of [[-.057,.124,.137],[-.067,.08,.091],[.045,.082,.104],[-.016,.039,.201]]){
        stitch(c,bark,x,y,.012,w,.012,.052);
      }
      heart(c,seal,[.079,-.015,.011],.037);
    },m=>{
      const q=step(m,.55,1.32);
      return {move:[.062*q,.249*q,0],turn:[0,0,-q*(.216+.031*breeze(m,3))]};
    });
  }
};

// The deputy wears the same blue collar and gold bell as on the night trail.
function deputy(c:Clay,peek:boolean){
  bead(c,snow,[0,.204,-.034],.155,.204);
  for(const s of sides)bead(c,snow,[s*.103,.057,-.012],.081,.057);
  bead(c,blue,[0,.329,0],.157,.066);
  bead(c,gold,[0,.296,.16],.049);
  if(!peek){
    bead(c,snow,[0,.409,-.037],.139,.174);
    return;
  }
  c.block(ink,[0,.224,.276],[.67,.448,.254],.089);
  c.block(blue,[0,.249,.288],[.682,.408,.224],.082);
  c.block(sky,[0,.426,.268],[.697,.056,.268]);
  for(const s of sides){
    c.block(blue,[.343*s,.172,.269],[.129,.309,.206],.056);
    c.block(gold,[.343*s,.238,.273],[.14,.041,.214],.017);
    stitch(c,sky,.237*s,.23,.407,.034,.296);
    stud(c,gold,.237*s,.334,.417,.026);
  }
  stud(c,gold,0,.226,.413,.142);stud(c,cream,0,.226,.427,.122);
  stud(c,seal,0,.199,.441,.055);
  for(const i of [-1.5,-.5,.5,1.5])stud(c,seal,i*.048,.283-.017*i*i,.441,.021);
}
function face(c:Clay){
  bead(c,snow,zero,.234,.181);
  for(const s of sides){
    bead(c,ink,[.094*s,.012,.21],.029,.046);
    bead(c,snow,[.094*s-.008,.03,.235],.009);
    bead(c,blush,[.139*s,-.033,.184],.032,.015);
    c.post(ink,[0,-.048,.226],[.035*s,-.063,.217],.0075);
    c.post(ink,[.035*s,-.063,.217],[.051*s,-.048,.219],.0075);
  }
  bead(c,seal,[0,-.037,.231],.021,.014);
}
function ear(c:Clay,s:number){
  const edge:XY[]=[[-.106,.019],[.023,.174],[.051,.188],[.068,.16],[.089,-.046]];
  c.foil(snow,zero,edge.map(([x,y])=>[s*x,y]),.106);
  c.foil(blush,[0,0,.055],[[-.058*s,.027],[.039*s,.137],[.057*s,-.008]],.012);
}
function mast(c:Clay,low:boolean){
  const h=low?.907:1.29;
  c.post(ink,zero,[0,.143,0],.136,.105);
  c.post(gold,[0,.092,0],[0,.135,0],.124,.116);
  c.post(blue,[0,.132,0],[0,h,0],.051,.035);
  for(const y of [.224,h-.49,h-.048])c.post(gold,[0,y-.023,0],[0,y+.022,0],.06);
  bead(c,gold,[0,h,0],.063);
  c.star(ink,[0,h+.113,0],.136,.046);
  c.star(gold,[0,h+.113,0],.119,.064);
  c.star(butter,[0,h+.113,0],.058,.07);
}
function pennant(c:Clay,low:boolean){
  const length=low?.592:.903;
  const cut=(margin:number):XY[]=>[
    [.032+margin,.206-margin],[length-1.5*margin,.157-margin],[length-.132-margin,-.021],
    [length-1.5*margin,-.226+margin],[.032+margin,-.198+margin]
  ];
  c.foil(gold,zero,cut(0),.038);
  c.foil(low?seal:blue,zero,cut(.026),.047);
  c.star(cream,[.211,0,0],.131,.055,[0,0,-.24]);
  c.star(gold,[.211,0,0],.084,.062,[0,0,-.24]);
  if(low){
    c.foil(cream,[.392,0,0],[[-.032,.077],[.048,0],[-.032,-.083]],.054);
  }else{
    c.foil(sky,zero,[[.376,-.128],[.456,-.128],[.456,-.003],[.562,-.003],[.562,-.076],
      [.709,.028],[.562,.144],[.562,.077],[.376,.077]],.057);
  }
  for(const y of [-.145,.15])c.hoop(cream,[.043,y,0],.063,.014,[0,PI/2,0]);
}
function tail(c:Clay){
  const curve:Vec[]=[[0,0,0],[.187,.086,0],[.29,.239,.013],[.321,.41,.032],[.287,.535,.061],[.213,.571,.084],[.153,.524,.087]];
  curve.forEach((p,i)=>{
    if(i)c.post(snow,curve[i-1],p,.054);
    bead(c,snow,p,.055);
  });
}
function railing(c:Clay){
  for(const x of [-.068,.596]){
    c.block(oak,[x,.211,.214],[.091,.422,.108]);
    c.block(gold,[x,.092,.214],[.106,.045,.119],.015);
    stud(c,ink,x,.36,.303,.018);
  }
  c.block(pine,[.26,.355,.224],[.812,.115,.142]);
  c.block(blue,[.26,.31,.23],[.822,.035,.149],.012);
  c.star(gold,[.26,.31,.317],.078,.036);
}

export const aster:Remnant=(add,answer)=>{
  const low=answer===2,x=low?.26:.093,z=low?-.015:-.104;
  const pole:Vec=low?[-.158,0,-.112]:[-.366,0,-.025];
  add('副官哨',zero,c=>{
    c.nest(pole,zero,()=>mast(c,low));
    c.nest([x,0,z],zero,()=>deputy(c,!low));
    if(low)railing(c);
  });
  add(low?'撤离旗':'转弯旗',[pole[0],low?.626:1.017,pole[2]],c=>pennant(c,low),m=>({
    turn:[0,(low?PI-.148:.448*(1-step(m,.07,1.21)))+.063*breeze(m,3.5),0]
  }));
  const head:Vec=[x,low?.439:.301,z];
  const lift=(m:Moment)=>low?.255*step(m,.32,.721)-.108*step(m,1.3,.68):.01*breeze(m,2.6);
  add('小满',head,face,m=>({move:[0,lift(m),0],turn:[0,.083*breeze(m,2.9),0]}));
  for(const s of sides){
    add('耳尖 · '+s,[x+.132*s,head[1]+.103,z+.044],c=>ear(c,s),m=>{
      const fold=low?.59-.63*step(m,.06,.37)+.784*step(m,1.21,.49):.04;
      return {move:[0,lift(m),0],turn:[0,0,-s*(fold+.068*breeze(m,4.6+s))]};
    });
  }
  if(low){
    for(const s of sides){
      add('前爪 · '+s,[x+.121*s,.237,.101],c=>{
        bead(c,snow,[0,0,-.087],.063,.149,[PI/2,0,0]);
        bead(c,snow,[0,-.025,.054],.073,.069);
        for(const t of sides)stitch(c,'#8aa7cf',t*.02,-.059,.116,.009,.037);
      },m=>{
        const a=.29+s*.076;
        return {move:[0,.32*step(m,a,.486)-.082*step(m,a+.59,.37),.151*step(m,a+.36,.52)]};
      });
    }
  }else{
    add('准许摇尾巴',[x+.114,.146,z-.063],tail,m=>{
      const up=step(m,.94,.882);
      return {turn:[0,-.59*(1-up),1.49*(1-up)+up*(.107*breeze(m,5.24)+.122*sin(PI*step(m,1.54,.87)))]};
    });
  }
};

function boat(c:Clay,x:number,y:number,z:number,dye:string){
  c.foil(dye,[x,y,z],[[-.079,-.017],[.079,-.017],[.044,-.056],[-.047,-.056]],.018);
  c.foil(dye,[x,y,z],[[-.063,-.005],[-.007,.078],[-.007,-.005]],.018);
  c.foil(dye,[x,y,z],[[.006,-.005],[.006,.055],[.055,-.005]],.018);
}
function pier(c:Clay){
  for(const s of sides){
    const x=.514*s;
    c.block(lake,[x,.515,-.187],[.094,1.03,.104]);
    c.block(lake,[x,.245,.198],[.094,.49,.104]);
    for(const z of [-.187,.198])c.block(oak,[x,.054,z],[.116,.108,.128],.017);
    c.post(gold,[x,.991,-.187],[x,1.063,-.187],.073,.052);
    bead(c,sea,[x,1.065,-.187],.069);
    c.block(lake,[x,.434,0],[.131,.09,.59],.021);
    stud(c,gold,x,.427,.294,.031);
  }
  for(let i=-1;i<=1;i++){
    c.block(i?pine:'#f7b86d',[0,.511,i*.205],[1.365,.094,.202],.021);
    for(const s of sides)c.post(oak,[.535*s,.551,i*.205],[.535*s,.561,i*.205],.015);
  }
  c.block(oak,[0,.803,-.166],[1.32,.236,.105]);
  c.block(pine,[0,.819,-.162],[1.336,.215,.106]);
  c.block(lake,[0,.979,-.165],[1.365,.11,.133]);
  c.block(sea,[0,1.021,-.169],[1.38,.043,.137],.016);
  for(const s of sides){
    stud(c,gold,.56*s,.835,-.105,.031);
    stud(c,sea,.569*s,.826,-.226,.075);
  }
  for(const [x,w] of [[.192,.25],[.347,.271],[.141,.133]]){
    stitch(c,oak,x,.773+.067*sin(x*21),-.107,w,.012,.024);
  }
  c.hoop(cream,[.33,.928,-.083],.132,.035);
  for(let i=0;i<4;i++){
    const a=PI/2*i+.46;
    c.block(seal,[.33+.132*cos(a),.928+.132*sin(a),-.083],[.074,.064,.075],.021,[0,0,a]);
  }
  stud(c,gold,0,.89,-.218,.125);
  stud(c,lake,0,.89,-.235,.107);
  boat(c,0,.888,-.247,cream);
  // The left end stays dry. Hinge the right-hand portion at the perforation.
  c.block(paper,[-.307,.835,-.081],[.403,.209,.023],.011);
  for(const y of [.755,.917])stitch(c,apricot,-.31,y,-.068,.353,.009);
  c.hoop(seal,[-.392,.835,-.068],.081,.009);
  boat(c,-.392,.834,-.056,seal);
  for(let i=-1;i<=1;i++)stitch(c,bark,-.211,.83+i*.035,-.065,.14-.021*i,.011,-.065);
  stud(c,seal,-.271,.912,-.061,.037);
  heart(c,butter,[-.271,.912,-.045],.023);
}
function postbox(c:Clay){
  // Two brass pivots carry the envelope clear of the wooden uprights.
  for(const s of sides){
    const x=s*.574;
    c.block(oak,[x,.061,0],[.192,.122,.535],.038);
    c.block(lake,[x,.601,0],[.127,1.168,.124]);
    for(const t of sides)c.post(sea,[x,.104,t*.203],[x,.33,t*.042],.031);
    c.block(gold,[x,.451,0],[.145,.055,.151],.015);
    c.block(sea,[x,1.181,0],[.15,.104,.153]);
    bead(c,gold,[x,1.256,0],.076,.104);
    c.post(gold,[s*.461,.865,0],[s*.673,.865,0],.042);
    stud(c,gold,x,.865,.069,.046);
    stud(c,bark,x,.865,.082,.02);
  }
  c.block(oak,[0,.338,0],[1.131,.192,.095]);
  c.block(pine,[0,.348,0],[1.094,.157,.101]);
  for(const s of sides){
    for(let i=0;i<3;i++)stitch(c,cream,s*(.244+.037*i),.317+.036*i,.052,.249,.013);
    stud(c,gold,0,.347,s*.054,.137);
    stud(c,sea,0,.347,s*.067,.116);
    boat(c,0,.35,s*.08,cream);
  }
}
function wax(c:Clay){
  c.foil('#ed6747',[0,0,.029],[[-.477,-.269],[0,.048],[.477,-.269]],.014);
  c.foil(paper,[0,0,.038],[[-.48,.273],[.48,.273],[.052,-.073],[0,-.086],[-.05,-.069]],.018);
  c.foil('#ffbe7e',[0,0,.048],[[-.442,.267],[.442,.267],[0,-.077]],.01);
  for(const s of sides){
    c.foil(seal,[0,0,.052],[[0,-.035],[.054*s,-.053],[.161*s,-.199],[.102*s,-.179],[.078*s,-.225]],.018);
    c.nest([.298*s,-.151,.04],zero,()=>{
      for(let i=0;i<5;i++){
        const a=i*PI*2/5;
        bead(c,paper,[.046*cos(a),.046*sin(a),0],.021,.041,[0,0,a-PI/2]);
      }
      stud(c,gold,0,0,.015,.031);
    });
    stitch(c,cream,.459*s,-.059,.029,.012,.352);
  }
  stud(c,'#a22a3e',0,-.047,.065,.115,.043);
  stud(c,seal,0,-.047,.085,.099);
  c.hoop('#ff9260',[0,-.047,.097],.086,.009);
  heart(c,butter,[0,-.043,.104],.062);
}
function revisions(c:Clay){
  c.block(paper,zero,[.912,.484,.018],.008);
  for(const s of sides){
    stitch(c,seal,0,s*.209,.012,.832,.011);
    for(let i=0;i<6;i++)stitch(c,apricot,.41*s,.158-.064*i,.012,.014,.023);
  }
  // Three attempts at the second line. Break the ink into short pen strokes.
  for(let j=0;j<4;j++){
    const y=.137-j*.089;
    for(let i=0;i<[10,8,6,5][j];i++){
      const x=-.346+.072*i,a=.29*sin(i*2+j*7),h=y+.011*cos(i*4+j);
      stitch(c,bark,x,h,.016,.052,.014,a);
      stitch(c,bark,x+.012,h+.007,.017,.041,.011,1.08+a);
    }
    if(j===1||j===2){
      stitch(c,seal,j===1?-.079:-.134,y,.023,j===1?.633:.495,.017,-.069);
      stitch(c,seal,j===1?-.097:-.122,y,.024,j===1?.481:.352,.014,.109);
    }
  }
  heart(c,seal,[.276,-.085,.017],.113);
  heart(c,ink,[.271,-.081,.029],.105);
  for(let i=0;i<5;i++)stitch(c,ink,.291-.009*i,-.026-.025*i,.038,.207-.014*i,.018,.283);
}

export const shiori:Remnant=(add,answer)=>{
  if(answer===1){
    add('候船凳',zero,pier);
    add('退件条 · 折角',[-.107,.835,-.081],c=>{
      c.foil(paper,zero,[[0,-.104],[.197,-.104],[.197,-.027],[.176,-.006],[.197,.022],[.197,.104],[0,.104]],.02);
      for(const y of [-.08,.08])stitch(c,apricot,.087,y,.012,.166,.009);
      for(const i of [-1,0,1])stitch(c,bark,.043,i*.035-.009,.014,.076,.011,-.065);
      c.foil(apricot,[0,0,.012],[[.119,-.104],[.197,-.104],[.197,-.039]],.009);
      heart(c,seal,[.132,.009,.013],.032);
    },m=>({turn:[0,-.053-.914*step(m,.08,.86)+.441*step(m,1.04,1.262)-.061*breeze(m,4.1),0]}));
    add('沿板缝滚落',[.137,.618,.168],c=>{
      bead(c,'#239ecd',zero,.068);
      bead(c,'#87f8ff',[0,.013,.013],.058);
      bead(c,snow,[-.024,.038,.054],.018);
    },m=>{
      const q=step(m,.573,1.735),drop=step(m,2.165,.464);
      return {move:[.558*q+.079*drop,.006*breeze(m,5)*(1-drop)-.599*drop*drop,0],scale:1-.874*drop};
    });
    add('落水处',[.77,.009,.168],c=>{
      bead(c,sea,zero,.091,.009);c.hoop(sky,[0,.005,0],.074,.007,front);
    },m=>({visible:m.still||m.age>=2.603,scale:.02+.98*step(m,2.603,.33)}));
  }else{
    add('北桥渡口 · 信架',zero,postbox);
    add('杏色信封',[0,.865,0],c=>{
      c.block(apricot,zero,[.979,.563,.056],.021);
      wax(c);
      c.nest([0,0,-.033],[PI,0,0],()=>revisions(c));
    },m=>({turn:[PI*step(m,.153,1.658)+.167*sin(PI*step(m,1.811,.544))-.052*breeze(m,3.3),0,0]}));
  }
};
