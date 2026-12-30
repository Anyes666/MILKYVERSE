import {pairPage} from './knot/page.ts';
import {localAsset} from './assets.ts';
import {characters,festivalOrder,isLantern,isStar,partyOrder,portrait,type CharacterId} from './characters.ts';
import {symbol} from './starEmblems.ts';
import {by} from './input.ts';
import {pool} from './lantern.ts';
import {recruitQuests} from './story.ts';
import type {Interface} from './ui.ts';
import {paths} from './walkNotes.ts';
import {distance} from './world.ts';

export const familiar=(id:CharacterId)=>characters[id].name.split('·').at(-1)!;
const word=(id:CharacterId)=>{
  if(isStar(id))return id==='sunny'?'读完《借一场晴》的序章，我就在那儿等你。':'在《借一场晴》的「星雨邀约」里等你。';
  if(isLantern(id))return pool.includes(id)?'在「星灯邀约」里等你。':'读完「灯下故事」里那封家书，邀请我回家。';
  return id==='frog'?'我们出门吧。':'走完「'+recruitQuests[id].title+'」，我们就能一起出门了。';
};
const lock='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 9V6a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="3" y="8" width="14" height="11" rx="3" fill="currentColor"/></svg>';

export function walkMenu(ui:Interface,preview?:CharacterId,retell=false,pair=false){
  const {sim:s,view:v}=ui,walk=v.walk,book=walk.book,p=s.party.state;
  book.allow(p.unlocked);
  const knots=s.sleeve.book;
  if(pair)knots.refresh();
  const root=by('panelBody');
  const scroll=root.querySelector('aside')?.scrollTop??0;
  const id=preview??book.waiting??book.partner??book.focus??p.unlocked.find(k=>k!==p.active)??p.active;
  const invited=id===book.partner,known=p.unlocked.includes(id),self=p.active===id;
  const missing=id==='milu'&&!s.wildlife.rescues.includes(0);
  const kept=book.pages[id];
  const note=paths[id],site=s.world.places.get(note.site)!,page=missing&&!kept?undefined:retell&&!missing?0:kept;
  const companion=book.partner,name=familiar(id),alive=p.members[id].hp>0;
  book.focus=id;
  by('panelTitle').textContent=pair?'扯一下袖口':'同行小记';
  const selected=page?note.replies[page-1]:undefined;
  const visited=isStar(id)?ui.outings.book.page(id):0;
  const shared=isStar(id)?ui.breeze.book.together(id):0;
  const role=known?self?'正带路':!alive?'在歇脚':invited?'同行中':characters[id].role:visited?'见过面 · 待邀约':shared?'合演过 · 待邀约':'还没相遇';
  const message=known?selected?selected[1]:page===0?note.question:note.invitation:word(id);
  const total=pair?knots.completed:book.completed;
  const allComplete=total===partyOrder.length;
  const letterReady=festivalOrder.every(member=>!!book.pages[member]);
  const stamps=partyOrder.map(k=>{
    const member=p.unlocked.includes(k),complete=book.pages[k],t=familiar(k);
    const met=isStar(k)&&!!ui.outings.book.page(k);
    const played=isStar(k)&&!!ui.breeze.book.together(k);
    const n=knots.mask(k);
    const status=pair?(n===3?'已系好':n?'已系一半':'可练习'):k==='milu'&&member&&!s.wildlife.rescues.includes(0)&&complete===0?'先找回小糯':!member?met?'见过面，待邀约':played?'合演过，待邀约':'未结识':complete?'已留念':complete===0?'等你回应':k===companion?'同行':k===p.active?'带路':'可邀请';
    return `<button type="button" data-who="${k}" style="--dye:${characters[k].color}" aria-label="${t} · ${status}"
      aria-pressed="${k===id}" class="${pair||member?'':met||played?'met':'yet'}"><img src="${portrait(k)}" alt=""><b>${t}</b>
      ${pair?(n?'<i>'+(n===3?'✓':'◐')+'</i>':''):!member?lock:complete?'<i>✓</i>':complete===0?'<i class="pulse">!</i>':k===companion?'<i>✦</i>':''}</button>`;
  }).join('');
  const reminder=pair?(knots.temporary?'本次练习':'袖结留念'):book.temporary?'本次小记只在这一页保留':allComplete?'这册回忆都收好了':companion?'同行 · '+familiar(companion):'选择一位家人';
  root.innerHTML=`<main class="walk-spread${pair?' pair-book':''}" data-walk="${id}">
    <aside><div class="walk-counter"><b>${reminder}</b><span>${total} / ${partyOrder.length}</span></div>
      <div class="walk-stamps" role="group" aria-label="家人" style="grid-auto-rows:minmax(48px,1fr)">${stamps}</div>
    </aside>
    <article class="walk-story" style="--dye:${characters[id].color}">
      <div class="walk-scene"><img src="${localAsset('walk-'+id+'.webp')}" alt="${site.title}">
        <div><small>${site.title}　·　${Math.round(distance(site,s.hero))} 米</small><h3>${note.title}</h3></div>
      </div>
      <div class="walk-page" aria-live="polite">
        <div class="walk-by"><strong>${name}</strong><small>${role}</small><button class="walk-knot" type="button" data-walk-action="sleeve">${symbol('thread')}战斗搭档</button></div>
        ${page!==undefined?`<p class="walk-narration">${note.scene}</p>`:''}
        ${selected?`<p class="walk-answer">我说　“${selected[0]}”</p>`:''}
        ${visited?`<p class="walk-remember"><b>留一步</b>　在${site.title}，我说过「${note.replies[visited-1][0]}」。</p>`:''}
        <p class="walk-words">${message}</p>
        ${missing?'<small class="walk-tip">小糯还在外面。去窝边看看脚印，或者先找到它，敲碗带它回家。</small>':page===undefined&&known?`<small class="walk-tip">${!alive?'在营火旁休息，让家人恢复体力。':self?'换一位家人带路，再约'+name+'一起走。':'走到约好的地方，听听'+name+'想说的话。路上遇敌，搭档会帮你接招。'}</small>`:''}
      </div>
      <footer class="walk-choices"></footer>
    </article></main>`;
  if(!pair&&isStar(id)){
    const pin=document.createElement('button'),album=ui.outings.book;
    pin.type='button';pin.dataset.walkAction='outing';pin.className='walk-outing';
    pin.innerHTML=symbol(id)+'<span>'+(ui.outings.reached(id)?'一起留一步':album.page(id)?'重访她':'去见她')+'</span><b>'+album.count+'/9</b>';
    pin.title='留一步 · 在山谷见面，无需先招募';
    pin.onclick=()=>ui.outings.lead(id);
    const wind=document.createElement('button');
    wind.type='button';wind.dataset.walkAction='breeze';wind.className='walk-breeze';
    wind.innerHTML=symbol('thread')+'<span>兜住一阵风'+(shared?'　'+shared+'/4':'')+'</span>';
    wind.title='约'+name+'接风 · 双人小剧场';
    wind.onclick=()=>ui.breeze.invite(id);
    root.querySelector('.walk-scene')!.append(pin,wind);
  }
  if(!pair&&known)ui.voices.valley(name,message);
  else ui.voices.stop();
  const footer=root.querySelector('footer')!;
  const list=root.querySelector('aside')!;
  list.scrollTop=scroll;
  const stamp=list.querySelector('[aria-pressed=true]')!.getBoundingClientRect(),column=list.getBoundingClientRect();
  if(stamp.bottom>column.bottom)list.scrollTop+=Math.ceil(stamp.bottom-column.bottom);
  else if(stamp.top<column.top)list.scrollTop-=Math.ceil(column.top-stamp.top);
  const action=(key:string,text:string,work:()=>void,primary=false)=>{
    const b=document.createElement('button');b.type='button';b.dataset.walkAction=key;b.textContent=text;
    if(primary)b.className='joined';b.onclick=work;footer.append(b);
  };
  root.querySelectorAll<HTMLButtonElement>('[data-who]').forEach(btn=>{
    btn.onclick=()=>{
      const k=btn.dataset.who as CharacterId;
      if(s.deskBusy||k===id&&!retell&&(pair||root.querySelector('.walk-words')))return;
      walkMenu(ui,k,false,pair);
      root.querySelector<HTMLButtonElement>('[data-who="'+k+'"]')?.focus({preventScroll:true});
    };
  });
  if(pair){
    pairPage(ui,root.querySelector('.walk-story')!,id,name,()=>walkMenu(ui,id));return;
  }
  root.querySelector<HTMLButtonElement>('.walk-knot')!.onclick=()=>walkMenu(ui,id,false,true);
  const redirect=()=>{
    if(companion&&s.target===paths[companion].site){s.target=null;s.festival.signalTime=-100;}
  };
  const leave=()=>{redirect();walk.invite(undefined);ui.panel('');ui.note(name+'先回营地了',true);ui.update(0,true);};
  const start=(mark:boolean)=>{
    if(!invited&&!walk.invite(id)){ui.note('换一位带路，或先到营火旁休息');return;}
    if(mark){s.target=note.site;s.festival.trace();s.festival.signalTime=s.now;}
    else if(!invited)redirect();
    ui.panel('');ui.note(mark?name+'想去'+site.title+'，沿着光点走。':'和'+name+'一起出门了',true);ui.update(0,true);
  };
  if(missing&&known&&kept!==undefined){
    action('find','去找小糯',()=>ui.outings.findKit(),true);
    if(invited)action('leave','结束同行',leave);
  }else if(page===0){
    for(const n of [1,2] as const)action('reply'+n,note.replies[n-1][0],()=>{
      book.reply(id,n);walkMenu(ui,id);
    },n===1);
  }else if(!known){
    action('meet',isStar(id)?'去《借一场晴》':isLantern(id)?'去星灯会':'查看招募',()=>{
      if(isStar(id))ui.openStar(id);
      else if(isLantern(id))ui.panel('lantern');
      else {ui.panel('party');ui.preview=id;ui.partyPanel();}
    },true);
  }else{
    if(selected)action('retell','再聊一次',()=>{
      // Reopen the scene without changing the stored reply until another is chosen.
      walkMenu(ui,id,true);
    });
    if(invited)action('leave','结束同行',leave);
    if(self){
      const other=p.order.find(k=>k!==id&&p.members[k].hp>0);
      if(other&&s.party.switchCd<1e-6)action('lead','换'+familiar(other)+'带路',()=>{
        if(s.switchCharacter(other)){
          v.showCharacter(other,v.readyActors.get(other)!);ui.update(0,true);walkMenu(ui,id);
        }
      },true);
      else action('team','去编队',()=>ui.panel('lantern'),true);
    }else if(alive){
      if(!invited)action('walk',companion?'改约'+name:'随我散步',()=>start(false));
      action('travel',invited?'带我去':'一起出发',()=>start(true),true);
    }else action('rest','回营地休息',()=>{
      s.target='camp';s.festival.trace();s.festival.signalTime=s.now;ui.panel('');
    },true);
  }
  if(letterReady&&page)action('letter','全家来信',()=>{
    ui.voices.stop();
    const opening=allComplete?'今天门口又多了几双鞋。晴铃的雨靴还往下滴水，大家挨着它摆成一排。你放在最里面的那双鞋上，晴铃给你搁了一朵小花。':'今天我们把十二双鞋排在门口，才发现，最里面还有一双。是你每次送大家回家，走到门口又折回去找人时换的。';
    root.querySelector('.walk-page')!.innerHTML=`<div class="walk-by"><strong>留给带路的人</strong></div><p>${opening}</p><p>汤盛好了。这趟，由我们去接你。</p>`;
    footer.replaceChildren();action('read','收好来信',()=>walkMenu(ui,id),true);
  });
}
