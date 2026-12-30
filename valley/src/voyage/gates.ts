import {localAsset} from '../assets.ts';
import {greeting} from '../valleyChatter.ts';
import {chapters,stations} from './levels.ts';
import {frontier,type Voyage} from './book.ts';
import {glyph,escape,pad,name} from './ink.ts';

// Faces stay attached to the chapter when a different companion leads a
// particular stop. Starting a second chapter must not overwrite the first.
export function crossings(v:Voyage){
  return frontier(v).map(s=>{
    const {chapter:c,id}=s,at=(c-1)*4;
    const host=stations[at].lead,progress=v.pages[id];
    const legs=progress?.result.length??0;
    return {chapter:c,who:name(host),id,host,place:s.place,title:s.title,
      label:chapters[c-1].title,number:chapters[c-1].number,
      line:greeting(host),started:!!progress,done:(id-1-at)*8+legs,
      step:progress?.pendingReply?'继续收信':legs===8?'回应':progress?'继续':'前往'};
  });
}
export function forkCard(v:Voyage,headlines:readonly string[]){
  const routes=crossings(v);
  const cards=routes.map(q=>`
    <article data-way="${q.id}">
      <div class="vd-way-art"><img src="${localAsset('walk-'+q.host+'.webp')}" alt="">
        <span>第${q.number}章</span>
        <button type="button" data-vdo="way-voice:${q.id}" aria-label="听听${q.who}的声音" title="听听${q.who}的声音" aria-pressed="false">
          ${glyph('voice')}<b>${q.who}</b><i></i></button></div>
      <div class="vd-way-strip"><strong>${escape(q.label)}</strong>
        <div><span>${escape(headlines[q.chapter-1])}</span>
        <span hidden>「${escape(q.line)}」</span></div>
        <small>${pad(q.id)}　${escape(q.title)}<em>${q.done} / 32 段</em></small>
        <button type="button" data-vdo="way-go:${q.id}">
          <span>${q.step} · ${escape(q.place)}</span>${glyph('next')}</button>
      </div>
    </article>`).join('');
  return `<h2>先去谁那儿？</h2>
    <p>每条线都要走。顺序由你定，途中可以换线。</p>
    <div class="vd-way-grid" data-routes="${routes.length}">${cards}</div>`;
}
