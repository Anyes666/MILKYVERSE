import type {Adventure} from '../simulation.ts';
import type {Place} from '../world.ts';
import type {Voyage} from '../voyage/book.ts';
import {available,frontier,latestReply} from '../voyage/book.ts';
import {stations} from '../voyage/levels.ts';
import {destination} from '../guidance.ts';

// Progress is stored in the original per-slot journal. Only the signpost is
// linear. Never re-interpret the prerequisites of an existing branching save.
export function address(v:Voyage){
  if(v.pendingDoor)return 48;
  const options=frontier(v).map(s=>s.id);
  if(!options.length)return 0;
  const last=options.includes(v.last)?v.last:0;
  const unread=(n:number)=>!!(v.pages[n]?.pendingReply||v.pages[n]?.result.length===8);
  return (last&&unread(last)?last:options.find(unread))||
    (last&&v.pages[last]?.result.length?last:options.find(i=>v.pages[i]?.result.length))||
    (last&&v.pages[last]?last:options[0]);
}
export function needsSupper(g:Adventure,next=address(g.save.voyage)){
  if(g.save.supper.dinner)return false;
  const v=g.save.voyage;
  if(v.pendingDoor||next&&v.pages[next]?.result.length)return false;
  // A veteran in a later chapter finishes the crossing already in progress.
  // Where two old storylines used to coexist, rejoin at the next chapter break.
  return !next||next===2||next>1&&(next-1)%4===0&&!!latestReply(v)||next===48;
}
export function stopFor(g:Adventure):number{
  const v=g.save.voyage,next=address(v);
  if(needsSupper(g,next))return 0;
  if(next===1&&!v.pages[1]&&!g.save.supper.intro&&!g.save.won&&
      !g.save.opened.includes('chest0')&&!g.save.stones.length)return 0;
  return next;
}
export function canTell(g:Adventure,n:number){
  return !!g.save.voyage.pages[n]?.reply||n===stopFor(g)&&available(g.save.voyage,n);
}
export function mainDest(g:Adventure):Place|undefined{
  const s=g.save;
  if(s.supper.dinner&&s.voyage.pages[48]?.reply)return;
  const n=stopFor(g);
  if(n)return g.world.places.get('story-'+n);
  return destination(g,true);
}
export function headline(g:Adventure,p:Place){
  if(p.id.startsWith('story-')){
    const n=Number(p.id.slice(6)),here=stations[n-1];
    if(!here)return '';
    const count=g.save.voyage.pages[n]?.result.length??0;
    const title=here.title;
    return count<8?title:!g.save.voyage.pages[n]?.reply?'写下你的回信':title+' · 回顾';
  }
  return p.kind==='shop'?'明天街':p.kind==='field'?('tag' in p?String(p.tag):'沿途相遇'):'';
}
export function nextClue(g:Adventure,p:Place,touch:boolean){
  if(!p.id.startsWith('story-'))return '';
  const station=Number(p.id.slice(6)),s=stations[station-1],page=g.save.voyage.pages[station];
  if(!s)return '';
  const step=page?.result.length??0;
  if(page?.reply)return '可以回来重温这段旅程';
  if(step>=8)return page?.pendingReply?'读完对方的回信':'这一次，由你来回答';
  if(g.near?.id===p.id)return touch?'触碰金色路标继续':'按 F 继续';
  if(station===1&&step===0)return '跟着光点去红顶小屋敲门';
  return s.clues[['trail','tide','trace','rail','watch','loom','wind','toll'].indexOf(s.sequence[step])];
}
