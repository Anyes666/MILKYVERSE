import type {Scene} from '@babylonjs/core/scene.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Block,brass,cream,curve,enamel,gleam,glow,gold,oak,plank,soft,type Form,type Pair} from './block.ts';
import {axis,coin,relief,sides,turned} from './shops/transit/fittings.ts';
import {lettering} from './signLettering.ts';

const {sin,cos,PI}=Math;
const lacquer=0x123c4d,ink=0x182940,jade=0x267d83,mint=0x82e3c8;
const rose=0xc54137,wood=0x733442,copper=0xb45c2d,honey=0xffb843;
const post=1.177,peg=.726,beam=2.214,hook=.578,depth=.179;

function sunrise(m:Form){
  // Nine rays sit behind a milk-glass sun. Each wing has three chased vanes.
  for(let i=-4;i<=4;i++)m.group(axis,[0,0,i*.286],()=>{
    const h=i%2?.254:.292;
    relief(m,[0,.16,0],[[-.029,0],[0,h-.16],[.029,0],[0,-.06]],.037,honey);
  });
  for(const s of sides)for(let i=0;i<3;i++){
    const x=.153*s,y=.016-.048*i;
    const loop:Pair[]=[[0,.052],[s*(.342-i*.066),.064],[s*(.311-i*.066),.012],[s*.104,-.009],[0,-.011]];
    relief(m,[x,y,.013],loop,.057,gold);
    m.foil([x,y,.016],[[0,.034],[s*(.306-i*.066),.045],[s*(.29-i*.066),.024],[0,.006]],jade);
  }
  turned(m,axis,[[0,-.07],[.178,-.067],[.189,.031],[.171,.067],[0,.067]],copper);
  coin(m,[0,0,.079],.168,gold);
  coin(m,[0,0,.085],.148,lacquer,enamel);
  m.ball([0,0,.087],[.12,.12,.043],0xff8236,18,glow,0xffe58c);
  gleam(m,[0,.008,.132],.081,0xfff5cc);
  for(const s of sides)coin(m,[.146*s,0,.095],.013,cream,glow,.01,8);
}

function gantry(m:Form){
  for(const s of sides){
    const x=s*post;
    m.ball([x,.008,0],[.234,.006,.177],0x98665b,14);
    m.lathe([x,0,0],[[0,.01],[.146,.01],[.153,.052],[.144,.094],[.103,.129],
      [.091,.29],[.077,.318],[.078,.379],[.051,.438]],lacquer,14,enamel);
    m.lathe([x,0,0],[[.146,.075],[.152,.098],[.136,.123],[.106,.13]],honey,14,brass);
    m.rod([x,.394,0],[x,beam,0],.06,wood,.053,12,oak);
    m.rod([x,.461,.059],[x,1.79,.055],.007,copper,.006,5,brass);
    for(const y of [.346,.414,1.839,2.063,2.276]){
      m.lathe([x,y,0],[[.062,-.029],[.089,-.012],[.09,.012],[.062,.03]],gold,12,brass);
    }
    m.rod([x,1.86,0],[x,2.039,0],.073,jade,.073,10,enamel);
    m.lathe([x,beam,0],[[.097,-.122],[.102,-.096],[.088,.14],[.048,.17]],lacquer,12,enamel);
    m.lathe([x,beam,0],[[.079,.116],[.103,.134],[.095,.154],[.051,.179],[0,.189]],gold,12,brass);
    m.ball([x,beam+.214,0],[.069,.081,.069],0xff8b33,12,glow,0xffed9c);
    gleam(m,[x,1.947,.075],.064);
    gleam(m,[x,.221,.108],.074);
    // The two pierced corner braces leave the top rail open between the bolts.
    m.tube(curve(11,u=>[x-s*.38*(1-cos(u*PI*.5)),beam-.458+.383*sin(u*PI*.5),0]),.025,honey,7,brass);
    turned(m,[x-s*.122,beam-.146,.011],[[.041,-.017],[.064,-.017],[.064,.016],[.041,.016]],jade,enamel,14);
  }
  m.box([0,beam,0],[2.493,.166,.161],.061,lacquer,enamel,.023,5);
  for(const s of sides){
    m.box([0,beam+.069*s,.076],[2.24,.028,.027],.012,honey,brass);
    m.box([.38*s,beam,.082],[.455,.043,.018],.018,jade,enamel);
    coin(m,[post*s,beam,.117],.065,jade,enamel,.037,12);
    gleam(m,[post*s,beam,.12],.057,cream);
    coin(m,[peg*s,beam,.1],.112,copper);
    coin(m,[peg*s,beam,.116],.094,gold);
    coin(m,[peg*s,beam,.124],.073,wood,oak);
  }
  m.group([0,beam+.091,.084],axis,()=>sunrise(m));
}

function bolt(m:Form){
  m.rod([0,0,-.254],axis,.019,copper,.019,10,brass);
  m.tube(curve(m.low?20:37,t=>[.021*cos(8*PI*t),.021*sin(8*PI*t),-.121+.114*t]),.005,gold,5,brass);
  turned(m,axis,[[0,0],[.079,0],[.085,.014],[.085,.034],[.073,.048],[0,.048]],honey,brass,20);
  coin(m,[0,0,.051],.067,gold,brass,.006,20);
  // Single asymmetric registration dot makes the last half-turn visible.
  m.box([0,0,.052],[.128,.026,.006],.008,ink);
  coin(m,[0,.044,.055],.011,copper,0,.008,9);
}

function hangers(m:Form){
  for(const s of sides){
    // The open fork slides over the shank from below, behind the screw head.
    const fork:Pair[]=[[-.094,-.218],[-.094,.063],[-.062,.094],[-.031,.094],
      [-.031,0],[-.022,-.021],[0,-.029],[.022,-.021],[.031,0],[.031,.094],[.062,.094],[.094,.063],[.094,-.218]];
    relief(m,[s*peg,hook,.025],fork,.054,gold);
    m.box([s*peg,hook-.112,.027],[.127,.044,.01],.021,rose,enamel);
    gleam(m,[s*peg,hook-.112,.036],.023,cream);
  }
}

// Back of the little board, facing the visitors until the street has a name.
// A marquetry train leaves nine windows on a strip of plum-coloured wood.
function train(m:Form){
  for(const s of sides){
    m.box([.836*s,0,0],[.105,.677,.031],.042,wood,oak);
    for(const y of [-.284,.284])coin(m,[.836*s,y,.027],.024,gold,brass,.016,9);
    gleam(m,[s*.691,.232,.004],.047,cream);
    if(s<0)gleam(m,[-.566,.164,.004],.054,gold);
  }
  for(let j=-7;j<=7;j++)m.block([j*.096,-.176,.007],[.023,.047,.012],wood,oak);
  m.box([0,-.147,.006],[1.52,.022,.014],.01,honey,brass);
  for(let i=0;i<4;i++){
    const x=-.558+.348*i;
    for(const a of sides){
      coin(m,[x+a*.099,-.084,.018],.052,ink,enamel,.018,12);
      coin(m,[x+a*.099,-.084,.025],.027,honey,brass,.012,9);
    }
    m.box([x,-.039,.018],[.32,.051,.022],.022,rose,enamel);
    if(i<3){
      m.box([x,.025,.016],[.299,.137,.023],.022,lacquer);
      for(let k=-1;k<=1;k++)m.box([x+k*.091,.029,.033],[.065,.076,.011],.016,cream,plank);
      m.box([x,.101,.031],[.322,.019,.017],.009,gold,brass);
    }else{
      m.box([x,.026,.019],[.285,.116,.029],.048,jade);
      m.box([x-.084,.077,.026],[.136,.179,.027],.026,lacquer);
      m.box([x-.084,.174,.031],[.181,.022,.024],.01,gold,brass);
      m.block([x+.066,.103,.025],[.052,.082,.023],ink);
      m.ball([x+.142,.021,.021],[.026,.033,.023],honey,9,glow,cream);
      gleam(m,[x-.083,.074,.043],.065,cream);
      for(const [u,v,r] of [[.059,.192,.024],[-.036,.251,.034],[-.16,.275,.046]]){
        m.ball([x+u,v,.017],[r*1.42,r,.013],cream,9);
      }
    }
  }
}

function plaque(m:Form){
  hangers(m);
  const right:Pair[]=[[.294,.429],[.401,.39],[.856,.39],[.904,.377],[.94,.34],
    [.954,.289],[.986,.253],[1.045,.238],[1.075,.191],[1.075,-.191],[1.045,-.238],
    [.986,-.253],[.954,-.289],[.94,-.34],[.904,-.377],[.856,-.39],[.408,-.39],
    [.364,-.407],[.316,-.447],[.267,-.462]];
  const shape:Pair[]=[...right,...right.slice().reverse().map(([x,y]):Pair=>[-x,y])];
  const inset=(w:number,h:number):Pair[]=>shape.map(([x,y])=>[x*w,y*h]);
  relief(m,[0,0,.042],shape,.094,honey,brass,.972);
  m.foil([0,0,.044],inset(.97,.93),wood,plank);
  m.foil([0,0,.046],inset(.956,.89),gold,brass);
  m.foil([0,0,.048],inset(.946,.865),lacquer);
  lettering(m,.051);
  for(const s of sides){
    const x=.926*s;
    m.foil([x,0,.051],[[0,.155],[.058,0],[0,-.155],[-.058,0]],jade);
    gleam(m,[x,0,.054],.087,gold);
    gleam(m,[x,0,.056],.039,cream);
  }
  for(let j=-4;j<=4;j++){
    if(!j)gleam(m,[0,-.324,.054],.051,cream);
    else coin(m,[.067*j,-.324,.057],.013,honey,brass,.007,8);
  }
  m.group([0,0,-.054],[PI,0,0],()=>{
    m.foil(axis,inset(.958,-.919),0xb36438,plank);
    train(m);
  });
}

export class Signpost{
  private readonly root:TransformNode;
  private readonly sign:Mesh;
  private readonly screws:Mesh[];
  constructor(scene:Scene,material:ShaderMaterial,low:boolean,parent?:TransformNode){
    this.root=new TransformNode('明天街 · 街口',scene);
    if(parent)this.root.parent=parent;this.root.setEnabled(false);
    const b=new Block(this.root,material,low);
    b.part('等一个名字的架子',axis,gantry);
    this.sign=b.part('明天街 · 小晚的站牌',axis,plaque);
    this.screws=sides.map(s=>b.part('黄铜一字螺钉',[s*peg,beam,0],bolt));
  }
  pose(x:number,age:number,t:number,show:boolean){
    this.root.setEnabled(show);
    if(!show)return;
    this.root.position.set(x,0,1.287);
    const up=soft(t/.641),turn=soft(t/.449),reach=1-soft((t-.207)/.287);
    // Pull the forks behind the screw heads and centre both slots before
    // the last stretch of the lift brings them level with the threads.
    const align=1-soft(t/.436),rock=align*sin(age*2.38);
    this.sign.position.set(-.105*align,beam-hook-.721*(1-up)+.014*rock,
      depth+.346*reach+.305*sin(PI*turn));
    this.sign.rotation.set((PI+.126)*(1-turn),.136*align,.067*align+.014*rock);
    for(let i=0;i<2;i++){
      const screw=this.screws[i],twist=soft((t-.644-.132*i)/.218);
      screw.position.z=depth+.025+.109*(1-twist);
      screw.rotation.z=(i?.302:-.331)+1.49*PI*(1-twist);
    }
  }
  dispose(){this.root.dispose();}
}
