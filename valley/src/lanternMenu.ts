import {LanternStudio} from './lanternStudio.ts';
import {characters,partyOrder,lanternOrder,isLantern,isStar,portrait,type CharacterId,type LanternId} from './characters.ts';
import {letters,chapters,greetings,pool,ready,tickets,type LanternDesk} from './lantern.ts';
import {localAsset} from './assets.ts';
import {skillLevel} from './party.ts';
import {lanternAnswers} from './lanternCombat.ts';
import {recruitQuests} from './story.ts';
import {lanternArt,mark,valleyNight} from './lanternMenuArt.ts';
import type {Progress} from './save.ts';
import type {StarVoices} from './starDubbing.ts';
import {ValleyReading} from './valleyVoices.ts';

const pages={draw:'星灯邀约',team:'家人编队',run:'家信与记录'};
type Page=keyof typeof pages;
const order=Object.keys(pages) as Page[];
const shortName=(id:CharacterId)=>characters[id].name.split('·').at(-1)!;
const face=(id:CharacterId)=>`<img src="${portrait(id)}" draggable="false" alt="">`;
const card=(id:CharacterId)=>`<figure class="lm-card ${isLantern(id)?'':'lm-founder'}" style="--hue:${characters[id].color}">
  <img src="${isLantern(id)?localAsset('lantern-'+id+'.webp'):portrait(id)}" draggable="false" alt="${characters[id].name}">
  <figcaption><b>${shortName(id)}</b><span>${characters[id].role}</span></figcaption></figure>`;
const action=(id:string,caption:string,gold=false,disabled=false)=>
  `<button data-action="${id}" class="lm-btn${gold?' lm-gold':''}" ${disabled?'disabled':''}>${caption}</button>`;

const modelCard=(id:CharacterId)=>`<figure class="lm-card lm-model" data-actor="${id}" style="--hue:${characters[id].color}">
      <div class="lm-orbit" aria-hidden="true"></div>
      ${face(id)}
      <button type="button" data-action="loupe" class="lm-loupe" aria-label="查看近景" aria-pressed="false">${mark('loupe')}</button>
      <figcaption><b>${shortName(id)}</b><span>拖动旋转 · 点按试动作</span></figcaption>
    </figure>`;
const displayMode=(live:boolean)=>`<button type="button" data-action="flip">${live?mark('story')+'看插画':mark('model')+'看模型'}</button>`;

function draw(s:Progress){
  const left=pool.filter(id=>!s.party.unlocked.includes(id)).length,count=tickets(s);
  const odds=left>1?`剩余 ${left} 位机会均等，每位${left===3?'约':''} ${(100/left).toFixed(left===3?2:0)}%。`:'最后一位家人一定会来。';
  const cards=pool.map((id,i)=>{
    const joined=s.party.unlocked.includes(id);
    return `<button data-member="${id}" aria-label="查看${shortName(id)}" style="--n:${i}" data-joined="${joined}">
      ${card(id)}${joined?`<span>${mark('check')}已相聚</span>`:''}</button>`;
  }).join('');
  return `<div class="lm-wide">
    <div class="lm-fan" aria-label="邀约伙伴">${cards}</div>
    <article class="lm-copy">
      <small>星灯邀约　·　已相聚 ${pool.length-left} / ${pool.length}</small>
      <h2>${left?'点灯，等你来':'四盏灯都亮了'}</h2>
      <p>${left?`每次用 <b>3 枚奶花灯签</b>，必定迎来一位新家人。${odds}`:'四位伙伴都已应邀赴会。点选左边的画像，看看他们的本领吧。'}</p>
      <p class="lm-note">灯签全靠游玩获得，不收费。初始赠 3 枚，每完成一幕故事、打开一个木匣或唤醒一块回响石，各得 1 枚。夜航可重复赢取。</p>
      <footer>${!left?action('team','查看家人',true):count>=3?action('draw',mark('draw')+' 点灯抽卡 · 3 签',true):
        `<span>还差 ${3-count} 枚</span>${action('patrol','追踪巡灯草甸',true)}`}</footer>
    </article>
  </div>`;
}

function team(s:Progress,id:CharacterId,swap:boolean,illustrated:boolean){
  const {order,unlocked,active,members}=s.party,slot=order.indexOf(id),c=characters[id],m=members[id];
  const slots=Array.from({length:4},(_,i)=>{
    const who=order[i];
    return `<button ${who?swap?'data-replace="'+who+'"':'data-slot="'+who+'"':'disabled'} ${who===active?'class="lm-lead"':''}>
      <small>${i+1}</small>${who?face(who)+'<b>'+shortName(who)+'</b>':'空位'}</button>`;
  }).join('');
  const roster=partyOrder.map(who=>{
    const n=order.indexOf(who);
    return `<button data-member="${who}" aria-pressed="${who===id}" aria-label="${characters[who].name}" style="--hue:${characters[who].color}">
      ${face(who)}<b>${shortName(who)}</b>${n>=0?'<i>'+String(n+1)+'</i>':unlocked.includes(who)?'':mark('lock')}</button>`;
  }).join('');
  let controls:string;
  if(!unlocked.includes(id)){
    const chapter=chapters.find(q=>q.id===id);
    controls=isStar(id)?action('rain',id==='sunny'?'追踪《借一场晴》':'前往星雨邀约',true):chapter?action('story','追踪《'+chapter.title+'》',true):isLantern(id)?action('pool','前往星灯邀约',true):
      id!=='frog'?'<span>完成《'+recruitQuests[id].title+'》后加入</span>':'';
  }else if(slot<0){
    controls=order.length<4?action('add','加入队伍',true):swap?action('cancel','取消替换'):action('swap','替换队员',true);
  }else{
    controls=action('prev','前移',false,!slot)+action('later','后移',false,slot===order.length-1)+
      action('remove','候补',false,!order.some(who=>who!==id&&members[who].hp>0))+
      action('active',id===active?'出场中':m.hp?'出场':'已倒下',true,id===active||!m.hp);
  }
  return `<div class="lm-team">
    <div class="lm-index">
      <small>家人图鉴　${unlocked.length} / ${partyOrder.length}</small>
      <div class="lm-roster" role="group" aria-label="选择家人">${roster}</div>
    </div>
    ${isLantern(id)&&illustrated?card(id):modelCard(id)}
    <article class="lm-copy">
      <small class="${isLantern(id)?'lm-mode':''}">${c.role}　·　接棒 ${lanternAnswers[id]}${isLantern(id)?displayMode(!illustrated):''}</small>
      <h2>${c.name}</h2>
      ${unlocked.includes(id)?`<p class="lm-vital">生命 ${Math.ceil(m.hp)}/${c.hp}　能量 ${Math.floor(m.energy)}/${c.cost}　战技 ${skillLevel(m)}/3</p>`:''}
      <dl>
        <dt>普攻</dt><dd>${c.attack}</dd><dt>战技<span class="lm-key"> E</span></dt><dd>${c.skill}<small>${c.cooldown} 秒</small></dd>
        <dt>爆发<span class="lm-key"> Q</span></dt><dd>${c.burst}<small>${c.cost} 能量</small></dd>
      </dl>
      <p class="lm-note">${c.description}</p>
      <footer>${controls}</footer>
    </article>
    <div class="lm-slots" data-swap="${swap}">${swap?'<strong>点选要换下的队员</strong>':'<button class="lm-walk" data-action="walking">同行小记</button>'}${slots}</div>
  </div>`;
}

function inbox(s:Progress,selected:LanternId,live:boolean){
  const [title,a,b]=letters[selected];
  const rows=s.lantern.letters.map(id=>`<button data-letter="${id}" aria-pressed="${id===selected}">${face(id)}<span><small>${shortName(id)}</small><b>${letters[id][0]}</b></span>${mark('star')}</button>`).join('');
  return `<div class="lm-story"><nav class="lm-chapters lm-inbox" aria-label="家信">${rows}</nav>
    ${live?modelCard(selected):card(selected)}<article class="lm-copy"><small class="lm-mode">寄给奶蛙　·　${shortName(selected)}的家信${displayMode(live)}</small>
    <h2>${title}</h2><p>${a}</p><p>${b}</p>
    <footer>${action('returnRun','查看记录')}</footer></article></div>`;
}

function porcelain(s:Progress){
  const n=s.lantern.letters.length;
  if(!n)return '<div class="lm-emblem">'+lanternArt+'</div>';
  const stars=lanternOrder.map((id,i)=>`<i style="--hue:${characters[id].color};--angle:${45*i}deg" class="${s.lantern.letters.includes(id)?'lm-lit':''}"></i>`).join('');
  return `<div class="lm-emblem lm-keepsake" aria-label="归家瓷灯，亮起 ${n} 颗星">
      ${lanternArt}${stars}</div>`;
}

function records(s:Progress){
  const {letters,best,stormBest,runs,earned}=s.lantern;
  const routes=chapters.map(({id,title,goal},i)=>{
    const done=s.party.unlocked.includes(id),canMeet=ready(s,id);
    return `<button data-route="lamp${i}" title="${done?'重访':canMeet?'追踪':goal}">
      ${mark(done?'check':canMeet?'star':'lock')}${shortName(id)} · ${title}</button>`;
  }).join('');
  return `<div class="lm-wide lm-log">
    <section class="lm-lamp">${porcelain(s)}
      <footer class="lm-log-acts">${action('letters','奶家来信　'+letters.length+' / 8',false,!letters.length)}
      ${action('patrol','追踪巡灯草甸',true)}</footer></section>
    <article class="lm-copy">
      <small>一家人的夜路　·　灯下足迹</small>
      <h2>${letters.length?'归家瓷灯':'等一封家信'}</h2>
      <p class="lm-note">${letters.length===8?'八颗星都亮了。瓷灯底下刻着一句话，「留着门，锅里还有你的一碗。」':'巡灯时出手命中的新伙伴会在三轮通关后寄来家信。每封新信都会点亮瓷灯上的一颗星。'}</p>
      <p class="lm-record">巡灯 ${runs} 次　·　获签 ${earned} 枚<br>归家最高 ${best} 分　·　逆风最高 ${stormBest} 分</p>
      <small>点选故事，在山谷中追踪家人</small>
      <nav class="lm-routes" aria-label="追踪灯下故事">${routes}</nav>
    </article>
  </div>`;
}

function reveal(id:LanternId,source:Page,live:boolean){
  return `<div class="lm-wide lm-reveal" data-result="${id}">
    ${live?modelCard(id):card(id)}
    <article class="lm-copy">
      <small class="lm-mode">新家人加入${displayMode(live)}</small>
      <h2>${characters[id].name}</h2>
      <p>${greetings[id]}</p>
      <p class="lm-note">${characters[id].description}</p>
      <footer>${action('return','返回'+pages[source])}${action('equip','前往编队',true)}</footer>
    </article>
  </div>`;
}

export class LanternMenu {
  private desk:LanternDesk;
  private studio=new LanternStudio();
  private root=document.createElement('section');
  private page:Page='draw';
  private letter?:LanternId;
  private live=false;
  private illustrated=false;
  private revealLive=true;
  private welcome=false;
  private member:CharacterId='frog';
  private swap=false;
  private result?:LanternId;
  private busy=false;
  private generation=0;
  private priorFocus:HTMLElement|null=null;
  private notice?:number;
  private opening?:number;
  private reading:ValleyReading;

  constructor(desk:LanternDesk,voices:StarVoices){
    this.desk=desk;
    this.reading=new ValleyReading(voices);
    this.studio.mouth=(id,c)=>voices.mouth(id,c);
    const root=this.root;
    root.id='lanternMenu';root.hidden=true;root.tabIndex=-1;
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','家人邀约');
    root.innerHTML=`${valleyNight()}
      <div class="lm-shell">
        <header>
          <div class="lm-brand">${mark('draw')}<div><h1>邀约</h1><small>奶家来客</small></div></div>
          <nav aria-label="家人邀约与记录"><button data-page="rain">${mark('rain')}星雨邀约</button>${order.map(p=>`<button data-page="${p}">${mark(p)}${pages[p]}</button>`).join('')}</nav>
          <div class="lm-total" title="奶花灯签">${mark('ticket')}<span>灯签</span><b></b></div>
          <button class="lm-close" data-action="close" aria-label="关闭邀约">${mark('close')}</button>
        </header>
        <main></main>
      </div>
      <div class="lm-notice" role="status"></div>`;
    document.getElementById('stage')!.append(root);
    new ResizeObserver(()=>{if(!root.hidden)this.keepSelectionVisible();}).observe(root);
    root.onclick=e=>{
      const b=(e.target as Element).closest('button');
      if(b&&!b.disabled&&(!this.busy||b.dataset.action==='close')&&!root.hidden)void this.activate(b);
    };
    root.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const buttons=[...root.querySelectorAll<HTMLButtonElement>('button:enabled')];
      const target=e.target as HTMLButtonElement;
      if((e.key==='Enter'||e.code==='Space')&&(target===root||e.repeat)){
        e.preventDefault();
        if(!e.repeat){
          const primary=root.querySelector<HTMLButtonElement>('main footer .lm-gold:enabled');
          primary?.focus();primary?.click();
        }
      }else if(e.key==='Tab'){
        const first=buttons[0],last=buttons.at(-1);
        if(target===root||(e.shiftKey?first:last)===target){
          e.preventDefault();(e.shiftKey?last:first)?.focus();
        }
      }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='ArrowUp'||e.key==='ArrowDown'){
        const group=target.closest('nav,.lm-roster,.lm-slots,.lm-fan,footer');
        if(!group)return;
        const peers=[...group.querySelectorAll<HTMLButtonElement>('button:enabled')];
        const step=group.classList.contains('lm-roster')&&['ArrowUp','ArrowDown'].includes(e.key)?4:1;
        const n=peers.indexOf(target)+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-step:step);
        e.preventDefault();peers[(n+peers.length)%peers.length]?.focus();
      }
    };
  }
  open(preview?:CharacterId){
    if(!preview)return this.openDraw();
    const locked=!this.desk.save().party.unlocked.includes(preview);
    if(locked&&isLantern(preview)&&pool.includes(preview))return this.openDraw();
    this.openTeam(preview);
  }
  openDraw(){this.present('draw');}
  openRecords(){this.present('run');}
  openTeam(id?:CharacterId){this.present('team',id);}
  private present(page:Page,id?:CharacterId){
    // Interface.panel opens the default tab before a field interaction
    // selects records or a particular recruit. Keep the original focus owner.
    if(this.busy||this.opening!==undefined)return;
    if(this.root.hidden)this.priorFocus=document.activeElement as HTMLElement|null;
    this.letter=undefined;this.live=false;this.illustrated=false;this.welcome=false;this.closePending=false;
    const {party}=this.desk.save();
    this.member=id??party.active;
    this.page=page;this.result=undefined;
    this.swap=!!id&&party.unlocked.includes(id)&&!party.order.includes(id)&&party.order.length===4;
    this.root.hidden=false;this.refresh();
    this.root.focus({preventScroll:true});
  }
  hide(){
    if(this.root.hidden)return;
    this.reading.show();
    this.studio.dispose();this.generation++;this.root.hidden=true;this.busy=false;
    window.clearTimeout(this.opening);this.opening=undefined;window.clearTimeout(this.notice);
    this.root.querySelector('main')!.replaceChildren();
    this.root.querySelector('.lm-notice')!.textContent='';
    this.root.removeAttribute('aria-busy');
    this.priorFocus?.focus({preventScroll:true});
  }
  private keepSelectionVisible(){
    const list=this.root.querySelector<HTMLElement>('.lm-chapters,.lm-index');
    const pick=list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if(!list||!pick)return;
    // Only scroll this column. A full scrollIntoView can shift the touch viewport.
    const area=list.getBoundingClientRect(),row=pick.getBoundingClientRect();
    if(row.bottom>area.bottom)list.scrollTop+=Math.ceil(row.bottom-area.bottom);
    else if(row.top<area.top)list.scrollTop-=Math.ceil(area.top-row.top);
  }
  refresh(){
    if(this.root.hidden||this.busy||this.opening!==undefined)return;
    const s=this.desk.save(),main=this.root.querySelector('main')!;
    const column=main.querySelector<HTMLElement>('.lm-chapters,.lm-index');
    const scroll=column?.scrollTop??0;
    const previous=main.contains(document.activeElement)?(document.activeElement as HTMLElement).dataset:null;
    for(const tab of this.root.querySelectorAll<HTMLButtonElement>('[data-page]'))
      tab.setAttribute('aria-pressed',String(tab.dataset.page===this.page));
    this.root.querySelector('.lm-total b')!.textContent=String(tickets(s));
    const letter=this.letter;
    const label=this.result&&s.party.unlocked.includes(this.result)?shortName(this.result)+'｜'+greetings[this.result]:
      this.page==='run'&&letter&&s.lantern.letters.includes(letter)?shortName(letter)+'｜'+letters[letter].slice(1).join(''):'';
    const priorModel=main.querySelector<HTMLElement>('.lm-model');
    main.innerHTML=this.result?reveal(this.result,this.page,this.revealLive):
      this.page==='team'?team(s,this.member,this.swap,this.illustrated):
      this.page==='run'?(this.letter?inbox(s,this.letter,this.live):records(s)):draw(s);
    const next=main.querySelector<HTMLElement>('.lm-chapters,.lm-index');
    if(next&&column?.className===next.className)next.scrollTop=scroll;
    this.keepSelectionVisible();
    const model=main.querySelector<HTMLElement>('.lm-model');
    const keepsake=main.querySelector<HTMLElement>('.lm-keepsake');
    if(model){
      // Keep the current pose, zoom and any in-flight GLB load when changing the lineup.
      if(priorModel?.dataset.actor===model.dataset.actor&&priorModel&&!priorModel.dataset.failed){
        model.replaceWith(priorModel);
        if(this.welcome)this.studio.greet();
      }else void this.studio.show(model,model.dataset.actor as CharacterId,this.welcome);
    }
    else if(keepsake)void this.studio.show(keepsake,'porcelain');
    else this.studio.hide();
    this.reading.show(label);
    this.welcome=false;
    if(previous){
      const [key,value]=Object.entries(previous)[0]??[];
      const old=key&&[...main.querySelectorAll<HTMLButtonElement>('button:enabled')].find(b=>(b as HTMLElement).dataset[key]===value);
      const focus=old||main.querySelector<HTMLButtonElement>('footer .lm-gold:enabled, [data-replace]')||
        main.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      (focus||this.root).focus({preventScroll:true});
    }
  }
  private message(text:string){
    const note=this.root.querySelector('.lm-notice')!;
    note.textContent=text;window.clearTimeout(this.notice);
    this.notice=window.setTimeout(()=>note.textContent='',2800);
  }
  private switchPage(page:Page){
    this.welcome=false;this.letter=undefined;this.page=page;this.swap=false;this.result=undefined;
    window.clearTimeout(this.opening);this.opening=undefined;
    this.root.querySelector('.lm-notice')!.textContent='';
    this.refresh();
  }
  private closePending=false;
  closeAfterSave(){this.closePending=true;}
  private async save(change:()=>Promise<boolean|LanternId|null>){
    // A late save must not reopen a closed menu or replace a newer journey's screen.
    const generation=this.generation;
    this.busy=true;this.root.setAttribute('aria-busy','true');
    const ok=await change().catch(()=>false);
    if(this.generation!==generation)return;
    this.busy=false;this.root.removeAttribute('aria-busy');
    const close=this.closePending;this.closePending=false;
    if(close&&ok){this.desk.close();return;}
    if(!ok){this.refresh();this.message('未能保存，请重试。');return;}
    this.swap=false;
    if(typeof ok==='string'){
      this.result=ok;
      this.revealLive=true;this.welcome=true;
      if(this.page==='draw'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const main=this.root.querySelector('main')!;
        main.innerHTML=`<div class="lm-ritual"><div class="lm-emblem">${lanternArt}</div>${action('skip','跳过动画')}</div>`;
        main.querySelector('button')!.focus({preventScroll:true});
        this.opening=window.setTimeout(()=>this.finishRitual(),1450);
        return;
      }
    }else this.message('编队已保存');
    this.refresh();
  }
  private finishRitual(){
    window.clearTimeout(this.opening);this.opening=undefined;this.refresh();
  }
  private async activate(button:HTMLButtonElement){
    const {action,page,route,member,replace,slot:seat}=button.dataset;
    if(route){this.desk.track?.(route);return;}
    if(page==='rain'){this.desk.rain?.();return;}
    if(button.dataset.letter){this.letter=button.dataset.letter as LanternId;this.refresh();return;}
    if(action==='close'){this.desk.close();return;}
    if(action==='rain'){this.desk.rain?.(this.member);return;}
    if(action==='walking'){this.desk.walking?.(this.member);return;}
    if(page){this.switchPage(page as Page);return;}
    if(member||seat){this.member=(member||seat) as CharacterId;this.switchPage('team');return;}
    const s=this.desk.save();
    const {order,active,members}=s.party,id=this.member,slot=order.indexOf(id);
    const edit=(next:CharacterId[],lead=active)=>{
      const living=next.find(who=>members[who].hp>0);
      if(!living){this.message('队伍中至少要有一位能出场的家人。');return;}
      return this.save(()=>this.desk.equip(next,next.includes(lead)?lead:living));
    };
    if(replace){
      const next=order.map(who=>who===replace?id:who);
      return edit(next,active===replace&&members[id].hp>0?id:active);
    }
    switch(action){
      case 'flip':
        if(this.result)this.revealLive=!this.revealLive;
        else if(this.page==='team')this.illustrated=!this.illustrated;
        else this.live=!this.live;
        break;
      case 'loupe':this.studio.toggleZoom();return;
      case 'skip':this.finishRitual();return;
      case 'return':this.switchPage(this.page);return;
      case 'draw':return this.save(()=>this.desk.draw());
      case 'letters':this.letter=s.lantern.letters[0];break;
      case 'returnRun':this.letter=undefined;break;
      case 'patrol':this.desk.track?.('lamp4');return;
      case 'pool':this.switchPage('draw');return;
      case 'story':this.desk.track?.('lamp'+chapters.findIndex(c=>c.id===id));return;
      case 'equip':this.member=this.result??this.member;this.switchPage('team');return;
      case 'team':this.switchPage('team');return;
      case 'active':return edit([...order],id);
      case 'add':return edit([...order,id]);
      case 'swap':this.swap=true;break;
      case 'cancel':this.swap=false;break;
      case 'remove':return edit(order.filter(who=>who!==id));
      case 'prev':case 'later':{
        const next=[...order],dest=slot+(action==='prev'?-1:1);
        [next[slot],next[dest]]=[next[dest],next[slot]];return edit(next);
      }
    }
    this.refresh();
  }
}
