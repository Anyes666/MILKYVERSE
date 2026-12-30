import {lessonCard} from './catchLesson.ts';
import {rainPoint} from './field/rainRoute.ts';
import {characters,portrait,nightOrder,rainOrder,starOrder,type CharacterId,type StarId} from './characters.ts';
import type {Progress} from './save.ts';
import {canRead,chapterReward,allEpisodes,houseStories,chance,silkChance,drawLimit,invitees,isGuest,missingGuests,passes,postPasses,remaining,reward,threadBalance,threadCost,threadDrop,type Drop,type Episode,type StarBook} from './starBook.ts';
import type {RainReceipt} from './starJourney.ts';
import {meridian,shooting,spool,symbol,theme,type RainSign} from './starEmblems.ts';
import {tales,rainCast,type RainLine} from './starTales.ts';
import {rainSpeaker} from './starWords.ts';

export const starTabs={wish:'星雨邀约',lamp:'星灯邀约',cast:'伙伴展示'};
export type StarPage='wish'|'cast';
export type WindowName='odds'|'record'|'weave'|'replace'|'guide';
export const stamp=(name:RainSign)=>'<i class="sf-icon">'+symbol(name)+'</i>';
const who=(id:CharacterId)=>characters[id].name;
const face=(id:CharacterId)=>'<img src="'+portrait(id)+'" alt="" draggable="false">';
export type Volume='house'|'letters';
const volumes={house:houseStories,letters:nightOrder};
const labels={house:'檐下六幕',letters:'远客来信'};
const firstRead=allEpisodes.reduce((sum,id)=>sum+reward(id),0);
export const number=(id:Episode)=>['序幕','第一幕','第二幕','第三幕','第四幕','终幕','来信一','来信二','来信三','来信四'][allEpisodes.indexOf(id)];
export function lockReason(b:StarBook){
  if(!b.choices.sunny)return '先读完序幕';
  if(!rainOrder.every(k=>b.choices[k]))return '读完序幕至第四幕';
  return '通关任意一场追雨';
}
export const button=(action:string,text:string,kind='',disabled=false)=>
  '<button type="button" data-do="'+action+'" class="sf-btn '+kind+'"'+(disabled?' disabled':'')+'>'+text+'</button>';
const tiny=(action:string,glyph:RainSign,label:string)=>
  '<button data-do="'+action+'" class="sf-circle" aria-label="'+label+'" title="'+label+'">'+symbol(glyph)+'</button>';

export function heading(s:Progress,page:StarPage,sound:boolean){
  return '<header class="sf-heading"><div class="sf-brand">'+stamp('sunny')+'<span>伙伴邀约</span></div>'+
    '<nav aria-label="伙伴邀约">'+(Object.keys(starTabs) as (keyof typeof starTabs)[]).map(p=>'<button data-tab="'+p+'" aria-pressed="'+(p===page)+'">'+starTabs[p]+'</button>').join('')+'</nav>'+
    '<div class="sf-balance">'+button('guide',stamp('token')+'<b>'+passes(s.stars,s.voyage)+'</b><span>雨笺</span>','sf-count')+button('weave',stamp('thread')+'<b>'+threadBalance(s.stars)+'</b><span>晴丝</span>','sf-count')+'</div>'+
    tiny('audio',sound?'voice':'mute',sound?'关闭声音':'开启声音')+tiny('close','close','关闭邀约')+'</header>';
}

export function selector(s:Progress,id:StarId,page:StarPage|'race'){
  const list=page==='wish'?invitees:starOrder;
  return '<nav class="sf-rail" aria-label="选择伙伴">'+list.map(k=>
    '<button data-who="'+k+'" aria-pressed="'+(id===k)+'" title="'+who(k)+'" aria-label="'+who(k)+'" style="'+theme(k)+'">'+
    '<i>'+face(k)+'</i>'+(page==='race'?s.stars.clears[k]?'<b>'+stamp('stellar')+'</b>':'':s.party.unlocked.includes(k)?'<b>'+stamp('yes')+'</b>':'')+'</button>').join('')+'</nav>';
}

export const showcase=(id:CharacterId,art=true,allowZoom=true,entrance=false)=>
  '<div class="sf-theatre">'+(art?(entrance?'<canvas class="sf-ornament" aria-hidden="true"></canvas>':meridian())+'<div class="sf-lake"><i></i><i></i><i></i></div>':'')+
  '<div class="sf-form" data-pose="'+id+'">'+face(id)+'<span>正在赴约</span></div>'+
  (allowZoom?tiny('zoom','lens','查看近景'):'')+'</div>';
export const identity=(id:StarId)=>{
  const c=characters[id];
  return '<div class="sf-identity"><p>'+stamp(id)+'<span>'+c.role+'</span><i></i></p><h1>'+c.name+'</h1>'+
    '<small>'+rainCast[id].title+'</small></div>';
};
export const movement={Greet:'招呼',Run:'奔跑',Groove:'舞步',Slam:'战技',Burst:'爆发'};
export type Preview=keyof typeof movement;
export function curtain(s:Progress,id:StarId){
  const role=rainCast[id],joined=s.party.unlocked.includes(id);
  const unlocked=s.stars.choices.sunny;
  const chosen=!unlocked&&!joined&&isGuest(id);
  const route=chosen?'去营地见晴铃，她会送你 10 张雨笺。再邀最多 '+remaining(s.stars)+' 次，'+who(id)+'就会来。':role.tactic;
  const main=joined?button('lead',stamp('person')+(s.party.active===id?'继续冒险':'立即出场'),'sf-gold'):
    !unlocked?button('prologue','追踪晴铃','sf-gold'):button('invite','邀请'+who(id)+stamp('next'),'sf-gold');
  const lines=Object.entries(movement).map(([key,label])=>
    '<button data-motion="'+key+'" aria-pressed="false">'+label+'</button>').join('');
  return '<main class="sf-main">'+selector(s,id,'cast')+showcase(id)+
    '<article class="sf-side">'+identity(id)+'<p class="sf-temper">'+role.temper+'</p>'+
    '<button class="sf-quote" data-do="talk" aria-label="重听见面问候">'+stamp('voice')+'<span>'+role.intro+'</span></button>'+
    '<div class="sf-preview" role="group" aria-label="动作预览">'+lines+'</div>'+
    '<p class="sf-detail" aria-live="polite">'+route+'</p>'+
    '<footer class="sf-first-steps">'+button('test',stamp('run')+'标记追雨场')+main+'</footer></article>'+
    '<aside class="sf-hint">拖动转身　·　轻触互动</aside></main>';
}
export function episodeList(s:Progress,volume:Volume='house',showTotals=true){
  const b=s.stars,paid=chapterReward(b);
  const totals=(Object.keys(volumes) as Volume[]).map(v=>{
    const ids=volumes[v];
    return labels[v]+' '+ids.filter(id=>b.choices[id]).length+' / '+ids.length;
  }).join('　');
  const routes=volumes[volume].map(id=>{
    const t=tales[id],choice=b.choices[id],ready=canRead(b,id);
    const caption=choice?t.forks[choice-1].keepsake:ready?'雨笺 +'+reward(id):lockReason(b);
    return '<button data-chapter="'+id+'" data-locked="'+!ready+'" data-track="'+rainPoint(id)+'">'+
      stamp(choice?'yes':ready?'run':'lock')+'<b>'+(id==='dawn'?'终幕 · ':'')+who(t.who)+'</b><small>'+caption+'</small></button>';
  }).join('');
  return '<div class="sf-directions"><small>'+(showTotals?totals+'　·　已得雨笺 '+paid+' / '+firstRead:'远客来信')+'</small>'+routes+'</div>';
}
export function conversation(id:Episode,b:StarBook,line:RainLine,actor:CharacterId,index:number,total:number,choosing:boolean,last:boolean,auto:boolean,sound:boolean){
  const t=tales[id],[speaker,text]=line,role=rainSpeaker(speaker)??actor;
  const options=choosing?'<div class="sf-fork">'+t.forks.map((f,i)=>button('pick'+(i+1),stamp('stellar')+f.pick+(b.choices[id]===i+1?stamp('yes'):''))).join('')+'</div>':'';
  const final=b.choices[id]?'收好留念':id==='sunny'?'邀请晴铃　＋'+reward(id)+' 雨笺':'收下雨笺　＋'+reward(id);
  return '<main class="sf-scene">'+
    '<header>'+tiny('return','back','结束交谈')+'<div><b><span>'+number(id)+'　</span>'+t.title+'</b><small>回忆 · '+t.place+'</small></div>'+
    button('auto',auto?'自动 · 开':'自动','sf-plain')+tiny('audio',sound?'voice':'mute',sound?'关闭声音':'开启声音')+tiny('jump','skip','跳到选择或尾声')+'</header>'+
    options+
    '<div class="sf-dialogue"><div class="sf-speaker">'+(role?'<i>'+face(role)+'</i>':'')+'<strong>'+speaker+'</strong>'+
    tiny('repeat','voice','重听本句')+'<span>'+(index+1)+' / '+total+'</span></div>'+
    '<p aria-live="polite" data-do="next" class="sf-line">'+text+'</p><footer>'+
    button('prior','上一句','sf-plain',!index)+'<div class="sf-track"><i style="width:'+((index+1)*100/total)+'%"></i></div>'+
    (choosing?'<span class="sf-choose">请选择</span>':button(last?'finish':'next',last?final:'下一句 '+stamp('next'),last?'sf-gold':'sf-plain'))+'</footer></div></main>';
}
export function invite(s:Progress,id:StarId){
  const b=s.stars,missing=missingGuests(s),owned=s.party.unlocked.includes(id),n=remaining(b);
  const buttons=!b.choices.sunny?button('prologue','追踪营地的晴铃　·　初见送 10 张','sf-gold'):
    owned?(missing.length?button('next-guest','选择未相遇的伙伴','sf-gold'):button('weave','为伙伴织步迹','sf-gold')):
    button('single',stamp('token')+'邀约一次','',passes(b,s.voyage)<1)+button('ten',stamp('stellar')+'邀约十次','sf-gold',passes(b,s.voyage)<10);
  return '<main class="sf-main sf-wish">'+selector(s,id,'wish')+showcase(id)+
    '<article class="sf-side">'+identity(id)+'<p class="sf-sub">'+(owned?missing.length?'已经相遇　·　可更换目标':'所有伙伴都已收到你的信':'心愿已选定　·　下一位必是'+who(id))+'</p>'+
    '<div class="sf-ticket"><div><strong>'+(missing.length?'最多再邀 <b>'+n+'</b> 次':'全员到齐')+'</strong><span>已相遇 '+(invitees.length-missing.length)+' / '+invitees.length+'</span></div>'+
    '<div class="sf-progress">'+Array.from({length:drawLimit},(_,i)=>'<i data-lit="'+(i<drawLimit-n||!missing.length)+'">'+symbol('stellar')+'</i>').join('')+'</div>'+
    '<small>'+(!b.choices.sunny?'到营地与晴铃交谈，结识她后即可邀约。':'更换心愿会保留次数，伙伴不会重复。')+'<br>集齐后停止邀约，只扣实际用掉的雨笺。</small></div>'+
    '<div class="sf-tools">'+button('odds','规则与概率','sf-plain')+button('record','邀约记录','sf-plain')+button('guide','获取雨笺','sf-plain')+'</div>'+
    '<footer>'+buttons+'</footer></article></main>';
}
export function trial(s:Progress,id:StarId){
  const b=s.stars,plays=b.clears[id];
  return '<h2>'+who(id)+' · 追雨试用</h2>'+
    '<p>80 秒内收齐 12 滴雨声，跑回金色屋檐。第 4、8 面镜会引来雨影，战技和爆发随即就绪。</p>'+
    '<small>'+rainCast[id].tactic+'</small>'+
    '<p class="rv-award">'+(plays?'纪录 '+b.best[id]+' 分 · 通关雨笺 +1～3':'首次通关雨笺 +5')+'　晴丝 +2</p>'+
    '<footer>'+button('rules','计分与奖励')+button('start',stamp('run')+'开始追雨','sf-gold')+'</footer>';
}
export function settlement(r:RainReceipt){
  const done=r.status==='saved',ok=r.stars>0;
  const award=done?stamp('token')+'雨笺 +'+r.passes+'　'+stamp('thread')+'晴丝 +'+r.threads:r.status==='saving'?'正在收好雨声…':r.status==='failed'?'还没收好奖励，请再试一次。':'放慢一点也行，普通攻击就能驱散雨影。';
  const again=r.status==='failed'?button('claim','重试收取','sf-gold'):button('start','再跑一次','sf-gold',r.status==='saving');
  return '<small>'+who(r.id)+'　·　追雨场</small><h2>'+(ok?'雨声到家了':r.cancelled?'提前返程':'等下一场雨')+'</h2>'+
    '<div class="sf-stars">'+[1,2,3].map(i=>'<i data-lit="'+(i<=r.stars)+'">'+symbol('stellar')+'</i>').join('')+'</div>'+
    '<b class="sf-points">'+r.score+'<small>'+(r.record&&done?'新纪录':'分')+'</small></b><p class="rv-award" role="status">'+award+'</p>'+
    '<small>通关一星　·　2400 分二星　·　3000 分三星</small><footer>'+
    button('leave','收起', '',r.status==='saving')+again+'</footer>';
}
const dropName=(c:Drop)=>isGuest(c)?who(c):'晴丝 × '+threadDrop(c);
export function cards(draws:Drop[],_pass?:{station:number;segment?:number;parcel?:boolean},balance?:number,review=false){
  const found=draws.filter(isGuest);
  const onward=found.length?button('lead','让'+who(found[0])+'出场','sf-gold'):button('weave','织成步迹','sf-gold');
  const summary=found.length>3?found.length+' 位新伙伴已相遇':found.length?found.map(who).join('、')+' 已相遇':'收到了一束晴丝';
  const total=draws.reduce((n,d)=>n+threadDrop(d),0);
  return '<main class="sf-cards"><h1>'+(review?'上次的回信':'雨笺回音')+'</h1><p role="status">'+summary+'<span class="sf-readout">，'+(review?'回看，不扣雨笺。上次':'本次')+'使用 '+draws.length+' 张雨笺，收到 '+total+' 份晴丝'+(balance===undefined?'':'，余 '+balance+' 张雨笺')+'</span></p><div class="sf-gifts" data-single="'+(draws.length===1)+'">'+
    draws.map((card,i)=>{
      const guest=isGuest(card);
      const art=guest?face(card)+'<small>'+(found.length>1&&card===found[0]?'已选中':'新伙伴')+'</small>'+stamp(card):spool(card==='gold',i);
      const pick=guest?'<button class="sf-choose-card" data-recipient="'+card+'" aria-pressed="'+(card===found[0])+'" aria-label="选中'+who(card)+'，重听问候"></button>':'';
      return '<div style="--delay:'+(.065*i)+'s;'+(guest?theme(card):'')+'" data-kind="'+(guest?'actor':card)+'">'+
        art+'<span class="sf-foil"></span><b>'+dropName(card)+'</b>'+pick+'</div>';
    }).join('')+
    '</div><small>'+(found.length>1?'点新伙伴切换　·　':'')+(review?'回看 · 上次使用 ':'本次使用 ')+draws.length+' 张雨笺　·　获得 '+total+' 份晴丝</small>'+
    '<footer>'+button('continue','返回邀约')+onward+'</footer></main>';
}
export function summoning(review=false){
  return '<main class="sf-ritual" aria-label="'+(review?'重看初遇，不扣雨笺':'一封信下水')+'">'+shooting()+
    '<canvas class="sf-crossing" aria-hidden="true"></canvas>'+button('skip','跳过 '+stamp('skip'),'sf-plain')+'</main>';
}
export function arrival(id:StarId,more:boolean,review=false){
  const title=review?'回看初遇':'初次相遇';
  const figure=showcase(id,true,true,true);
  return '<main class="sf-main sf-reveal">'+figure+tiny('audio','mute','开启声音')+
    '<article class="sf-side"><p class="sf-sub"><i class="sf-enamel" aria-hidden="true"></i>'+title+'</p>'+identity(id)+
    '<p class="sf-quote" role="status">'+rainCast[id].intro+'</p>'+
    '<footer>'+(review?button('repeat',stamp('voice')+'重听')+button('back-mail','返回记录','sf-gold'):
      button('skip','展示全部','')+button('reveal-next',(more?'下一位':'收下回信')+stamp('next'),'sf-gold'))+'</footer></article></main>';
}


export function overlay(name:WindowName,s:Progress,id:StarId,last?:Drop[]){
  const b=s.stars;
  let title='',content='';
  if(name==='weave'){
    title='晴丝织房';
    content='<p>每款步迹消耗 '+threadCost+' 份晴丝，全队奔跑时可见。　'+stamp('thread')+' <b>'+threadBalance(b)+'</b></p>'+
    '<div class="sf-swatches">'+starOrder.map(k=>{
      const using=b.trail===k,known=b.threads.includes(k);
      return '<button data-weave="'+k+'" aria-pressed="'+using+'" style="'+theme(k)+'" '+(known||threadBalance(b)>=threadCost?'':'disabled')+'>'+
        symbol(k)+'<b>'+rainCast[k].trail+'</b><small>'+(using?'已佩戴':known?'佩戴':'织造 × '+threadCost)+'</small></button>';
    }).join('')+'</div><footer>'+button('clear-thread','取下步迹','',!b.trail)+button('go-race','标记追雨场','sf-gold')+'</footer>';
  }else if(name==='replace'){
    title='让'+who(id)+'加入队伍';
    content='<p>队伍已满。选择一位暂时休息的队友，随时可以换回。</p><div class="sf-slots">'+
      s.party.order.map((k,i)=>'<button data-slot="'+i+'" data-rest="'+k+'" data-version="'+s.party.revision+'">'+face(k)+'<b>'+who(k)+'</b><small>'+(s.party.active===k?'正在带队':'第 '+(i+1)+' 位')+'</small></button>').join('')+'</div>';
  }else if(name==='odds'){
    title='星雨邀约 · 规则与概率';
    content='<p>每次消耗 1 张雨笺。普通邀约有 <b>'+Math.round(chance*100)+'%</b> 获得伙伴，<b>'+Math.round(silkChance*100)+'%</b> 获得晴丝 × 3，<b>'+Math.round((1-chance-silkChance)*100)+'%</b> 获得晴丝 × 1。</p>'+
      '<p>连续 '+(drawLimit-1)+' 次没有遇到伙伴，第 '+drawLimit+' 次必得。抽到伙伴后重新计数。切换心愿、关闭邀约或退出游戏均保留进度。</p>'+
      '<p>下一位伙伴必定是你选的人。十次邀约会逐次结算，后续若再遇伙伴，从剩余伙伴中等概率挑选。集齐即停止，只扣实际使用的雨笺。</p>'+
      '<p>在营地与晴铃相遇。此处可邀请'+invitees.map(who).join('、')+'。雨笺只通过游玩获得。</p>';
  }else if(name==='record'){
    title='邀约记录';
    const memory=(k:StarId)=>'<button type="button" data-revisit="'+k+'" style="'+theme(k)+'" title="回看'+who(k)+'初遇">'+stamp(k)+'<b>'+who(k)+'</b>'+stamp('play')+'</button>';
    const visitors:StarId[]=b.choices.sunny?['sunny',...b.draws.filter(isGuest).reverse()]:[];
    content=(visitors.length?'<div class="sf-archive">'+(last?button('last-mail','上次回信 · '+last.length+' 张','sf-gold'):'')+
      '<p>回看初遇　·　不消耗雨笺</p><div>'+visitors.map(memory).join('')+'</div></div>':'')+
      (b.draws.length?'<p>已用 '+b.draws.length+' 张雨笺　·　伙伴不会重复出现</p><ol class="sf-log">'+b.draws.map((card,i)=>
      '<li><span>第 '+(i+1)+' 次</span>'+stamp(isGuest(card)?card:'thread')+'<strong>'+dropName(card)+'</strong></li>').reverse().join('')+'</ol>':
        b.choices.sunny?'<p>第一封雨笺还没有寄出。</p>':'<p>还没寄出第一封雨笺。读完序幕就能领十张。</p>');
  }else{
    title='雨笺与追雨场';
    content='<p>初读共得 <b>'+firstRead+' 张雨笺</b>。读完序幕，晴铃加入并送来 '+reward('sunny')+' 张雨笺。其余五幕和四封远客来信各送 3 张。重读可以改写留念。</p>'+
      '<p>读完序幕至第四幕，再用任意伙伴通关一次追雨，即可读终幕。远客来信读完序幕即可拆阅。</p>'+
      '<p>夜渡每站首次收信得 1 张，章末加送 2 张。已收到 <b>'+postPasses(s.voyage)+' / 72 张</b>。读完序幕就能用，重看回信保留原有奖励。</p>'+
      '<p>九位伙伴各自首次送达给 5 张雨笺，共 <b>'+starOrder.length*5+' 张</b>。之后每次按星数给 1 至 3 张。每次通关另得 2 份晴丝。可借用任意伙伴，结束后恢复原有队伍。</p>'+
      '<p>每面雨镜 100 分，连续收集额外 40 分，闪避穿镜再加 60 分。每只雨影 120 分，遭雷击扣 45 分。送达加 200 分，每剩一秒再加 5 分。</p>'+
      '<p>送达得一星，2400 分得二星，3000 分得三星。途中可点返程按钮提前结束。</p>'+
      '<p>选人标记位置，走近再交谈。重听不重复发放雨笺。</p>'+episodeList(s)+episodeList(s,'letters',false)+
      '<footer>'+button('go-race','标记追雨场','sf-gold')+'</footer>';
  }
  return '<div class="sf-veil" data-veil="'+name+'"><section role="dialog" aria-modal="true" aria-label="'+title+'" class="sf-popup">'+
    '<header><h2 role="status">'+title+'</h2>'+tiny('dismiss','close','关闭详情')+'</header><div class="sf-scroll">'+content+'</div></section></div>';
}



export function pairStory(id:StarId,line:{who:string;text:string},actor:CharacterId,index:number,total:number,
  home:boolean,auto:boolean,sound:boolean){
  const p=lessonCard(id),last=index===total-1;
  const to=home?'收好这段回音':'看看怎么接';
  return `<main class="sf-scene">
    <header>${tiny('pair-return','back','回到租碗摊')}<div><b>${p.title}</b><small>一碗两响　·　${String(p.num).padStart(2,'0')}　${home?'回去的路上':'阿鼠的租碗摊'}</small></div>
    ${button('auto',auto?'自动 · 开':'自动','sf-plain')}${tiny('audio',sound?'voice':'mute',sound?'关闭声音':'开启声音')}
    ${tiny('pair-jump','skip',home?'跳到最后一句':'跳到练习说明')}</header>
    <div class="sf-dialogue"><div class="sf-speaker"><i>${face(actor)}</i><strong>${line.who}</strong>
    ${tiny('repeat','voice','重听本句')}<span>${index+1} / ${total}</span></div>
    <p aria-live="polite" data-do="next" class="sf-line">${line.text}</p><footer>
    ${button('prior','上一句','sf-plain',!index)}<div class="sf-track"><i style="width:${(index+1)*100/total}%"></i></div>
    ${button('next',last?to:'下一句 '+stamp('next'),last?'sf-gold':'sf-plain')}</footer></div></main>`;
}
export function pairPlan(id:StarId,saved:boolean,touch:boolean,done:boolean,failure=false){
  const p=lessonCard(id),partner=p.partner==='mouse'?'阿鼠':who(p.partner);
  const hint=touch?'金圈亮时点敲碗，四秒内点搭档头像，普攻打中紫伞。':
    '金圈亮时按 G 敲碗，四秒内按 2 换人，再按 J 普攻命中。';
  return `<small>${partner}　×　${who(id)}</small>
      <b class="rv-award">${done?'两个人的回音':saved?'已完成　·　可以再练':'本段借用两位伙伴'}</b>
      <h2>${p.title}</h2>
      <p>${p.summary}</p>
      <ul><li>${stamp('stellar')}${hint}</li><li>${stamp('run')}用两人的招式完成「${p.task}」，再守住三阵雨。</li></ul>
      <footer>${button('pair-sign','直接练招')}${button('pair-bowl',done?'从头再练':'从敲碗开始','sf-gold')}</footer>
      <div class="sf-return-list">${button('pair-intro','重听开场','sf-plain')}
      ${failure?button('pair-save','重新保存','sf-plain'):saved?button('pair-replay','重听尾声','sf-plain'):''}
      ${button('pair-return','换搭档','sf-plain')}</div>`;
}
