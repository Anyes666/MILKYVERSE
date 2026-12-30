import {rest,type Activity,type Orders} from '../../src/voyage/base.ts';
import {drift,hazardAt,type Trail} from '../../src/voyage/trail/rules.ts';
import {dist,reach} from '../../src/voyage/trail/map.ts';

// A player with the itinerary. No state writes, warping, or tick skipping.
export function pilot(activity:Activity):Orders{
  const g=activity as Trail,p=g.target(),d=dist(g,p);
  const o=rest();
  o.x=(p.x-g.x)/Math.max(.001,d);o.z=(p.z-g.z)/Math.max(.001,d);
  if(g.wantsEcho(p)&&d<reach-.14)o.cast=o.skill=true;
  if(p.action==='j'&&d<reach+1&&!g.jump)o.press=o.act=true;
  o.dash=p.action==='k'&&d<4||g.wading||g.map.hazards.some(h=>dist(g,h)<6);
  if(o.dash&&!g.jump&&d>7&&g.map.hazards.some((h,i)=>dist(g,h)<6&&hazardAt(g.leg.chapter,i).counter==='jump'
    &&dist(g,drift(h,i,g.ticks,g.leg.chapter))<2.68))o.press=o.act=true;
  return o;
}
