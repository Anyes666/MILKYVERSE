import {stations,chapters,responses,letters,routes} from './levels.ts';
import {numbers,bestStars,bestMark,type JourneyMark,type Voyage} from './book.ts';
import {routeName,variant} from './ending.ts';
import {lastDiscovery} from './prism/discoveries.ts';
import {relief} from './companions.ts';
import {pressedLink} from './flowers/press.ts';
import type {PartyState} from '../party.ts';
import {streetOf,addresses} from '../street/book.ts';
import {reunionAt,reunionFor} from './reunion.ts';
import {afterStory} from './stroll.ts';
import {button,badges,timeText,mini,avatar,pad,glyph,name,escape} from './ink.ts';
import {backdrop,roster,galleryHeader} from './cabin.ts';
import {type Leg,type Meter} from './base.ts';
import {unfold} from './loom/leaf.ts';
import {turntable} from './wake.ts';
import {fromShore,sayHello,fastBoard} from './shore.ts';
import {underLamp} from './loom/inside.ts';
import {meetings,openMeeting,stepsIn} from './meeting.ts';
import type {CharacterId} from '../characters.ts';

export const background=(chapter:number)=>`style="--vd-picture:url(&quot;${backdrop(chapter)}&quot;)"`;
export const onAir=(on:boolean)=>mini('audio',on?'voice':'mute',on?'关闭游戏声音':'打开声音和配音');
export function nextVisit(party:PartyState|undefined,people:CharacterId[],style:string,compact=false){
  const {action,id}=afterStory(party,...people);
  const walk=action==='stroll';
  const label=compact?walk?'散步':'小事':walk?'约'+name(id)+'散步':name(id)+'的小事';
  return button(walk?'go:walk-'+id:action+':'+id,label,walk?'footsteps':'heart',style);
}
export function gifts(v:Voyage){
  return `<h2>同行赠礼</h2><p>三次见面后，旅伴会送你一份礼物。等对应的回信到了，再去听听后来的小事。</p><div class="vd-collection">${roster.map(id=>{
    const has=v.training[id].bond===3,ready=!!reunionFor(v,id);
    return `<button data-vdo="gift:${id}">${avatar(id)}<div><b>${name(id)}</b><small>${has?letters[id].token:v.training[id].bond+' / 3'}</small></div>${glyph(ready?'play':has?'heart':'next')}</button>`;
  }).join('')}</div>`;
}



export type RecordPage='goal'|'album'|'collection';
export type Destination={id:string;title:string;clue?:string};

function goalPage(v:Voyage,goal?:Destination){
  const counts=numbers(v);
  const station=goal?.id.startsWith('story-')?Number(goal.id.slice(6)):0;
  const here=stations[station-1],p=v.pages[station];
  const index=p?.result.length??0,route=here?.sequence[index];
  const label=v.pendingDoor&&station===48?'门边还有一份留念':p?.pendingReply?'回去收信':index===8?'听听大家的回答':
    here&&p&&route?routeName(station,route)+'　·　'+here.clues[routes.indexOf(route)]:'';
  return `<section class="vd-goal">
    <span>${glyph('crest')} 当前目标</span>
    <h1>${here?here.title:goal?escape(goal.title):'在谷里走走'}</h1>
    ${here?`<h3>第${chapters[here.chapter-1].number}章　·　${here.place}　 ${index} / 8</h3>
      <p>${here.task}</p>${label?'<b>'+label+'</b>':''}`:'<p>'+escape(goal?.clue||'翻开回信，听听旅伴一路上留下的话。')+'</p>'}
    <footer>${goal?button('go:'+goal.id,'追踪目标','next','vd-gold'):button('back','返回山谷','back','vd-gold')}
      ${button('help','旅行指南','book','vd-soft')}</footer>
    <small>${counts.answers} 封回信　·　${bestStars(v)} 颗星　·　${counts.legs} 段同行</small>
  </section>`;
}

function albumPage(v:Voyage,n:number){
  const list=stations.filter(s=>v.pages[s.id]?.reply),p=v.pages[n],s=stations[n-1];
  if(!p?.reply||!s)return `<section class="vd-goal"><span>${glyph('mail')} 回信</span><h1>第一封信还在路上</h1>
    <p>在山谷里走完一站，收下回信，就能在这里重温那天的选择。</p>${button('book:goal','查看目标','next','vd-gold')}</section>`;
  const letter=responses[n-1][p.reply-1],item=s.forks[p.reply-1],r=reunionAt(v,n);
  return `<div class="vd-inbox"><aside><h3>回信　${list.length} / 48</h3>
    <div class="vd-mails">${list.map(a=>`<button data-vdo="memo:${a.id}" aria-pressed="${n===a.id}">
      <i>${pad(a.id)}</i><span>${a.title}<small>${a.place}</small></span>${glyph('mail')}</button>`).join('')}</div></aside>
    <section><article class="vd-envelope" tabindex="0">
      <small>第${chapters[s.chapter-1].number}章　·　${s.title}</small>
      <h2>${item.token}</h2>
      <div class="vd-letter"><p>${escape(letter.text)}</p><em>—— ${escape(letter.who)}</em></div>
      <div class="vd-keepsakes">${pressedLink(v,n)}${unfold()}</div>
      <div class="vd-mementos">${turntable(v,n)}
        ${r?button('reunion:'+r.id,r.who+' · '+r.title,'play','vd-dark'):''}
        ${button('marks','旅途记录','record','vd-dark')}</div>
    </article>
    <footer>${button('read','听信','voice','vd-soft')}${button('replay','回顾故事','loop','vd-gold')}</footer></section>
  </div>`;
}
function collectionPage(v:Voyage){
  const street=streetOf(v),count=numbers(v).answers,final=!!v.pages[48]?.reply;
  return `<section class="vd-souvenirs" tabindex="0">
    <h3>${glyph('keepsake')} 留念</h3><div>
      ${button('miniatures','碗底小车站　'+count,'rail','vd-soft',!count)}
      ${button('gifts','同行赠礼','heart','vd-soft')}
      ${button('credits','到家合照','glance','vd-soft',!final)}
    </div>
    <h3>${glyph('footsteps')} 两个人的脚印</h3>
    <div>${meetings.map((m,i)=>{
      if(!openMeeting(v,i))return '';
      const best=v.meetings?.[i];
      return button('go:meet-'+i,'前往 · '+(i?m.title:'练习')+(best!==undefined?'　'+best+'/'+stepsIn(i):''),'footsteps','vd-soft');
    }).join('')}</div>
    <h3>${glyph('cabin')} 明天街</h3>
    <div>${addresses.map((a,i)=>street[i]?button('go:shop-'+i,'前往 · '+a.title,'next','vd-soft'):'').join('')||
      '<small>收到街坊的回信后，可以在这里追踪他们的小店。</small>'}
      ${street.every(Boolean)?button('go:shop-9','前往街尾星灯车','rail','vd-soft'):''}</div>
    <h3>${glyph('crest')} 清晨</h3><div>
      ${button('go:morning-well','前往井底的门','next','vd-soft',!v.pages[1]?.result.length)}
      ${button('go:morning-key','前往小晚家','next','vd-soft',!final)}
      ${button('go:morning-train','前往头班车','rail','vd-soft',!final)}
    </div></section>`;
}
export function journal(v:Voyage,page:RecordPage,n:number,sound:boolean,goal?:Destination){
  const tabs=[['goal','目标'],['album','回信'],['collection','留念']].map(([id,label])=>
    `<button data-vdo="book:${id}" aria-pressed="${page===id}">${label}</button>`).join('');
  return `<article class="vd-journal" ${background(stations[n-1]?.chapter??1)}>
    <div class="vd-paint"></div><div class="vd-dusk"></div>
    ${galleryHeader('行记','J',tabs,onAir(sound))}
    ${page==='goal'?goalPage(v,goal):page==='album'?albumPage(v,n):collectionPage(v)}
  </article>`;
}
export function marks(v:Voyage,n:number){
  const s=stations[n-1];
  if(!s||!v.pages[n]?.reply)return '';
  return `<h2>${s.title}</h2><p>沿途最佳成绩</p><div class="vd-ledger">${s.sequence.map((route,i)=>{
    const mark=bestMark(v,n,i);
    return mark?`<div>${glyph(variant({station:n,route}))}${routeName(n,route)}<span>${performanceText(mark)}</span></div>`:'';
  }).join('')}</div><footer>${button('go:story-'+n,'前往旧地','next','vd-gold')}</footer>`;
}
export function help(v:Voyage,transient=false){
  const n=numbers(v);
  return `<h2>旅行指南</h2><div data-mix></div><div class="vd-hints">
    <h3>一路追踪</h3><p>从行记追踪当前目标，到达后靠近发光的标记交互。每站有八段路，收下回信后，可以重听沿途留言。</p>
    <h3>旅伴与编队</h3><p>打开旅伴，选中已结识的伙伴，再点编队调整位置。首次走完一段可得 2 成长点，收信另得 6 点。重置等阶会退回成长点。</p>
    <h3>三次见面</h3><p>从旅伴的故事页追踪见面地点。三次见面后，收下礼物和对应的回信，就能听听后来的小事。</p>
    <h3>${n.legs} 段路　·　${n.answers} 封信</h3><p>${transient?'当前为临时旅程，刷新或关闭后会丢失进度。':''}首次走完各段的用时合计 ${timeText(n.frames)}。</p></div>`;
}

// Standalone layout fixture used by the legacy course rendering tests.
// There is no course or receipt route in the in-game gallery.
function stopwatch(frames:number){
  return Math.floor(frames/3600)+':'+(frames%3600/60).toFixed(2).padStart(5,'0');
}
function performanceText(mark:JourneyMark){
  return mark.stars+' 星 · '+mark.score+' 分 · '+stopwatch(mark.frames);
}
export function caught(leg:Leg){
  return underLamp(leg.station);
}
export function receipt(leg:Leg,m:Meter,ticks:number,review:boolean,done:boolean,issue:string,top?:JourneyMark,improved=false,favor?:Leg['favor'],v?:Voyage){
  const next=stations[leg.station-1].sequence[leg.index+1],listen=leg.route==='loom'&&done;
  const quote=caught(leg);
  const regular=done&&!issue&&!review;
  const sail=regular&&fastBoard(leg);
  const visit=regular&&v?fromShore(v,leg,favor):undefined;
  const finding=regular&&variant(leg)==='prism'?lastDiscovery(leg.station):undefined;
  const guest=sail&&v?nextGuest(v,leg):undefined;
  const note=v&&done&&!issue&&leg.route==='trail'?pressedLink(v,leg.station,true):'';
  const record=top?(improved?'原纪录　':'个人最佳　')+performanceText(top):'保留了原来的成绩和选择。';
  return `<article class="vd-board vd-result" ${background(leg.chapter)}><div class="vd-paint"></div><div class="vd-dusk"></div>
    <div class="vd-receipt">
      <div class="vd-dates">${pad(leg.station)}　/　${leg.title}　·　${routeName(leg.station,leg.route)}</div>
      <h1>${issue?'暂时靠岸':done?improved?'新的个人最佳':review?'故地重游':visit?.title?`<small>灯已点亮</small>${escape(visit.title)}`:'灯已点亮':'再试一次'}</h1>
      ${done?badges(m.stars):''}
      <div class="vd-numbers"><span>${m.score} 分</span><span>${review?stopwatch(ticks):timeText(ticks)}</span>${done&&!review&&!issue?'<span>成长点 +2</span>':''}</div>
      ${issue?'':listen?`<div class="vd-lamp-end"><button class="vd-echo" data-vdo="echo">${glyph('voice')}<span>${quote.who}　「${quote.text}」</span></button>${unfold(true)}</div>`:''}
      ${!issue&&done&&m.starTip?'<div class="vd-star-tip"><b>冲三星</b>'+escape(m.starTip)+'</div>':''}
      ${note?'<div class="vd-note-box">'+note+'</div>':''}
      ${visit&&v?sayHello(v,visit):''}
      <p>${issue?escape(issue):done?review?record:!next?(finding?escape(finding)+'。': '八段都走完了。灯下还有人等你。'):favor==='soup'?'热气飘到水面了。下一程，在左边跟住金色汤碗。':favor==='hand'?'小手还攥着你的手指。下一程，找右边的蓝手印。':missionPreview(leg):m.hint}
        ${guest?`<button class="vd-change" data-vdo="invite-next" title="下一程由${name(guest)}临时领队">${avatar(guest)}<b>请${name(guest)}领路</b>${glyph('next')}</button>`:''}</p>
      <footer>${button('back','返回','back','vd-soft')}
      ${leg.station===1&&!leg.index&&done&&!review&&!issue&&v?.pages[1]?.result.length?button('go:morning-well','前往井底的门','cabin','vd-soft'):''}
      ${button('go:story-'+leg.station,'追踪目标','next','vd-gold')}</footer>
    </div></article>`;
}
export function nextGuest(v:Voyage,leg:Leg){
  const guest=relief(leg.station,leg.index+1);
  const team=v.pages[leg.station]?.result[leg.index]?.team??leg.party.map(p=>p.id);
  return guest&&!team.includes(guest)?guest:undefined;
}
function missionPreview(leg:Leg){
  const s=stations[leg.station-1];
  const next=s.sequence[leg.index+1];
  return next?routeName(leg.station,next)+'　·　'+s.clues[routes.indexOf(next)]:'';
}
