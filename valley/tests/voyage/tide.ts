import {limit,rest,type Activity} from '../../src/voyage/base.ts';
import type {Ferry} from '../../src/voyage/tide/rules.ts';

// Helm-only replay. Aim for the pearl first, then lead a moving passenger.
// Compensate for the previous turn's momentum instead of teleporting the boat.
export function pilot(activity:Activity){
  const a=activity as Ferry,r=a.reach;
  const o=rest();
  const old=a.chart.reaches[a.index-1]?.shoal;
  let target=a.nearest;
  if(r.pearl&&!a.fetched&&r.pearl.z>=a.z)target=r.pearl.x;
  if(old&&a.z-old.z<6.7)target=old.x+Math.sign(a.x-old.x)*5.7;
  const gap=target-a.x;
  // Holding the oar supplies forward thrust. Leave Z neutral so even a
  // full turn lies inside the controller's normalized unit disc.
  o.act=true;o.press=a.ticks===0;
  o.x=limit((gap-5*a.vx)*.61-a.gust/9,-1,1);
  const near=r.eddy&&Math.hypot(r.eddy.x-a.x,r.eddy.z-a.z)<5;
  if(!a.cool&&(near||Math.abs(r.wind)>1.75&&a.flow>.6))o.skill=o.cast=true;
  else if(!a.rest&&(near||a.slow||Math.abs(gap)>9||r.backwash&&a.flow>.54))o.dash=o.evade=true;
  if(a.ticks%1080===750)o.slot=(a.slot+1)%4;
  return o;
}
