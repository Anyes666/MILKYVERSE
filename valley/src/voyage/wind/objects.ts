import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {limit,tau,type Stage} from '../base.ts';
import {SpellMesh} from '../../spellMesh.ts';
import {Batch,ink,lamp,mix,rgb,shade,silk,surf,type V} from './brush.ts';
import {doubleSilk,lane,silkEdge,target,type Mark} from './course.ts';
import {pendant} from './scenery.ts';
import {airMail} from './airmail.ts';
import type {Wind} from './rules.ts';

function halo(b:Batch,r:number,high:boolean,style:'gold'|'jade'|'relay'){
  const relief=style==='relay',safe=style==='jade';
  const fill=safe?surf:relief?0xff8c59:0xffc639;
  const edge=safe?0x166d87:relief?0xbc324e:0xc16929;
  const white=safe?0xe4ffff:0xfff3b9;
  const point=(i:number,q:number,z:number):V=>{
    const a=tau*i/48;
    return [q*r*Math.cos(a),q*(high?2.04:1.52)*Math.sin(a),z];
  };
  for(let i=0;i<48;i++){
    const f=(u:number,v:number,z:number,c:number,d=c)=>{
      b.face(point(i,u,z),point(i+1,u,z),point(i+1,v,z),point(i,v,z),c,d,4);
    };
    f(.946,1.148,.1,ink);
    f(.98,1.102,.05,fill,edge);
    f(1,1.059,0,white);
    if(i%3)f(1.19,1.22,.01,fill);
    if(i%6===0){
      const p=point(i,1.14,-.12);
      b.star(...p,i%12?.12:.25,fill);
    }
    if(relief&&i%4===0)b.tri(point(i-1,1.18,.02),point(i+1,1.18,.02),point(i,1.42,.02),fill,white);
  }
  // A raised swallow notch for a climb and a dipped one for a descent.
  // Keep the white bullseye clear for the precise centre bonus.
  if(!relief){
    const dir=high?1:-1;
    for(const side of [-1,1]){
      // The foot of a low ring sits only 24 cm above the roof.
      const p=(x:number,y:number,d:number):V=>[side*x,dir*((high?2.04:.95)+y),d];
      b.face(p(0,.79,-.18),p(.96,.12,-.18),p(.71,-.12,-.18),p(0,.2,-.18),ink,edge);
      b.face(p(0,.65,-.21),p(.76,.12,-.21),p(.64,.02,-.21),p(0,.35,-.21),white,fill,4);
    }
  }
  if(relief){
    pendant(b,0,.13,0,.63,0xff593e);
    b.star(0,.1,-.68,.35,0xfff7a8);
    b.star(0,1.13,-.04,.28,lamp);
  }else if(safe)b.star(0,0,0,.28,fill);
  else{
    b.star(0,0,0,.57,edge);
    b.star(0,0,-.046,.46,0xfffdf3);
  }
}
function curtain(b:Batch,m:Mark,back=false){
  const high=back?!m.high:m.high,s=m.side,y=high?.04:3.64,h=high?1.72:3.6;
  const p=(u:number,v:number,z:number):V=>[s*(u*(back?-5.22:6.22)-.5),y+v*h,z+.23*Math.cos(u*tau)];
  for(let i=0;i<16;i++){
    const a=i/16,d=(i+1)/16;
    const c=mix(0xc12a46,0xff7455,.5+.45*Math.cos(i*1.25));
    b.face(p(a,0,0),p(d,0,0),p(d,1,0),p(a,1,0),shade(c,.32),c);
    for(const v of [.08,.9])b.face(p(a,v,-.03),p(d,v,-.03),p(d,v+.029,-.03),p(a,v+.029,-.03),silk);
  }
  for(let i=0;i<3;i++){
    const x=(i+.5)/3,d=high?1:-1;
    for(const q of [-1,1]){
      const k=x+q*.068;
      b.face(p(x,.5+d*.21,-.24),p(k,.5-d*.04,-.24),p(k,.5-d*.19,-.24),p(x,.5+d*.06,-.24),silk);
    }
  }
}
export function marks(game:Wind,mat:ShaderMaterial){
  const {track}=game;
  const gates=new Map<Mark,{ring:Mesh;trim?:Mesh;spread:number}>();
  function make(m:Mark){
    const b=new Batch(),spread=game.spread;
    halo(b,spread,m.high,m.kind==='relay'?'relay':'gold');
    const ring=b.mesh(m.kind==='relay'?'提灯 · '+game.leg.token:'金色风眼',mat);
    let trim:Mesh|undefined;
    const extra=new Batch();
    if(m.kind==='fork')halo(extra,game.spread+.38,false,'jade');
    if(m.kind==='hurdle'||m.kind==='swoop')curtain(extra,m);
    if(doubleSilk(m))curtain(extra,m,true);
    if(extra.ids.length){
      trim=extra.mesh(m.kind==='fork'?'贴水青环':'逆风红绸',mat);
      const fork=m.kind==='fork';
      trim.position.set(track.x(m.z)-(fork?m.side*lane:0),track.y(m.z)+(fork?1.76:0),-m.z);
    }
    return {ring,trim,spread};
  }
  return {
    update(){
      for(const [m,{ring,trim}] of gates)if(m.z<=game.z){
        ring.dispose();trim?.dispose();gates.delete(m);
      }
      for(let i=game.next;i<track.marks.length;i++){
        const m=track.marks[i];
        if(m.z-game.z>126)break;
        if(!gates.has(m))gates.set(m,make(m));
        const {ring,trim,spread}=gates.get(m)!,p=target(m,game.ticks);
        ring.scaling.x=game.spread/spread;
        if(trim&&m.kind==='fork')trim.scaling.x=(game.spread+.38)/(spread+.38);
        if(trim&&m.kind!=='fork')trim.position.x=track.x(m.z)+m.side*(silkEdge(m,game.ticks)+.5);
        ring.position.set(track.x(m.z)+p.x,track.y(m.z)+p.h+(m.high?.88:1.76),-m.z);
        ring.rotation.z=m.drift?.075*Math.sin(game.ticks*.024+m.phase):0;
      }
    },
    dispose(){for(const {ring,trim} of gates.values()){ring.dispose();trim?.dispose();}gates.clear();}
  };
}

function feather(s:number,color:number){
  const b=new Batch();
  // A folded silk fan on each shoulder. The outer hem is split into five
  // individual swallow feathers, with a raised rib between adjacent panels.
  const point=(u:number,v:number,y=0):V=>{
    const bow=Math.sin(Math.PI*u),scallop=Math.sin(Math.PI*(u*5%1));
    const span=.54+.96*bow+.35*scallop-.51*u;
    return [s*(.12+u*2.47+v*.23*bow),.16+.53*u+.16*bow-v*.54*span+y,
      .22-.29*u+.26*bow-v*span];
  };
  const blue=0x163865,gold=0xffcb61,coral=0xf45553;
  for(let i=0;i<50;i++){
    const u=i/50,v=(i+1)/50;
    const sea=mix(color,0xb8fff5,.35+.25*Math.cos(i*.63));
    const strip=(a:number,d:number,c:number,e=c)=>b.face(point(u,a),point(v,a),point(v,d),point(u,d),c,e);
    strip(-.07,0,ink);strip(0,.067,silk,gold);
    strip(.067,.26,blue,sea);strip(.26,.64,sea,shade(color,.22));
    strip(.64,.67,gold);strip(.67,.78,blue);
    strip(.78,.93,i<10?coral:color,coral);strip(.93,1,silk,gold);strip(1,1.04,ink);
  }
  for(let i=0;i<5;i++){
    const a=i/5,u=a+.1;
    b.face(point(a,.04,.022),point(a+.013,.04,.022),point(a+.009,.91,.022),point(a,.91,.022),silk,gold);
    b.face(point(u,.19,.034),point(u+.056,.42,.034),point(u,.62,.034),point(u-.056,.42,.034),blue,0x283267);
    b.face(point(u,.28,.052),point(u+.028,.42,.052),point(u,.56,.052),point(u-.028,.42,.052),silk,gold);
  }
  return b;
}
function skiff(){
  const b=new Batch();
  for(const s of [-1,1]){
    const p=(u:number,r:number):V=>[s*.52*r*(1-.7*u*u),-.045+.23*u*u,1.21*u];
    for(let i=0;i<12;i++){
      const a=i/6-1,d=(i+1)/6-1;
      b.face(p(a,0),p(d,0),p(d,.78),p(a,.78),0x264474,0x45b2ad);
      b.face(p(a,.78),p(d,.78),p(d,1),p(a,1),silk,lamp);
    }
  }
  return b;
}
const up=new Vector3(0,0,0);
export function costume(game:Wind,stage:Stage,mat:ShaderMaterial){
  const color=mix(0x169fb2,rgb(stage.theme.accent),.17);
  const wings=[-1,1].map(s=>({s,mesh:feather(s,color).mesh('双燕 · 金错羽',mat),tip:new Vector3()}));
  const board=skiff().mesh('踏浪 · 荷叶梭',mat);
  const bags=airMail(game,mat),fx=new SpellMesh(stage.scene),{track}=game;
  function update(t:number){
    const p=game.pose(),{x,y,z}=p,speed=game.stride/300,land=track.at(z);
    const show=game.wings,water=land==='溪'&&game.h<=.22;
    const open=game.flying?1:limit((game.h-(game.vy>0?1.22:.48))/1.49);
    board.setEnabled(water);
    board.position.set(x,y+.05,-z);board.rotation.y=-p.yaw;
    board.rotation.x=Math.atan((track.y(z+1)-track.y(z-1))/2);
    board.rotation.z=-game.vx*.012;
    fx.begin(stage.camera.position);
    for(const {s,mesh,tip} of wings){
      mesh.setEnabled(show);
      if(show){
        mesh.position.set(x,y+.95,-z+.22);
        mesh.scaling.set(.89*(.17+.83*open),.92*(.42+.58*open),.88);
        mesh.rotation.y=-p.yaw;
        mesh.rotation.z=s*((1-open)*.71+.064*Math.sin(t*5.4)+.038*Math.sin(t*9.6)-.016*game.vy)-game.vx*.016;
        mesh.rotation.x=.055*Math.sin(t*3.6);
        up.set(s*2.56,.64,.09);
        Vector3.TransformCoordinatesToRef(up,mesh.computeWorldMatrix(true),tip);
        for(let i=0;i<19;i++){
          const u=i/18,d=u*(1.9+speed*1.93);
          fx.point(tip.x+s*u*.36-game.vx*.115*u,tip.y-u*.74+u*.19*Math.sin(8*t-10*u),-tip.z-d);
        }
        fx.stroke(.105,0xffdb83,.99*open,.63,.04,0xff4865);
        fx.glint(tip.x,tip.y,-tip.z,.12,.24,silk,.95);
      }
      if((water||game.boost||game.burst)&&speed>.28){
        for(let i=0;i<=15;i++){
          const u=i/15,d=3.8*u;
          fx.point(x+s*((water?.36:.31)+u*(water?.75:.28))-game.vx*.11*u,
            y+(water?.12:.44)+.11*Math.sin(u*5+t*7)+track.y(z-d)-track.y(z),z-d);
        }
        fx.stroke(water?.21:.1,water?0xffffff:0xffe28c,.86,.48,.04,water?surf:0xff875b);
      }
    }
    const m=game.mark;
    if(m){
      const end=target(m,game.ticks),dist=m.z-z;
      if(m.kind==='relay'||game.magnet){
        for(let j=1;j<22;j++){
          const u=(j+t*3%1)/22,d=dist*u;
          const q=track.x(z+d)+game.x+(end.x-game.x)*u;
          const h=track.y(z+d)+.48+game.h+(end.h-game.h)*u+.28*Math.sin(Math.PI*u);
          fx.glint(q,h,z+d,.089,.14,game.magnet?surf:silk,.83);
        }
      }
    }
    for(let i=0;i<(stage.low?34:69);i++){
      const u=(i*.618+t*.106)%1,d=36*u-4;
      const x=track.x(z+d)+6.9*Math.sin(i*2.4+t*.47);
      const y=track.y(z+d)+.38+(i*3.481+t*.75)%7;
      const col=i%3?rgb(stage.theme.petal):silk;
      fx.glint(x,y,z+d,.024+.05*(i%3),.042+.034*(i%2),col,.74*Math.sin(Math.PI*u));
    }
    if(game.pulse>32){
      const u=1-(game.pulse-32)/22;
      for(let j=0;j<16;j++){
        const a=tau*j/16,d=.54+2.3*u;
        fx.glint(x+Math.cos(a)*d,y+1+Math.sin(a)*d,z-.3-u,.074,.19,game.hurt?0xff6072:silk,1-u);
      }
    }
    bags.update(t,p);fx.finish();
  }
  return {update,dispose(){
    wings.forEach(w=>w.mesh.dispose());bags.dispose();board.dispose();fx.mesh.dispose(false,true);
  }};
}
