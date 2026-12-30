import {characters,founders,isStar,isLantern,lanternOrder,starOrder,type CharacterId} from '../characters.ts';
import type {Progress} from '../save.ts';
import {balance,companionHint,cost,spent,takenAlong,type Voyage} from './book.ts';
import {reunions,reunionFor} from './reunion.ts';
import {letters} from './levels.ts';
import {glyph,mini,avatar,button,name,pad,type Mark} from './ink.ts';
import pane from '../../art/starfall/pane-script.json' with {type:'json'};
import {bios} from './bios.ts';
import {arrange} from './records.ts';
import {chapters as lamps} from '../lantern.ts';
import {greeting} from '../valleyChatter.ts';
import {canStroll} from './stroll.ts';
import {specialty,travelTip} from './tactics.ts';
import {rainCast} from '../starTales.ts';
import {localAsset} from '../assets.ts';
import {recordList,recordBar} from './voiceShelf.ts';

export const roster=[...starOrder,...founders,...lanternOrder];
export const actionNames={
  Greet:'招呼',Idle:'待机',Run:'跑步',Glide:'滑翔',Groove:'舞步',Offer:'递物',
  JabL:'轻击',Bash:'重击',Evade:'闪避',Slam:'战技',Burst:'爆发',win:'胜利'
};
export const bar=['档案','培养','故事','技能','留声'] as const;
export const backdrop=(n:number)=>localAsset('voyage-'+pad(n)+'.webp');
const floor:Record<string,number>={ember:4,brook:2,gale:7,moss:3,volt:8,frost:10,dune:5,luna:6,aban:1,egg:9,mouse:7,frog:1};
export function portraitBack(id:CharacterId){return isStar(id)?localAsset('rain-back-'+id+'.webp'):backdrop(floor[id]);}
export function colour(id:CharacterId){return isStar(id)?rainCast[id].colour:characters[id].color;}
const pct=(n:number)=>Number(n.toFixed(1))+'%';
const fact=(text:string,value:string)=>`<div class="vd-fact"><span>${text}</span><b>${value}</b></div>`;
function profile(id:CharacterId,v:Voyage){
  const p=bios[id];
  const first=p.about.match(/^[A-Za-z ]+(?=[^A-Za-z ])/u)?.[0]||'';
  return `<div class="vd-profile"><p>${p.about.slice(first.length)}</p>
    <div class="vd-tags">${p.facts.map(x=>'<span>'+x+'</span>').join('')}</div>
    <section><b>${glyph('glance')}留心看</b><p>${p.habit}</p></section>
    <section><b>${glyph('heart')}喜欢</b><p>${p.favourite}</p></section>
    ${first?'<em>'+first+'</em>':''}
    <div class="vd-small">已并肩走过 ${takenAlong(v,id)} 段路</div></div>`;
}
function rankBar(id:CharacterId,v:Voyage){
  const now=v.training[id].rank,next=Math.min(now+1,20),purse=balance(v);
  let to=now;
  while(to<20&&spent(to+1)-spent(now)<=purse)to++;
  return `<footer class="vd-scale" aria-label="调整等阶">${button('refund','重置',undefined,'vd-soft',!now)}
      ${button('rank:'+next,now===20?'满阶':'升一阶 · '+cost(now)+'点','plus','vd-gold',now===20||to===now)}
      ${button('fill:'+to,to>next?'升到'+to+'阶 · '+(spent(to)-spent(now))+'点':'连升',undefined,'vd-soft',to<=next)}</footer>`;
}
export function training(id:CharacterId,v:Voyage){
  const f=v.training[id],c=characters[id],now=f.rank,next=Math.min(now+1,20),purse=balance(v);
  const damage=(l:number)=>pct(1.5*l);
  const heading=now===20?'已满阶':!purse?'首次完成一段可得 2 点':'首次完成一站另得 6 点';
  const path=(style:'ember'|'haven',sign:Mark,title:string,copy:string)=>
    `<button type="button" class="vd-skill-type" data-vdo="style:${style}" aria-pressed="${style===f.style}">
    ${glyph(sign)}<span><b>${title}</b><small>${copy}</small></span>${style===f.style?glyph('yes'):''}</button>`;
  return `<div class="vd-raise">
    <p><span>等阶 <b>${now}</b> / 20</span><strong>成长点 ${glyph('crest')} ${purse}</strong></p>
    <div class="vd-pips">${Array.from({length:20},(_,i)=>'<i class="'+(i<now?'on':'')+'"></i>').join('')}</div>
    ${fact('伤害加成','+'+damage(now)+(next>now?' → +'+damage(next):''))}
    ${fact('专长 · '+(f.style==='haven'?'护灯':'燃灯'),f.style==='haven'?'全队耐久 +'+Math.ceil(now*.55)+'  ·  接应 +'+(now*.035).toFixed(2)+' 米':'攻击 +'+pct(now*1.2)+'  ·  拾音 +'+(5+now)+' 分')}
    <div class="vd-stats">${fact('生命',String(c.hp))}${fact('攻击',String(+((1+.015*now)*c.attackPower).toFixed(1)))}${fact('防御',String(c.defense))}</div>
    <small class="vd-earning">${heading}</small><h4>旅途专长　<small>可以随时切换</small></h4>
    ${path('haven','watch','护灯','守夜全队耐久 +'+Math.ceil(now*.55)+' · 渡灯接应 +'+(now*.035).toFixed(2)+' 米')}
    ${path('ember','act','燃灯','守夜攻击 +'+pct(now*1.2)+' · 拾音每次 +'+(5+now)+' 分')}
  </div>`;
}
// Everyone can introduce themselves on day one. Reserve the ribbon for a
// companion the player already met or took along, never 21 identical badges.
export function waiting(v:Voyage,id:CharacterId){
  const {bond}=v.training[id];
  if(bond===3||!bond&&!takenAlong(v,id)||companionHint(v,id,bond))return;
  return bond===2?'keepsake':'mail';
}
function ribbon(save:Progress,id:CharacterId,current:boolean){
  const {voyage:v,party}=save,order=party.order.indexOf(id),mark=waiting(v,id);
  const note=mark==='keepsake'?'同行有礼物':mark==='mail'?'有新的同行故事':'';
  const label=name(id)+(order>=0?'，同行第'+(order+1)+'席':'')+(note?'，'+note:'');
  const stamp=mark?`<span class="vd-seal ${mark}" title="${note}">${glyph(mark)}</span>`:'';
  return `<button type="button" data-vdo="who:${id}" aria-pressed="${current}" aria-label="${label}" style="--persona:${colour(id)}">
    <span class="vd-medallion">${avatar(id)}${order>=0?'<b>'+String(order+1)+'</b>':''}${stamp}</span><small>${name(id)}</small></button>`;
}
function company(id:CharacterId,v:Voyage){
  const c=letters[id],f=v.training[id],r=reunions[id],memory=reunionFor(v,id);
  const later=f.bond!==3?'收到礼物与第 '+pad(r.station)+' 站回信后开启':'等第 '+pad(r.station)+' 站的回信';
  const scene=`<button type="button" class="vd-date vd-later" data-vdo="reunion:${id}" ${memory?'':'disabled'}>
    <i>${glyph('mail')}</i><span><b>${memory?r.title:'后来的小事'}</b>
    <small>${memory?'还记得吗？你选了「'+memory.choice+'」':later}</small></span>
    ${glyph(memory?'play':'lock')}</button>`;
  return `<div class="vd-company"><button type="button" class="vd-date wp-invite" data-vdo="go:mist-${id}">
    <i>${glyph('act')}</i><span><b>雾窗借一笔</b><small>${pane[id].title} · 前往共绘</small></span>${glyph('next')}</button>
    <h4>${c.title}</h4>${memory?scene:''}
    ${c.stages.map((s,i)=>{
      const why=companionHint(v,id,i),done=f.bond>i;
      return `<button data-vdo="${done?'companion:'+i:'go:bond-'+id}" class="vd-date" ${why?'disabled':''}>
        <i>${pad(i+1)}</i><span><b>${s.title}</b><small>${why||(done?'回顾':i===2?'去收下「'+c.token+'」':i===1?'前往回应':'前往见面')}</small></span>
        ${glyph(why?'lock':done?'loop':'next')}</button>`;
    }).join('')}
    ${memory?'':scene}
    ${f.bond===3?'<p class="vd-present">'+glyph('heart')+'<b>'+c.token+'</b><br>'+c.note+'</p>':'<p class="vd-small">三次见面后，会收到一件专属礼物。</p>'}</div>`;
}
function moves(id:CharacterId){
  const c=characters[id],tip=specialty(id),travel=travelTip(id);
  return `<div class="vd-moves">${fact('战技 · '+c.cooldown+' 秒',c.skill)}
    ${fact('爆发 · '+c.cost+' 能量',c.burst)}<p>${c.description}</p>
    <div class="vd-motions">${Object.entries(actionNames).map(([k,label])=>button('pose:'+k,label,undefined,'vd-soft')).join('')}</div>
    ${fact('旅途 · '+tip.title,tip.text)}
    ${travel?fact(travel.title,travel.text):''}
    ${isStar(id)?'<p class="vd-small">'+rainCast[id].tactic+'</p>':''}</div>`;
}

export function galleryHeader(title:string,key:string,tabs:string,sound:string){
  return `<header class="vd-folio-head">
    <div>${glyph(key==='C'?'carry':'book')}<strong>${title}</strong><kbd>${key}</kbd></div>
    <nav aria-label="${title}分类">${tabs}</nav>
    <aside>${sound}<button type="button" data-vdo="back" aria-label="返回"><kbd>Esc</kbd>${glyph('back')}<span>返回</span></button></aside>
  </header>`;
}

function invite(id:CharacterId){
  if(isStar(id))return id==='sunny'?button('go:rain-sunny','追踪晴铃','next','vd-gold'):button('invite','星雨邀约','token','vd-gold');
  if(isLantern(id)){
    const chapter=lamps.findIndex(row=>row.id===id);
    return chapter>=0?button('go:lamp'+chapter,'追踪相遇','next','vd-gold'):button('go:lamp5','前往灯摊','next','vd-gold');
  }
  return button('go:'+(id==='mouse'?'mouse':id==='egg'?'crag':'grove'),'追踪相遇','next','vd-gold');
}
export function cabin(save:Progress,id:CharacterId,page:number,sound=''){
  const {voyage:v,party}=save,c=characters[id],owned=party.unlocked.includes(id);
  const row=[...party.order,...roster.filter(k=>!party.order.includes(k))];
  const tabs=[0,1,3,2,4].map(i=>`<button data-vdo="category:${i}" aria-pressed="${i===page}">${bar[i]}${i===2&&waiting(v,id)?'<i></i>':''}</button>`).join('');
  const body=[()=>profile(id,v),()=>training(id,v),()=>company(id,v),()=>moves(id),()=>recordList(id)][page]();
  const primary=owned?button('formation','调整队伍','group','vd-gold'):invite(id);
  const secondary=page===2&&canStroll(party,id)?button('go:walk-'+id,'邀请散步','footsteps','vd-soft'):
    page===3&&isStar(id)?button('go:rain-meadow','前往试招','act','vd-soft'):
    button('category:'+(page===3?0:3),page===3?'查看档案':'查看技能',page===3?'book':'act','vd-soft');
  const hello=greeting(id).split('。').filter(line=>line.length>=7);
  const first=hello.find(line=>line.length>=9)??hello[0]??greeting(id);
  return `<div class="vd-cabin" style="--ink-light:${colour(id)};--vd-picture:url(&quot;${portraitBack(id)}&quot;)">
    <div class="vd-paint"></div><div class="vd-halo"><i></i><i></i><i></i></div>
    ${galleryHeader('旅伴','C',tabs,sound)}
    <div class="vd-podium" data-doll></div>
    <div class="vd-scope">${mini('crew-prev','back','上一位')}${mini('zoom','lens','切换全身和近景')}
      <button data-vdo="pose-next" aria-label="预览下一个动作" title="预览下一个动作">${glyph('act')}<span>预览动作</span></button>
      ${mini('art','glance','全屏鉴赏')}${mini('crew-next','next','下一位')}</div>
    <aside class="vd-ribbon">
      <b>同行　${party.order.length} / 4</b>
      <div class="vd-portraits" data-seats="${party.order.length}" aria-label="同行与全部旅伴" tabindex="0">${row.map((k,n)=>(n===party.order.length?'<em>其他旅伴　'+(roster.length-party.order.length)+'</em>':'')+ribbon(save,k,id===k)).join('')}</div>
      ${button('formation','编队','group','vd-soft')}${button('archive','全部档案','book')}
    </aside>
    <article class="vd-catalog">
      <div class="vd-identity"><span>${glyph('crest')} ${bios[id].title}</span><h2>${name(id)}</h2>
        <small><span class="${c.role.endsWith(bios[id].title)?'vd-role-repeat':''}">${c.role}　·　</span>${!owned?'尚未结识':party.active===id?'正在出场':party.order.includes(id)?'同行中':'候补'}</small>
        <button data-vdo="speak" aria-label="重听招呼" title="重听招呼">${glyph('voice')}<span>${first}${/[？！。]$/.test(first)?'':'。'}</span></button></div>
      <div class="vd-bio" tabindex="0">${body}</div>
      ${page===1?rankBar(id,v):`<footer>${page===4?recordBar():secondary+primary}</footer>`}
    </article>
  </div>`;
}
export function archive(save:Progress,current:CharacterId){
  return `<h2>全部档案</h2><p>已结识 ${save.party.unlocked.length} / ${roster.length}</p>
    <div class="vd-archive">${roster.map(id=>`<button data-vdo="who:${id}" aria-pressed="${current===id}">
      ${avatar(id)}<span>${name(id)}</span><small>${save.party.unlocked.includes(id)?'等阶 '+pad(save.voyage.training[id].rank):'尚未结识'}</small></button>`).join('')}</div>`;
}
export function formation(id:CharacterId,save:Progress){
  const {party}=save,at=party.order.indexOf(id),owned=party.unlocked.includes(id);
  const tip=!owned?'结识后可加入队伍。':at===-1?'选一个位置加入队伍。':'选择另一位队员交换位置。';
  return `<h2>调整队伍</h2><p>${name(id)}　·　${tip}</p>
    <div class="vd-arrange">${Array.from({length:4},(_,i)=>{
      const k=party.order[i];
      return `<button data-vdo="place:${i}" ${arrange(party,id,i)?'':'disabled'} aria-pressed="${at===i}">
        <small>${i+1}　${!k?'空位':party.active===k?'出场':party.members[k].hp>0?'同行':'倒下'}</small>
        ${k?avatar(k):glyph('plus')}<strong>${k?name(k):'加入'}</strong></button>`;
    }).join('')}</div>
    <footer>${button('archive','选旅伴','group','vd-soft')}${at>=0&&id!==party.active?button('active','切换出场','person','vd-soft',party.members[id].hp<=0):''}${at>=0?button('place:-1','移入候补','minus','vd-soft',!arrange(party,id,-1)):''}
      ${owned?button('back','完成','yes','vd-gold'):invite(id)}</footer>`;
}
