import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {limit,tau,type Point,type Stage} from '../base.ts';
import {gathering,movingPad,type Motif,type Spot} from './score.ts';
import {Kiln,cream,night,sun} from './kiln.ts';
import type {Toll} from './rules.ts';

const mint='#4cfff9',gold='#ffb839',plum='#ff3056';

// Bake small keepsakes once per scene. Only the one belonging to the
// current stroke draws. The paw faces the player even as its star turns.
function keepsake(kind:Motif){
  const g=new Kiln();
  if(kind==='救'){
    g.pearl([0,-.09,0],.32,.23,.14,mint,.96,10);
    for(let i=0;i<4;i++){
      const x=i-1.5;
      g.pearl([x*.23,.33-.084*x*x,0],.103,.135,.092,cream,.97,8);
    }
    g.box([0,-.08,-.14],.13,.13,.04,night,.45,.7854);
  }else if(kind==='班'){
    g.box([0,0,0],1.04,.62,.11,mint,.9);
    g.box([0,0,-.064],.94,.5,.03,night,.6);
    g.box([-.18,0,-.1],.24,.24,.045,sun,.99,.7854);
    for(let j=-1;j<=1;j++)g.box([.19,.121*j,-.1],.26,.04,.04,cream,.92);
  }else if(kind==='线'){
    for(const d of [-1,1]){
      g.ring([.23*d,0,0],.235,.19,.052,mint,true,.95,14);
      g.tube([[0,0,0],[.1*d,-.24,0],[.35*d,-.36,0]],.04,cream,.9);
    }
    g.pearl([0,0,-.06],.117,.12,.09,sun,1,8);
  }else if(kind==='雨'){
    g.pearl([0,0,0],.226,.226,.195,sun,.96,9);
    for(let i=0;i<8;i++){
      const x=Math.cos(i*tau/8),y=Math.sin(i*tau/8);
      g.tube([[x*.31,y*.31,0],[x*.49,y*.49,0]],[.053,.016],cream,1,5);
    }
  }else if(kind==='火')return passenger('火');
  else if(kind==='门'){
    g.ring([0,.27,0],.215,.215,.061,mint,true,1,12);
    g.tube([[0,.07,0],[0,-.38,0],[.18,-.38,0],[.18,-.22,0]],.06,sun,.93);
  }else{
    g.ring([0,0,0],.35,.35,.036,sun,true,.99,14);
    g.box([0,0,0],.32,.32,.31,cream,1,.7854);
  }
  return g;
}

export function porch(person:number):Point{
  const j=person%11;
  return {x:(person<11?-1:1)*(5.67+Math.sin(j*.31)*.8),y:.75+j*.28,z:3.24+j*.59};
}

function passenger(tone:Motif){
  const g=new Kiln();
  if(tone==='信'){
    g.box([0,0,0],.91,.64,.098,cream,.8);
    for(const d of [-1,1])g.tube([[d*.43,.29,-.072],[0,-.09,-.076]],.028,gold,.54);
    g.pearl([0,-.06,-.11],.098,.101,.053,plum,.77,7);
  }else if(tone==='雨'){
    g.pot([0,0,0],[[0,-.44],[.29,-.31],[.36,-.14],[.27,.18],[.09,.47],[0,.69]],[cream,mint,mint,'#70b2ff',cream],12,.92);
  }else if(tone==='盾'){
    g.pot([0,0,0],[[0,-.57],[.51,-.24],[.56,.17],[.18,.52],[0,.58]],['#d47643','#c58b66','#716563','#f89b54'],8);
    g.ring([0,0,0],.63,.63,.062,gold,true,.9,12);
  }else if(tone==='针'){
    g.ring([0,0,0],.46,.46,.073,gold,true,.9,18);
    g.tube([[-.31,0,0],[0,0,0],[0,.43,0]],.055,cream,.92);
  }else if(tone==='火'){
    g.tube([[0,-.38,0],[0,-.09,0],[-.08,.24,0],[.18,.64,0]],[.02,.38,.22,.002],'#ff6924',.86,9);
    g.pearl([0,-.058,-.17],.19,.27,.21,cream,.96,9);
  }else{
    g.pearl([0,0,0],.29,.29,.29,cream,.99,12);
    for(let i=0;i<6;i++){
      const x=Math.cos(i*tau/6),y=Math.sin(i*tau/6);
      g.plume([0,.06,0],[x*.55,y*.55,0],.13,.04,sun,cream,.92);
    }
  }
  return g;
}

export function effects(activity:Toll,stage:Stage,mat:ShaderMaterial){
  const marker=(color:string,beads:boolean)=>{
    const g=new Kiln();
    g.ring([0,.047,0],1,1,.052,night,false,.12,40);
    g.ring([0,.085,0],1,1,.041,color,false,1,40);
    g.ring([0,.098,0],.91,.91,.018,cream,false,.93,36);
    if(beads){
      for(let i=0;i<8;i++){
        const a=i*tau/8;
        const x=Math.cos(a),z=Math.sin(a);
        g.pearl([x,.124,z],.079,.103,.079,cream,1,6);
        g.tube([[x*1.12,.064,z*1.12],[x*1.23,.043,z*1.23]],[.064,.004],color,1);
      }
    }
    return g.mesh(stage,mat,'叩门 · 门环');
  };
  const mark=marker(gold,true),blue=marker(mint,true),falseMail=marker(plum,false);
  const guide=marker('#ffe8af',false);
  const keys=new Map<Motif,typeof mark>();
  const lamps=new Map<Motif,typeof mark>();
  for(const s of activity.strokes){
    if(s.kind!=='信'&&!keys.has(s.kind))keys.set(s.kind,keepsake(s.kind).mesh(stage,mat,'叩门 · 信物 · '+s.kind));
    const kind=['信','盾','针','雨','火'].includes(s.kind)?s.kind:'敲';
    if(!lamps.has(kind))lamps.set(kind,passenger(kind).mesh(stage,mat,'叩门 · '+kind));
  }
  if(!lamps.has('敲'))lamps.set('敲',passenger('敲').mesh(stage,mat,'叩门 · 应答'));
  if(activity.finale){
    const lamp=new Kiln();
    for(let j=0;j<gathering.length;j++){
      const {x,y,z}=porch(j);
      lamp.pearl([x,y,z],.169,.194,.169,'#9e403e',.24,7);
      lamp.ring([x,y,z],.185,.185,.032,sun,false,.72,8);
      if(j%11){
        const q=porch(j-1);
        lamp.tube([[q.x,q.y,q.z],[x,y,z]],.023,gold,.58,4);
      }
    }
    lamp.mesh(stage,mat,'晚饭 · 二十二盏灯').freezeWorldMatrix();
  }
  const move=(node:typeof mark,p:Spot,scale:number,y=0)=>{
    node.position.set(p.x,y,-p.z);
    node.scaling.setAll(scale);
  };
  return (a:Toll,socket:Point)=>{
    const time=a.ticks/60,v=a.travel;
    const upcoming=a.next;
    const show=!a.returning;
    const lamp=show&&lamps.get(a.stroke.kind)||lamps.get('敲')!;
    for(const item of lamps.values())item.setEnabled(item===lamp);
    mark.setEnabled(show);
    blue.setEnabled(show&&a.needsKey&&(!a.linked||a.stroke.kind==='门'||a.watch||a.onDuty));
    falseMail.setEnabled(show&&a.showFalse);
    guide.setEnabled(!show&&!!upcoming);
    const key=keys.get(a.stroke.kind);
    const carrying=a.linked&&a.needsKey&&a.stroke.kind!=='门';
    for(const item of keys.values())item.setEnabled(show&&item===key&&(a.bonus||a.needsKey&&!a.linked||carrying));
    move(mark,a.pad,a.radius);
    mark.rotation.y=time;
    if(blue.isEnabled()){
      move(blue,a.aux,a.radius);
      blue.rotation.y=-time*1.32;
    }
    if(falseMail.isEnabled())move(falseMail,a.falseSpot,a.falseRadius);
    if(upcoming&&guide.isEnabled()){
      const second=['线','救','门','火'].includes(upcoming.kind);
      move(guide,movingPad(upcoming,0,second),a.radius*.93);
    }
    if(key?.isEnabled()){
      move(key,carrying?a.hero:a.aux,carrying?.61:a.needsKey?1.09:.88,(carrying?2.43:.61)+.081*Math.sin(4.61*time));
      key.rotation.set(-.5,.28*Math.sin(time*3.08),.14*Math.sin(time*4.6));
    }
    // On the last night each two-leg hand-off actually visits its owner's
    // lamp. Coming home completes that lamp and starts the next pair.
    const start=a.finale&&(show?a.progress%2===1:a.progress%2===0)?
      porch(Math.min(gathering.length-1,Math.floor(a.progress/2))):socket;
    const launch=(f:number):Point=>{
      const pad=show?a.pad:a.source;
      const t=show?f:1-f;
      const curve=Math.sin(Math.PI*t);
      const shift=a.stroke.kind==='雨'?1:a.stroke.kind==='针'?1.86:.48;
      const arc=show?(a.stroke.kind==='雨'?-1.17:a.stroke.kind==='盾'?3.3:1.28):2.13;
      return {
        x:start.x*(1-t)+pad.x*t+curve*shift*a.stroke.sign,
        y:Math.max(.34,start.y*(1-t)+t*.81+curve*arc),
        z:start.z*(1-t)+pad.z*t
      };
    };
    const fraction=show?v:1-a.returning/a.stroke.back;
    const where=launch(fraction);
    move(lamp,where,show?.79+.17*v:1.07,where.y);
    const upright=show&&['雨','信','火'].includes(a.stroke.kind);
    lamp.rotation.set(-.5,upright?Math.sin(time)*.53:time*.61,upright?Math.sin(time*3.1)*.11:time*2.72);
    return {launch,fraction};
  };
}
