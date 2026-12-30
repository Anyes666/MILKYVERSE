import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Ink,type V} from './ink.ts';
import type {Trail} from './rules.ts';

const porcelain=0xfff6de,fur=0xfffafa,seal=0xde3653,navy=0x182749,star=0xffbc42;

// The same vermilion seal appears on the deputy's orders and on the seat.
export function paw(g:Ink,x:number,y:number,z:number,r:number,color=seal){
  g.ring(x,y,z,r,r,porcelain,28,true);
  g.ring(x,y,z,r,r*.08,star,28,true);
  g.oval(x,y-r*.2,z-r*.05,r*.45,r*.36,r*.07,color,12);
  for(const s of [-1,1]){
    g.oval(x+s*r*.52,y+r*.16,z-r*.05,r*.15,r*.2,r*.07,color);
    g.oval(x+s*r*.19,y+r*.44,z-r*.05,r*.16,r*.22,r*.07,color);
  }
}

export function deputy(){
  const g=new Ink();
  const tail:V[]=[[0,.22,.17],[.48,.16,.14],[.68,.32,.13],[.66,.55,.12],[.54,.63,.12]];
  for(let i=1;i<tail.length;i++)g.beam(tail[i-1],tail[i],.083,fur,.085);
  g.oval(.54,.63,.12,.089,.094,.087,fur);
  g.oval(0,.36,.03,.313,.36,.29,fur,10);
  g.oval(0,.58,-.01,.32,.13,.32,0x3156ab,12);
  g.oval(0,.51,-.337,.082,.092,.065,star);
  g.oval(0,.88,0,.48,.4,.41,fur,14);
  for(const s of [-1,1]){
    g.oval(s*.16,.13,-.17,.13,.13,.18,fur);
    g.tri([s*.07,1.13,-.18],[s*.395,1.46,-.14],[s*.447,.96,-.14],fur);
    g.tri([s*.21,1.15,-.2],[s*.367,1.358,-.18],[s*.393,1.07,-.18],0xff91a1);
    g.oval(s*.185,.923,-.374,.055,.084,.045,navy);
    g.oval(s*.17,.951,-.416,.016,.02,.013,fur);
    g.oval(s*.275,.83,-.332,.063,.032,.027,0xffacac);
    g.beam([0,.826,-.41],[s*.064,.787,-.405],.012,navy);
  }
  g.oval(0,.843,-.414,.045,.033,.024,seal);
  g.oval(0,1.25,-.046,.266,.103,.25,0x2d499c,12);
  g.oval(0,1.21,-.208,.235,.043,.17,navy);
  g.ring(0,1.286,-.29,.058,.058,star,6,true);
  return g;
}

function chair(){
  const g=new Ink(),wood=0x99502b;
  for(const s of [-1,1]){
    g.beam([s*.42,0,-.36],[s*.39,.55,-.33],.061,wood);
    g.beam([s*.42,0,.36],[s*.39,1.42,.45],.065,wood);
    g.oval(s*.39,1.42,.45,.083,.093,.083,star);
  }
  g.box(0,.49,0,1,.14,.86,wood);
  g.box(0,.574,0,1.01,.05,.872,star);
  g.oval(0,.598,0,.532,.115,.477,0x2871bc,12);
  g.box(0,1.14,.41,.76,.55,.11,0x3156ab);
  paw(g,0,1.16,.344,.251);
  return g;
}

function handles(){
  const g=new Ink();
  for(const z of [-.27,.23]){
    g.beam([-.4,.47,z],[-1.12,.47,z-.23],.043,star);
    g.beam([-.69,.47,z-.093],[-.93,.47,z-.169],.058,0x8f392d);
  }
  return g;
}

export function duty(t:Trail,material:ShaderMaterial){
  const cat=deputy().flush('小满 · 值勤',material);
  const seat=t.leg.station===24?chair().flush('小晚 · 专座',material):undefined;
  const grips=seat?handles().flush('抬椅把手',material):undefined;
  if(grips&&seat)grips.parent=seat;
  const {rows,floor,height}=t.map;
  const surface=(x:number,z:number)=>Math.max(floor(x,z),height(x,z)-.54);
  return ()=>{
    const stop=t.leg.station===21?rows[6][0]:t.leg.station===22?rows[2][0]:
      t.leg.station===23?rows[4][0]:t.row===0?rows[0][0]:t.guardedSeat;
    cat.setEnabled(!!stop&&t.row===stop.row);
    if(stop&&t.row===stop.row){
      const x=stop.x-1.76,z=stop.z+.75;
      cat.position.set(x,surface(x,z)+.04,-z);
      cat.rotation.y=Math.sin(t.ticks*.038)*.18;
      cat.scaling.y=1+.021*Math.sin(t.ticks*.082);
    }
    if(!seat)return;
    const deep=rows[0][1],carried=t.row>0&&t.status==='playing';
    grips?.setEnabled(carried);
    const x=t.row===0?deep.x+1.3:t.x+1.28,z=t.row===0?deep.z+.7:t.z+.42;
    const lifted=t.row===0&&t.post==='water';
    const sway=t.moving?Math.sin(t.ticks*.19):0;
    const y=carried?Math.max(surface(x,z),floor(t.x,t.z)+.36+t.air+sway*.055):surface(x,z);
    seat.position.set(x,y+(lifted?.26:.015),-z);
    seat.rotation.z=t.stumble?Math.sin(t.ticks*.48)*.29:carried?sway*.055:0;
  };
}
