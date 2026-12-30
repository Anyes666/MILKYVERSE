import {avatar,button,mini,name,glyph,pad,badges,escape} from './ink.ts';
import {available,type Voyage} from './book.ts';
import {stations} from './levels.ts';
import {background,nextVisit} from './tickets.ts';
import type {PartyState} from '../party.ts';
import {meetingSites} from './meetingSites.ts';
import {meetings,openMeeting,stepsIn,withinBeat,rating,type MeetingGame} from './meeting.ts';

const location=(n:number)=>meetingSites[Math.max(0,n-1)].name;
const number=(n:number)=>n?pad(n):'练习';
const couple=(n:number)=>meetings[n].pair.map(name).join('　×　');
const faces=(n:number)=>meetings[n].pair.map(id=>`<span>${avatar(id)}<b>${name(id)}</b></span>`).join('');
const art=(v:Voyage,n:number)=>background(n||(available(v,5)?2:1));

export function pairBook(v:Voyage,n:number){
  const m=meetings[n],unlocked=openMeeting(v,n),station=stations[n*4-1];
  const pick=v.pages[n*4]?.reply,token=pick?station.forks[pick-1].token:'';
  const count=stepsIn(n),best=v.meetings?.[n],found=Object.keys(v.meetings??{}).length;
  const list=meetings.map((entry,i)=>{
    if(!openMeeting(v,i))return `<button class="vd-pair-locked" data-vdo="meetup:${i}" aria-pressed="${i===n}" aria-label="第 ${i} 章赴约，未开放">
      <small>${number(i)}</small><div class="vd-pair-shadow" aria-hidden="true">${glyph('group')}</div>
      <span>尚未开放</span>${glyph('lock')}</button>`;
    const match=v.meetings?.[i],done=match!==undefined;
    return `<button data-vdo="meetup:${i}" aria-pressed="${i===n}">
      <small>${number(i)}</small><div>${avatar(entry.pair[0])}${avatar(entry.pair[1])}</div>
      <span>${entry.title}<small>${location(i)}</small></span>
      ${done?badges(rating(i,match)):glyph('next')}</button>`;
  }).join('');
  const details=unlocked?`<section><div class="vd-pair-album" tabindex="0">
      <small>${n?'后日谈　'+number(n):'初次练习'}　·　${location(n)}</small>
      <h2>${m.title}</h2>
      <div class="vd-faces">${faces(n)}</div>
      <em>${n?'带上「'+token+'」':'随时来练习'}</em>
      <p>${escape(m.scene)}</p>
      <div class="vd-pair-steps"><span>${glyph('footsteps')}先走金色的一程，记下你的路线。</span><span>${glyph('heart')}再沿青色脚印走，和刚才的自己合拍。</span></div>
      </div><footer>${best!==undefined?`<span>${badges(rating(n,best))}最好 ${best} / ${count}</span>`:
        `<span>${count} 对脚印<small>${n?'走完一星，合拍可加星':'不写入成绩'}</small></span>`}
        ${button('pair-begin',best===undefined?'一起出发':'再走一次','footsteps','vd-gold')}</footer>
    </section>`:`<section class="vd-pair-preview"><div class="vd-pair-album" tabindex="0">
      <small>第 ${n} 章后日谈</small>
      <div class="vd-sealed-mark" aria-hidden="true">${glyph('group')}</div>
      <h2>约定尚未开放</h2>
      <p>收到第 ${pad(n*4)} 站的回信后开放</p>
      </div><footer>${button('chapter:'+n,'查看第 '+n+' 章','voyage','vd-soft')}
        ${button('meetup:0','先去练习','footsteps','vd-gold')}</footer>
    </section>`;
  return `<article class="vd-map vd-pairs${unlocked?'':' vd-sealed'}" ${unlocked?art(v,n):''}>
    ${unlocked?'<div class="vd-paint"></div><div class="vd-dusk"></div>':''}
    <aside><header><h1>两个人的脚印</h1><span>${found} / 12</span></header>
      <div class="vd-pair-list" aria-label="选择一份约定">${list}</div>
    </aside>
    ${details}</article>`;
}
export function fieldPage(n:number,touch:boolean){
  const count=stepsIn(n),m=meetings[n];
  return `<div class="vd-course vd-meeting-field" data-touch="${touch}" data-phase="draw">
    <canvas class="vd-overlay" aria-hidden="true"></canvas>
    <section class="vd-m-hud">
      ${mini('pair-pause','pause','暂停或查看操作')}
      <div><b data-m-title></b><span data-m-hint></span></div>
      <aside><b data-m-score></b><span data-m-stops>${'<i></i>'.repeat(count)}</span></aside>
    </section>
    <div class="vd-m-flash" data-m-flash aria-live="polite"></div>
    <div class="vd-stick" data-key="stick"><i></i></div>
    <div class="vd-keys">
      <button type="button" data-key="act" class="vd-key vd-act">${glyph('wind')}<b>冲刺</b><kbd>J</kbd></button>
      <button type="button" data-key="skill" class="vd-key vd-skill" hidden>${glyph('heart')}<b>等我</b><kbd>E</kbd></button>
    </div>
    <div class="vd-load"><div>${glyph('footsteps')}<small>${location(n)}</small><h2>${m.title}</h2>
      <span>${couple(n)}<br>一起跑过 ${count} 对脚印</span><i></i></div></div>
  </div>`;
}
export function fieldPause(a:MeetingGame,touch:boolean){
  return `<h2>${meetings[a.chapter].title}</h2>
    <p>${touch?'推摇杆':'按方向键或 WASD'}，也可以点当前数字。第一程把金色脚印跑亮，第二程换到右边，刚才留下的脚步会再次出现。</p>
    <p>两人到达时间相差不超过 ${(withinBeat(a.chapter)/60).toFixed(2)} 秒就能合拍。每一段可以冲刺${touch?'':'（J）'}一次，第二程还能让同伴停一停${touch?'':'（E）'}。走散了也没关系，先到的人会等你。</p>
    <footer>${button('pair-home','先回去','back','vd-soft')}${button('pair-retry','重来','loop','vd-soft')}${button('pair-resume','继续','play','vd-gold')}</footer>`;
}
export function fieldReceipt(a:MeetingGame,v:Voyage,issue:boolean,party?:PartyState){
  const n=a.chapter,m=meetings[n];
  const mark=a.results.map(x=>`<span class="${Math.abs(x)<=withinBeat(n)?'together':''}">${glyph('footsteps')}${x===0?'同时':(x>0?'晚':'早')+(Math.abs(x)/60).toFixed(2)+' 秒'}</span>`).join('');
  const info=issue?'暂时没能保存这次成绩。离开后不改动原来的星数。':!n?'这趟练习不记成绩。':`最好合拍 ${v.meetings?.[n]??a.earned} / ${a.count}　·　已记在赴约页`;
  return `<article class="vd-board vd-result vd-duo-receipt" ${art(v,n)}><div class="vd-paint"></div><div class="vd-dusk"></div>
    <div class="vd-receipt">
      <div class="vd-dates">${location(n)}　·　${couple(n)}</div>
      <h1>${m.title}</h1>${badges(rating(n,a.earned))}
      <b>合拍 ${a.earned} / ${a.count}</b><div class="vd-pair-result">${mark}</div>
      <p>${info}</p>
      <footer>${button('pair-home','赴约页','book','vd-soft')}
      ${issue?button('pair-save','重试保存','loop','vd-gold'):
      button('pair-retry','再走一回','loop','vd-soft')+nextVisit(party,m.pair,'vd-gold')}</footer>
    </div></article>`;
}
