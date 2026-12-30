import type {Interface} from '../ui.ts';
import {characters,portrait,type CharacterId} from '../characters.ts';
import {symbol} from '../starEmblems.ts';
import {localAsset} from '../assets.ts';
import {sleeves,type Answer} from './book.ts';
import {craft} from './craft.ts';

const fish=`<svg aria-hidden="true" class="folded-fish" viewBox="0 0 60 40"><path fill="#d69b48" d="M41 19 58 5 54 20 58 34Z"/>
<path fill="#fff0b5" d="M2 19 24 5 44 19 24 34Z"/><path fill="#ebae61" d="M2 19H44L24 34Z"/>
<path fill="#f6cc83" d="M24 5 33 0 44 19 31 17Z"/><path fill="#bd6042" d="M24 19 42 19 31 30Z"/>
<circle cx="14" cy="16" r="2.2" fill="#194b43"/></svg>`;

export function pairPage(ui:Interface,page:HTMLElement,id:CharacterId,name:string,back:()=>void){
  const s=ui.sim,b=s.sleeve.book,c=sleeves[id],complete=b.mask(id)===3,info=craft[id];
  const known=s.party.state.unlocked.includes(id),invited=ui.view.walk.book.partner===id;
  const opened=(which:Answer)=>{
    const line=c[which],done=b.saw(id,which),guard=which==='cover';
    return `<button class="knot-side ${which}" type="button" data-say="${which}" aria-label="试听${line.title}">
      <span><em>${done?'✓ ':''}${guard?'护身':'追击'}</em><b>${line.title}</b>${symbol('voice')}</span>
      <q>${line.text}</q><small>${info[which]}</small></button>`;
  };
  const home=complete?`<button type="button" data-say="home" class="knot-note"><span>${symbol('voice')}${c.scene}</span>
      <q>${c.home}</q></button>`:
    `<div class="knot-note closed">${symbol('mail')}<span>${b.mask(id)?(b.saw(id,'cover')?'再接一次追击':'再接一次护身'):'请搭档追击、护身各一次'}，听听回程路上的话。</span></div>`;
  page.classList.add('knot-page');page.dataset.sleeves=id;
  page.innerHTML=`<div class="knot-leaf">
    <div class="knot-picture" style="background-image:linear-gradient(93deg,#112f36ee,#183d4190 68%,#142c321a),url(&quot;${localAsset('walk-'+id+'.webp')}&quot;)">
      <img src="${portrait(id)}" alt="">
      <div><small>${invited?'正在同行':known?'在同行小记中相约出门':'尚未相遇也能一起练习'}</small><h3>${name}</h3></div>
    </div>
    <div class="knot-ink">
      <p>普攻命中后，<b>再打中一次</b>让搭档追击，或<b>闪避</b>请搭档护身。</p>
      <div class="knot-replies">${opened('strike')}${opened('cover')}</div>
      ${home}
      <p class="knot-status" role="status">${b.temporary?'这次的袖结只留到关闭游戏。':'练习时借用搭档。结束后，原班人马在原地等你。'}</p>
    </div>
  </div><footer class="walk-choices">
    <button type="button" data-walk-action="journal">${symbol('book')}同行小记</button>
    <button type="button" class="joined" data-walk-action="practise">${fish}纸鱼练习</button>
  </footer>`;
  const practice=page.querySelector<HTMLButtonElement>('[data-walk-action=practise]')!;
  const status=page.querySelector<HTMLElement>('.knot-status')!;
  const here=()=>page.isConnected&&ui.openPanel==='walking';
  let request=0;
  page.querySelectorAll<HTMLButtonElement>('[data-say]').forEach(button=>{
    button.onclick=async()=>{
      if(s.deskBusy)return;
      const take=++request;
      ui.input.gesture();
      const which=button.dataset.say as Answer|'home';
      const line=which==='home'?c.home:c[which].text;
      try{
        if(!ui.audio.enabled){
          await ui.audio.set(true);ui.soundIcon();ui.onSound(true);
        }
        if(!here()||take!==request)return;
        const played=await ui.voices.say(characters[id].name,line);
        if(here()&&take===request)status.textContent=played?'重听　·　'+line:'这句配音暂时没能打开，请再点一次。';
      }catch{if(here()&&take===request)status.textContent='声音暂时没能打开，请再点一次。';}
    };
  });
  page.querySelector<HTMLButtonElement>('[data-walk-action=journal]')!.onclick=()=>{if(!s.deskBusy)back();};
  practice.onclick=async()=>{
    if(s.deskBusy)return;
    request++;ui.input.gesture();ui.voices.stop();
    ui.stars.rainPartner=id;ui.stars.rainPaper=true;
    ui.panel('');ui.field.track('rain-meadow');
  };
}
