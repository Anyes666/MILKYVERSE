import {rest} from '../../src/voyage/base.ts';
import type {Activity} from '../../src/voyage/base.ts';
import {gap,inSweep,movingPad} from '../../src/voyage/toll/score.ts';
import type {Stroke} from '../../src/voyage/toll/score.ts';
import type {Toll} from '../../src/voyage/toll/rules.ts';

const entry=(s:Stroke)=>movingPad(s,0,['门','线','救','火'].includes(s.kind));

export function pilot(activity:Activity){
  const a=activity as Toll,i=rest(),s=a.stroke;
  const key=a.needsKey&&!a.linked;
  const dest=a.returning&&a.next?entry(a.next):key?a.aux:a.pad;
  const distance=gap(dest,a.hero);
  if(distance>.15){
    i.x=(dest.x-a.hero.x)/distance;
    i.z=(dest.z-a.hero.z)/distance;
  }
  if(a.returning)return i;
  const time=s.from-a.incoming;
  if((s.kind==='班'||key&&s.kind==='门'&&distance<a.radius*.75)&&!a.linked)i.slot=(a.slot+1)%4;
  else if(a.progress%5===0&&time===6)i.slot=(a.slot+1)%4;
  if(a.incoming+1===a.hitStep&&inSweep(s,a.hero)&&a.ticks+1>=a.skillAt)i.skill=i.cast=true;
  if(a.charge&&time<=39){
    i.act=true;i.press=time===39;
    if(time===1&&a.ticks+1>=a.dashAt){i.x=i.z=0;i.dash=i.evade=true;}
  }else if(time<=1){i.act=true;i.press=time===1;}
  return i;
}
