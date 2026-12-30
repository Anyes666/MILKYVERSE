import {characters,type CharacterId} from '../characters.ts';
import type {PartyState} from '../party.ts';
import {words as dawn} from '../morning/book.ts';
import type {Voyage} from './book.ts';
import {letters,stations} from './levels.ts';
import {pad} from './ink.ts';
import type {Piece} from './theatre.ts';

export type Memory=Omit<Piece,'choices'|'next'|'station'>;

// A pending choice is deliberately absent here. Replays have no action
// callback, choice buttons or alternate endings, even in a stale window.
export function letterMemory(v:Voyage,n:number,verna=false):Memory|undefined{
  const s=stations[n-1],reply=v.pages[n]?.reply;
  if(!s||!reply)return;
  const fork=s.forks[reply-1],final=n===48;
  const answer=final?['我早点回来，等你开门','我带上笔，陪你坐头班车'][reply-1]:fork.option;
  const prologue=n===16&&verna?[dawn.order,...s.prologue]:s.prologue;
  return {chapter:s.chapter,title:s.title,scene:s.scene,small:pad(n)+'　·　'+s.place+'　·　'+answer,
    lines:[...prologue,...s.arrival,...(final?[dawn.wish,dawn.two,dawn.tomorrow]:[]),fork,...s.last],review:true,last:'回到行记'};
}

export function bondMemory(v:Voyage,id:CharacterId,step:number):Memory|undefined{
  const f=v.training[id],letter=letters[id],stage=letter.stages[step];
  if(!stage||step>=f.bond)return;
  const fork=letter.forks[f.reply-1],who=characters[id].name;
  if(step>0&&!fork)return;
  const lines=[{who,text:stage.text||fork.ending}];
  if(step===1)lines.push({who,text:fork.answer});
  return {chapter:stations.find(s=>s.lead===id)?.chapter??1,title:stage.title,
    small:letter.title+(step===1?'　·　'+fork.option:''),scene:stage.scene,lines,review:true,solo:true,last:'回到故事'};
}

// Compute a candidate without touching party state. Simulation.configure
// owns validation, active character selection, and the single persisted order.
export function arrange(party:PartyState,id:CharacterId,slot:number){
  if(!party.unlocked.includes(id)||!Number.isInteger(slot))return;
  const team=party.order.slice(),at=team.indexOf(id);
  if(slot===at||slot< -1||slot>=4||slot>team.length)return;
  if(slot===-1)team.splice(at,1);
  else{
    if(at>=0){
      if(slot===team.length)return;
      team[at]=team[slot];
    }
    team[slot]=id;
  }
  return team.some(member=>party.members[member].hp>0)?team:undefined;
}
