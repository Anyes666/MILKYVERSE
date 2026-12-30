import stories from '../../../art/starfall/flower-script.json' with {type:'json'};
import {characters,type CharacterId} from '../../characters.ts';
import {bestMark,type Voyage} from '../book.ts';
import {stations} from '../levels.ts';
import {storyPath} from '../trail/story.ts';
import {avatar,button,escape,glyph,mini,name,pad} from '../ink.ts';
import {bouquet,stamp} from './stamp.ts';

interface Inscription{lead:string;title:string;text:string}
const entries:Record<number,Inscription>=stories;

export const trailLeg=(n:number)=>stations[n-1]?.sequence.indexOf('trail')??-1;
export function pressed(v:Voyage,n:number){
  const i=trailLeg(n);
  return i>=0&&bestMark(v,n,i)?.stars===3;
}
// A reward from the very stretch just completed can be heard immediately.
// In a different chapter the station's letter must have arrived first.
export function collection(v:Voyage,current?:number){
  return stations.map(s=>s.id).filter(n=>!!(v.pages[n]?.reply||n===current)&&pressed(v,n));
}
export function inscription(n:number){
  const s=entries[n],id=s.lead as CharacterId;
  return {who:characters[id].name,id,title:s.title,text:s.text,where:storyPath(n).discovery};
}
export function pressedLink(v:Voyage,n:number,atFinish=false){
  const found=pressed(v,n);
  if(!atFinish&&!v.pages[n]?.reply||atFinish&&!found)return '';
  const title=found?entries[n].title:'寻迹收齐三枚，听背面留言';
  return `<button type="button" class="vd-pressed-link" data-pressed="${found}" data-vdo="${found?'petal':'gather'}">
    ${stamp}<span><b>${found?'花笺':'去寻花'}</b>${escape(title)}</span>${glyph(found?'voice':'next')}</button>`;
}
export function petalPage(n:number,all:number[],audible:boolean){
  const k=all.indexOf(n),s=stations[n-1],card=inscription(n);
  const previous=all[(k+all.length-1)%all.length],next=all[(k+1)%all.length];
  return `<article class="vd-press" data-petal="${n}">
    <div class="vd-botany" aria-hidden="true">
      <small>${pad(s.chapter)}　/　${pad(n)}</small>${bouquet(n)}
      <i>${[1,2,3].map(()=>stamp).join('')}</i></div>
    <section><small>花笺　·　第 ${pad(n)} 站　${escape(s.title)}</small>
      <h2>${escape(card.title)}</h2>
      <p>${escape(card.where)}</p>
      <div class="vd-verse"><div>${avatar(card.id)}<b>${name(card.id)}</b></div>
        <blockquote>${escape(card.text)}</blockquote></div>
      <footer>${button('petal-read',audible?'重听留言':'听留言','voice','vd-dark')}
        <div>${all.length>1?mini('petal-to:'+previous,'back','上一张花笺'):''}
          <span title="已收花笺">${k+1} / ${all.length}</span>
        ${all.length>1?mini('petal-to:'+next,'next','下一张花笺'):''}</div>
      </footer>
    </section></article>`;
}
