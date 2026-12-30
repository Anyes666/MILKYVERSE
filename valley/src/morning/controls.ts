import type {Interface} from '../ui.ts';
import {glyph,mini} from '../voyage/ink.ts';
import {onAir} from '../voyage/tickets.ts';
import {title,places,type Chapter,type MorningBook} from './book.ts';
import {Morning} from './tale.ts';
import {CloseFoley} from './foley.ts';
const button=(k:string,word:string,style='')=>`<button type="button" data-am="${k}" class="am-btn ${style}">${word}</button>`;
export function morningShell(id:Chapter,sound:boolean,outdoor=false){
  return `<article class="am${outdoor?' am-outdoor':''}" data-story="${id}" aria-label="${title[id]}">
    ${outdoor?'':'<div class="am-frame"><canvas aria-hidden="true"></canvas></div>'}
    <header>${mini('back','back','离开这段小事')}<div><small>${id==='well'?'第一站 · 门里门外':'天亮以后的事'}</small><h2>${title[id]}</h2></div>
      <aside>${button('auto','连续对白','am-auto')}${onAir(sound)}</aside>
    </header>
    <div class="am-loading"><i>${glyph(id==='train'?'token':'cabin')}</i>
      <p role="status">${id==='train'?'推开车窗…':'等门里的脚步声…'}</p>${button('retry','重新打开')}</div>
    <button type="button" class="am-spot" data-am="spot" hidden><b></b></button>
    <footer class="am-controls" hidden>
      ${button('more',glyph('loop')+'再看一站')}
      ${button('do','<span></span>'+glyph('next'),'am-gold')}
    </footer>
    <div class="am-dialog" hidden>
      <button type="button" class="am-read" data-am="line" aria-live="polite">
        <strong></strong><span></span>${glyph('next')}</button>
      <button class="am-replay" type="button" data-am="listen" aria-label="重听这句话">${glyph('voice')}</button>
    </div>
    <aside class="am-kept" hidden><div><small>${glyph('mail')}<b></b></small><p></p></div>
      <nav>${button('again',glyph('loop')+'再来一次')}${button('leave','收好'+glyph('next'),'am-gold')}</nav></aside>
  </article>`;
}

type Grab={node:HTMLElement;pointer:number;x:number;y:number};

interface SetControl{
  prepare():Promise<void>;
  restart(game:Morning):void;
  dispose():void;
  focus():{x:number;y:number}|undefined;
  readonly status:unknown;
}

// Both presentations speak and respond to the very same gestures. Only
// the caller decides where to place the figures and when to draw a frame.
export abstract class MorningControls<T extends SetControl>{
  protected ui:Interface;
  private book:MorningBook;
  protected page:HTMLElement;
  private id:Chapter;
  private favor:1|2;
  protected stage?:T;
  protected readonly seat:0|1|2;
  private foley:CloseFoley;
  protected game:Morning;
  protected running=false;
  protected paused=false;
  protected closed=false;
  private auto=true;
  private index=-1;
  private token=0;
  private loadTimeout=0;
  protected last=0;
  private quiet=0;
  private waitSound=false;
  private speechId=0;
  private resumeVoice=false;
  private readonly leave:()=>void;
  private readonly unmute:()=>Promise<void>;
  private grab?:Grab;
  protected stop=new AbortController();
  private spot:HTMLElement;
  protected motion:MediaQueryList;
  private focusX=0;
  private focusY=0;
  get status(){
    const g=this.game;
    return {chapter:this.id,seat:this.seat,ready:this.running,stage:this.stage?.status,favor:this.favor,turn:g.turn,step:g.step,task:g.task,
      anim:g.anim,line:g.spoken,auto:this.auto,grasp:g.holding,knocks:g.knocks,door:g.door,train:g.train,kept:this.book.saved,
      spot:this.spot.hidden?undefined:[this.focusX,this.focusY]};
  }
  constructor(host:HTMLElement,id:Chapter,favor:1|2,ui:Interface,book:MorningBook,leave:()=>void,unmute:()=>Promise<void>,seat:0|1|2=0){
    this.seat=id==='train'?seat:0;
    this.ui=ui;this.page=host.querySelector('.am')!;this.book=book;this.leave=leave;this.unmute=unmute;
    this.motion=matchMedia('(prefers-reduced-motion: reduce)');
    this.foley=new CloseFoley(ui.audio);this.id=id;this.favor=favor;this.game=this.create();
    this.spot=this.control('spot');this.bind();
  }
  private create(){
    return new Morning(this.id,this.favor,key=>this.foley.play(key),(c,n)=>{this.book.finish(c,n);});
  }
  protected element(sel:string){return this.page.querySelector<HTMLElement>(sel)!;}
  private control(key:string){return this.element('[data-am="'+key+'"]');}
  private bind(){
    const {signal}=this.stop;
    const control=(e:Event)=>e.target instanceof Element?e.target.closest<HTMLElement>('[data-am]'):null;
    const activate=(node:HTMLElement,keyboard=false)=>{
      const k=node.dataset.am;
      if(k==='retry'&&!this.running){void this.load();return;}
      if(!this.running||this.paused)return;
      if(k==='again'){
        this.foley.stop();this.game=this.create();this.stage?.restart(this.game);
        this.index=-1;this.sync();return;
      }
      if(k==='auto'){this.auto=!this.auto;this.updateAuto();return;}
      if(k==='leave'){this.leave();return;}
      if(k==='line')this.game.next();
      if(k==='listen'){if(this.ui.audio.enabled)this.speak();else void this.unmute();return;}
      if(k==='more')this.game.another();
      if((k==='do'||k==='spot')&&keyboard)this.game.act();
      this.sync();
    };
    // A touch following a captured drag may deliver a trusted pointerup
    // without the compatibility click. Dispatch once, with a new press per line.
    let press:(Grab&{turn:number})|undefined;
    let fallback=0;
    const reset=()=>{clearTimeout(fallback);fallback=0;};
    signal.addEventListener('abort',reset,{once:true});
    this.page.addEventListener('pointerdown',e=>{
      const node=control(e);
      if(!e.isPrimary||e.pointerType!=='touch'||!node)return;
      reset();press={node,pointer:e.pointerId,x:e.clientX,y:e.clientY,turn:this.game.turn};
    },{signal});
    this.page.addEventListener('pointercancel',()=>{press=undefined;},{signal});
    this.page.addEventListener('pointerup',e=>{
      const hold=press;
      if(!hold||hold.pointer!==e.pointerId)return;
      press=undefined;
      const k=hold.node.dataset.am;
      if(k==='do'||k==='spot'||hold.turn!==this.game.turn||hold.node!==control(e))return;
      if(Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>24)return;
      // Give the browser first chance to dispatch its click. Removing a button
      // on touch-up would let that click open the page behind it.
      const game=this.game;
      fallback=window.setTimeout(()=>{
        fallback=0;
        if(!this.closed&&game===this.game&&game.turn===hold.turn&&hold.node.isConnected&&hold.node.getClientRects().length)
          activate(hold.node);
      },145);
    },{signal});
    this.page.addEventListener('click',e=>{
      const node=control(e);
      if(!node)return;
      reset();
      activate(node,e.detail===0);
    },{signal});
    for(const node of [this.spot,this.control('do')]){
      node.addEventListener('pointerdown',e=>{
        if(!this.running||this.paused||this.grab||!e.isPrimary||e.button!==0)return;
        e.preventDefault();
        if(this.game.canHold){
          this.game.grasp();this.grab={node,pointer:e.pointerId,x:e.clientX,y:e.clientY};
          node.setPointerCapture(e.pointerId);this.drawPrompt();
        }else{this.game.act();this.sync();}
      },{signal});
      node.addEventListener('pointermove',e=>{
        const d=this.grab;
        if(!d||d.pointer!==e.pointerId)return;
        this.game.drag(Math.hypot(e.clientX-d.x,e.clientY-d.y)/Math.max(47,this.page.clientHeight*.21));
      },{signal});
      node.addEventListener('pointerup',e=>{
        if(this.grab?.pointer!==e.pointerId)return;
        e.preventDefault();this.grab=undefined;this.game.release();this.sync();
      },{signal});
      for(const type of ['pointercancel','lostpointercapture'] as const)
        node.addEventListener(type,e=>{if(this.grab?.pointer===e.pointerId)this.cancel();},{signal});
    }
    addEventListener('blur',()=>this.cancel(),{signal});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){this.cancel();this.resumeVoice=this.resumeVoice||!!this.game.spoken&&this.ui.audio.enabled;this.ui.voices.stop();this.foley.stop();}
      else{this.last=performance.now();if(this.resumeVoice&&!this.paused&&this.running)this.speak();this.resumeVoice=false;}
    },{signal});
    this.updateAuto();
  }
  private updateAuto(){
    const el=this.control('auto');el.setAttribute('aria-pressed',String(this.auto));
    el.innerHTML=glyph(this.auto?'pause':'play')+(this.auto?'暂停连播':'连续对白');
  }
  protected cancel(){this.grab=undefined;this.game.cancel();if(this.running)this.drawPrompt();}
  private loadMessage(word:string,retry=false){
    this.element('.am-loading').hidden=false;
    this.element('.am-loading p').textContent=word;
    this.control('retry').hidden=!retry;
  }
  protected async load(){
    const stamp=++this.token;
    this.running=false;this.paused=false;
    const again='这幅场景没能打开。可以重试，也可以从左上角返回。';
    const fail=(e:unknown)=>{
      if(this.token!==stamp)return;
      console.warn('我来开门',e);this.token++;clearTimeout(this.loadTimeout);
      this.stage?.dispose();this.stage=undefined;this.running=false;
      this.loadMessage(again,true);
    };
    this.loadMessage(this.id==='train'?'推开车窗…':'等门里的脚步声…');
    this.loadTimeout=window.setTimeout(()=>fail(new Error('scene timeout')),60000);
    try{
      const ready=this.stage=this.createSet(lost=>{
        if(this.token!==stamp)return;
        this.paused=lost;this.cancel();
        if(lost){this.loadMessage('等画面回来…');this.ui.voices.stop();this.foley.stop();}
        else if(this.running){this.last=performance.now();this.element('.am-loading').hidden=true;this.speak();}
      });
      await ready.prepare();
      if(stamp!==this.token)return;
      clearTimeout(this.loadTimeout);this.running=true;this.last=performance.now();
      this.element('.am-loading').hidden=!this.paused;this.index=-1;this.sync();
      this.loaded();
    }catch(error){fail(error);}
  }
  protected abstract createSet(onLoss:(lost:boolean)=>void):T;
  protected loaded(){}
  protected advance(dt:number){
    const g=this.game;
    g.tick(dt);
    if(g.spoken&&this.auto&&!this.waitSound&&!this.ui.voices.speaking){
      this.quiet+=dt;
      const delay=this.ui.audio.enabled?.56:Math.max(1.9,(g.text?.text.length||8)/5.6+.48);
      if(this.quiet>delay)g.next();
    }
    this.sync();
    if(g.anim==='call'&&!g.echoing)this.spot.hidden=true;
  }
  protected interrupted(error:unknown){
    console.warn('清晨镜头',error);this.running=false;this.ui.voices.stop();
    this.cancel();this.foley.stop();this.stage?.dispose();this.stage=undefined;this.loadMessage('画面中断了，可以从这句话继续。',true);
  }
  protected locate(){
    if(this.spot.hidden)return;
    const p=this.stage?.focus();
    if(!p)return;
    const w=this.page.clientWidth,h=this.page.clientHeight;
    const r=Math.ceil(this.spot.offsetWidth*.5)+5;
    this.focusX=Math.min(w-r,Math.max(r,p.x));
    this.focusY=Math.min(h-Math.max(78,r+38),Math.max(66,r+21,p.y));
    this.spot.style.left=this.focusX+'px';this.spot.style.top=this.focusY+'px';
    if(this.game.holding)this.spot.style.setProperty('--amount',this.game.charge+'turn');
  }
  private drawPrompt(){
    const g=this.game,k=g.task;
    const prompt=g.echoing?'再敲一声':g.hint;
    this.page.classList.toggle('am-grip',!!g.holding);
    this.control('do').querySelector('span')!.textContent=prompt;
    this.spot.setAttribute('aria-label',prompt);
    this.control('more').hidden=k!=='pick';
    this.spot.hidden=!k&&!g.echoing;
    this.element('.am-controls').hidden=!k;
    if(!g.holding)this.spot.style.setProperty('--amount','0turn');
  }
  private sync(){
    const g=this.game;if(this.index===g.turn)return;
    this.index=g.turn;this.page.dataset.at=g.step;this.quiet=0;
    this.page.dataset.work=g.task||g.anim||'';
    this.ui.voices.stop();
    this.drawPrompt();this.locate();
    const focus=document.activeElement;
    const line=g.text;
    this.element('.am-dialog').hidden=!line;this.element('.am-kept').hidden=g.step!=='finished';
    if(line){
      this.element('.am-read strong').textContent=line.who;
      this.element('.am-read span').textContent=line.text;this.speak();
    }
    // Hidden controls lose keyboard ownership. Keep the adventure panel in
    // focus when changing from a spoken line or a short action to the next one.
    if(!focus||focus===document.body||this.page.contains(focus)&&!focus.getClientRects().length)
      this.page.parentElement?.focus({preventScroll:true});
    if(g.step==='finished'){
      const text=g.chapter==='well'?'门里的手指，又勾了一下。':g.chapter==='train'?
        '寄回家的一站　·　'+places[g.train.stamp]:'「回来得早，也算回来。」';
      this.element('.am-kept p').textContent=text;
      this.element('.am-kept b').textContent=this.book.temporary?'只留在本次游戏':g.chapter==='train'?'一张票根':g.chapter==='well'?'井底的敲门声':'门背后的小纸条';
    }
  }
  speak(){
    const {game:g,ui}=this,entry=g.text,speech=++this.speechId;
    this.quiet=0;
    if(!entry||!this.running||this.closed||!ui.audio.enabled||this.paused||document.hidden){this.waitSound=false;return;}
    const turn=g.turn;
    this.waitSound=true;
    void ui.voices.say(entry.who,entry.text).then(ok=>{
      if(!this.closed&&speech===this.speechId&&g===this.game&&turn===g.turn){this.waitSound=false;if(!ok&&!document.hidden){this.auto=false;this.updateAuto();}}
    });
  }
  key(e:KeyboardEvent){
    if(!this.running||this.paused||e.repeat)return;
    const g=this.game;
    if(e.code==='ArrowRight'&&g.task==='pick'){e.preventDefault();g.another();this.sync();return;}
    if(e.code!=='Space'&&e.code!=='Enter'&&e.code!=='KeyJ'&&e.code!=='KeyF')return;
    if(e.code!=='KeyJ'&&e.code!=='KeyF'&&e.target instanceof HTMLButtonElement&&!e.target.hidden&&e.target.getClientRects().length)return;
    e.preventDefault();
    if(g.step==='finished')this.leave();
    else if(g.spoken)g.next();else g.act();
    this.sync();
  }
  dispose(){
    if(this.closed)return;
    this.running=false;this.closed=true;this.token++;this.stop.abort();clearTimeout(this.loadTimeout);
    this.foley.stop();this.stage?.dispose();this.ui.voices.stop();
  }
}
