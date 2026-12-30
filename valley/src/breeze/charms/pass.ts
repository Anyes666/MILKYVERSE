import type {Sculpture} from '../../voyage/pocket/geometry.ts';
import {silk,type Section} from './silk.ts';
import type {Clay,Vec,XY,Series} from './workshop.ts';
import {cream,paper,gold,light,brass,scarlet,rose,blush,wine,orange,ink,blue,sea,sky,ice,pine,
  leaf,lime,plum,lilac,wood,tan,bark,snow,PI,turn,zero,flat,sides,sin,cos,disc,
  heart,diamond,tie,sprig,flower,fold,flake} from './workshop.ts';

// 07. A pair of queens trade a check tag for a paper crown. One jewel is
// pressed flat from the very same paper when it becomes a little shovel.
export const crown:Series=(c,pick)=>{
  if(pick===1)return circlet(c);
  if(pick===2)return shovel(c);
  c.nest(zero,[0,-.047,-.176],()=>{
    const tag:XY[]=[[-.538,.365],[-.277,.635],[.277,.635],[.538,.365],[.538,-.637],[.441,-.711],[-.452,-.711],[-.538,-.637]];
    c.foil(bark,zero,tag,.226);
    for(const s of sides){
      c.foil(tan,[0,0,.113*s],tag.map(([x,y])=>[x*.947,y*.951]),.024);
      c.foil(plum,[0,0,.131*s],tag.map(([x,y])=>[x*.858,y*.838-.021]),.029);
      disc(c,ink,[0,.424,.149*s],.112);
      c.hoop(gold,[0,.424,.154*s],.122,.026);
      for(const x of [-.345,.345])diamond(c,gold,[x,-.478,.155*s],.037,.06);
      c.block(lilac,[0,-.483,.149*s],[.439,.026,.022],.01);
    }
    c.foil(gold,[0,-.117,.164],[[-.371,.186],[-.136,.064],[0,.273],[.136,.064],[.371,.186],
      [.277,-.126],[-.277,-.126]],.055);
    c.block(light,[0,-.308,.171],[.592,.066,.081],.017);
    diamond(c,wine,[0,-.127,.199],.073,.105);
    for(const s of sides)c.orb(cream,[.358*s,.076,.181],[.081,.081,.081]);
    flake(c,[0,-.114,-.163],.356,ice);
    c.pipe(lilac,[[0,.428,-.211],[-.184,.692,-.126],[-.107,.976,-.047],[.122,1.065,.058],
      [.28,.904,.078],[.22,.652,.105],[.031,.435,.217]],.052,true);
    c.foil(ice,[0,0,.129],[[-.531,.309],[-.307,.557],[-.136,.525],[-.116,.362],[-.337,.28],[-.433,.154],[-.533,.177]],.129);
    for(const [x,y,r] of [[-.453,.327,.137],[-.32,.427,.141],[-.177,.509,.11],[.368,.436,.154],[.491,.33,.091]]){
      c.orb(snow,[x,y+.03,.042],[2.01*r,1.719*r,3.073*r]);
    }
    c.hoop(brass,[.339,-.698,0],.103,.021,[0,PI/2,0]);
    c.orb(gold,[.339,-.877,0],[.251,.244,.252]);
    c.hoop(brass,[.339,-.88,0],.125,.013,flat);
    c.post(wine,[.339,-.926,-.122],[.339,-.926,.122],.029);
  });
};

function gem(c:Clay,at:Vec,r:number){
  c.nest(at,zero,()=>{
    diamond(c,brass,zero,r,1.258*r,.065);
    diamond(c,plum,[0,0,.039],.849*r,1.103*r,.05);
    flake(c,[0,0,.066],.66*r,ice);
  });
}
function circlet(c:Clay){
  const band=(j:number,y:number,r:number):Vec=>[r*sin(j*PI/4),y,r*cos(j*PI/4)];
  c.nest(zero,[.136,-.116,0],()=>{
    for(let j=0;j<8;j++){
      const tip=band(j,j%2?.407:j===0?.654:.53,.903);
      const left=band(j-.5,-.076,.805),right=band(j+.5,-.076,.805),ridge=band(j,-.145,.729);
      const a=band(j-.5,-.46,.786),b=band(j+.5,-.46,.786);
      fold(c,j%2?cream:light,tip,left,ridge,.031);
      fold(c,j%2?light:gold,tip,ridge,right,.031);
      fold(c,orange,left,ridge,a,.03);
      fold(c,gold,right,ridge,b,.03);
      fold(c,j%2?gold:light,a,b,ridge,.031);
      c.post(cream,left,tip,.016);
      c.post(cream,a,b,.027);
      c.post(scarlet,band(j-.5,-.33,.804),band(j+.5,-.33,.804),.057);
      c.nest(band(j,-.149,.754),[0,j*PI/4,0],()=>{
        if(j%2)diamond(c,wine,zero,.081,.112,.047);
        else gem(c,zero,j===0?.229:.174);
      });
    }
  });
}
function shovel(c:Clay){
  c.nest(zero,[.047,-.046,-.322],()=>{
    c.post(brass,[0,-.163,0],[0,.764,0],.071,.077);
    c.post(light,[0,-.137,0],[0,.621,0],.078);
    for(const y of [.592,.639,-.098])c.hoop(scarlet,[0,y,0],.078,.017,flat);
    c.pipe(gold,[[0,.638,0],[-.215,.835,0],[-.222,.979,0],[.216,.979,0],[.215,.835,0]],.052,true,false);
    c.post(scarlet,[-.166,.979,0],[.166,.979,0],.065);
    // The blade is made from two paper folds; its flared corners retain
    // the points and cream trim of the crown.
    const lip:Vec=[0,-.941,.24],socket:Vec=[0,-.092,-.105];
    for(const s of sides){
      const edge:Vec=[s*.521,-.824,.298],corner:Vec=[s*.378,-.174,-.051],point:Vec=[s*.506,-.101,.112];
      fold(c,s>0?light:gold,lip,socket,edge,.041);
      fold(c,s>0?gold:cream,socket,edge,corner,.041);
      fold(c,orange,corner,edge,point,.037);
      c.post(cream,edge,point,.023);
      c.post(scarlet,edge,lip,.035);
      c.post(brass,socket,corner,.012);
    }
    c.nest([0,-.416,.084],[-.389,0,0],()=>gem(c,zero,.204));
    for(const [x,y,r] of [[-.283,-.707,.179],[-.095,-.745,.148],[.114,-.731,.162],[.334,-.719,.104]]){
      // Height of the sloping blade, then the soft cap above it.
      const z=-.105-.406*(y+.092)+.203*Math.abs(x);
      c.orb(snow,[x,y,z+.896*r],[r*1.97,r*1.58,r*1.52]);
    }
    c.post(brass,[0,-.774,.124],[0,-.112,-.101],.038);
    c.post(gold,[0,-.157,-.099],[0,-.019,0],.079);
  });
}

// 08. The last tail feather. Each pair of barbs slopes away from the shaft
// and the cut-ins along the sides leave a broken silhouette against the sky.
function plume(c:Clay,at:Vec,r:number,angle:number){
  c.nest(at,[0,0,angle],()=>{
    const shaft=(t:number):Vec=>[r*(.113*t*t-.057*t-.046),r*t,.098*r*(1-t*t)];
    const stems=[-.655,-.502,-.33,-.065,.201,.415,.618,.787,.977];
    const widths=[.021,.199,.309,.384,.366,.313,.224,.117,.009];
    for(const s of sides){
      const dyes=s<0?[plum,lilac,blue,sea,sky,ice,lilac,plum]:[blue,plum,sea,sky,ice,lilac,plum,blue];
      const edge=(j:number,notch:boolean):Vec=>{
        const t=stems[j],p=shaft(t),w=widths[j]*(notch?.497:1);
        return [p[0]+s*r*w*(s<0?1.104:.892),p[1]+w*r*(s<0?.449:.565),p[2]-.423*w*r];
      };
      for(let j=0;j<8;j++){
        const a=shaft(stems[j]),b=shaft(stems[j+1]);
        const u=edge(j,false),v=edge(j+1,false);
        if(j<6&&(j+(s>0?1:0))%3===1){
          const cut=edge(j+1,true);
          cut[1]-=.049*r;
          const point:Vec=[v[0]-.014*r*s,v[1]-.097*r,v[2]];
          fold(c,dyes[j],a,u,point,.021*r);
          fold(c,dyes[j],a,point,cut,.02*r);
          fold(c,dyes[j],a,cut,b,.021*r);
        }else{
          fold(c,dyes[j],a,u,v,.021*r);
          fold(c,dyes[j],a,v,b,.021*r);
        }
      }
    }
    const path=[-1,...stems].map(shaft);
    for(let j=0;j<path.length-1;j++)c.post(gold,path[j],path[j+1],r*(.049-.004*j),r*(.045-.004*j));
    c.orb(cream,path[0],[.093*r,.102*r,.094*r]);
    heart(c,wine,[-.039*r,-.139*r,.133*r],r*.203,-.102,.051*r);
    heart(c,rose,[-.039*r,-.14*r,.158*r],r*.171,-.102,.042*r);
    c.orb(snow,[-.122*r,-.078*r,.184*r],[.041*r,.061*r,.018*r],[0,0,-.384]);
    heart(c,light,[-.042*r,-.13*r,.033*r],r*.158,-.09,.045*r);
    for(const s of sides){
      const point=shaft(.291);
      const barb:Vec=[point[0]+s*.262*r,point[1]+.121*r,point[2]-.09*r];
      c.post(cream,point,barb,.011*r,.006*r);
      diamond(c,light,[point[0]+s*.108*r,point[1]+.267*r,point[2]-.05*r],.025*r,.061*r,.017*r);
    }
  });
}

export const feather:Series=(c,pick)=>{
  if(pick===2)return lantern(c);
  if(!pick)return plume(c,zero,1,-.532);
  c.nest([-.133,-.134,-.016],[.052,0,.194],()=>{
    c.lathe(plum,zero,[[0,-.662],[.31,-.645],[.421,-.494],[.467,-.151],[.482,.227],
      [.431,.459],[.319,.576],[.167,.644],[0,.662]]);
    for(let j=0;j<12;j++){
      const a=j*turn/12;
      c.orb(j%2?cream:paper,[.366*sin(a),-.551,.366*cos(a)],[.257,.284,.224],[0,a,.068]);
    }
    c.hoop(lilac,[0,-.346,0],.456,.023,flat);
    c.hoop(gold,[0,-.292,0],.456,.012,flat);
    for(const s of sides){
      disc(c,'#745494',[0,.021,.45*s],.275,.067);
      flake(c,[0,.027,.487*s],.257,ice);
    }
    for(let i=0;i<18;i++){
      const a=i*PI/9;
      c.nest(zero,[0,a,0],()=>{
        c.post(lilac,[.018,.202,.48],[-.018,.277,.48],.014);
        c.post(rose,[-.018,-.248,.453],[.018,-.168,.465],.014);
      });
    }
    plume(c,[.319,.406,.492],.607,-.696);
    c.orb('#8051a1',[.43,-.018,.342],[.422,.764,.413],[.671,0,.241]);
    for(const x of [-.087,0,.087])c.orb(lilac,[x+.372,.149,.598-.9*x*x],[.027,.098,.045],[.25,0,.21]);
  });
};

function toes(c:Clay,at:Vec,a:number){
  c.nest(at,[0,0,a],()=>{
    for(const i of [-1,0,1])c.post(ink,[0,-.03,0],[.074*i,i===0?.1:.059,0],.019,.011);
    c.post(ink,[0,-.042,0],[.013,-.093,0],.02,.011);
    c.orb(ink,[0,-.023,0],[.055,.059,.035]);
  });
}
function lantern(c:Clay){
  c.hoop(brass,[0,.762,0],.228,.034);
  c.lathe(blue,zero,[[0,.697],[.136,.665],[.179,.592],[.463,.469],[.568,.395],[.533,.361],[0,.361]]);
  c.hoop(gold,[0,.384,0],.556,.028,flat);
  for(const y of [.594,.643])c.hoop(gold,[0,y,0],y>.6?.154:.182,.017,flat);
  c.lathe(light,zero,[[0,-.461],[.362,-.428],[.418,-.32],[.448,.001],[.407,.298],[.352,.361],[0,.364]]);
  for(let j=0;j<6;j++)c.nest(zero,[0,j*PI/3+PI/6,0],()=>{
    c.pipe(brass,[[0,.392,.489],[0,.183,.467],[0,-.196,.461],[0,-.423,.415]],.033);
    c.orb(gold,[0,.371,.49],[.117,.122,.128]);
  });
  for(const s of sides)c.nest([0,-.018,.451*s],[0,s>0?0:PI,0],()=>{
    c.star(orange,zero,.238,.048,[0,0,.092]);
    c.star(paper,[0,0,.034],.169,.031,[0,0,.092]);
    for(const a of sides)diamond(c,orange,[a*.14,.218,.003],.033,.055);
  });
  c.lathe(blue,zero,[[0,-.639],[.341,-.616],[.444,-.537],[.563,-.524],[.592,-.443],[.538,-.419],[0,-.418]]);
  c.hoop(gold,[0,-.531,0],.554,.024,flat);
  c.post(snow,[0,-.471,0],[0,-.4,0],.598);
  c.hoop(snow,[0,-.42,0],.572,.057,flat);
  c.orb(snow,[.051,-.43,.571],[.876,.329,.255]);
  toes(c,[-.082,-.428,.686],.263);
  toes(c,[.183,-.419,.686],-.193);
  c.post(brass,[0,-.595,0],[0,-.744,0],.057);
  c.lathe(scarlet,[0,-.765,0],[[0,-.21],[.141,-.177],[.087,-.043],[.062,.036],[0,.073]]);
  c.orb(gold,[0,-.71,0],[.182,.151,.177]);
}

// 09. Every coloured knot is one of the nine companions.
const knots=[gold,sky,blue,rose,lilac,leaf,scarlet,plum,ice];

export const ribbon:Series=(c,pick,low)=>{
  if(pick===1)return windKnot(c,low);
  if(pick===2)return swing(c);
  // Nine knots follow the heart in order. The tenth slip is still blank.
  const loop:Vec[]=[[-.684,-.782,-.152],[-.352,-.605,-.09],[.043,-.43,-.051],
    [.447,-.128,-.053],[.729,.202,.041],[.756,.463,.106],[.578,.668,.164],[.307,.678,.139],
    [.108,.55,.112],[0,.405,.085],[-.146,.562,.053],[-.377,.656,.039],[-.63,.598,.01],
    [-.759,.349,.015],[-.706,.075,.053],[-.524,-.153,.094],[-.227,-.347,.12],
    [.044,-.467,.153],[.389,-.723,.078],[.614,-.799,-.014]];
  const strip:Section[]=loop.map(([x,y,z],j)=>{
    const p=loop[Math.max(0,j-1)],q=loop[Math.min(loop.length-1,j+1)];
    const a=Math.atan2(q[1]-p[1],q[0]-p[0]),r=j===9?.053:.101;
    return [[x+r*sin(a),y-r*cos(a),z-.039*sin(j)],[x-r*sin(a),y+r*cos(a),z+.039*sin(j)]];
  });
  silk(c,strip,gold,scarlet,light,low);
  for(const [j,k] of [3,4,6,7,9,11,12,14,15].entries()){
    c.nest(loop[k],[0,0,Math.atan2(loop[k+1][1]-loop[k-1][1],loop[k+1][0]-loop[k-1][0])],()=>{
      c.orb(knots[j],zero,[.184,.264,.19]);
      c.hoop(brass,zero,.098,.019,flat);
    });
  }
  c.nest([-.052,-.12,.122],[0,0,-.152],()=>{
    c.block(cream,zero,[.701,.431,.075],.024);
    for(const s of sides)c.block(orange,[0,-.142,.037*s],[.573,.026,.02],.005);
    for(let j=0;j<4;j++)c.block(tan,[-.124+j*.122,.021,.039],[.076,.014,.017],.003);
    c.hoop(gold,[-.248,.105,.046],.053,.011);
    c.post(brass,[-.243,.099,.023],[-.447,-.086,-.023],.023);
    heart(c,rose,[.248,.102,.054],.065);
    c.orb(blush,[.064,.013,-.046],[.193,.234,.036]);
    c.orb(blush,[-.106,.032,-.046],[.089,.158,.036],[0,0,.252]);
  });
};

function windKnot(c:Sculpture,low:boolean){
  for(const s of sides){
    const loop:Section[]=[];
    for(let j=0;j<=16;j++){
      const a=PI*j/16,k=sin(a),x=s*(.035+.843*k),y=.128+.173*k,z=.257*sin(2*a)-.089;
      const w=.054+.314*k*k;
      loop.push([[x,y-w,z-.057*k],[x-.023*s*k,y+w,z+.044*k]]);
    }
    silk(c,loop,gold,s<0?scarlet:rose,cream,low);
    const tail:Section[]=[];
    for(let j=0;j<=9;j++){
      const f=j/9,x=(.036+.587*f+.092*sin(f*turn))*s,y=.176-.91*f-.054*s*f;
      const z=.166*sin(f*turn+.131*s)-.153;
      tail.push([[x-.131*s,y-.059*f,z+.071*f],[x+.151*s,y+.114*f,z-.046]]);
    }
    silk(c,tail,gold,s<0?rose:scarlet,light,low);
    const [a,b]=tail[tail.length-1];
    fold(c,wine,a,b,[a[0]+s*.341,a[1]-.019,b[2]]);
    for(let j=0;j<4;j++){
      const [p,q]=tail[2+j*2];
      c.orb(knots[(s<0?0:4)+j],[(p[0]+q[0])*.5,(p[1]+q[1])*.5,(p[2]+q[2])*.5+.044],[.091,.091,.096]);
    }
  }
  c.orb(wine,[0,.127,-.036],[.522,.458,.462]);
  c.hoop(gold,[0,.127,.146],.218,.035);
  c.orb(ice,[0,.127,.146],[.399,.392,.209]);
  heart(c,scarlet,[0,.127,.253],.139,.073);
  c.hoop(brass,[0,-.117,-.019],.092,.027);
  c.star(light,[0,-.284,.024],.152,.071,[0,0,.113]);
  c.nest([0,.127,-.249],[0,PI,0],()=>{
    c.hoop(cream,zero,.149,.021);
    diamond(c,gold,zero,.055,.116,.044);
  });
}
function swing(c:Clay){
  c.pipe(bark,[[-.92,.691,0],[-.64,.731,0],[-.24,.677,.014],[.373,.742,.018],[.914,.773,0]],.076);
  c.pipe(wood,[[-.91,.71,.046],[-.64,.755,.059],[-.24,.704,.067],[.37,.77,.068],[.914,.795,.046]],.023);
  c.pipe(bark,[[.44,.727,0],[.621,.864,.024],[.688,.969,0]],.031);
  sprig(c,[.676,.914,0],.297,-1.345);
  sprig(c,[.652,.917,0],.256,.653,leaf,pine);
  c.nest([0,-.564,0],[.135,0,0],()=>{
    c.block(bark,[0,-.068,0],[1.594,.159,.558],.059);
    c.block(tan,[0,.002,0],[1.574,.097,.553],.039);
    c.block(scarlet,[0,.042,0],[1.324,.071,.563],.028);
    for(const s of sides)c.block(gold,[s*.601,.061,0],[.031,.05,.564],.013);
    for(const v of sides){
      for(let j=-2;j<=2;j++)diamond(c,j%2?light:cream,[j*.241,-.085,v*.279],.059,.036,.023);
    }
    // The paper boat comes to rest between the two seats.
    c.nest([0,.147,0],[0,-.238,0],()=>{
      for(const s of sides)c.foil(paper,[0,0,.058*s],[[-.236,.048],[-.138,-.079],[.138,-.079],[.236,.048]],.022);
      c.block(cream,[0,-.055,0],[.266,.049,.113],.012);
      c.foil(cream,zero,[[-.179,0],[.001,.222],[.151,0]],.077);
      c.post(brass,[0,.154,0],[0,.264,0],.009);
      c.foil(scarlet,[0,.236,0],[[0,-.032],[0,.033],[.106,0]],.013);
    });
  });
  for(const s of sides){
    const a:Vec=[s*.611,.726,0],b:Vec=[s*.633,-.249,0];
    c.post(scarlet,a,b,.039);
    c.post(gold,[a[0]+.011,a[1],.033],[b[0]+.011,b[1],.033],.013);
    for(const t of sides){
      c.hoop(gold,[a[0]+t*.041,a[1]+s*.02,0],.092,.033,[0,PI/2,0]);
      c.post(scarlet,b,[s*.657,-.576,t*.21],.03);
    }
    c.orb(gold,b,[.117,.138,.119]);
    tie(c,[s*.61,.624,.067],.171,scarlet,-s*.168);
  }
  sprig(c,[-.767,.721,.055],.231,1.046,lime,leaf);
  flower(c,[-.84,.763,.086],.146,blush);
}
