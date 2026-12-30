import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {random,tau,type Stage} from '../base.ts';
import {Kiln,mix,plus,night,sun,bronze,cream,red,glaze,type XYZ} from './kiln.ts';
import type {Toll} from './rules.ts';
import {spanX,spanZ} from './score.ts';

// The gold rim follows the movement clamp. Outside it the detached petals
// leave holes all the way through to the existing grass or stone.
function petals(g:Kiln,stage:Stage){
  const {accent,stone,ink,grass,petal}=stage.theme;
  const verge=mix(stone,ink,.56),tile=mix(ink,accent,.34);
  for(let i=0;i<24;i++){
    const turn=i*tau/24,long=i%3===0;
    const point=(r:number,t:number,y:number):XYZ=>[Math.sin(turn+t)*r,y,Math.cos(turn+t)*r*spanZ/spanX];
    const tip=point(long?8.86:8.29,0,-.15);
    const root=point(7.27,0,-.041),spine=point(7.94,0,.039);
    for(const side of [-1,1]){
      const edge=point(7.76,side*.093,-.062);
      g.face(root,edge,tip,spine,side===1?verge:tile);
      g.tube([edge,tip],[.039,.014],long?sun:accent,.4,4);
    }
    if(long){
      g.pearl(spine,.14,.087,.12,cream,.92,7);
      g.tube([spine,tip],[.041,.013],sun,.79,5);
    }
  }
  const roll=random(stage.theme.land.length*349);
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const angle=side*(.49+i*.45);
      const p:XYZ=[8.73*Math.sin(angle),-.12,5.72*Math.cos(angle)];
      for(let j=0;j<3;j++){
        const leaf=plus(p,[side*(.42+roll()*.59),.28+roll()*.33,roll()-.49]);
        g.plume(p,leaf,.143,.078,mix(grass,ink,.31),grass);
      }
      if(i%2)g.pearl(plus(p,[.25*side,.25,.02]),.146,.15,.13,petal,.48,7);
    }
  }
}

function mirror(g:Kiln,stage:Stage,a:Toll,skin:Kiln){
  const {ink,accent,water,stone}=stage.theme;
  const dark=mix(ink,'#212f53',.52);
  const deck=mix(dark,a.finale?'#914135':water,.49);
  const brush=mix(deck,accent,.25);
  const band=mix(ink,sun,.42);
  const flat=stage.field?spanZ/spanX:.68;
  const oval=(a:number,r:number,y:number):XYZ=>[Math.sin(a)*r,y,Math.cos(a)*r*flat];
  if(stage.field){
    g.pot([0,0,0],[[7.52,-.24,7.52*flat],[7.59,-.09,7.59*flat],[7.46,0,7.46*flat]],[ink,bronze],64);
    petals(g,stage);
  }else g.pot([0,0,0],[[5.7,-1.67,3.9],[7.04,-.92,4.85],[7.42,-.79,5],[7.5,-.65,5.05],[7.5,-.31,5.05],[7.65,-.24,5.17],[7.65,-.08,5.17],[7.47,0,5.08]],
    [night,bronze,sun,ink,brush,bronze,sun],64);
  for(let i=0;i<64;i++){
    const a=i*tau/64,b=(i+1)*tau/64;
    for(const [lo,hi,dye] of [[.01,1.68,deck],[1.68,3.6,i%2?deck:mix(deck,dark,.12)],
      [3.6,6.5,i%4<2?deck:mix(deck,brush,.15)],[6.5,6.93,dark],[6.93,7.16,band],[7.16,7.48,dark]] as const){
      skin.face(oval(a,lo,0),oval(a,hi,0),oval(b,hi,0),oval(b,lo,0),dye,-1);
    }
    if(stage.field)skin.face(oval(a,7.48,0),oval(a,9.3,-.16),oval(b,9.3,-.16),oval(b,7.48,0),night,-1);
    if(i%4===0){
      g.tube([oval(a,1.68,.003),oval(a,6.45,.003)],.012,dark,0,4);
      for(const side of [-1,1]){
        g.tube([oval(a,1.08,.008),oval(a+side*.135,2.35,.008),oval(a,3.04,.008)],.018,brush,.1,4);
        g.tube([oval(a,5.72,.005),oval(a+side*.068,6.1,.005),oval(a+side*.14,6.15,.005)],.018,brush,.2,4);
      }
    }
    const major=i%4===0;
    g.tube([oval(a,major?6.51:6.65,.022),oval(a,6.84,.022)],major?.05:.02,major?accent:band,.48,4);
    if(major){
      g.pearl(oval(a,7.27,.05),.12,.063,.105,sun,.7,6);
      for(const s of [-1,1])g.tube([oval(a+s*.043,7.25,.02),oval(a+s*.102,7.25,.02)],.022,cream,.36,4);
    }
  }
  for(const r of [1.6,1.7,3.6,6.47,6.89,7.45]){
    const color=r>=6.47?r===6.89?accent:band:brush;
    g.ring([0,.014,0],r,r*flat,.022,color,false,.2,64);
  }
  g.pearl([0,-.014,0],1.16,.032,.79,brush,.12);
  if(stage.field)return;
  for(const side of [-1,1]){
    for(let j=0;j<6;j++){
      const p:XYZ=[(j*.1+7.08)*side,-.24,2.1+j*1.4];
      g.pot(p,[[.4,-1.4],[.37,-.16],[.41,.16],[.26,.31],[.23,.87],[.34,.99],[.26,1.12],[0,1.13]],
        [dark,bronze,stone,dark,bronze,sun,dark],8);
      if(j%2===0)g.pearl(plus(p,[0,1.23,0]),.15,.21,.15,cream,1,8);
    }
    for(const y of [.41,.63])g.tube([[7.08*side,y,2.1],[7.58*side,y,9.1]],.066,y>.5?sun:bronze);
  }
}

function bridge(g:Kiln,stage:Stage,home:boolean){
  const {ink,accent,water,petal}=stage.theme;
  const side=mix(ink,water,.22),roof=home?red:mix(ink,petal,.32);
  const rail=(x:number,y:number):XYZ=>[x,1.34+Math.sin(x*.19)*.65+y,14+.006*x*x];
  for(let i=-16;i<=16;i++){
    const x=i*1.88;
    g.box(rail(x,0),.37,1.56,.48,side);
    g.box(rail(x,.8),.49,.12,.65,bronze);
    if(i%3===0){
      g.box(rail(x,-2.56),1.18,4.6,2.6,side);
      g.box(rail(x,-1.26),1.57,.35,2.92,roof);
    }
    if(i%2===0){
      g.tube([rail(x,1),rail(x,2.9)],.062,bronze,0,5);
      g.pearl(rail(x,2.55),.29,.46,.29,home?red:accent,.62,8);
      g.pearl(rail(x,2.61),.31,.13,.31,sun,1,8);
      g.pot(rail(x,2.95),[[.38,0],[.15,.17],[0,.32]],[roof,sun],6);
    }
    if(i===16)continue;
    const p=x+1.88;
    g.face(rail(x,-1.24),rail(x,-.48),rail(p,-.48),rail(p,-1.24),side);
    for(const y of [.06,.67,-.6])g.tube([rail(x,y),rail(p,y)],y<0?.13:.079,y===.67?bronze:roof,0,4);
  }
}

/** At water level the same paired moorings hold a different landmark at
 * either end of each line. Keep every spindle, letter and tree outside
 * the usable oval even when it leans back towards the players. */
function landmark(g:Kiln,p:XYZ,a:Toll,stage:Stage,roll:()=>number){
  const chapter=a.leg.chapter,{ink,accent,petal,grass,water}=stage.theme;
  const v=(x:number,y:number,z:number)=>plus(p,[x,y,z]);
  if(chapter===2){
    for(let j=0;j<3;j++){
      const q=v((j-1)*.84,j*.31,-.36*j);
      const t=(x:number,y:number,z:number)=>plus(q,[x,y,z]);
      for(const sign of [-1,1]){
        const A=t(sign*1.24,1.92,0),B=t(0,1.44,0),C=t(0,1.88,-.42),D=t(0,1.86,.42);
        g.face(A,B,C,A,cream);g.face(A,B,D,A,petal);
        g.face(A,C,t(.064,2.56,0),A,j===1?accent:cream);
        g.tube([A,C],.024,sun);
      }
      g.ring(t(0,1.49,0),1.4,.64,.027,accent,false,.84,17);
    }
  }else if(chapter===3||chapter===5){
    for(let i=0;i<3;i++){
      const q=v((i-1)*1.16,3.3+roll()*1.86,-i*.52);
      g.tube([v(.1*i,1.6,0),plus(q,[.23,-.68,.24]),q],[.144,.073,.051],grass);
      for(let j=0;j<7;j++){
        const t=j*tau/7,dx=Math.cos(t),dy=Math.sin(t);
        g.plume(q,plus(q,[dx*1.06,dy*1.04,.68*dy]),.37,.094,chapter===5?petal:i===1?cream:petal,sun);
      }
      g.pearl(plus(q,[0,0,-.18]),.37,.36,.27,sun,.53,8);
      g.plume(v(0,1.72,0),v((i-1)*1.63,2.97,-.14),.45,.26,grass,accent);
    }
    if(chapter===5){
      const wire:XYZ[]=[];
      for(let i=0;i<26;i++)wire.push(v(Math.sin(i*.47)*1.49,2.08+i*.073,Math.cos(i*.47)*1.51));
      g.tube(wire,.042,cream,.72);
    }
  }else if(chapter===4||chapter===8){
    const signal=chapter===8;
    const tile=mix(ink,water,.4);
    g.pot(p,[[1.26,1.43],[1.21,2.26],[1.02,2.4],[.94,4.29],[1.26,4.51],[1.27,4.72],[.89,4.76]],
      [tile,bronze,ink,tile,sun,ink],8);
    for(const sign of [-1,1]){
      g.box(v(.51*sign,3.38,-.69),.27,1.44,.21,accent,.8);
      g.tube([v(.95*sign,2.13,0),v(.95*sign,5.23,.13)],.07,sun);
    }
    if(signal){
      for(let i=0;i<3;i++)g.pearl(v(0,4.68+i*.49,-.43),.25,.25,.19,i===2?accent:petal,.93,9);
    }else{
      g.tube([v(0,4.32,0),v(0,6.55,0)],.072,sun);
      g.face(v(0,6.47,0),v(1.76,6.81,.1),v(1.23,6.05,.34),v(0,5.58,0),petal);
      for(const side of [-1,1]){
        g.box(v(.54*side,4.99,0),.75,.73,1.43,tile);
        g.box(v(.54*side,5.41,0),.84,.096,1.54,bronze);
      }
    }
  }else if(chapter===6||chapter===11){
    const q=v(0,3.46,0);
    const wheel=chapter===11;
    if(wheel){
      g.pearl(q,1.45,1.45,.52,ink);
      for(let i=0;i<12;i++){
        const t=i*tau/12;
        g.box(plus(q,[Math.sin(t)*1.46,Math.cos(t)*1.46,0]),.52,.47,.7,water,.14,-t);
        g.tube([plus(q,[0,0,-.59]),plus(q,[Math.sin(t)*1.32,Math.cos(t)*1.32,-.59])],.057,petal,.7);
      }
    }else{
      g.ring(q,1.67,1.16,.063,sun,false,.8);
      for(let i=0;i<4;i++)g.pearl(plus(q,[Math.sin(i*1.9)*1.62,0,Math.cos(i*1.9)]),.21,.21,.21,i%2?accent:petal,.82,8);
    }
    g.ring(q,1.51,1.51,.082,accent,true,.81);
    g.ring(plus(q,[0,0,-.43]),1.15,1.15,.083,sun,true,.67);
    g.pearl(plus(q,[0,0,-.56]),.63,.63,.63,p[0]>0?accent:petal,.7);
  }else if(chapter===7){
    g.pot(p,[[.88,1.55],[.88,1.81],[.61,1.96],[.5,3.63],[.84,3.84],[.39,4.07],[0,4.27]],
      [ink,sun,red,ink,red,sun],10);
    g.box(v(0,3.39,-.44),.68,.19,.18,night);
    for(let i=0;i<4;i++){
      const q=v((roll()-.5)*2.12,2+i*.71,-.83-i*.27),tilt=(i%2?1:-1)*.46;
      g.box(q,1.38,.84,.069,cream,.16,tilt);
      for(const d of [-1,1]){
        g.tube([plus(q,[0,-.06,-.071]),plus(q,[d*.616-.43*Math.sin(tilt),.37+d*.66*Math.sin(tilt),-.071])],.024,bronze);
      }
      g.pearl(plus(q,[0,-.06,-.092]),.136,.136,.062,red,.16,7);
    }
  }else if(chapter===9){
    for(let j=0;j<5;j++){
      const q=v(Math.sin(j*2.4)*.92,1.48,Math.cos(j*2.4)*.86);
      const h=.69+roll()*1.99;
      g.pot(q,[[.32,0],[.13,h],[.95,h+.07],[.79,h+.38],[.54,h+.66],[.22,h+.82],[0,h+.83]],
        [cream,sun,ink,j%2?grass:water,accent,cream],12);
      g.ring(plus(q,[0,h+.08,0]),.93,.93,.039,sun,false,.93,14);
      for(let k=-1;k<=1;k++)g.pearl(plus(q,[.38*k,h+.48,-.59+Math.abs(k)*.16]),.102,.116,.14,cream,.91,6);
    }
  }else if(chapter===10){
    for(let j=0;j<8;j++){
      const x=Math.cos(j*2.4),z=Math.sin(j*2.4);
      const q=v(x,1.48,z);
      g.tube([q,plus(q,[x*.34,1+roll()*1.59,.11]),plus(q,[x*.63,2.63+roll()*.85,z*.51])],[.44,.36,.001],
        j%2?'#9fceff':accent,.13,5);
      g.ring(plus(q,[0,.19,0]),.48,.48,.057,cream,false,.41,9);
    }
  }else{
    const branch:XYZ[]=[v(0,1.45,0),v(-.42,2.48,0),v(.36,3.59,.2),v(.44,4.22,.1)];
    g.tube(branch,[.33,.27,.19,.02],ink,0,7);
    for(let j=0;j<11;j++){
      const center=v(1.12*Math.cos(j*2.4),3.31+j*.155,.79*Math.sin(j*2.4));
      g.pearl(center,1.11,.71,.84,mix(chapter===12?petal:grass,j<4?ink:cream,.23),.03,8);
      if(j%2===0){
        const q=plus(center,[0,-.96,-.13]);
        g.tube([q,center],.028,bronze);
        g.pearl(q,.184,.26,.18,j%4?red:sun,.82,8);
        g.ring(q,.19,.19,.022,cream,false,.74,8);
      }
    }
  }
}

function backdrop(g:Kiln,a:Toll,stage:Stage,rand:()=>number){
  const {ink,accent,water,stone,grass,petal}=stage.theme;
  const snow=a.leg.chapter===10,urban=[4,6,8,11].includes(a.leg.chapter);
  const home=a.leg.chapter===12;
  const slate=mix(ink,water,.34),tile=snow?'#cfebff':home?'#ae3443':mix(ink,petal,.27);
  g.face([-96,-1.68,-55],[-96,-1.68,74],[96,-1.68,74],[96,-1.68,-55],mix(ink,water,.71),2);
  for(let i=0;i<19;i++){
    const x=-36+i*4,z=22+rand()*8,r=2.8+rand()*3.8;
    g.pot([x,-2,z],[[r,0],[r*.86,r],[r*.22,r*1.6],[.03,r*1.89]],[slate,stone,snow?cream:grass],7);
  }
  for(let i=-12;i<=12;i++){
    const x=i*2.47,z=18+rand()*3.5;
    const h=1.6+Math.min(1,Math.abs(i)/6)*(1.3+rand()*(urban?9:4));
    g.box([x,h*.5-1,z],2.39,h+1,2.47,slate);
    if(urban){
      g.box([x,h-.5,z],2.51,.18,2.62,tile);
      g.box([x,h,z],1.28,1.5,1.41,ink);
      g.box([x,h+.69,z],1.38,.096,1.51,accent,.75);
    }else{
      g.pot([x,h-.52,z],[[2.19,0,2.1],[2.18,.13,2.09],[1.1,.64,1.03],[.37,1.27,.62],[.02,1.42,.05]],[bronze,tile,ink,sun],4);
    }
    for(let k=0;k<h/1.5-1;k++)for(const s of [-1,0,1]){
      if(rand()>.47)g.box([x+s*.56,h-1.17-k*1.23,z-1.26],.29,.58,.12,mix(rand()>.48?accent:sun,ink,.22),.63);
    }
  }
  bridge(g,stage,home);
}

function shore(g:Kiln,a:Toll,stage:Stage){
  const {ink,accent,water,stone,grass,petal}=stage.theme;
  const rand=random(a.leg.seed);
  const snow=a.leg.chapter===10,home=a.leg.chapter===12;
  const slate=mix(ink,water,.34),tile=snow?'#cfebff':home?'#ae3443':mix(ink,petal,.27);
  if(!stage.field)backdrop(g,a,stage,rand);
  for(const sign of [-1,1]){
    for(let i=0;i<6;i++){
      if(stage.field&&i!==2&&i!==3)continue;
      const x=sign*(stage.field?(i===2?9.85:8.21):8.9+rand()*3.3),z=stage.field?(i===2?1.73:6.72):-6+i*3.8;
      const p:XYZ=[x,-1.63,z];
      g.pot(p,[[1.26,0],[1.47,.16],[1.51,.24],[1.38,.39],[1.43,1.11],[1.64,1.22],[1.65,1.36],[1.41,1.48],[.01,1.56]],
        [slate,bronze,slate,ink,slate,bronze,stone,snow?cream:grass],10);
      g.ring(plus(p,[0,.41,0]),1.43,1.43,.061,accent,false,.51,12);
      for(let j=0;j<7;j++){
        const t=j*tau/7;
        g.box(plus(p,[1.39*Math.sin(t),.82,1.39*Math.cos(t)]),.19,.19,.23,accent,.59,.78);
      }
      if(i%3===0||i===4){
        const h=i===0||stage.field?2.3:4.15;
        g.pot(p,[[.61,1.32],[.42,1.68],[.43,1.77],[.3,h+.8],[.62,h+1.1],[.48,h+1.21],
          [.49,h+2.03],[.87,h+2.12],[.39,h+2.49],[.18,h+2.93],[0,h+3.05]],
          [ink,bronze,slate,bronze,sun,home?red:mix(sun,petal,.26),bronze,tile,ink,sun],8);
        g.pearl(plus(p,[0,h+1.63,0]),.53,.3,.53,cream,.95,8);
      }else landmark(g,p,a,stage,rand);
    }
    if(stage.field){
      // Sagging braid and amber drops join the two plinths to the drum.
      const tie=(u:number):XYZ=>[sign*(5.6+u*2.61),.045+u*1.23-.43*Math.sin(u*Math.PI),3.16+u*3.56];
      const loop=(u:number):XYZ=>[sign*(8.21+1.64*u),1.23-u*.86-.59*Math.sin(u*Math.PI),6.72-4.99*u];
      for(const cord of [tie,loop]){
        g.tube(Array.from({length:15},(_,i)=>cord(i/14)),.046,bronze,.3,5);
        for(let i=1;i<=5;i++){
          const q=cord(i/6),r=i%2?.097:.066;
          g.pearl(q,r,r*1.5,r,i%2?sun:petal,.82,7);
        }
      }
      continue;
    }
    for(let j=0;j<8;j++){
      const x=(7.7+rand()*9)*sign,z=rand()*13-6;
      g.pot([x,-1.62,z],[[.36,0],[.28,.13],[.21,.39],[.17,.46],[0,.46]],[red,petal,sun,cream],6,.6);
      g.pearl([x,-1.1,z],.068,.18,.068,cream,1,6);
    }
  }
}

export function court(a:Toll,stage:Stage,mat:ShaderMaterial){
  const sea=new Kiln(),floor=new Kiln();
  shore(sea,a,stage);
  const skin=stage.field?new Kiln():floor;
  mirror(floor,stage,a,skin);
  sea.mesh(stage,mat,stage.field?'叩门 · 双灯':'夜渡 · 候灯长桥').freezeWorldMatrix();
  floor.mesh(stage,mat,'夜渡 · 倒映的车盘').freezeWorldMatrix();
  if(stage.field){
    const enamel=glaze(stage,true);
    const surface=skin.mesh(stage,enamel,'叩门 · 透光鼓面');
    surface.alphaIndex=-20;surface.freezeWorldMatrix();
    return enamel;
  }
  return mat;
}
