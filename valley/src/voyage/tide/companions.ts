import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {limit,tau} from '../base.ts';
import {Lacquer,radial,type Paint,type V} from './ink.ts';
import {backStroke,sunStroke,type Ferry} from './rules.ts';

const paper=0xfff9d8,brass=0xffb73c,blue=0x197694,foam=0x98fff6;

// A duck rides the folded prow. The other half of the paper boat is left
// free for the lantern or pearl, so the passenger stays visible on return.
function duckling(){
  const p=new Lacquer();
  for(const s of [-1,1]){
    const bow:V=[s*1.14,.55,0],base:V=[s*.57,0,0];
    for(const d of [-1,1]){
      const rim:V=[0,.33,.47*d],keel:V=[0,-.04,.32*d];
      p.quad(base,bow,rim,keel,s===d?blue:0x479dbc,foam);
      p.face(keel,[s*.64,.29,d*.23],rim,paper,0xb1fffa);
      p.face(rim,bow,[0,.08,0],paper,0x7abacc);
      p.rod(rim,bow,.028,paper,foam,4);
    }
  }
  p.bud(.49,.51,0,.3,.24,.21,brass,paper);
  p.bud(.57,.78,0,.23,.22,.22,brass,0xfff791);
  p.bud(.72,.74,-.17,.14,.056,.12,0xe3612c,0xffaf3d);
  p.bud(.53,.82,-.21,.036,.05,.024,0x30213b);
  p.bud(.39,.48,-.19,.16,.09,.056,0xffd153,paper);
  p.turn(.57,.96,0,[[0,.18,blue],[.034,.195,paper],[.12,.149,blue],[.14,0,foam]],9);
  return p;
}

function stern(a:Ferry,mat:Paint,gem:Mesh,lamp:Mesh){
  const boat=duckling().mesh('泠汐 · 小鸭纸船',mat);
  const thread=new Lacquer();
  thread.rod([0,0,0],[0,0,-1],.018,foam,paper);
  for(let i=1;i<8;i++)thread.bud(0,0,-i/8,.047,.047,.011,brass,paper,4);
  const line=thread.mesh('船尾的牵线',mat);
  const pearl=gem.clone('捞回的珠子'),light=lamp.clone('捞回的灯');
  for(const m of [pearl,light]){m.parent=boat;m.position.set(-.26,.28,0);}
  function update(){
    const take=a.tow&&a.ticks-a.tow.at<38?a.tow:undefined;
    const out=a.pulling?a.missed:undefined;
    const visible=!!take||a.captain==='brook';
    boat.setEnabled(visible);line.setEnabled(!!take||!!out);
    if(!visible)return;
    const fromX=a.x-2.43*Math.sin(a.heading),fromZ=a.z-2.43*Math.cos(a.heading),t=a.ticks/60;
    const item=take??out;
    const u=take?(a.ticks-take.at)/38:0;
    const k=take?1-u:a.pulling/backStroke,lift=Math.sin(k*Math.PI);
    const side=item?Math.sign(item.x-fromX)||1:-1;
    const x=fromX+(item?item.x-fromX:0)*k-.74*(1-k)+side*1.1*lift;
    const z=fromZ+(item?item.z-fromZ:0)*k-.37*lift;
    const y=.64-.54*k+.067*Math.sin(6*t)+lift*(take?2:.9);
    boat.position.set(x,y,-z);boat.rotation.set(.05*Math.sin(5*t),-.29*Math.cos(3*t),.11*Math.sin(4*t));
    boat.scaling.setAll(.54+.43*k+.34*lift);
    pearl.setEnabled(take?.item==='pearl');light.setEnabled(take?.item==='lamp');
    if(take){
      const size=limit(k*4);
      pearl.scaling.setAll(.74*size);light.scaling.setAll(.52*size);
    }
    if(item){
      const dx=x-fromX,dy=y+.23-(a.heave+1.22),dz=fromZ-z;
      line.position.set(fromX,a.heave+1.22,-fromZ);
      line.rotation.set(-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz),0);
      line.scaling.z=Math.hypot(dx,dy,dz);
    }
  }
  return {update,dispose(){boat.dispose();line.dispose();}};
}

function parasol(){
  const p=new Lacquer();
  p.rod([0,-1.34,0],[0,.64,0],.033,blue,brass);
  p.bud(0,.7,0,.105,.13,.105,brass,paper);
  for(let i=0;i<12;i++){
    const a=i*tau/12,b=(i+1)*tau/12,m=(a+b)*.5;
    const rim=radial(0,0,0,1.52,a),next=radial(0,0,0,1.52,b),tip=radial(0,-.115,0,1.57,m);
    const fold=radial(0,.43,0,.83,a),other=radial(0,.43,0,.83,b);
    const shade=i%2?0xffaf19:0xffd237,tint=i%2?0xffec71:paper;
    p.face([0,.63,0],fold,other,brass,tint);
    p.quad(fold,other,next,rim,tint,shade);
    p.face(rim,next,tip,shade,tint);
    p.rod(rim,tip,.026,paper,brass);p.rod(tip,next,.026,brass,paper);
    p.rod([0,.62,0],fold,.013,paper,tint);p.rod(fold,rim,.016,tint,paper);
    if(i%2===0){
      const v=radial(0,-.31,0,1.52,a);
      p.rod(rim,v,.013,paper,brass);
      p.bud(...v,.063,.115,.063,0x2bbaca,foam);
    }
  }
  return p;
}

function sunshine(a:Ferry,mat:Paint){
  const shade=parasol().mesh('晴铃 · 借出去的晴天',mat);
  function update(){
    const e=a.reach.eddy;
    const open=a.sunrise!==undefined;
    const visible=open?!!e&&e.z>a.z-2:a.captain==='sunny';
    shade.setEnabled(visible);
    if(!visible)return;
    const t=a.ticks/60,bloom=open?1:a.warming/sunStroke;
    const jump=a.sunrise===undefined?0:limit((a.ticks-a.sunrise)/26);
    const far=open&&e?limit((e.z-a.z+2)/4):1,wide=(.19+.81*bloom)*far;
    const h=2.38+.72*bloom+Math.sin(Math.PI*jump)*1.25+.12*Math.sin(t*4);
    const c=Math.cos(a.heading),s=Math.sin(a.heading);
    const x=a.x-1.26*c+.96*s,z=a.z+1.26*s+.96*c;
    shade.position.set(x*(1-jump)+(e?.x??x)*jump,h,-z*(1-jump)-(e?.z??z)*jump);
    shade.rotation.set(.11*Math.sin(t*3),t*1.8,-.35*(1-jump));
    shade.scaling.set(wide,(.79+.21*bloom)*far,wide);
  }
  return {update,dispose(){shade.dispose();}};
}

export function companions(a:Ferry,mat:Paint,gem:Mesh,lamp:Mesh){
  const boat=a.leg.party.some(p=>p.id==='brook')?stern(a,mat,gem,lamp):undefined;
  const sun=a.leg.party.some(p=>p.id==='sunny')?sunshine(a,mat):undefined;
  return {
    update(){boat?.update();sun?.update();},
    dispose(){boat?.dispose();sun?.dispose();}
  };
}
