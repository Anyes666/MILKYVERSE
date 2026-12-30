import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {limit,tau,type Stage} from '../base.ts';
import {Kiln,mix,plus,night,sun,cream,bronze,red,type XYZ} from './kiln.ts';
import type {Toll} from './rules.ts';

type Lacquer={dark:string;main:string;light:string;trim:string};
const iris='#fff7cf';
const lacquers=[
  ['#16518b','#50d3e5','#ff6963'],['#3887b5','#bffaff','#ffbc35'],['#328773','#c8f586','#fa758d'],
  ['#483085','#ca95ff','#f74d55'],['#a73662','#fff1c6','#ff8fb3'],['#263885','#83f2ff','#ffc047'],
  ['#214277','#ffba68','#ff665b'],['#14656c','#89ffe1','#ffd87e'],['#47756c','#c9e6a5','#f1aa57'],
  ['#3756ac','#c3fbff','#fff9f3'],['#332554','#85d4ff','#fd5590'],['#b53142','#ffdd94','#ffa556']
];

function lantern(g:Kiln,p:XYZ,c:Lacquer){
  g.tube([p,plus(p,[0,-1.12,0])],.027,sun);
  g.pot(plus(p,[0,-.84,0]),[[0,-.7],[.077,-.52],[.09,-.37],[.23,-.35],[.29,-.04],[.23,.23],[.28,.29],[.03,.39]],
    [c.trim,sun,c.dark,c.trim,c.trim,bronze,sun],10);
  g.ring(plus(p,[0,-.85,0]),.286,.286,.034,iris,false,.96,14);
}
function eye(g:Kiln,p:XYZ,r:number,c:Lacquer){
  g.pearl(p,r*.81,r,.31,c.dark);
  g.pearl(plus(p,[0,-.046,-.11]),r*.68,r*.8,.29,c.light,.84);
  g.pearl(plus(p,[0,.06,-.19]),r*.48,r*.58,.25,night);
  g.pearl(plus(p,[-.08,.14,-.4]),.086,.096,.064,cream,1,7);
}
function steam(g:Kiln,c:Lacquer,chapter:number){
  const metro=chapter===8||chapter===11;
  const w=metro?2.15:1.79;
  const top=metro?1.66:1.47;
  g.box([0,.15,.26],w*2,2.48,2.05,c.dark);
  g.box([0,.53,-.19],w*2+.12,1.88,1.58,c.main);
  g.box([0,1.28,0],w*2+.29,.29,2.64,sun);
  g.pot([0,top,0],[[w+.57,-.13,1.81],[w+.54,.04,1.78],[w+.18,.21,1.45],[w*.88,.47,1.17],[0,.49,0]],
    [c.trim,c.main,c.dark,bronze],12);
  g.box([0,-.47,-.98],w*2,.18,.19,sun);
  for(const d of [-1,1]){
    const x=d*w*.48;
    g.box([x,.64,-1.04],w*.81,1.04,.14,sun);
    g.box([x,.64,-1.15],w*.72,.9,.14,mix(c.dark,c.main,.25));
    g.box([x,.64,-1.24],w*.63,.61,.12,c.light,.89);
    g.box([x+.21,.66,-1.312],.074,.61,.025,cream,.6,-.38);
    g.box([d*w,-.24,-.84],.23,1.79,.26,c.trim);
    g.pearl([d*(w-.26),-.62,-1.19],.29,.29,.17,sun);
    g.pearl([d*(w-.26),-.62,-1.29],.23,.23,.17,cream,.94);
    g.ring([d*1.06,-1.26,-.26],.62,.62,.14,bronze,true);
    g.pearl([d*1.06,-1.26,-.33],.48,.48,.27,c.dark);
    g.pearl([d*1.06,-1.26,-.57],.24,.24,.15,c.trim);
  }
  if(metro){
    g.box([0,top+.47,-.16],2.43,.43,1.34,night);
    g.box([0,top+.47,-.88],1.97,.26,.16,c.trim,.79);
    for(const d of [-1,1]){
      g.tube([[d*.42,top+.71,0],[d*1.25,top+1.33,0],[0,top+1.79,0]],.058,sun);
    }
    g.tube([[-1.48,top+1.8,0],[1.48,top+1.8,0]],.079,c.dark);
  }else if(chapter!==2){
    g.pot([0,1.54,.04],[[.4,.3],[.53,.42],[.46,.55],[.52,.97],[.75,1.12],[.78,1.34],[.54,1.34],[.47,1.1]],
      [sun,bronze,c.main,c.dark,sun,c.trim,night],14);
  }
  g.box([0,-1.28,-1.08],w*2+.27,.47,.54,c.main);
  for(let j=-3;j<=3;j++)g.box([j*.37,-1.37,-1.39],.16,.26,.09,sun,.3,.27);
}
function guardian(g:Kiln,c:Lacquer,chapter:number){
  const dragon=chapter===9;
  g.pearl([0,-.48,.48],1.68,1.39,1.5,c.main,0,22);
  g.pearl([0,.45,0],1.92,1.47,1.33,dragon?c.main:c.light,0,24);
  g.pearl([0,-.25,-.47],1.66,.95,1.23,cream,0,22);
  for(const d of [-1,1]){
    const x=d*.94;
    eye(g,[x,.53,-1.04],.45,c);
    g.pearl([d*1.34,-.1,-1.15],.24,.098,.06,c.trim,.25);
    if(dragon){
      const horn:XYZ[]=[[x,1.19,.18],[d*1.55,1.69,.19],[d*1.88,2.54,.42],[d*1.66,3.19,.4]];
      g.tube(horn,[.41,.34,.18,.01],sun,0,9);
      g.tube([horn[1],[d*2.03,2.33,.29],[d*2.45,2.41,.25]],[.17,.11,.01],sun);
      for(let j=0;j<3;j++)
        g.plume([d*1.25,.23+j*.34,-.04],[d*(2.8-j*.25),-.86+j*.87,.12],.42,.23*d,c.light,sun);
      g.tube([[x,-.2,-1.31],[d*1.99,-.38,-1.57],[d*2.87,.27,-1.36],[d*3.46,.14,-1.35]],[.067,.05,.031,.008],cream,.64);
    }else{
      const tip:XYZ=[d*1.78,2.75,.22];
      g.plume([x,.98,.02],tip,.64,-.06*d,c.main,sun);
      g.plume([x,1.28,-.24],[d*1.61,2.49,-.04],.28,-.06*d,c.trim,cream);
      for(let j=0;j<3;j++)g.tube([[d*1.23,-.13,-1.09],[d*2.3,-.42+j*.24,-1.13]],[.031,.009],sun,.6);
    }
    g.pearl([x,-1.17,-.79],.61,.45,.51,c.light);
    for(let j=-1;j<=1;j++)g.pearl([x+j*.24,-1.37,-1.18],.106,.19,.12,cream,0,8);
  }
  g.box([0,1.57,-.94],.46,.46,.12,sun,.65,Math.PI/4);
}
function clock(g:Kiln,c:Lacquer,chapter:number){
  g.pearl([0,0,.13],1.86,1.83,1.29,c.dark,0,24);
  g.pearl([0,.13,-.52],1.72,1.72,.71,c.main,0,26);
  g.ring([0,.13,-.91],1.61,1.61,.15,sun,true,.28);
  g.pearl([0,.13,-.76],1.45,1.45,.52,c.light,.35,24);
  for(let j=0;j<12;j++){
    const a=j*tau/12;
    g.box([1.22*Math.sin(a),.13+1.22*Math.cos(a),-1.106],.095,j%3?.21:.38,.11,bronze,0,-a);
  }
  if(chapter===3){
    for(const d of [-1,1]){
      g.tube([[d*1.26,.46,.25],[d*1.83,1.69,.26],[d*1.98,2.04,.29]],.092,c.main);
      g.pearl([d*1.98,2.04,.29],.26,.26,.26,c.trim,.56);
    }
    g.tube([[-.83,.8,-1.36],[0,.13,-1.4],[.59,1.03,-1.35]],.079,c.dark);
  }
  if(chapter===7){
    g.box([0,.06,-1.41],3.16,2,.24,cream);
    for(const d of [-1,1]){
      g.tube([[d*1.53,.97,-1.57],[0,-.16,-1.57],[d*1.5,-.82,-1.57]],.043,bronze);
      g.box([d*1.54,.05,-1.56],.184,1.99,.12,c.trim);
    }
  }
}
function crest(g:Kiln,c:Lacquer,chapter:number){
  if(chapter===2){
    for(let j=0;j<12;j++){
      const ray=(i:number,r:number,y:number):XYZ=>[Math.cos(i*tau/12)*r,y,Math.sin(i*tau/12)*r*.73+.26];
      g.face(ray(j,.05,3.12),ray(j+1,.05,3.12),ray(j+1,2.09,2.61),ray(j,2.09,2.61),j%2?c.trim:cream);
      g.face(ray(j,2.09,2.61),ray(j+1,2.09,2.61),ray(j+1,3.13,1.84),ray(j,3.13,1.84),j%2?c.trim:cream);
      g.tube([ray(j,.02,3.16),ray(j,2.1,2.65),ray(j,3.16,1.83)],.032,sun,.58,5);
      g.pearl(ray(j,3.13,1.79),.107,.158,.107,c.light,.74,8);
    }
    g.pearl([0,3.12,.26],.19,.24,.19,sun);
  }
  if(chapter===3||chapter===5||chapter===10){
    const count=chapter===10?8:12;
    for(let j=0;j<count;j++){
      const a=j*tau/count,x=Math.sin(a),y=Math.cos(a);
      const r=chapter===10?3.36:2.88;
      g.plume([x,y,.41],[r*x,r*y,.5],chapter===10?.29:.64,0,j%2?c.trim:c.light,sun);
      if(chapter===10)for(const side of [-1,1]){
        g.tube([[x*2.56,y*2.56,.21],[x*2.83+y*side*.41,y*2.83-x*side*.41,.26]],[.086,.02],cream,.82);
      }
    }
  }
  if(chapter===4||chapter===10||chapter===7){
    for(let j=-2;j<=2;j++){
      const p:XYZ=[j*.55,1.4,-.24];
      const r=j===0?1.56:1.19-Math.abs(j)*.11;
      g.plume(p,plus(p,[j*.23,r,0]),.32,0,c.main,sun);
      g.pearl(plus(p,[j*.23,r,0]),.109,.14,.108,c.trim,.9,8);
    }
  }
}
function supper(g:Kiln,c:Lacquer){
  g.pot([0,0,0],[[0,-1.51],[1.1,-1.49],[1.16,-1.33],[1.04,-1.15],[1.89,-.56],[2.31,.44],[2.38,.82],[2.25,.88],[2.17,.66]],
    [night,sun,'#214b8b','#3489bc','#2c558e',cream,sun,cream],36);
  g.pearl([0,.65,0],2.23,.136,2.23,'#f79542',.47,26);
  for(const d of [-1,1]){
    g.tube([[d*.59,.59,.06],[d*1.38,1.26,.3],[d*2.49,2.78,.45]],[.24,.14,.2],cream,0,9);
    g.pearl([d*2.49,2.78,.45],.208,.205,.208,c.trim);
    g.pearl([d*.61,.76,-.02],.53,.332,.47,cream);
    g.pearl([d*.62,.84,-.21],.11,.26,.11,'#58b881');
    for(let j=0;j<5;j++){
      const x=(.66+.28*j)*d;
      g.box([x,.06,-Math.sqrt(2.23**2-x*x)],.27,.27,.12,j%2?cream:sun,.54,Math.PI/4);
    }
  }
}
function sail(g:Kiln,c:Lacquer,chapter:number,d:number){
  const base:XYZ=[.37*d,.12,.44];
  if(chapter===4||chapter===8||chapter===11||chapter===12){
    const r=chapter===11?3:2;
    for(let j=0;j<r;j++){
      const p:XYZ=[d*(1.72+j*1.64),j*.66,.43+j*.28];
      const gate=chapter===4;
      const height=gate?3.35:chapter===12?2.55:1.94;
      g.box(p,1.58,height,.86,c.dark);
      g.box(plus(p,[0,.07,-.45]),1.25,height*.77,.16,bronze);
      g.box(plus(p,[0,.09,-.56]),1.09,height*.71,.09,c.main);
      for(const k of [-1,1]){
        g.box(plus(p,[k*.248,.17,-.622]),.38,height*.43,.058,c.light,.85);
        g.pearl(plus(p,[k*.39,-height*.43,-.59]),.08,.08,.08,sun,.9,6);
      }
      g.box(plus(p,[0,height*.48,0]),1.84,.17,.99,sun);
      if(gate||chapter===12){
        g.pot(plus(p,[0,height*.5,0]),[[1.36,.03,1],[1.26,.21,.92],[.67,.58,.47],[.096,.97,.085]],[c.trim,c.main,c.dark],4);
        g.pearl(plus(p,[0,height*.52+.96,0]),.14,.21,.14,cream,.7);
      }
    }
    for(const y of [-1.07,-.88])g.tube([[0,y,.38],[d*2,y-.13,.46],[d*4.71,y+.96,.85]],.063,sun);
  }else{
    const butterfly=chapter===5;
    const count=butterfly?2:chapter===10?7:5;
    const tip=chapter===7?5.36:4.68;
    for(let j=0;j<count;j++){
      const t=j/(count-1),x=butterfly?j?3.23:4.25:tip-t*1.74;
      const y=butterfly?j?-2.09:2.7:2.25-3.82*t;
      const root=plus(base,[.04,.28-.69*t,.15-.22*j]);
      const end:XYZ=[d*x,y,.67-.25*j];
      const shade=j%2?c.light:chapter===10?cream:c.main;
      g.plume(root,end,butterfly?1.24:chapter===10?.43:.53,-.41*d,shade,sun,chapter===10?.36:0);
      if(butterfly){
        g.plume(plus(root,[0,0,-.55]),plus(end,[-d*.49,-.18,-.6]),.66,-.34*d,c.trim,cream);
        g.pearl([d*x*.58,y*.45-.42,-.58],.31,.33,.17,c.dark);
      }
    }
    if(chapter===5||chapter===6||chapter===9){
      const path:XYZ[]=[];
      for(let j=0;j<=18;j++){
        const t=j/18;
        path.push([d*(.27+5*t),-1.23+1.16*Math.sin(t*5.96+1.94)+.82*t,.9]);
      }
      g.tube(path,.058,c.trim,.7);
      g.pearl(path[18],.17,.17,.17,sun,.97);
    }
  }
  lantern(g,[d*2.79,-.23,-.7],c);
}

export function captain(a:Toll,stage:Stage,mat:ShaderMaterial){
  const ch=a.leg.chapter;
  const [main,light,trim]=lacquers[ch-1],c={main,light,trim,dark:mix(main,night,.72)};
  const parent=new TransformNode('叩门 · '+a.captain,stage.scene);
  const front=new Kiln(),disc=new Kiln(),lock=new Kiln();
  if(a.finale)supper(front,c);
  else if(ch===6||ch===9)guardian(front,c,ch);
  else if([1,2,8,11,12].includes(ch))steam(front,c,ch);
  else clock(front,c,ch);
  crest(front,c,ch);
  const socket:XYZ=[0,a.finale?-.07:ch===6||ch===9?-.55:-.26,a.finale?-2.15:-1.59];
  front.pearl(socket,.63,.63,.34,c.dark,0,20);
  front.ring(plus(socket,[0,0,-.19]),.53,.53,.083,sun,true,.43);
  front.pearl(plus(socket,[0,0,-.25]),.45,.45,.22,c.trim,.8,18);
  front.box(plus(socket,[0,0,-.49]),.39,.39,.06,cream,1,.7854);
  front.mesh(stage,mat,'叩门 · '+a.captain).parent=parent;
  const radius=a.full?3.74:3.11;
  disc.ring([0,0,.98],radius,radius,.073,sun,true,.76,60);
  disc.ring([0,0,.98],radius-.22,radius-.22,.035,c.light,true,.75,60);
  for(let j=0;j<48;j++){
    const angle=j*tau/48,x=Math.sin(angle)*radius,y=Math.cos(angle)*radius;
    disc.box([x,y,.93],j%4?.057:.27,j%4?.27:.47,.15,j%4?cream:sun,.52,-angle);
    if(j%4===0)disc.box([x,y,.81],.18,.18,.073,c.trim,.68,-angle+.7854);
  }
  const halo=disc.mesh(stage,mat,'叩门 · 飞轮');
  halo.parent=parent;
  for(let j=0;j<6;j++){
    const angle=j*tau/6,x=Math.sin(angle),y=Math.cos(angle);
    lock.ring([0,0,1.28],4.39,4.39,.055,c.trim,true,.9,12,angle+.08,angle+.94);
    lock.plume([x*3.67,y*3.67,1.18],[x*4.91,y*4.91,1.18],.35,.031,c.trim,cream,.5);
  }
  const crown=lock.mesh(stage,mat,'叩门 · 外轨');
  crown.parent=parent;
  const wings=[-1,1].map(d=>{
    const g=new Kiln();sail(g,c,ch,d);
    const w=g.mesh(stage,mat,'叩门 · '+(d<0?'左翼':'右翼'));
    w.parent=parent;w.position.x=d*1.16;
    return w;
  });
  const world=new Vector3(),point=new Vector3(socket[0],socket[1],-socket[2]+.59);
  return (time:number)=>{
    const age=a.ticks-a.lastBell;
    const shock=Math.sin(limit(age/18)*Math.PI)*Math.exp(-age*.04);
    // A successful intervention physically interrupts the mechanism.
    // Stagger the train doors, fold the wings, or wind the dial backwards.
    // These transforms also move the socket from which the live comet flies.
    const recoil=Math.sin(Math.PI*limit((a.ticks-a.counterAt)/31));
    const doors=ch===4||ch===8||ch===11;
    const chime=ch===3||ch===5||ch===7;
    const rush=a.full&&a.phase===2&&!a.finale?Math.sin(a.travel*Math.PI):0;
    const phase=a.full?limit(a.progress/a.strokes.length*3-1,0,2):0;
    const last=a.full&&!a.next&&a.returning?1-a.returning/a.stroke.back:0;
    const flourish=last*last*(3-2*last);
    const open=a.full?.9+phase*.075:.74+(a.leg.station-1)%4*.056;
    parent.rotation.set(-.35+.069*shock+.12*recoil,.105*Math.sin(time*1.15),.035*Math.sin(time*1.7)+recoil*(chime?.18:.06));
    parent.position.set(.62*Math.sin(time*.73),2.22+.14*Math.sin(time*2)+.27*shock+.42*recoil,-8.42-.59*shock+.71*rush);
    const scale=(a.finale?.9:1)*(.93+.044*phase+.022*shock);
    parent.scaling.setAll(scale);
    halo.rotation.z=(ch===3?-.49:.16)*time+Math.sin(time*1.5)*.14+flourish*1.57+recoil*(chime?1.22:.31);
    crown.rotation.z=time*-.24-flourish*1.57-rush*.29;
    crown.setEnabled(a.full&&a.phase>0);
    crown.scaling.setAll(1+flourish*.67+recoil*.16-rush*.09);
    for(let j=0;j<2;j++){
      const d=j*2-1,w=wings[j];
      w.rotation.z=d*(.08*Math.sin(time*2.93)+.16*shock+.074*phase+.32*flourish+(doors?.07:.32)*recoil);
      w.scaling.setAll(open);
      w.position.x=d*(1.16+.12*Math.sin(time*1.39)+1.68*flourish+(doors?.92:-.35)*recoil);
    }
    Vector3.TransformCoordinatesToRef(point,parent.computeWorldMatrix(true),world);
    return {x:world.x,y:world.y,z:-world.z};
  };
}
