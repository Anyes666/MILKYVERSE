import {brass,cream,curve,enamel,glass,gleam,glow,gold,mix,oak,plank,stone,weave,type V} from '../../street/block.ts';
import {type Carving,beam,clay,honey,ink,jade,pearl,sides,tau} from './carving.ts';

const {sin,cos,PI}=Math;

// Ribbed winter garden. The panes are fitted to the same elliptical barrel
// as the copper crest rather than to a flat facade.
function winterGarden(m:Carving){
  const pane=(u:number,z:number):V=>[2.18*cos(PI*u),3.24+2.17*sin(PI*u),z];
  m.block([0,1.7,0],[4.32,2.95,2.26],0x33818a,glass);
  m.block([0,.69,0],[4.5,.9,2.44],0x236257,stone);
  for(const v of sides){
    m.group([0,0,1.17*v],[0,v<0?PI:0,0],()=>{
      for(let i=-2;i<=2;i++)m.pane(i*.79,2.15,.008,.58,1.7,i%2?0x6bc8b7:honey);
      for(let i=-3;i<=3;i++)m.post(i*.704,3.34,0,.069,0x236257);
      m.border(0,.83,.089,4.35);
    });
    for(let i=0;i<12;i++){
      m.tri([0,3.23,v*1.17],pane(i/12,v*1.17),pane((i+1)/12,v*1.17),0x63b6a9,0xb9f1db,glass);
      if(i%2===0)m.rod([0,3.23,v*1.21],pane(i/12,v*1.21),.058,gold,.037,6,brass);
    }
    m.bloom(0,3.36,1.38*v,.68,0xf36175);
  }
  for(let j=0;j<4;j++){
    const a=j*.62-1.24;
    m.grid(12,1,(u,v)=>[pane(u,a+v*.62),mix(0x338a8a,0xc5f7e9,.18+sin(u*PI)*.47)],glass);
  }
  for(let j=0;j<=4;j++)m.tube(curve(12,u=>pane(u,j*.62-1.24)),.067,gold,7,brass);
  m.rod([0,5.4,-1.41],[0,5.4,1.41],.112,jade);
  for(const s of sides){
    m.spire(s*2.12,3.24,0,.49,1.15,jade);
    m.rod([s*2.12,.28,0],[s*2.12,3.24,0],.298,0x25655a);
  }
  m.spire(0,5.49,0,.65,1.16,jade);
}

function clockGarden(m:Carving){
  m.house(2.7);
  m.roof(2.67,.88);
  m.block([0,3.96,0],[2.59,2.46,1.91],0x29605d,oak);
  for(const s of sides){
    m.post(1.72*s,4.31,.94,.16,jade);
    m.bloom(s*1.72,4.32,1.06,.54,0xe6604f);
    m.border(s*1.66,2.46,1.2,1.12);
  }
  m.spire(0,5.22,0,1.39,1.84);
  for(let i=0;i<12;i++)m.group([0,4.51,1.11],[0,0,i*PI/6],()=>{
    m.ball([0,1.23,0],[.332,.641,.187],i%2?0xe45c58:0xe88649,9,weave,i%2?0xffbec0:cream);
  });
  m.dial([0,4.51,1.29],1.15);
}

function arch(m:Carving){
  const {dye,trim,index}=m.plot;
  const cave=index===33,guard=index===13;
  for(const s of sides){
    const x=1.86*s;
    m.block([x,2.01,0],[.98,3.65,2.44],cave?0x625076:dye,stone);
    for(const v of sides){
      m.post(x+.36,3.97,v*1.2,.127,cave?0x8c6751:beam);
      m.post(x-.36,3.97,v*1.2,.127,cave?0x8c6751:beam);
      m.pane(x,2.21,v*1.23,.41,1.45);
      m.lamp(x,3.23,v*1.45,.233);
    }
    if(cave){
      for(let i=0;i<4;i++)m.ball([x+.23*s,1+i*.84,0],[.51,.73,1.31],0x483961,7,stone,0x786383);
    }else{
      m.block([x,4.3,0],[1.18,1.25,2.1],pearl,plank);
      m.pane(x,4.38,1.07,.62,.72);
      m.roof(4.95,guard?1.23:.77,trim,x,.92,1.31,.16);
    }
  }
  if(cave){
    for(const s of sides){
      const point=(u:number,r:number):V=>[cos(PI*u)*r,2.25+sin(PI*u)*r,s*1.3];
      m.grid(16,1,(u,v)=>[point(u,1.34+v),v?dye:0x292542],stone);
      for(const r of [1.34,2.32])m.tube(curve(20,t=>point(t,r)),.081,gold,7,brass);
      for(let j=1;j<10;j++){
        const [x,y,z]=point(j/10,1.86);
        gleam(m,[x,y,z+.09*s],.297,j%2?gold:pearl);
        m.ball([x,y,z],[.085,.085,.13],honey,7,glow);
      }
    }
    m.grid(16,1,(u,v)=>[[1.36*cos(PI*u),2.25+1.36*sin(PI*u),v*2.6-1.3],0x292542]);
    m.grid(16,1,(u,v)=>[[2.32*cos(PI*u),2.25+2.32*sin(PI*u),v*2.6-1.3],dye],stone);
    m.spire(0,4.54,0,.73,1.42);
    for(const s of sides)m.lamp(.72*s,3.02,0,.146);
  }else{
    m.block([0,3.85,0],[4.74,.73,2.44],beam,oak);
    for(const v of sides){
      m.block([0,3.56,1.27*v],[4.78,.11,.121],gold,brass);
      for(const s of sides)m.rod([1.42*s,2.62,v],[.48*s,3.61,v],.16,beam,.16,7,oak);
      if(guard){
        m.block([0,5,0],[2.74,2.12,2.1],0x482f59,plank);
        m.pane(.74*v,4.98,1.09,.74,1.12);
      }
    }
    const y=guard?6.11:4.27;
    m.roof(y,guard?1.46:.86,dye,0,guard?2.32:1.51);
    m.dial([0,guard?5.12:3.92,1.32],.65,false);
  }
}

function sewing(m:Carving){
  m.house(3.1);
  m.roof(3.1,1.25);
  for(const s of sides){
    const x=s*1.66;
    m.rod([x,3.69,0],[x,5.35,0],.547,s>0?0xb34060:0x369594);
    for(const y of [3.75,5.34])m.rod([x,y-.12,0],[x,y+.12,0],.729,0x95534b,.729,14,oak);
    if(m.near)for(let j=0;j<7;j++)m.rod([x,3.96+j*.19,0],[x,4+j*.19,0],.554,j%2?cream:gold);
    m.spire(x,5.45,0,.56,.76);
  }
  m.group([-.23,4.29,.38],[0,0,-.29],()=>{
    m.rod([0,-.42,0],[0,2.39,0],.02,gold,.135,9,brass);
    m.tube(curve(19,t=>[.26*sin(tau*t),2.57+.59*cos(tau*t),0]),.086,gold,7,brass);
  });
  m.tube(curve(28,u=>[1.67*(2*u-1),4.53+1.09*u+1.97*sin(PI*u),.41+.46*sin(tau*u)]),.046,clay,6,weave);
  // A four-hole porcelain button above the tailor's awning.
  m.sun([0,3.25,1.73],.519,pearl);
  m.circle([0,3.25,1.742],.489,gold);
  for(const s of sides)for(const v of sides)m.sun([s*.16,3.25+v*.16,1.75],.069,ink);
  for(const s of sides)m.rod([s*.16,3.409,1.765],[-s*.16,3.09,1.765],.044,clay);
}

function observatory(m:Carving){
  m.house(2.75,0xe0b78d);
  m.roof(2.76,.94);
  m.rod([0,3.12,0],[0,4.46,0],1.34,ink,1.34,16,oak);
  for(let i=0;i<12;i++)m.group([0,4,0],[0,tau*i/12,0],()=>{
    m.block([0,0,1.34],[.43,.69,.16],honey,glow);
  });
  m.ball([0,4.55,0],[1.53,1.41,1.53],0x294369,16,enamel,0x62c5ba);
  m.rod([0,4.41,0],[0,4.57,0],1.6,gold,1.6,16,brass);
  m.group([0,5.38,.73],[0,0,PI-.51],()=>{
    m.rod([-.78,0,0],[2.35,0,0],.29,0x266278,.52,12,enamel);
    for(const x of [.82,1.96,2.28])m.rod([x,0,0],[x+.12,0,0],.572,gold,.572,12,brass);
    m.ball([2.39,0,0],[.128,.5,.5],0x8bdfed,10,glass);
  });
  m.group([0,5.53,0],[.14,0,-.32],()=>{
    m.circle([0,0,0],1.83,gold,.069);
    m.lamp(-1.66,.73,0,.28);
  });
  m.dial([0,2.77,1.59],.647,false);
}

function corner(m:Carving){
  const {index,dye,trim}=m.plot,station=index===29,castle=index===37,post=index===28,cloud=index===45;
  m.house(3.05,castle?0xc0e0f4:pearl);
  m.roof(3.06,1.1);
  m.block([0,4.19,0],[3.2,2.03,1.91],castle?pearl:mix(trim,cream,.63),stone);
  for(const s of sides){
    m.pane(1.08*s,4.52,1,.61,1.05);
    if(castle||station||cloud){
      m.rod([1.87*s,2.94,0],[1.87*s,5.3,0],.578,castle?0x8dbce0:dye,.479,10,stone);
      m.pane(1.87*s,4.16,.547,.54,.99);
      m.spire(1.87*s,5.22,0,.844,castle?2.03:1.24,trim);
    }
    m.lamp(s*2.14,2.54,1.36,.24);
  }
  m.roof(5.18,1,castle?trim:dye,0,1.98,1.34,.32);
  if(castle||station){
    m.spire(0,5.85,0,1.17,castle?3.12:1.74);
    m.dial([0,4.54,1.423],1,station);
    if(castle)for(const s of sides){
      m.group([.62*s,4.58,1.526],[0,0,-s*.91],()=>{
        for(let i=0;i<4;i++)m.ball([s*.19*i,.97-i*.17,0],[.119,.74,.115],0xabdaf6,8,glass,pearl);
      });
    }
  }else if(post){
    m.box([0,4.42,1.13],[1.91,1.16,.25],.13,cream);
    for(const s of sides)m.rod([s*.91,4.94,1.29],[0,4.25,1.29],.05,clay);
    m.sun([0,4.27,1.35],.2,clay);
  }else{
    if(cloud){
      // The break in the sky is sewn across the gap between the two towers.
      m.grid(16,5,(u,v)=>[[(u-.5)*4.81,4.98-.67*sin(PI*u)+.52*v,1.43+.13*sin(tau*u)],v>.74?cream:0x4ab7b8],weave);
      m.tube(curve(20,u=>[(u-.5)*4.81,4.98-.67*sin(PI*u),1.49+.13*sin(tau*u)]),.055,gold);
      for(let j=1;j<8;j++){
        const x=(j/8-.5)*4.81,y=4.95-.68*sin(PI*j/8);
        m.tri([x-.189,y,1.55],[x+.189,y,1.55],[x,y-.453,1.54],j%2?trim:cream,gold,weave);
      }
    }else{
      m.dial([0,4.5,1.21],.68);
      for(const s of sides){
        m.rod([s*1.93,5.34,1.29],[s*2.29,3.12,1.29],.077,0x40bad3,.121,9,glass);
        for(let j=0;j<3;j++)m.ball([s*2.36,2.14-.57*j,1.004],[.091,.151,.091],0x79ddea,8,glass);
      }
    }
    for(let i=0;i<5;i++)m.ball([.6*(i-2),6.14+.2*sin(i),0],[.63,.49+.17*sin(i),.57],cloud?0xc5daee:0x5fabbb,10,glass,pearl);
    for(const s of sides)m.tube(curve(14,u=>[s*(.95+1.56*u),6.4-.64*sin(PI*u)-2.31*u,.77]),.053,gold,6,brass);
  }
}

function beacon(m:Carving){
  const {index,dye,trim}=m.plot,lake=index===43;
  m.house(2.65);
  m.roof(2.68,.83);
  m.rod([0,2.89,0],[0,5.24,0],1.37,pearl,.91,14,stone);
  for(const y of [3.81,4.75,5.11])m.rod([0,y-.11,0],[0,y+.12,0],1.42-(y-3.81)*.19,dye);
  m.rod([0,5.19,0],[0,5.41,0],1.47,beam);
  m.rod([0,5.39,0],[0,6.49,0],.8,lake?0x8fc8e9:honey,.82,14,glow);
  for(let i=0;i<8;i++)m.group([0,5.39,0],[0,PI*i/4,0],()=>{
    m.rod([0,0,1],[0,1.08,1],.076,beam);
    m.rod([0,.46,1.34],[.89,.46,.98],.043,gold);
    m.rod([0,0,1.34],[0,.46,1.34],.043,gold);
  });
  if(lake)m.ball([0,6.52,0],[1.19,.8,1.19],dye,15,glass,0xbef0ff);
  else m.spire(0,6.44,0,1.31,1.9,trim);
  if(lake){
    m.circle([0,2.91,1.661],.661,0x9ecfeb,.069);
    m.ball([0,2.91,1.64],[.587,.587,.176],0x194574,14,glass,0x7bbfda);
    gleam(m,[0,2.91,1.881],.447,pearl);
  }else{
    m.sun([0,2.95,1.732],.559,ink);
    m.circle([0,2.95,1.752],.549,gold);
    m.tube(curve(17,u=>[u-.5,3.05-.27*sin(PI*u),1.76]),.043,gold,6,brass);
  }
}

export function landmark(m:Carving){
  switch(m.plot.index){
    case 5:case 28:case 29:case 37:case 45:return corner(m);
    case 11:return winterGarden(m);
    case 12:return clockGarden(m);
    case 13:case 16:case 33:return arch(m);
    case 18:return sewing(m);
    case 21:return observatory(m);
    case 36:case 43:return beacon(m);
    default:return false;
  }
}

