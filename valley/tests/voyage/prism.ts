import {rest,type Orders} from '../../src/voyage/base.ts';
import {distance,type Lamp} from '../../src/voyage/prism/rooms.ts';
import type {Prism} from '../../src/voyage/prism/rules.ts';

// Choose an order using only the displayed chamber, prerequisites and positions.
// This search minimizes centre-line distance, not the geometric lower bound.
function first(a:Prism){
  const left=a.remaining;
  const exit=a.room.exit;
  if(!left.length)return exit;
  let best=Infinity,choice=left[0];
  function visit(node:Lamp,unlit:Lamp[],sum:number,start?:Lamp){
    if(!unlit.length&&sum+distance(node,exit)<best){
      best=sum+distance(node,exit);choice=start!;return;
    }
    for(const p of unlit){
      if(p.needs.some(q=>unlit.includes(q)))continue;
      visit(p,unlit.filter(q=>p!==q),sum+distance(node,p),start??p);
    }
  }
  visit(a.source,left,0);
  return choice;
}

export function pilot(a:Prism):Orders{
  const o=rest();
  if(a.status!=='playing')return o;
  const aim=(x:number,z:number)=>{
    const dx=x-a.x,dz=z-a.z,m=Math.hypot(dx,dz);
    if(m>.01){o.x=dx/m;o.z=dz/m;}
  };
  if(!a.target||a.atLens){
    const p=first(a);
    if(a.target!==p){
      if(!a.target)aim(p.x,p.z);
      o.act=o.press=a.ticks-a.lastTurn>=12;
      o.skill=o.cast=a.day!==p.day;
      return o;
    }
    if(a.day!==p.day)o.skill=o.cast=true;
  }
  const r=a.road;
  if(!r)return o;
  const s=r.along(a),d=r.crest-s;
  const trial=r.b.trial;
  const side=trial==='fork'&&!a.passed&&d<7.8?a.gateSide*.72:0;
  const goal=r.at(Math.min(r.length,s+2.5),side);
  aim(goal.x,goal.z);
  if(!a.passed){
    if((trial==='jump'||trial==='ice'||trial==='lift')&&d<=1.95&&!a.leap)o.dash=o.evade=true;
    if(trial==='filter'&&d<4.5&&a.hand===r.b.day||trial==='hail'&&d<3.3)o.skill=o.cast=true;
    if((trial==='shadow'||trial==='lift')&&d<3.35)o.act=o.press=true;
  }
  const prize=a.prize;
  const relay=a.nearRelay;
  if(relay&&relay.day!==a.hand)o.skill=o.cast=true;
  if(prize!==undefined&&s>prize-1.99&&s<prize+.8&&!a.leap)o.dash=o.evade=true;
  return o;
}
