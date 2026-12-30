import type {Leg,Route} from './base.ts';
import {names} from './levels.ts';

// Journal entries keep the eighth objective's stable route id. Its physical
// rules, action icons, hints and name are resolved from the station number.
export const otherFinales=['carry','unpick','prism'] as const;
export type Finale=typeof otherFinales[number]|'toll';
const endings:Record<Finale,string>={carry:'合抬',unpick:'松线',prism:'借光',toll:'叩门'};
const order:Finale[]=[
  'carry','unpick','prism','toll', 'carry','unpick','carry','toll',
  'prism','unpick','prism','toll', 'prism','unpick','carry','toll',
  'carry','unpick','carry','toll', 'prism','unpick','carry','toll',
  'unpick','unpick','prism','toll', 'prism','unpick','carry','toll',
  'prism','unpick','carry','toll', 'carry','prism','carry','toll',
  'prism','unpick','prism','toll', 'prism','unpick','carry','toll'
];
export function closing(n:number):Finale{
  const mode=order[n-1];
  if(!mode)throw RangeError('未知站点');
  return mode;
}
export function variant({route,station}:Pick<Leg,'route'|'station'>){
  return route==='toll'?closing(station):route;
}
export function routeName(n:number,route:Route){
  return route==='toll'?endings[closing(n)]:names[route];
}
