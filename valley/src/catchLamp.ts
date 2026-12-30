import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Sculpture} from './voyage/pocket/geometry.ts';
import type {Vec} from './voyage/pocket/recipe.ts';
import {paperMaterial} from './nightRunArt.ts';
import {SpellMesh} from './spellMesh.ts';
import {characters,type StarId} from './characters.ts';
import type {Adventure} from './simulation.ts';
import type {ValleyView} from './render.ts';
import type {CatchLesson} from './catchLesson.ts';

const {sin,cos,PI}=Math;
const gold='#ffbe45',light='#fff49a',cream='#fff8df',ink='#302044',rose='#ff6782';
const origin:Vec=[0,0,0];
const sockets=[0,-.362,.362],wickZ=.206;

// Bake the miniature's key and rim lights once. All colours and the dark
// borders of each moving part then share the rain stage's paper shader.
function painted(s:Sculpture,name:string,mat:ShaderMaterial){
  const {colors,normals}=s;
  for(let i=0,j=0;i<normals.length;i+=3,j+=4){
    const x=normals[i],y=normals[i+1],z=normals[i+2];
    const key=Math.max(0,.69*y+.58*z-.42*x);
    const rim=Math.max(0,.89*x+.41*y-.21*z)**5;
    for(let c=0;c<3;c++)colors[j+c]=Math.min(1,colors[j+c]*(.73+.34*key)+rim*.36);
  }
  const mesh=new Mesh('接一拍 · '+name,mat.getScene());
  mesh.setVerticesData('position',s.positions);mesh.setVerticesData('color',colors,false,4);
  mesh.setIndices(s.indices);mesh.material=mat;mesh.isPickable=false;
  return mesh;
}

function vessel(){
  const s=new Sculpture(true);
  for(const x of [-.27,.27])for(const z of [-.21,.21]){
    s.orb('#244586',[x,.077,z],[.23,.16,.26]);
    s.orb('#77e1ff',[x,.108,z],[.21,.15,.25]);
  }
  s.lathe('#183677',origin,[[0,.097],[.28,.097],[.47,.16],[.59,.28],[.65,.45],[.59,.45],[.5,.29],[0,.29]]);
  s.lathe('#188ade',origin,[[.39,.14],[.54,.22],[.63,.34],[.66,.43],[.61,.42],[.39,.14]]);
  s.lathe('#85ebff',origin,[[.56,.24],[.63,.32],[.648,.373],[.636,.362],[.56,.24]]);
  s.lathe(gold,origin,[[.64,.385],[.69,.4],[.691,.457],[.66,.48],[.618,.47],[.604,.412],[.64,.385]]);
  s.hoop(cream,[0,.469,0],.655,.019,[PI/2,0,0]);
  s.lathe('#138dbd',origin,[[0,.394],[.617,.394],[.617,.418],[.4,.42],[0,.408]]);
  s.lathe('#2dd4dc',origin,[[0,.422],[.41,.424],[.54,.42],[0,.41]]);
  s.pipe('#a5ffff',[[-.41,.429,-.241],[-.19,.429,-.366],[.067,.429,-.393]],.014);
  s.pipe('#a5ffff',[[.376,.429,.264],[.12,.429,.407],[-.18,.429,.366]],.015);
  s.star(gold,[0,.273,.596],.147,.049,[-.53,0,0]);
  s.star(light,[0,.276,.618],.091,.026,[-.53,0,0]);
  for(const side of [-1,1]){
    s.pipe(cream,[[.15*side,.285,.598],[.31*side,.31,.528],[.42*side,.265,.417]],.022);
    s.orb(cream,[side*.644,.39,0],[.214,.226,.227]);
  }
  for(const x of sockets){
    s.lathe('#813152',[x,.417,wickZ],[[0,0],[.092,0],[.122,.047],[0,.047]]);
    s.hoop(gold,[x,.464,wickZ],.106,.014,[PI/2,0,0]);
    s.post(ink,[x,.45,wickZ],[x,.54,wickZ],.023);
  }
  return s;
}

function mitten(){
  const s=new Sculpture(true);
  s.orb('#b9c0fc',[0,-.052,-.032],[.415,.394,.255]);
  s.orb(cream,origin,[.412,.37,.258]);
  s.orb(rose,[0,-.012,.124],[.224,.15,.056]);
  for(const i of [-1,0,1]){
    const x=i*.145,y=.186-Math.abs(i)*.053;
    s.orb(cream,[x,y,0],[.183,.208,.206]);
    s.orb('#ff9194',[x,y+.012,.097],[.091,.105,.044]);
  }
  s.orb('#375dac',[0,-.181,-.013],[.35,.137,.233]);
  s.orb(gold,[0,-.155,.006],[.375,.081,.254]);
  return s;
}

function fire(){
  const s=new Sculpture(true);
  s.lathe('#ff8429',origin,[[0,0],[.113,.026],[.146,.108],[.134,.193],[.057,.317],[0,.451]]);
  s.lathe('#ffda39',[0,.019,.04],[[0,0],[.113,.052],[.124,.126],[.083,.231],[0,.351]]);
  s.lathe('#fffec9',[0,.063,.115],[[0,0],[.068,.055],[.067,.117],[0,.229]]);
  return s;
}

// These three depth-tested sprites are only light spill. The 3-D flames,
// ceramic cups and black wicks remain opaque and readable at grazing angles.
function halos(body:Mesh){
  const scene=body.getScene(),mat=new ShaderMaterial('接一拍 · 火光',scene,{
    vertexSource:`precision highp float;
    attribute vec3 position; attribute vec2 uv;
    uniform mat4 worldView,projection;
    uniform float wicks,heat;
    varying vec2 p;
    void main(){
      float n=position.x==0.?1.:(position.x<0.?2.:3.);
      vec4 q=worldView*vec4(position,1.);
      q.xy+=uv*step(n,wicks)*(.39+.16*heat);
      q.z+=.19;
      p=uv;
      gl_Position=projection*q;
    }`,
    fragmentSource:`precision highp float;
    varying vec2 p;
    uniform float heat;
    void main(){
      float r=dot(p,p);
      gl_FragColor=vec4(vec3(1.,.55,.13),max(0.,1.-r)*(.52+heat*.46)/(1.+7.*r));
    }`
  },{attributes:['position','uv'],uniforms:['worldView','projection','wicks','heat'],needAlphaBlending:true});
  mat.backFaceCulling=false;mat.disableDepthWrite=true;mat.alphaMode=Constants.ALPHA_ADD;
  const m=new Mesh('接一拍 · 灯晕',scene),xyz:number[]=[],uv:number[]=[],indices:number[]=[];
  for(const x of sockets){
    const j=xyz.length/3;
    for(let i=0;i<4;i++){xyz.push(x,.67,wickZ);uv.push(i%2?1:-1,i<2?-1:1);}
    indices.push(j,j+1,j+2,j+1,j+2,j+3);
  }
  m.setVerticesData('position',xyz);m.setVerticesData('uv',uv);m.setIndices(indices);
  m.parent=body;m.material=mat;m.alphaIndex=10;m.isPickable=false;
  return {mat,m};
}

function keepsake(id:StarId){
  const s=new Sculpture(true),tint=characters[id].color;
  switch(id){
    case 'sunny':
      for(const side of [-1,1])s.nest([side*.19,0,0],[0,side*.23,side*.07],()=>{
        s.block(cream,origin,[.35,.576,.046]);
        for(const y of [-.19,-.11])s.post(tint,[-.118,y,.024],[.108,y,.024],.016);
      });
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        s.post(gold,[.174*sin(a),.083+.174*cos(a),.135],[.244*sin(a),.083+.244*cos(a),.135],.025);
      }
      s.orb(gold,[0,.083,.13],[.3,.3,.15]);s.orb(light,[0,.083,.163],[.213,.213,.127]);
      break;
    case 'eve':
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        s.orb(i%2?'#ff88ad':'#ffcd78',[.246*sin(a),.246*cos(a),0],[.213,.332,.155],[0,0,-a]);
      }
      s.hoop(gold,[0,0,.069],.2,.032);
      s.orb(cream,[0,0,.055],[.398,.398,.122]);
      s.pipe(ink,[[0,.148,.117],[0,0,.123],[.102,-.047,.118]],.021,false,false);
      break;
    case 'verna':
      for(const i of [-1,0,1])s.nest([i*.142,-.186,0],[0,0,-i*.527],()=>{
        s.post(ink,[0,-.178,0],origin,.045);s.post(gold,[-.115,0,0],[.115,0,0],.032);
        s.foil(tint,origin,[[-.076,0],[.076,0],[.078,.406],[0,.62],[-.078,.406]],.048);
        s.foil(cream,[0,0,.027],[[0,0],[.076,0],[.074,.405],[0,.62]],.011);
        s.orb('#ee53bd',[0,0,.03],[.106,.107,.088]);
      });
      break;
    case 'peach':
      for(const i of [-1,1]){
        s.post(cream,[-i*.34,-.307,-.056],[i*.286,.386,-.056],.023);
        s.orb(gold,[i*.286,.386,-.054],[.093,.093,.093]);
      }
      s.orb('#d94581',origin,[.648,.648,.648]);
      for(let j=-2;j<=2;j++)s.hoop(j%2?tint:'#ffd0cc',[.046*j,.076*j,0],Math.sqrt(.101-.008*j*j),.032,[PI/2,0,-.54]);
      s.pipe(tint,[[.13,-.258,0],[.368,-.344,.01],[.467,-.204,.077]],.031);
      break;
    case 'aster':
      for(const i of [-1,1]){
        s.foil(ink,[i*.213,.143,0],[[-.136,0],[.136,0],[i*.106,.252]],.164);
        s.foil(rose,[i*.213,.164,.086],[[-.086,0],[.086,0],[i*.081,.163]],.01);
      }
      s.orb(ink,origin,[.766,.571,.447]);
      for(const i of [-1,1])s.orb(light,[i*.147,.018,.202],[.083,.142,.073]);
      s.orb(rose,[0,-.066,.223],[.086,.061,.038]);
      s.star(gold,[0,-.289,.087],.11,.064);
      break;
    case 'shiori':
      s.block(tint,origin,[.826,.552,.099]);
      s.block(cream,[0,0,.036],[.762,.492,.077]);
      s.foil('#f4b377',[0,0,.087],[[-.398,.242],[.398,.242],[0,-.109]],.022);
      s.foil(cream,[0,.043,.1],[[-.369,.211],[.369,.211],[0,-.09]],.025);
      s.orb('#ea365b',[0,-.042,.118],[.21,.21,.083]);s.star(light,[0,-.042,.166],.081,.014);
      break;
    case 'mio':
      s.pipe(gold,[[.138,-.227,0],[.109,-.31,0],[0,-.294,0],[0,.414,0]],.032,false,false);
      s.lathe(tint,origin,[[0,.071],[.456,.071],[.36,.218],[.195,.318],[0,.36]]);
      for(let i=0;i<8;i++){
        const x=sin(i*PI/4),z=cos(i*PI/4);
        s.pipe(cream,[[x*.454,.069,z*.454],[x*.303,.257,z*.303],[0,.36,0]],.017);
      }
      s.star(light,[-.293,-.053,.074],.103,.058);
      break;
    case 'milu':
      s.lathe('#ffb52c',origin,[[0,-.383],[.21,-.243],[.287,-.063],[.286,.149],[0,.182]]);
      s.lathe('#9e542b',origin,[[0,.094],[.334,.086],[.34,.159],[.288,.25],[.126,.312],[0,.328]]);
      s.hoop(gold,[0,.117,0],.332,.021,[PI/2,0,0]);
      s.orb(tint,[.14,.354,0],[.353,.151,.124],[0,0,.49]);
      s.star(light,[0,-.069,.279],.191,.054);
      break;
    case 'serenna':
      s.orb('#664152',origin,[.634,.594,.475]);
      s.orb('#ff7842',[.086,-.059,.137],[.464,.429,.302]);
      s.orb('#704d5c',[.185,.205,.054],[.401,.405,.401]);
      s.orb(ink,[.269,.235,.226],[.105,.115,.063]);
      s.orb(cream,[.28,.261,.253],[.039,.039,.039]);
      s.post(gold,[.335,.156,.1],[.526,.157,.108],.074,0);
      s.orb('#a9d7fc',[-.174,.01,.174],[.501,.236,.159],[.15,0,.39]);
      s.foil('#8cefff',[0,-.315,0],[[-.47,.07],[.477,.044],[.281,-.077],[-.348,-.068]],.214);
      break;
  }
  return s;
}

function makeLamp(v:ValleyView,lesson:CatchLesson){
  const mat=paperMaterial(v.scene),body=painted(vessel(),'双爪碗灯',mat);
  const glow=halos(body);
  const paw=painted(mitten(),'左爪',mat);
  const hands=[paw,paw.clone('接一拍 · 右爪',body,true)];
  const gift=painted(keepsake(lesson.id),'信物 '+lesson.id,mat);
  gift.parent=paw.parent=body;
  const firelight=painted(fire(),'灯芯 1',mat);
  firelight.parent=body;
  const flames=[firelight,firelight.clone('接一拍 · 灯芯 2',body,true),firelight.clone('接一拍 · 灯芯 3',body,true)];
  const fx=new SpellMesh(v.scene),tint=parseInt(characters[lesson.id].color.slice(1),16);
  fx.mesh.name='接一拍 · 釉光';fx.mesh.alphaIndex=11;
  let phase=lesson.phase,age=0,blocked=lesson.guardHits,parry=false,flash=0;
  let remaining=lesson.wicks,smoke=0;
  function update(g:Adventure,dt:number){
    const {lamp:p,wicks,guardHits}=lesson,eye=v.camera.position,t=g.now;
    const guard=lesson.phase==='guard',home=lesson.phase==='home',lit=guard||home;
    const resonant=!!g.combat.lantern.catchBeat;
    if(phase!==lesson.phase){phase=lesson.phase;age=flash=smoke=0;}
    if(guardHits>blocked||resonant&&!parry)flash=1;
    if(remaining>wicks){smoke=1;flash=0;}
    if(remaining<wicks)smoke=0;
    remaining=wicks;blocked=guardHits;parry=resonant;
    const yaw=Math.atan2(eye.x-p.x,eye.z+p.z),c=cos(yaw),s=sin(yaw);
    const take=home?Math.min(1,age*1.7):0;
    const hold=take*take*(3-2*take);
    // Keep the centre of the bowl over the simulation's impact point.
    // The broad, low silhouette leaves the actor's back and arms visible.
    const size=lit?.89:.83,tilt=.225;
    body.scaling.setAll(size);body.rotation.set(-tilt,yaw,0);
    body.position.set(p.x,p.y+.154+.014*sin(t*3)+hold*.058,-p.z);
    glow.m.setEnabled(lit&&wicks>0);
    glow.mat.setFloat('wicks',wicks);glow.mat.setFloat('heat',flash+.13*hold);
    const wave=sin(4*t);
    for(let i=0;i<hands.length;i++){
      const hand=hands[i],side=i*2-1;
      const cheer=lit?0:.11*(1+side*wave);
      hand.position.set(side*((lit?.814:1.008)-.26*hold),.342+cheer+.069*flash-.156*hold,.04+.4*hold);
      hand.rotation.set(-.35+.2*hold,side*(hold*.55-.17),side*(.32+cheer+.72*hold));
    }
    gift.setEnabled(!lit);
    if(!lit){
      const hand=hands[0];
      gift.position.set(hand.position.x-.095,.704+hand.position.y+.04*cos(2*t),.107);
      gift.rotation.set(-.34,.24*sin(t*1.67),-.15+.087*cos(3*t));
      gift.scaling.setAll((phase==='signature'?1.08:.91)+flash*.14);
    }
    // SpellMesh uses positive north, while the camera and bowl use Babylon Z.
    const glint=(u:number,h:number,d:number,w:number,r:number,k:number,a:number)=>{
      const height=h*cos(tilt)+d*sin(tilt),depth=d*cos(tilt)-h*sin(tilt);
      fx.glint(p.x+size*(c*u+s*depth),body.position.y+size*height,p.z+size*(s*u-c*depth),w*size,r*size,k,a);
    };
    fx.begin(eye);
    for(let i=0;i<flames.length;i++){
      const flame=flames[i],x=sockets[i];
      const on=lit&&i<wicks;
      flame.setEnabled(on);
      if(on){
        const heat=.87+.075*sin(t*8+i*3)+.27*flash+.085*hold;
        flame.position.set(x,.49,wickZ);
        flame.scaling.set(1+.14*flash,heat,1);
        flame.rotation.z=.1*sin(t*6+i);
        glint(x,.661,wickZ-.025,.247,.39,0xffba32,.41+.44*flash);
        glint(x,.731,wickZ+.2,.041,.089,0xffffcf,.96);
        const u=(t*.97+i*.45)%1;
        glint(x+.047*sin(t*4+i),.84+.28*u,wickZ,.024,.052,0xfff9aa,1-u);
      }else if(lit&&i===wicks&&smoke>0){
        for(let j=0;j<4;j++){
          const u=(1-smoke)*(.56+j*.14);
          glint(x+.1*sin(10*u+j),.52+.6*u,wickZ,.037+.03*u,.098,0xb6e3ff,smoke*.83);
        }
      }
    }
    if(!lit){
      const {x,y}=gift.position;
      // Each cheer is confined to the raised paw. It never tracks a target
      // or anticipates whether the partner has landed their signature move.
      for(let j=0;j<4;j++){
        const u=(t*.74+j*.25)%1,a=u*2*PI,lift=sin(PI*u);
        switch(lesson.id){
          case 'sunny':glint(x-.57+u*.62,y+.26+lift*.43,.22,.043,.088,0x9af9ff,lift);break;
          case 'eve':glint(x+.49*cos(a),y+.49*sin(a),.27,.064,.105,0xff99c0,.85);break;
          case 'verna':glint(x-.54+.042*j,y-.19+u*.8,.19,.022,.24,tint,lift);break;
          case 'peach':glint(x-.52*cos(a),y+.117*sin(2*a),.32,.113,.036,0xffc1df,.76);break;
          case 'aster':glint(x-.43-u*.23,y+.23+.26*u,.2,.07,.053,0xffdf91,lift);break;
          case 'shiori':glint(x-.37-u*.35,y+.12*cos(a),.18,.108,.03,tint,lift);break;
          case 'mio':glint(x-.52+.11*sin(a),y+.52-u*.81,.25,.031,.128,0x8cedff,lift);break;
          case 'milu':glint(x+.48*cos(a),y+.18*sin(a),.08+.41*sin(a),.049,.083,0xffefa1,.98);break;
          case 'serenna':glint(x-.52+sin(a)*.1,y+.61-u*.97,.33,.056,.066,0xe7ffff,lift);break;
        }
      }
      glint(x+.32,y+.254,.232,.073,.162,0xfff9c4,.91);
      glint(x+.32,y+.254,.232,.137,.031,0xfff9c4,.91);
      glint(0,.51,.05,.253,.12,tint,.87);
    }
    // Loose motes and broken reflections stay inside the immediate vicinity
    // of the prop. No circles or moving markers competing with the parry cue.
    const ink=lit?0xffda6c:tint;
    for(let i=0;i<(v.quality==='low'?6:12);i++){
      const side=i%2?1:-1,u=(t*.53+i*.618)%1;
      if(!lit||wicks){
        const span=.64+.44*sin(PI*u)+.107*cos(i);
        glint(side*span,.25+u*(home?1.38:.75),.04,.03,.075,ink,sin(u*PI)*(.6+flash*.38));
        glint(side*(.187+.047*i),.017,.46+.044*i,.131+.048*sin(t*4+i),.026,ink,.49+.21*sin(5*t+i));
      }
    }
    fx.finish();
    age+=dt;flash=Math.max(0,flash-dt*1.76);smoke=Math.max(0,smoke-dt*1.48);
  }
  function dispose(){
    body.dispose();mat.dispose();glow.mat.dispose();
    fx.mesh.dispose(false,true);
  }
  return {lesson,update,dispose};
}

export class CatchLamp {
  private v:ValleyView;
  private art?:ReturnType<typeof makeLamp>;
  constructor(v:ValleyView){
    this.v=v;
    v.scene.onDisposeObservable.addOnce(()=>this.clear());
  }
  update(sim:Adventure,dt:number){
    const {active,lesson}=sim.rainStage;
    if(!active||!lesson){this.clear();return;}
    if(this.art?.lesson!==lesson){
      this.clear();this.art=makeLamp(this.v,lesson);
    }
    this.art.update(sim,dt);
  }
  clear(){
    this.art?.dispose();this.art=undefined;
  }
}
