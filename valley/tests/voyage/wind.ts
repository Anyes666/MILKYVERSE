import {rest,type Orders} from '../../src/voyage/base.ts';
import {target} from '../../src/voyage/wind/course.ts';
import type {Wind} from '../../src/voyage/wind/rules.ts';

// Only keyboard-sized orders. Aim slightly ahead of the moving ring and
// coast for the last few centimetres to let the glider settle.
export function pilot(a:Wind):Orders{
  const o=rest(),m=a.mark;
  o.z=1;
  if(!a.dashWait&&!a.boost&&!a.burst)o.evade=o.dash=true;
  if(!m)return o;
  const dx=target(m,a.ticks+4).x-a.x-a.vx*.043;
  if(Math.abs(dx)>=.14){o.x=Math.sign(dx)*Math.SQRT1_2;o.z=Math.SQRT1_2;}
  o.act=m.high;
  o.press=o.act&&a.h===0;
  if(m.kind==='relay'&&a.slot===a.lastSlot)o.slot=(a.slot+1)%4;
  return o;
}
