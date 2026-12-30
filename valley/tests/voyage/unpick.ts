import {rest,type Orders} from '../../src/voyage/base.ts';
import type {Unpick} from '../../src/voyage/unpick/rules.ts';

// Read only the steering arrow, reply from the visible fork and upcoming
// gate. Stop at a silent split. These are also valid held keyboard chords.
export function pilot(a:Unpick):Orders{
  const o=rest();
  const d=a.direction;
  if(d){
    const angle=Math.round(Math.atan2(d.x,d.z)*4/Math.PI)*Math.PI/4;
    const x=Math.round(Math.sin(angle)),z=Math.round(Math.cos(angle)),n=Math.hypot(x,z);
    o.x=x/n;o.z=z/n;
  }else if(a.answered)o.x=a.joint!.hand;
  if(a.joint&&!a.hasSignal)o.skill=o.cast=true;
  const eye=a.near??(a.hidden?a.seam:undefined);
  if(eye&&eye.high!==a.high)o.dash=o.evade=true;
  o.act=true;o.press=!a.pulling;
  return o;
}
