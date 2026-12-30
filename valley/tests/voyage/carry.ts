import {rest,type Orders} from '../../src/voyage/base.ts';
import {shift} from '../../src/voyage/carry/road.ts';
import type {Carry} from '../../src/voyage/carry/rules.ts';

// Head for the gold opening at a fork. Issue only axial or diagonal
// commands, with a dead band just over half a 12-step lateral stride.
export function pilot(a:Carry):Orders{
  const o=rest(),d=a.door,l=a.lane??d?.lanes[0];
  o.z=1;
  // Lead a slanted alley by about a palm once the pole is in the opening.
  // Otherwise repeated small corrections leave the rear end on the inside.
  const bend=d?shift(d,a.z+.27)+.21*Math.sign(d.slant)*Math.min(1,Math.max(0,(a.z-d.from)*.49)):0;
  const dx=(a.drop?.x??(l?l.x+bend:a.road.berth))-a.x;
  if(Math.abs(dx)>.52){
    o.x=Math.SQRT1_2*Math.sign(dx);
    o.z=Math.SQRT1_2;
  }
  if(!d||!l)return o;
  const ahead=d.from-a.z;
  o.act=!!a.drop||l.grip==='brace'&&ahead<(d.kind==='风'?8.6:2.3);
  o.skill=!a.drop&&l.grip==='lift'&&ahead<2.4;
  o.dash=l.grip==='turn'&&a.turn<1;
  o.press=o.act&&!a.pressed;o.cast=o.skill&&!a.raised;o.evade=o.dash&&!a.turning;
  return o;
}
