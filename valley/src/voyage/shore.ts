import lines from '../../art/starfall/shore-script.json' with {type:'json'};
import waves from '../../art/starfall/wake-script.json' with {type:'json'};
import type {CharacterId} from '../characters.ts';
import type {Leg} from './base.ts';
import type {Voyage} from './book.ts';
import {companionHint} from './book.ts';
import {stations} from './levels.ts';
import {avatar,escape,glyph,name} from './ink.ts';

export type Message={station:number;after:number;favor?:string;actor:CharacterId;text:string;title?:string;from?:number;other?:string};
export const shore=lines as Message[];
export const wake=waves as Message[];

// A visit remembers the answer written at the original station. At a three-way
// junction that can be several letters earlier than the last parcel received.
const along=new Map(wake.map(q=>[q.station*10+q.after,q]));
export function arrived(v:Voyage,n:number,after:number,favor?:Leg['favor']):Message|undefined{
  const first=v.pages[1]?.result[0]?.favor??favor;
  const short=shore.find(q=>q.station===n&&q.after===after&&(!q.favor||q.favor===first));
  if(short)return short;
  const river=along.get(n*10+after);
  if(!river?.from)return river;
  const reply=v.pages[river.from]?.reply;
  if(reply===2&&river.other)return {...river,text:river.other};
  if(reply===1)return river;
  // Neither a pending letter nor an absent page is a vote for the first ending.
}

// A result can be revisited after reading a companion story. Fetch the first
// hand-off from the journal, never from the most recent improved score.
export function fromShore(v:Voyage,leg:Leg,favor?:Leg['favor']){
  if(leg.route==='loom')return;
  return arrived(v,leg.station,leg.index+1,leg.favor??favor);
}

// The last crossing is a different challenge at each of the first four
// stations. Keep that briefing even when the six familiar transfers unlock.
export function fastBoard(leg:Leg){
  const next=stations[leg.station-1]?.sequence[leg.index+1];
  return !!next&&(leg.chapter>1||leg.station>1&&next!=='toll');
}

export function sayHello(v:Voyage,q:Message){
  const id=q.actor,hero=name(id),a=v.training[id];
  const ready=a.bond<3&&!companionHint(v,id,a.bond);
  const label=ready?[q.title?'去见一面':'去见她','听听回答','收下礼物'][a.bond]:'看档案';
  return `<section class="vd-shore" data-shore="${id}" aria-label="${q.title?'过桥以后':'锅沿来信'}">
    <button type="button" class="vd-shore-visit" data-vdo="shore-visit" aria-label="查看${hero}的故事与培养">
      ${avatar(id)}<span><b>${hero}</b><small>${label}${glyph('next')}</small></span></button>
    <button type="button" class="vd-shore-line" data-vdo="shore-hear" title="重听${hero}的留言">
      <span>${escape(q.text)}</span>${glyph('voice')}</button></section>`;
}
