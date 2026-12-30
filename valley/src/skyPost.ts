import type {Interface} from './ui.ts';
import {DyeBox,dyeHouses,type Dye,type House} from './dyeHouse.ts';
import {characters,portrait} from './characters.ts';
import {MailKite,type AirView} from './mailKite.ts';
import {airHeight,airWidth,airRecord,recordFlight,postCourses,MailFlight,stampGoal,windSpan,type AirRecord,type SkyInput} from './mailFlight.ts';
import {clamp} from './world.ts';

type Phase='closed'|'wait'|'lost'|'select'|'mail'|'flight'|'pause'|'arrival'|'workshop'|'mixed';
type Press={id:number;x:number;y:number;side:number;lift:number;mode:'sky'|'pad'|'look'};
const hex=(action:string,title:string,extra='')=>`<button type="button" data-air="${action}" ${extra}>${title}</button>`;
const camera='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8h5l1.8-3h6.4L17 8h5v12H2z"/><circle cx="12" cy="13.5" r="3.7"/></svg>';
const wind='<svg viewBox="0 0 28 24" aria-hidden="true"><path d="M1 10h13.5a3.3 3.3 0 1 0-3.1-4.5M6 13h15.8a3.1 3.1 0 1 0-3.1-3.5M4 16h10.5a2.9 2.9 0 1 1-3 3"/></svg>';
// Give the outermost target room on the locator. Its scale must also be
// used by touch mapping, otherwise the displayed bullseye would be off-centre.
const padW=airWidth*1.19,padH=airHeight*1.19;
const seal='<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><circle cx="26" cy="26" r="21.4" stroke-dasharray="2 3"/><path d="M26 10L10 23l16 18 16-18zM10 23l16 5 16-5M26 10v31"/></svg>';

export class SkyPost {
  private root:HTMLElement;
  private panel:HTMLElement;
  private summary:HTMLElement;
  private radar:HTMLElement;
  private aim:HTMLElement;
  private token:HTMLElement;
  private cue:HTMLElement;
  private boost:HTMLButtonElement;
  private count:HTMLElement;
  private flag:HTMLElement;
  private score:HTMLElement;
  private notice:HTMLElement;
  private expiry=0;
  private lastMark=0;
  private phase:Phase='closed';
  private run=new MailFlight(0);
  private records:AirRecord[]=[];
  private kite?:MailKite;
  private pending?:Promise<MailKite>;
  private memory=false;
  private keys=new Set<string>();
  private drag?:Press;
  private taps=new Map<number,{x:number;y:number;b:HTMLButtonElement}>();
  private steer?:SkyInput['target'];
  private heldAim?:SkyInput['target'];
  private turn=0;
  private pitch=0;
  private zoom=1;
  private debt=0;
  private shutter=false;
  private gotRecord=false;
  private recordKey:string;
  private dyes:DyeBox;
  private swatch:HTMLElement;
  private visit?:House;
  constructor(private ui:Interface,root:HTMLElement,key:string,private leave:()=>void,private take:()=>boolean,private touched:(x:number,y:number)=>void){
    this.recordKey=key+'.postmark.v1';this.dyes=new DyeBox(key);
    ui.sim.festival.knownWorkshops=()=>{
      this.dyes.refresh();
      const learned=this.dyes.state.learned;
      return dyeHouses.filter(h=>learned.includes(h.a.artist)||learned.includes(h.b.artist)).map(h=>h.id);
    };
    const wrap=this.root=document.createElement('section');
    wrap.className='air-post';wrap.hidden=true;wrap.setAttribute('aria-label','云上家书');
    root.append(wrap);
    wrap.innerHTML=`<div class="air-field">
      <header>
        <div class="air-tally"><span class="air-count"></span><span class="air-track"></span><b class="air-score"></b></div>
        <div class="air-buttons">${hex('photo',camera,'aria-label="空中拍照" title="拍照 · F"')}${hex('pause','停下看景','title="暂停或转动镜头 · Esc"')}</div>
      </header>
      <div class="air-flash" role="status" hidden></div>
      <aside><div class="air-pad" role="group" aria-label="拖动纸鸢向信封靠拢">
        <span class="air-target"></span><i class="air-cursor"></i></div><span class="air-cue"></span></aside>
      ${hex('boost',wind+'<span></span><i></i><i></i><i></i>','aria-label="消耗三枚风印，顺风加速" title="顺风 · 空格"')}
      <div class="air-tutor"></div>
    </div><article class="air-menu"></article><div class="air-swatch"></div><div class="air-notice" role="status" hidden></div>`;
    const find=(k:string)=>wrap.querySelector<HTMLElement>('.air-'+k)!;
    this.summary=find('field');this.panel=find('menu');this.radar=find('pad');this.aim=find('target');this.token=find('cursor');
    this.count=find('count');this.score=find('score');this.flag=find('flash');this.cue=find('cue');
    this.notice=find('notice');this.swatch=find('swatch');
    this.boost=wrap.querySelector<HTMLButtonElement>('[data-air="boost"]')!;
    find('tutor').textContent=ui.input.touch?'在空中拖动纸鸢 · 对准金环':'W A S D 或方向键移动 · 对准金环';
    wrap.addEventListener('click',e=>{
      if(e instanceof PointerEvent&&e.pointerType==='touch')return;
      const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-air]');
      if(b&&!b.disabled)this.act(b.dataset.air!);
    });
    // A second finger can spend wind or stop to take a picture while the
    // first holds the steering surface. Chrome may not synthesize its click.
    wrap.addEventListener('pointerdown',e=>{
      const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-air]');
      if(b&&e.pointerType==='touch'){this.taps.set(e.pointerId,{x:e.clientX,y:e.clientY,b});return;}
      this.press(e);
    });
    wrap.addEventListener('pointerup',e=>{
      const tap=this.taps.get(e.pointerId);
      if(!tap)return;
      this.taps.delete(e.pointerId);
      if(!tap.b.disabled&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<13&&tap.b.contains(document.elementFromPoint(e.clientX,e.clientY))){
        this.touched(e.clientX,e.clientY);
        this.act(tap.b.dataset.air!);
      }
    });
    wrap.addEventListener('pointermove',e=>this.move(e));
    for(const type of ['lostpointercapture','pointerup','pointercancel'])wrap.addEventListener(type,e=>{
      this.taps.delete((e as PointerEvent).pointerId);
      if(this.drag?.id===(e as PointerEvent).pointerId)this.drag=undefined;
    });
    wrap.addEventListener('wheel',e=>{
      if(this.phase==='pause'){e.preventDefault();this.zoom=clamp(this.zoom+Math.sign(e.deltaY)*.075,.58,1.22);}
    },{passive:false});
    const stop=()=>{this.release();if(this.phase==='flight')this.pause();};
    window.addEventListener('blur',stop);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
    window.addEventListener('keyup',e=>this.keys.delete(e.code),{capture:true});
    ui.view.airCamera=dt=>this.frame(dt);
  }

  private read(){
    // Refresh the best scores when another tab used the same journey.
    let saved:unknown;
    try{saved=JSON.parse(localStorage.getItem(this.recordKey)??'[]');}catch{saved=[];}
    this.records=postCourses.map((_,i)=>{
      const a=airRecord(Array.isArray(saved)?saved[i]:undefined),b=this.records[i];
      return b?{best:Math.max(a.best,b.best),stamps:Math.max(a.stamps,b.stamps),centres:Math.max(a.centres,b.centres)}:a;
    });
  }
  open(workshop?:string){
    this.visit=dyeHouses.find(h=>h.id===workshop);
    this.read();this.dyes.refresh();this.root.hidden=false;
    const show=()=>{
      this.kite?.dye(this.dyes.paint);
      if(this.visit)this.visitHouse(this.visit);
      else this.choose(this.run.course);
    };
    if(this.kite){show();return;}
    this.draw('wait','<h2>云上家书</h2><p>逐羽正在系紧两根红绸……</p>'+hex('exit','返回山谷'));
    this.pending??=MailKite.load(this.ui.view);
    void this.pending.then(asset=>{
      this.kite=asset;
      if(this.phase==='wait')show();
    }).catch(()=>{
      this.pending=undefined;
      if(this.phase==='wait')this.draw('lost','<h2>信鸢还没飞来</h2><p>请检查本地纸鸢模型是否齐全。</p>'+hex('retry','重新取鸢')+hex('exit','返回山谷'));
    });
  }
  close(){
    this.ui.voices.stop();
    this.phase='closed';this.root.hidden=true;
    this.release();this.kite?.hide();this.notice.hidden=true;
    this.shutter=false;
    this.ui.view.skyClock.preview='journey';
    window.clearTimeout(this.expiry);
  }
  private release(){
    this.keys.clear();this.taps.clear();this.steer=undefined;
    const id=this.drag?.id;
    this.drag=undefined;
    if(id!==undefined&&this.root.hasPointerCapture(id))this.root.releasePointerCapture(id);
    this.debt=0;
  }
  private draw(phase:Phase,content='',focus=''){
    if(this.phase==='mail'||this.phase==='arrival'||this.phase==='mixed')this.ui.voices.stop();
    this.release();
    this.phase=phase;this.root.dataset.phase=phase;
    this.summary.hidden=phase!=='flight';this.panel.hidden=phase==='flight';
    this.swatch.hidden=phase!=='select';
    this.panel.innerHTML=content;
    this.panel.scrollTop=0;
    if(focus)this.panel.querySelector<HTMLButtonElement>('[data-air="'+focus+'"]')?.focus({preventScroll:true});
  }
  private visitHouse(house:House,picked?:Dye){
    this.kite?.hide();
    this.visit=house;this.run=new MailFlight(0);
    this.ui.view.skyClock.preview='journey';
    const filled=this.dyes.state.learned;
    const header=`<header>${seal}<div><small>家人的染纸铺　·　集色 ${filled.length} / 8</small><h2>${house.name}</h2></div>${hex('exit','返回山谷')}</header>`;
    const option=(d:Dye)=>hex('mix-'+d.artist,`<img alt="" src="${portrait(d.artist)}">
      <span><strong>${d.offer}</strong><small>${characters[d.artist].name}　·　${d.name}${filled.includes(d.artist)?'　已收藏':''}</small></span>
      <i class="air-chip" style="--warm:${d.warm};--cool:${d.cool}"></i>`,'style="--dye:'+d.warm+'"');
    if(picked){
      this.draw('mixed',header+`<div class="air-teller"><img src="${portrait(picked.artist)}" alt=""><b>${characters[picked.artist].name}</b>
        <small>已染成「${picked.name}」</small></div>
        <div class="air-paper"><p>${picked.reply}</p></div>
        <footer>${hex('again','再染一次')}${hex('routes','带它去放飞','class="air-main"')}</footer>`,'routes');
      this.ui.voices.valley(characters[picked.artist].name,picked.reply);
    }else{
      this.draw('workshop',header+`<p class="air-tale">${house.story}</p><nav>${option(house.a)}${option(house.b)}</nav>
        <small>两种颜色都可以收藏，不消耗灯签。</small>`,'mix-'+house.a.artist);
    }
  }
  private colourLabel(){
    const d=this.dyes.paint,known=this.dyes.state.learned.length;
    this.swatch.innerHTML=hex('colour',`<i class="air-chip" style="--warm:${d?.warm??'#ed3722'};--cool:${d?.cool??'#188781'}"></i>
      <span>${d?.name??'归燕'}　·　${known?'换色':'去染色'}</span>`);
  }
  private choose(course:number){
    this.visit=undefined;
    this.colourLabel();
    this.kite?.hide();
    const f=this.run=new MailFlight(course);
    this.ui.view.skyClock.preview=f.card.sky;
    this.root.style.setProperty('--air-tint',f.card.ink);
    const badges=this.records.filter(x=>x.stamps>=stampGoal).length;
    const rows=postCourses.map((c,i)=>{
      const rec=this.records[i],have=rec.stamps>=stampGoal;
      return hex('select'+i,`<img src="${portrait(c.writer)}" alt=""><span><strong>${c.name}</strong><small>${c.via}</small></span>
        <span class="air-best">${have?'已回信':rec.stamps+'/12 戳'}<small>${rec.best?rec.best+' 分':['轻风','长风','疾风'][i]}</small></span>`,
        `aria-pressed="${course===i}" style="--dye:${c.ink}"`);
    }).join('');
    const record=this.records[course];
    const read=record.stamps>=stampGoal?hex('read','读回信'):'';
    this.draw('select',`<header>${seal}<div><small>逐羽的空中邮局　·　回信 ${badges} / 3</small><h2>云上家书</h2></div>${hex('exit','返回山谷')}</header>
      <nav aria-label="选择邮路">${rows}</nav>
      <p class="air-explain">穿过 <b>8</b> 道金环，就能收到${characters[f.card.writer].name}的信。<br><span>${this.ui.input.touch?'拖动纸鸢，集满三格可顺风加速。':'方向键移动，三枚邮戳换一次空格加速。'}</span></p>
      <footer>${read}${hex('start','放飞　·　约 '+Math.round(f.path.length/f.card.speed)+' 秒','class="air-main"')}</footer>`,'start');
  }
  private begin(){
    this.ui.input.gesture();
    this.kite?.hide();this.run=new MailFlight(this.run.course);
    this.draw('flight');
    this.root.querySelector<HTMLElement>('.air-track')!.innerHTML='<i></i>'.repeat(this.run.path.gates.length);
    this.flag.hidden=true;this.lastMark=0;
    this.hud();
  }
  private pause(){
    this.heldAim=this.steer;
    this.turn=0;this.pitch=0;this.zoom=1;
    this.draw('pause',`<header>${hex('exit','返回山谷')}${hex('routes','选邮路')}<span>${this.run.card.name} · ${this.run.stamps}/12 戳</span>
      ${hex('photo',camera+' 拍照','title="存入随手拍 · F"')}${hex('go','继续飞行','class="air-main"')}</header>
      <footer>${hex('zoom','＋','aria-label="拉近镜头"')}<span>${this.ui.input.touch?'拖动画面环顾山谷':'拖动环顾 · 滚轮变焦 · F 拍照'}</span>${hex('wide','−','aria-label="拉远镜头"')}</footer>`,'go');
  }
  private arrive(){
    const f=this.run;
    this.read();const old=this.records[f.course];
    this.gotRecord=old.best<f.score;
    this.records[f.course]=recordFlight(old,f);
    try{localStorage.setItem(this.recordKey,JSON.stringify(this.records));this.memory=false;}
    catch{this.memory=true;}
    this.letter(false);
  }
  private letter(again:boolean){
    const f=this.run,c=f.card,r=this.records[f.course];
    const open=again||f.reward,who=characters[c.writer].name;
    const summary=again?'最佳 '+r.stamps+' 戳 · '+r.best+' 分':
      (this.gotRecord?'新纪录　':'')+f.stamps+' 戳 · '+f.centres+' 正中 · '+f.score+' 分';
    const text=open?c.letter:'还差 '+(stampGoal-f.stamps)+' 枚邮戳。看左下方的风向框，让白色纸鸢靠近金色圆圈。攒满三格就能顺风，下一道环也会变大。';
    this.draw(again?'mail':'arrival',`<header><img src="${portrait(c.writer)}" alt=""><div><small>${c.name}　·　${who}</small><h2>${open?c.title:'信还在路上'}</h2></div>${hex('exit','返回山谷')}</header>
      <p class="air-stats">${summary}</p><div class="air-paper"><p>${text}</p><b>${open?'—— '+who:'逐羽的飞行手记'}</b></div>
      ${this.memory?'<small>本机存储不可用，回信仅保留到本次页面关闭。</small>':''}
      <footer>${hex('routes','选邮路')}${hex('start','再飞一次')}${!again&&open?hex('next','下一程','class="air-main"'):''}</footer>`,!again&&open?'next':'start');
    if(open)this.ui.voices.valley(who,c.letter);
  }
  feedback(message:string){
    this.notice.textContent=message;this.notice.hidden=false;
    window.clearTimeout(this.expiry);this.expiry=window.setTimeout(()=>this.notice.hidden=true,2400);
  }
  private act(action:string){
    if(action==='exit'){this.leave();return;}
    if(action==='retry'){this.open(this.visit?.id);return;}
    if(action==='colour'){
      if(!this.dyes.state.learned.length){
        this.feedback('在地图的路线里选工坊，走到正门染色。先去营地东面的花火面包房吧。');return;
      }
      const saved=this.dyes.change();this.kite?.dye(this.dyes.paint);this.colourLabel();
      if(!saved)this.feedback('本机存储不可用，颜色仅保留到页面关闭。');
      return;
    }
    if(action==='again'&&this.visit){this.visitHouse(this.visit);return;}
    if(action.startsWith('mix-')&&this.visit){
      const house=this.visit;
      const d=[house.a,house.b].find(item=>item.artist===action.slice(4));
      if(d){
        const stored=this.dyes.change(house,d);
        this.kite?.dye(d);
        this.visitHouse(house,d);this.ui.audio.postmark('centre');
        if(!stored)this.feedback('本机存储不可用，染色仅本次可见。');
      }
      return;
    }
    if(action==='photo'){
      if(this.take()){this.shutter=true;this.ui.audio.postmark('photo');}
      return;
    }
    if(action==='pause'){this.pause();return;}
    if(action==='go'){this.draw('flight');this.steer=this.heldAim;this.heldAim=undefined;return;}
    if(action==='wide'||action==='zoom'){this.zoom=clamp(this.zoom+(action==='zoom'?-.13:.13),.58,1.22);return;}
    if(action==='read'){this.letter(true);return;}
    if(action==='boost'){if(this.run.accelerate())this.ui.audio.postmark('wind');return;}
    if(action==='start'){this.begin();return;}
    const i=this.run.course;
    if(action.startsWith('select'))this.choose(Number(action.slice(-1)));
    if(action==='routes')this.choose(i);
    if(action==='next')this.choose((i+1)%postCourses.length);
  }

  key(e:KeyboardEvent){
    const k=e.code,live=this.phase==='flight',paused=this.phase==='pause';
    if(k==='Enter'&&!e.repeat&&e.target instanceof HTMLButtonElement&&this.root.contains(e.target))return;
    e.preventDefault();
    if(live&&['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k)){
      this.keys.add(k);this.steer=undefined;return;
    }
    if(e.repeat)return;
    if(k==='KeyK'||k==='KeyP'){this.leave();return;}
    if(k==='Escape'){
      if(live)this.pause();
      else if(paused)this.act('go');
      else if(this.phase==='arrival'||this.phase==='mail')this.act('routes');
      else this.leave();
      return;
    }
    if((live||paused)&&k==='KeyF'){this.act('photo');return;}
    if(live&&k==='Space'){this.act('boost');return;}
    if(paused&&k==='Space'){this.act('go');return;}
    if(this.phase==='workshop'&&this.visit){
      if(k==='Digit1'||k==='Digit2')this.act('mix-'+(k==='Digit1'?this.visit.a:this.visit.b).artist);
    }
    if(this.phase==='select'){
      if(k==='KeyC'){this.act('colour');return;}
      if(k==='ArrowUp'||k==='ArrowDown'){
        this.choose((this.run.course+(k==='ArrowDown'?1:2))%3);return;
      }
      if(/^Digit[123]$/.test(k)){this.choose(Number(k.at(-1))-1);return;}
    }
    if((k==='Space'||k==='Enter')&&['select','mail','arrival'].includes(this.phase))this.begin();
  }
  private press(e:PointerEvent){
    if(this.drag||e.button!==0||(e.target as HTMLElement).closest('button'))return;
    const look=this.phase==='pause';
    if(!look&&this.phase!=='flight')return;
    const pad=this.radar.contains(e.target as Node);
    this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,
      side:look?this.turn:this.run.side,lift:look?this.pitch:this.run.lift,
      mode:look?'look':pad?'pad':'sky'};
    this.root.setPointerCapture(e.pointerId);
    if(pad)this.move(e);
  }
  private move(e:PointerEvent){
    const d=this.drag;if(!d||e.pointerId!==d.id)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(d.mode==='look'){
      this.turn=d.side-dx*.007;this.pitch=clamp(d.lift+dy*.006,-.37,1.05);
      return;
    }
    this.keys.clear();
    if(d.mode==='pad'){
      const box=this.radar.getBoundingClientRect();
      this.steer={side:clamp(((e.clientX-box.left)/box.width*2-1)*padW,-airWidth,airWidth),
                  lift:clamp((1-(e.clientY-box.top)/box.height*2)*padH,-airHeight,airHeight)};
    }else{
      this.steer={side:clamp(d.side+dx*airWidth*2/Math.min(428,innerWidth*.46),-airWidth,airWidth),
                  lift:clamp(d.lift-dy*airHeight*2/Math.min(238,innerHeight*.43),-airHeight,airHeight)};
    }
  }
  private hud(){
    const f=this.run,gate=f.next;
    const text=(node:Element,s:string)=>{if(node.textContent!==s)node.textContent=s;};
    text(this.count,'邮戳 '+f.stamps+' / 12');
    text(this.score,f.score+' 分');
    const stamp=f.events.at(-1);
    if(stamp&&f.events.length!==this.lastMark){
      this.lastMark=f.events.length;
      const studs=this.root.querySelectorAll<HTMLElement>('.air-track i');
      studs[stamp.id].className=stamp.kind;
      this.flag.className='air-flash '+stamp.kind;
      this.flag.hidden=false;
      text(this.flag,stamp.kind==='miss'?'擦肩而过':(stamp.kind==='centre'?'正中':'盖戳')+'　+'+stamp.points+(f.streak>1?'　连过 '+f.streak+' 环':''));
      this.ui.audio.postmark(stamp.kind);
    }
    if(stamp&&f.time-stamp.time>1.35)this.flag.hidden=true;
    const track=(node:HTMLElement,x:number,y:number)=>{
      node.style.left=(.5+x/(2*padW))*100+'%';node.style.top=(.5-y/(2*padH))*100+'%';
    };
    this.aim.hidden=!gate;
    if(gate){
      track(this.aim,gate.side,gate.lift);
      this.aim.classList.toggle('aligned',Math.hypot(gate.side-f.side,gate.lift-f.lift)<=f.radius);
      this.aim.style.width=f.radius*100/padW+'%';
    }
    track(this.token,f.side,f.lift);
    text(this.cue,gate?'第 '+(gate.id+1)+' 环　'+Math.ceil(gate.dist-f.station)+' 米':'抵达投递点');
    const ready=f.charge>=3&&f.gust<=0;
    this.boost.classList.toggle('ready',ready);
    this.boost.setAttribute('aria-disabled',String(!ready));
    text(this.boost.querySelector('span')!,f.gust>0?'顺风 '+f.gust.toFixed(1)+'s':ready?'顺风'+(this.ui.input.touch?'':' · 空格'):'蓄风');
    this.boost.style.setProperty('--breeze',100*f.gust/windSpan+'%');
    for(let k=0;k<3;k++)this.boost.querySelectorAll('i')[k].classList.toggle('lit',k<f.charge);
    this.root.querySelector<HTMLElement>('.air-tutor')!.hidden=f.time>3.25||!!this.lastMark;
  }
  private frame(dt:number):AirView|undefined{
    if(!this.kite||this.phase==='closed'||this.phase==='wait'||this.phase==='lost')return;
    const f=this.run;
    if(this.phase==='flight'){
      this.debt=Math.min(.15,this.debt+dt);
      const held=(a:string,b:string)=>Number(this.keys.has(a)||this.keys.has(b));
      const input={dx:held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),
        dy:held('KeyW','ArrowUp')-held('KeyS','ArrowDown'),target:this.steer};
      while(this.debt>=1/60){f.step(input);this.debt-=1/60;}
      this.hud();
      if(f.complete)this.arrive();
    }
    const flight=this.phase==='flight',paused=this.phase==='pause';
    const lens=this.kite.update(f,paused?0:dt,flight&&!this.shutter);
    this.shutter=false;
    if(paused||!flight){
      const shift=paused?0:clamp(innerWidth/innerHeight*.21,.23,.49);
      if(this.visit){
        const model=this.ui.view.world.data.village.find(site=>site.k===this.visit!.model);
        if(model){this.kite.atDoor(model,shift);return lens;}
      }
      const pos=lens.focus,eye=lens.eye;
      const yaw=Math.atan2(pos.x-eye.x,eye.z-pos.z)+(paused?this.turn:-.47);
      const angle=paused?clamp(Math.atan2(eye.y-pos.y,9.55)+this.pitch,.017,1.29):.28;
      const back=paused?10:7.8;
      eye.set(pos.x-back*Math.cos(angle)*Math.sin(yaw),pos.y+back*Math.sin(angle),pos.z+back*Math.cos(angle)*Math.cos(yaw));
      lens.aim.set(pos.x-Math.cos(yaw)*shift*back,pos.y+(paused?.28:.42),pos.z-Math.sin(yaw)*shift*back);
      lens.fov=paused?this.zoom:.96;
    }
    return lens;
  }
  // Only read through the isolated browser test status in main.ts.
  get photoTitle(){return '云上家书 · '+this.run.card.name;}
  state(){
    if(this.phase==='closed')return;
    const f=this.run,n=f.next;
    return {phase:this.phase,course:f.course,station:f.station,side:f.side,lift:f.lift,time:f.time,
            next:n&&{id:n.id,side:n.side,lift:n.lift,metres:n.dist-f.station},
            stamps:f.stamps,score:f.score,centres:f.centres,charge:f.charge,gust:f.gust,boosts:f.boosts,records:this.records,
            reward:f.reward,turn:this.turn,zoom:this.zoom,visit:this.visit?.id,dyes:this.dyes.state};
  }
}
