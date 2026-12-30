import {rest,type Activity,type Orders} from '../../src/voyage/base.ts';
import type {Trace} from '../../src/voyage/trace/rules.ts';

// A keyboard/stick rehearsal. No state writes, time queries or shortcuts.
export function pilot(activity:Activity):Orders{
  const a=activity as Trace,o=rest();
  if(a.status!=='playing')return o;
  const plates=a.plates().filter(p=>p.valid);
  const p=plates[(a.room+a.beat+a.leg.station)%plates.length];
  const arch=a.arch(),ahead=arch.z-a.z;
  if(a.replay&&a.echo()!.slot===a.slot)o.slot=(a.slot+1)%4;
  if((arch.kind==='rain'||arch.kind==='lift')&&ahead>0&&a.blocked(arch))o.cast=o.skill=true;
  if(arch.kind==='hurdle'&&ahead>0&&ahead<1.43&&a.raise===0)o.evade=o.dash=true;
  if(a.near()?.valid&&a.raise===0){
    if(a.needPass)o.cast=o.skill=true;
    else o.act=o.press=true;
    return o;
  }
  const door=arch.kind==='fork'&&ahead>.3;
  const dx=(door?arch.open:p.x)-a.x,dz=(door?arch.z:p.z)-a.z;
  const r=Math.max(.065,Math.hypot(dx,dz));
  o.x=dx/r;o.z=dz/r;
  return o;
}
