import script from '../../art/night-script.json' with {type:'json'};
import {boards} from './boards.ts';
import {type CharacterId} from '../characters.ts';
import {introParty,type Leg,type Rider,type Route} from './base.ts';

export const routes=['trail','tide','trace','rail','watch','loom','wind','toll'] as const;
export const names:Record<Route,string>={trail:'寻迹',tide:'渡灯',trace:'借影',rail:'调度',watch:'守夜',loom:'拾音',wind:'追风',toll:'叩门'};
const base=[116,92,96,72,115,66,89,122];
const offset=[-12,-8,-4,0,0,4,8,12];
// Two short crossings before the regular districts. These determine lengths
// of streets, threads, flight paths and other physical objectives.
const opening=[[55,53,58,38,55,30,62,45],[78,71,69,59,84,57,77,53]];
export const stations=script.stations.map(s=>{
  const [place,token,lead,path,...clues]=boards[s.id-1].split('|');
  const sequence=Array.from(path,x=>routes[Number(x)]);
  return {...s,place,token,lead:lead as CharacterId,sequence,clues};
});
export const chapters=script.chapters;
export const letters=script.letters;
export const responses=script.responses;
export const chats=script.chats;
export const phases=[[1],[2,3],[4,5,6],[7,8,9],[10],[11],[12]];
export function makeLeg(station:number,route:Route,party:readonly Rider[]=introParty,choice:0|1|2=0):Leg{
  const s=stations[station-1],r=routes.indexOf(route);
  if(!s||r<0||party.length!==4)throw RangeError('未知旅程');
  const index=s.sequence.indexOf(route);
  const span=60*(opening[station-1]?.[r]??base[r]+offset[(index+3*(station-1))%8]);
  const seed=Math.imul((station*173+index*223+choice*19)^0xd57c11ed,0x85ebca6b)>>>0;
  return {station,chapter:s.chapter,route,index,place:s.place,title:s.title,task:s.task,clue:s.clues[r],token:s.token,
    span,seed,level:Math.floor((s.chapter-1)/2),party,choice};
}
export function getLeg(station:number,index:number,party?:readonly Rider[],choice?:0|1|2):Leg{
  return makeLeg(station,stations[station-1]?.sequence[index],party,choice);
}
export function shortest(station:number,index:number){return getLeg(station,index).span;}
