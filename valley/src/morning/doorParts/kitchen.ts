import {Joinery,add,seeded,surface as S,effect as E,type Point,type Section} from './joinery.ts';

const trim=0xb96739,wood=0x98502f,bread=0xf4c17a,cream=0xffefce,poppy=0xdc4934,teal=0x3a9393;
const iron=0x413844,gold=0xf7c776;
export const stove:Point=[.882,.909,-2.536];
function jars(b:Joinery,x:number,y:number,z:number,height:number,r:number,col:number){
  const o:Point=[x,y,z];
  const ring=(h:number,l:number,c:number)=>b.hoop(add(o,[0,h*height,0]),r*l,r*l,.006,c,S.china,12,false);
  b.turn(o,[[r*.8,0],[r,.09*height],[r,.74*height],[r*.76,.82*height],[r*.69,.95*height],[0,.98*height]],col,S.china,12);
  ring(.31,1,cream);ring(.46,1,cream);
  b.turn(o,[[r*.79,.882*height],[r*.86,.934*height],[r*.81,height],[0,height]],wood,S.oak,12);
}
function ceramic(b:Joinery,p:Point,r:number,col:number){
  const rows:Section[]=[[.39,0],[.45,.11],[.46,.16],[.79,.31],[.89,.49],[1,.75],[.97,.81],[.87,.77],[.81,.49],[.51,.31],[0,.23]];
  b.turn(p,rows.map(([u,v])=>[r*u,r*v]),col,S.china,18);
  b.hoop(add(p,[0,.71*r,0]),r,r,.007,0x205479,S.china,18,false);
  b.hoop(add(p,[0,.49*r,0]),.89*r,.89*r,.004,0x20879b,S.china,18,false);
}
function boiling(b:Joinery,fx:Joinery){
  const p=(x:number,y:number,z:number)=>add(stove,[x,y,z]);
  b.box(p(0,-.058,0),.629,.096,.49,iron,0,.019);
  b.hoop(p(0,-.016,0),.201,.184,.011,0xdb7740,S.glow,20,false);
  b.turn(stove,[[.154,-.012],[.188,.015],[.24,.102],[.244,.177],[.234,.233],[.204,.272],[.195,.291],[.177,.29],[.167,.231],[0,.23]],poppy,S.china,28);
  for(const side of [-1,1]){
    const x=side*.25;
    b.hoop(p(x,.185,0),.087,.043,.016,iron,S.china,16);
    b.box(p(x,.196,0),.039,.041,.069,0x985231,S.copper,.009);
  }
  b.hoop(p(0,.293,0),.195,.195,.011,cream,S.china,28,false);
  b.hoop(p(0,.078,0),.231,.231,.006,0xf8ae76,S.china,26,false);
  b.pearl(p(0,.268,0),.175,.012,.178,0xffcb55,S.glow,16);
  for(let i=0;i<7;i++){
    b.pearl(p(.1*Math.sin(i),.272,.102*Math.cos(i)),.024,.016,.024,i%3===0?0x95b052:cream,S.china,7);
  }
  b.pearl(p(0,.17,.242),.071,.039,.011,cream,S.china);
  b.pearl(p(0,.17,.254),.026,.017,.009,0xed9d42,S.china,7);
  for(let i=0;i<18;i++){
    fx.mist(p(Math.sin(i*2.4)*.106,.275,.031),.082,.163,0xfffde8,E.steam,.51,i/18);
  }
  fx.mist(p(0,.159,.252),.47,.49,0xff792c,E.halo,.13);
}
export function stirring(b:Joinery){
  b.tube([add(stove,[.043,.241,.044]),add(stove,[.10,.431,.02]),add(stove,[.231,.647,-.03])],[.014,.013,.019],0x8a4827,S.oak,9);
  b.pearl(add(stove,[.231,.647,-.03]),.019,.027,.019,wood,S.oak,8);
}
function kettle(b:Joinery){
  const o:Point=[-.934,.825,-2.631],p=(x:number,y:number,z:number)=>add(o,[x,y,z]);
  b.turn(o,[[.115,0],[.176,.024],[.193,.094],[.166,.19],[.102,.243],[.086,.25],[.069,.279],[0,.285]],teal,S.china,20);
  b.hoop(p(0,.244,0),.109,.109,.008,cream,S.china,20,false);
  b.pearl(p(0,.294,0),.039,.031,.039,wood,S.oak);
  b.tube([p(-.135,.093,0),p(-.231,.116,0),p(-.28,.233,0),p(-.322,.24,0)],[.062,.042,.024,.029],teal,S.china,8);
  b.hoop(p(0,.176,0),.153,.241,.016,iron,S.china,22,true,.022,3.12);
  b.hoop(p(0,.176,0),.153,.241,.026,wood,S.oak,10,true,1.10,2.07);
}
function cupboard(b:Joinery,fx:Joinery){
  b.box([0,.386,-2.692],4.66,.772,.722,wood,S.lintel,.018);
  b.box([0,.087,-2.62],4.73,.106,.657,trim,S.lintel,.011);
  b.box([0,.79,-2.688],4.826,.069,.881,0xe4a968,S.lintel,.016);
  b.box([0,.752,-2.287],4.75,.043,.063,0x673930,S.lintel,.008);
  for(let i=-3;i<=3;i++){
    const x=i*.615;
    b.box([x,.427,-2.319],.599,.598,.048,trim,S.oak,.012);
    b.box([x,.373,-2.289],.493,.372,.027,0x874024,S.oak,.009);
    b.box([x,.374,-2.267],.46,.334,.019,0xb15b35,S.oak,.005);
    b.box([x,.655,-2.285],.552,.11,.036,0xd4824a,S.lintel,.008);
    b.pearl([x,.655,-2.237],.033,.032,.034,0xefac58,S.copper,8);
  }
  for(let i=0;i<3;i++)ceramic(b,[-.48,.83+i*.057,-2.46],.124,cream);
  for(let i=0;i<2;i++)ceramic(b,[-.18,.83+i*.063,-2.61],.131,i?0xffe5ae:0x91d2c8);
  b.pearl([.254,.853,-2.465],.188,.025,.147,cream,S.china,16);
  for(let j=-1;j<=1;j++)b.pearl([.254+j*.062,.901,-2.466+j*.032],.067,.057,.069,j?0xf2ac5c:bread,S.china,11);
  kettle(b);boiling(b,fx);
  for(let i=0;i<4;i++)fx.mist([-.86+i*.39,.827,-2.581],.284,.168,0x502331,E.shadow,.45,0,true);
  for(let i=0;i<2;i++)jars(b,-1.42-i*.26,.823,-2.69,.32-i*.068,.12,i?teal:cream);
  // A just-used checked towel folds over a brass drawer pull.
  b.tube([[1.02,.55,-2.203],[1.515,.55,-2.203]],.015,gold,S.copper);
  for(let i=0;i<9;i++){
    const p=(j:number,y:number):Point=>[1.061+j*.043,y+.009*Math.cos(j),-2.183+.029*Math.sin(j*2.06)];
    b.face(p(i,.174),p(i+1,.174),p(i+1,.574),p(i,.574),poppy,S.linen);
  }
}
function cloth(b:Joinery,s:number){
  const left=-.252+s*.723;
  for(let i=0;i<12;i++){
    function p(j:number,h:number):Point{
      const t=j/12;
      const rise=1.11+h*1.48+.017*Math.cos(t*24);
      const tuck=Math.sin(h*Math.PI);
      return [left+s*((t-.67)*.474+tuck*.183),rise,-3.136+Math.sin(t*27)*.033+tuck*.091];
    }
    for(const [height,y,c] of [[0,.106,0xffdb93],[.106,.129,0xc6673a],[.129,.51,cream],[.51,.825,cream],[.825,1,cream]]){
      b.face(p(i,height),p(i+1,height),p(i+1,y),p(i,y),c);
    }
  }
  b.box([left+s*.163,1.873,-3.004],.401,.064,.076,0xe98754,0,.012);
}
function windowView(b:Joinery,fx:Joinery){
  const x=-.252,y=1.849,z=-3.21;
  b.print([x,y,z],1.541,1.453,[4,1284,1016,760]);
  for(const s of [-1,1]){
    b.box([x+.791*s,y,z],.086,1.586,.135,trim,S.oak,.012);
    b.box([x,y+.761*s,z],1.63,.087,.152,trim,S.lintel,.012);
    cloth(b,s);
  }
  b.box([x,y+.14,z+.036],1.533,.032,.044,wood,S.lintel);
  b.box([x,y,z+.038],.036,1.509,.043,wood,S.oak);
  b.box([x,1.058,z+.104],1.856,.069,.28,0xd49252,S.lintel,.016);
  b.tube([[x-.98,2.655,z+.114],[x+.98,2.655,z+.114]],.021,gold,S.copper,8);
  for(let i=0;i<3;i++){
    const h=.142+i*.051;
    jars(b,x-.406+i*.331,1.094,-3.037,h,.087,[0xd58052,0x6bada2,cream][i]);
  }
  fx.mist([x-.154,1.907,-2.826],1.273,1.244,0xffcc74,E.halo,.26);
  fx.mist([x+.09,1.507,-2.163],.613,1.232,0xffe2a5,E.beam,.074);
}
function rails(b:Joinery){
  for(const x of [-1.818,1.478]){
    for(let i=0;i<2;i++){
      const y=1.649+i*.48;
      b.box([x,y,-3.101],1.116,.055,.305,trim,S.lintel,.012);
      for(let j=0;j<4;j++)jars(b,x-.394+.248*j,y+.028,-3.061,.153+((i*3+j)%4)*.057,.091,
        [teal,poppy,bread,0xe0e4bf][(i+j)%4]);
      for(const s of [-1,1])b.box([x+s*.45,y-.095,-3.048],.052,.164,.078,wood,S.oak);
    }
  }
  b.tube([[.99,2.676,-3.023],[2.212,2.676,-3.023]],.017,iron,S.china,7);
  for(let i=0;i<3;i++){
    const x=1.11+i*.382;
    b.hoop([x,2.63,-3.02],.029,.042,.008,gold,S.copper,10);
    b.box([x,2.518,-3.026],.043,.205,.051,wood,S.oak,.007);
    b.pearl([x,2.363,-3.026],.115,.126,.044,[bronze,iron,teal][i],S.china,12);
  }
}
const bronze=0xc77938;
function bench(b:Joinery,fx:Joinery){
  const x=1.144,z=-1.509;
  for(const a of [-1,1])for(const s of [-1,1]){
    b.tube([[x+.235*a,0,z+.183*s],[x+.172*a,.44,z+.124*s]],[.028,.049],wood,S.oak,7);
  }
  b.box([x,.473,z],.53,.081,.423,0xda874b,S.lintel,.023);
  b.turn([x,.514,z],[[.135,0],[.164,.036],[.21,.163],[.212,.197],[.173,.21],[0,.161]],0xbd7441,S.china,17);
  for(let j=0;j<5;j++)b.hoop([x,.577+j*.029,z],.165+.011*j,.165+.011*j,.009,bread,S.lintel,18,false);
  for(let j=0;j<6;j++){
    const a=j*2.4,dx=.119*Math.sin(a),dz=.097*Math.cos(a);
    b.pearl([x+dx,.699+(j%2)*.029,z+dz],.076,.068,.071,[0xec5c39,0xfca631,0xa4b948][j%3],S.china,9);
  }
  fx.mist([x,.004,z],.44,.28,0x2e1627,E.shadow,.68,0,true);
}
export function kitchen(b:Joinery,fx:Joinery){
  const rng=seeded(6312);
  b.box([0,1.59,-3.38],8.6,3.31,.17,0xfbd590,S.chalk);
  b.box([0,3.186,-1.8],8.6,.18,3.75,0xbc7544,S.lintel);
  for(let j=-3;j<=3;j++)b.box([j*.863,3.063,-1.71],.145,.186,3.38,wood,S.oak,.014);
  b.box([0,-.089,-1.63],8.76,.12,3.61,0x42242c);
  for(let j=0;j<15;j++)b.box([0,-.038,-.157-.236*j],7.45,.074,.233,j%2?0xcd894d:0xe3a465,S.floor,.005);
  for(let j=0;j<6;j++)for(let i=-10;i<=10;i++){
    const x=i*.219,y=.75+j*.19;
    b.box([x,y,-3.28],.215,.186,.041,[0xffedc4,0xffdb9e,0xfbe3b0,0xf7d598][Math.floor(rng()*4)],S.china);
    if(j===2)b.box([x,y,-3.252],.086,.086,.013,teal,S.china,0,.7854);
  }
  windowView(b,fx);rails(b);cupboard(b,fx);bench(b,fx);
  fx.mist([0,.002,-2.262],2.34,.46,0x33132a,E.shadow,.45,0,true);
}
