import {tau} from '../base.ts';
import {Ink,blue,brass,cedar,cream,hot,ink,mint,mix,sea,shade,star,wood,type V} from './studio.ts';

const porcelain=0x4280ce,copper=0xc77138,red=0xda483f,snow=0xb9edff;

function soup(g:Ink){
  g.lathe(0,0,0,[[-.13,0,ink],[-.13,.37,blue],[-.07,.39,cream],[.01,.36,ink],
    [.065,.48,porcelain],[.21,.66,porcelain],[.39,.77,0x66c4f4],[.445,.782,brass],
    [.472,.779,cream],[.471,.713,cream],[.321,.651,0x7ad4ff]],32);
  g.kind=9;
  g.lathe(0,0,0,[[.346,.666,0xf48624],[.365,.5,brass],[.37,0,0xffcb57]],32);
  g.kind=1;
  for(let i=0;i<16;i++){
    const a=i*tau/16,at=(d:number,y:number,angle=a):V=>[d*Math.cos(angle),y,d*Math.sin(angle)];
    for(const k of [-1,1])g.beam(at(.757,.34,a+k*.13),at(.675,.218),.017,cream,.021,4);
    g.oval(...at(.742,.305),.035,.041,.035,cream,5);
    const r=.24+.32*(i*7%9)/9;
    g.oval(...at(r,.375,a+i*.063),.036,.029,.077,i%4===1?0x619952:i%3===1?hot:cream,6);
  }
  g.beam([.24,.32,.14],[.6,.94,.32],.037,wood,.058);
  g.oval(.605,.96,.323,.089,.091,.061,brass);
  g.kind=8;
  for(let i=0;i<3;i++){
    const x=(i-1)*.26,z=(i-1)*.11;
    for(let j=0;j<5;j++){
      const p=(n:number):V=>[x+.044*Math.sin(n+i),.48+n*.115+i*.047,z];
      g.weight=(j+1)*.26;
      g.beam(p(j),p(j+1),.033-.004*j,0xfff6c8,.028-.004*j,4);
    }
  }
  g.kind=1;g.weight=0;
}

function parasol(g:Ink,inverted:boolean){
  const s=inverted?-1:1,y=inverted?.17:.9;
  g.beam([0,-.22,0],[0,y+.16,0],.053,wood,.042,8);
  for(let i=0;i<12;i++){
    const p=(u:number,r:number,d=0):V=>{
      const a=(i+u)*tau/12;
      return [r*Math.cos(a),y+s*(-.4*r*r-.17*r+d),r*Math.sin(a)];
    };
    const c=inverted?(i%2?0xffb834:0xff7641):(i%2?0x317386:0x42b5b0);
    for(let j=0;j<3;j++){
      const u=j/3,v=(j+1)/3;
      g.quad(p(u,.075),p(v,.075),p(v,.65),p(u,.65),shade(c,1.18),c);
      g.quad(p(u,.65),p(v,.65),p(v,1.01),p(u,1.01),c,shade(c,.91));
      g.quad(p(u,1.01),p(v,1.01),p(v,1.055),p(u,1.055),brass,cream);
      g.quad(p(u,1.055),p(v,1.055),p(v,1.08,-.106*Math.sin(v*Math.PI)),p(u,1.08,-.106*Math.sin(u*Math.PI)),c,shade(c,.78));
    }
    g.beam(p(0,.05,.042),p(0,.65,.015),.024,cream,.015,4);
    g.beam(p(0,.65,.015),p(0,1.08,.018),.015,cream,.018,4);
    g.oval(...p(0,1.08),.044,.063,.044,brass,6);
    if(i%3===0)g.beam(p(0,1.08),p(0,1.09,-.27),.012,hot,.042,5);
  }
  g.oval(0,y+.11*s,0,.1,.12,.1,brass);
}

function robin(g:Ink,x:number,y:number,z:number,s:number){
  g.place(x,y,z,s);
  g.oval(0,.3,0,.394,.38,.392,0xad553e,12);
  g.oval(.104,.26,-.165,.345,.32,.292,0xff6c35,12);
  g.oval(.02,.138,-.18,.27,.17,.214,cream,10);
  g.oval(.089,.592,-.069,.344,.31,.33,0x9a5740,12);
  g.oval(.196,.522,-.158,.282,.191,.27,hot,10);
  g.beam([.322,.54,-.257],[.544,.52,-.397],.101,brass,0,6);
  for(const k of [-1,1]){
    const x=.235+k*.158,z=-.178+k*.18;
    g.oval(x,.64,z,.062,.063,.058,ink);
    g.oval(x+.014,.665,z-.037,.026,.027,.024,cream,6);
    g.oval(k*.321,.364,.05,.134,.16,.286,0x75443d,9);
    for(let i=0;i<3;i++)g.beam([.354*k,.37,.025],[.43*k,.285+i*.072,.32+i*.028],.059,i===1?cream:copper,.012);
    g.beam([-.09,.31,.24],[-.3+k*.11,.46,.645],.105,0x633340,.038);
    g.beam([k*.12,.06,-.02],[k*.115,.017,-.169],.032,brass);
  }
  g.place();
}

function nest(g:Ink){
  g.lathe(0,0,0,[[-.05,0,cedar],[.06,.52,wood],[.3,.65,copper],[.43,.72,brass],[.34,.573,cedar],[.29,0,wood]],15,1,.069);
  for(let i=0;i<27;i++){
    const a=tau*i/27,y=.14+(i%3)*.082;
    const p=(u:number,h:number):V=>[(.619+h*.32)*Math.cos(u),y+h,(.619+h*.32)*Math.sin(u)];
    g.beam(p(a,0),p(a+.52,.13),.033,i%2?0xe6a55a:wood,.018,4);
    if(i%4===0)g.beam(p(a,0),p(a-.41,.215),.041,0xcb8c45,.017,4);
  }
  robin(g,-.22,.28,.06,.629);
  robin(g,.25,.295,-.08,.693);
}

function timber(g:Ink){
  g.kind=4;
  g.box(0,.115,0,.56,.46,3.1,wood);
  g.box(0,.28,0,.59,.063,3.1,0xda8941);
  g.kind=1;
  for(const s of [-1,1]){
    g.box(0,.11,1.553*s,.52,.393,.02,0xebad57);
    for(let i=0;i<3;i++)g.ring(.012,.11,s*1.571,.047+i*.051,.014,wood,9,true);
    for(let i=0;i<5;i++){
      const z=s*(.91+i*.093);
      g.box(0,.118,z,.597,.516,.071,i%2?0xfbb854:cream);
    }
    g.box(.289*s,.065,0,.021,.19,.52,red);
  }
  // Childhood height marks and a shopkeeper's red silk knot.
  for(let i=-5;i<=5;i++)g.box(-.156,.352,i*.137,i%3?.127:.249,.016,.026,cream);
  for(const s of [-1,1]){
    g.ring(.158*s,.457,.06,.164,.056,red,12,true);
    g.beam([0,.471,0],[.347*s,.406,-.49],.052,hot,.069,4);
  }
  g.oval(0,.49,.035,.094,.092,.084,brass);
}

function wool(g:Ink){
  g.oval(0,.31,0,.531,.51,.58,0xd85475,12);
  for(let i=0;i<14;i++){
    const b=i*.71,r=.524+i*.001;
    const p=(j:number):V=>{
      const a=tau*j/22;
      return [Math.cos(a)*r*Math.cos(b)+.17*Math.sin(a)*Math.sin(b),
        .313+.505*Math.sin(a),Math.cos(a)*r*Math.sin(b)-.17*Math.sin(a)*Math.cos(b)];
    };
    for(let j=0;j<22;j++)g.beam(p(j),p(j+1),.028,i%3===0?0xffba97:i%2?0xff6b8b:0xff8781,.026,4);
  }
  for(const s of [-1,1]){
    g.beam([s*.63,1.01,.03],[s*-.489,.012,.014],.032,0xe8ae67,.025);
    g.oval(.63*s,1.01,.03,.079,.086,.082,sea);
  }
}

function halfHouse(g:Ink){
  g.box(0,.52,.27,1.345,1.142,.123,0xe3a374);
  g.box(-.356,.607,.183,.436,.575,.091,cedar);
  g.kind=5;g.box(-.356,.607,.13,.367,.51,.051,0xffd481);g.kind=1;
  g.box(-.356,.61,.097,.042,.568,.038,cedar);
  g.box(-.356,.61,.097,.409,.041,.038,cedar);
  for(const s of [-1,1]){
    g.box(.61*s,.508,.09,.093,1.154,.35,wood);
    g.quad([0,1.39,-.273],[0,1.39,.56],[s*.8,1.02,.56],[s*.8,1.02,-.273],sea,0x265071);
    g.beam([0,1.39,-.268],[.812*s,1.039,-.268],.055,0xf9b973);
  }
  g.kind=2;
  for(let i=0;i<16;i++){
    const p=(u:number,r:number,y:number):V=>[.226+Math.cos(u*tau/16)*r,y,-.12+Math.sin(u*tau/16)*r*.68];
    const c=i%2?0xfff1db:0xeadae6;
    g.weight=.37;
    g.quad(p(i,.17,.943),p(i+1,.17,.943),p(i+1,.1,.672),p(i,.1,.672),c,0xffbdba);
    g.quad(p(i,.1,.672),p(i+1,.1,.672),p(i+1,.313,.134),p(i,.313,.134),c,0xfff5e6);
    g.quad(p(i,.313,.134),p(i+1,.313,.134),p(i+1,.318,.089),p(i,.318,.089),0xe47583,brass);
  }
  g.kind=1;g.weight=0;
  g.beam([.226,.872,-.13],[.226,1.235,-.144],.019,brass);
  for(const s of [-1,1])g.oval(.226+s*.184,.866,-.112,.11,.094,.109,cream);
}

function moon(g:Ink){
  g.lathe(0,0,0,[[-.082,.354,cedar],[.043,.572,brass],[.132,.521,sea],[.133,0,ink]],12);
  g.kind=11;
  g.oval(0,.679,.03,.543,.549,.514,0xffc345,16);
  g.oval(-.113,.78,-.062,.452,.443,.452,0xfff0bd,16);
  g.kind=5;
  for(const s of [-1,1])g.ring(0,.674,.07*s,.675,.054,mint,32,true);
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    star(g,.654*Math.cos(a),.674+.654*Math.sin(a),-.109,.106,cream,4);
  }
  g.kind=1;g.oval(0,1.39,0,.12,.119,.116,brass);
}

function acorn(g:Ink){
  g.kind=11;
  g.lathe(0,0,0,[[-.136,0,brass],[.12,.313,0xff9529],[.448,.51,0xf8b031],[.722,.482,cream],[.77,.39,0xffe14e]],15);
  g.kind=1;
  g.lathe(0,0,0,[[.682,.582,cedar],[.75,.588,wood],[.94,.415,0xc98944],[1.022,0,brass]],15);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    g.oval(.522*Math.cos(a),.789,.522*Math.sin(a),.077,.069,.077,0xfac36d,5);
  }
  star(g,0,.436,-.499,.252,cream);
  g.beam([0,1,0],[-.064,1.26,0],.055,wood);
  g.oval(.103,1.132,0,.204,.081,.091,0x6bbc7c);
  for(const y of [.178,.42])g.ring(0,y,0,.74+y*.23,.025,0xffeb77);
}

function staff(g:Ink){
  g.beam([0,.079,-1.461],[0,.18,1.48],.099,0x4d8cba,.098,12);
  for(let i=0;i<11;i++)g.beam([0,.12,-1.18+i*.215],[0,.12,-1.121+i*.215],.119,i%2?brass:snow,.119,9);
  g.ring(0,.206,-1.181,.52,.072,0x60c9ef,24);
  g.ring(0,.215,-1.181,.433,.034,cream,24);
  g.kind=5;
  g.oval(0,.23,-1.181,.244,.235,.24,mint,9);
  for(let i=0;i<6;i++){
    const a=i*tau/6;
    const p=(u:number,r:number):V=>[r*Math.cos(u),.23,-1.18+r*Math.sin(u)];
    g.beam(p(a,.19),p(a,.665),.055,snow,.017);
    for(const k of [-1,1])g.beam(p(a,.32),p(a+k*.357,.484),.04,cream,.011);
  }
  g.kind=1;robin(g,0,.208,.436,.78);
}

function board(g:Ink){
  g.box(0,.62,0,1.58,.91,.153,cedar);
  for(const s of [-1,1]){
    g.box(0,.62,s*.079,1.405,.737,.051,s>0?sea:0x273968);
    g.box(.76*s,.62,0,.074,1.064,.261,brass);
    for(const k of [-1,1])g.oval(.626*k,.88,.118*s,.037,.038,.032,cream,6);
  }
  g.box(0,.582,-.127,.959,.068,.025,cream);
  for(const s of [-1,1])g.beam([.231,.36*s*.64+.582,-.134],[.491,.582,-.134],.045,cream);
  for(const s of [-1,1])g.beam([0,.894,.131],[.345*s,.628,.131],.041,cream);
  g.box(0,.532,.134,.504,.32,.043,cream);
  g.box(0,.473,.167,.166,.224,.036,wood);
  for(const s of [-1,1])star(g,.488*s,.57,.131,.104,brass,4);
}

export function parcel(s:number){
  const g=new Ink();
  switch(s){
    case 1:soup(g);break;
    case 5:case 31:parasol(g,s===5);break;
    case 7:nest(g);break;
    case 15:timber(g);break;
    case 17:wool(g);break;
    case 19:halfHouse(g);break;
    case 23:moon(g);break;
    case 35:acorn(g);break;
    case 37:
      g.oval(0,.019,0,.704,.147,.686,0x536eaf,14);
      for(let i=0;i<17;i++){
        const p=i*tau/17;
        g.oval(.551*Math.cos(p),.092,.515*Math.sin(p),.128,.121,.139,mix(snow,cream,.5),6);
      }
      robin(g,0,.111,0,1.18);break;
    case 39:staff(g);break;
    case 47:board(g);break;
  }
  return g;
}
