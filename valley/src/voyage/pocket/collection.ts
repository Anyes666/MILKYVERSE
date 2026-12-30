import {responses,stations} from '../levels.ts';
import {latestReply,type Voyage} from '../book.ts';
import {Sculpture} from './geometry.ts';
import {spring} from './spring.ts';
import {summer} from './summer.ts';
import {winter} from './winter.ts';

export function keepsakeAt(station:number,choice:1|2,simple=false){
  const c=new Sculpture(simple);
  const sculpt=station<=16?spring:station<=32?summer:winter;
  sculpt(c,station,choice);
  return c;
}
export function cargo(v:Voyage,station:number){
  const choice=v.pages[station]?.reply,s=stations[station-1];
  if(!s||!choice)return;
  const fork=s.forks[choice-1],letter=responses[station-1][choice-1];
  return {station,choice,title:s.title,chapter:s.chapter,place:s.place,token:fork.token,letter};
}
export type Souvenir=NonNullable<ReturnType<typeof cargo>>;
export function loaded(v:Voyage){
  return stations.flatMap(s=>v.pages[s.id]?.reply?[s.id]:[]);
}
export function locate(v:Voyage,prefer=0){
  if(cargo(v,prefer))return prefer;
  return latestReply(v);
}
export function adjacent(order:readonly number[],station:number,dir:-1|1){
  if(!order.length)return 0;
  const at=order.indexOf(station);
  return at<0?order[0]:order[(at+dir+order.length)%order.length];
}
export function lamps(v:Voyage){
  return stations.map(s=>v.pages[s.id]?.reply??0);
}
