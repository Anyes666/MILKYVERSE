import script from '../../art/night-script.json' with {type:'json'};
import {partyOrder,type CharacterId} from '../characters.ts';
import type {Voyage} from './book.ts';
import {letters,stations} from './levels.ts';

// The letter and the gift can arrive in either order. Replaying a different
// ending in the theatre must never change what a travelling companion recalls.
export const reunions=script.reunions;
const posted=new Map(partyOrder.map(id=>[reunions[id].station,id]));
export function reunionFor(v:Voyage,id:CharacterId){
  const {bond,reply}=v.training[id],r=reunions[id];
  if(bond!==3||(reply!==1&&reply!==2)||!v.pages[r.station]?.reply)return;
  return {id,chapter:stations[r.station-1].chapter,station:r.station,who:r.who,title:r.title,scene:r.scene,
    choice:letters[id].forks[reply-1].option,text:r.lines[reply-1]};
}
export function reunionAt(v:Voyage,station:number){
  const id=posted.get(station);
  return id?reunionFor(v,id):undefined;
}
