import type {FieldAction,FieldContext} from '../field/live.ts';
import type {Interface} from '../ui.ts';
import {symbol} from '../starEmblems.ts';
import {Foley} from '../voyage/runner.ts';
import {step} from './arc.ts';
import {story,windowX,type Choice} from './route.ts';
import {WindGame,type Event} from './game.ts';
import type {BreezeBook} from './book.ts';
import {Cast} from './voices.ts';
import {Windows} from './windows.ts';
import {Meters} from './meters.ts';
import {Gesture} from './gesture.ts';
import {Afternoon,type Display,type Page} from './stage.ts';
import {btn,kite,dialogue,sport,award,how} from './pages.ts';

export function startBreeze(ctx:FieldContext,n:number):FieldAction{
  return new WindVisit(ctx,n);
}

class WindVisit implements FieldAction{
  private ctx:FieldContext;
  private book:BreezeBook;
  private ui:Interface;
  private screen:HTMLElement;
  private box:HTMLElement;
  private popup:HTMLElement;
  private label:HTMLElement;
  private cast:Cast;
  private controls:Gesture;
  private overlay:Windows;
  private meters?:Meters;
  private theatre:Afternoon;
  private events=new AbortController();
  private detach:()=>void;
  private disposed=false;
  private n:number;
  private page:Page='intro';
  private game:WindGame;
  private phrase=0;
  private album=false;
  private choice:Choice=1;
  private stopped=false;
  private fx=new Foley();
  private clock=0;
  private lag=0;
  private loaded=false;
  private ready=false;
  private still=false;
  private auto=true;
  private twist=0;
  private notice=0;
  private bail=0;
  private air?:boolean;
  get status(){
    if(this.disposed)return;
    const {game:g,ui,cast,book,choice,page,ready,stopped,n,phrase}=this;
    const lens=this.theatre.lens,guide=page==='game'?g.forecast:undefined;
    const target=g.landing;
    return {n,page,ready,stopped,choice,phrase,auto:this.auto,site:this.ctx.site.id,
      count:book.count,stars:book.stars,temporary:book.temporary,
      acting:this.theatre.direction,actor:cast.line?.actor,words:cast.line?.text,voice:ui.voices.playing,mute:!ui.audio.enabled,
      faults:ui.voices.faults,ended:cast.finished,twist:this.twist,
      play:page==='game'?{phase:g.phase,ticks:g.ticks,at:g.at,miss:g.misses,shots:g.shots,help:g.helping,
        clean:g.clean,bank:g.routed,aim:g.aim,center:g.center,half:g.half,queued:g.queued,pulling:g.pulling,
        last:g.last,load:g.loaded,shot:guide?.pick,held:g.heldAim,wind:g.round.wind,
        target,drop:target===undefined?undefined:lens.point(target,.029),
        windows:[1,2].slice(0,g.last?2:1).map(i=>lens.point(windowX(g.round,i as Choice,g.time),g.round.y))}:undefined,
      result:g.result};
  }
  constructor(ctx:FieldContext,n:number){
    this.ctx=ctx;this.n=n;this.game=new WindGame(n);
    const ui=this.ui=ctx.ui;
    this.book=ui.breeze.book;
    this.still=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const root=this.screen=document.createElement('section');
    root.id='gust';root.tabIndex=-1;root.dataset.ready='false';
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','兜住一阵风');
    root.innerHTML=`<canvas class="bz-glass" aria-hidden="true"></canvas>
      <div class="bz-veil"><div>${kite}<span>等她们系好绸带…</span></div></div>
      <div class="bz-box"></div>
      <nav class="bz-head">${btn('back',symbol('back'),'返回')+btn('audio',symbol('mute'),'开启配音')}</nav>
      <div class="bz-popup" hidden></div><div class="bz-alert" role="status" hidden></div>`;
    ctx.host.append(root);
    this.box=root.querySelector('.bz-box')!;
    this.popup=root.querySelector('.bz-popup')!;
    this.label=root.querySelector('.bz-alert')!;
    this.theatre=new Afternoon(ctx,n);
    this.overlay=new Windows(root.querySelector('.bz-glass')!);
    this.cast=new Cast(ui,this.box,s=>this.notify(s));
    const {signal}=this.events;
    this.controls=new Gesture(root,{
      game:()=>this.game,lens:()=>this.theatre.lens,page:()=>this.page,
      blocked:()=>this.stopped||!this.ready,back:()=>this.back(),click:k=>this.click(k),
      twist:d=>this.twist+=d,gesture:()=>ui.input.gesture()
    },signal);
    this.detach=ui.breeze.attach(n,this);
    this.audioIcon();this.notice=0;
    const lost=()=>{
      this.controls.clear();
      if(this.page==='game'&&this.ready&&!this.stopped)this.pause();
      else if(document.hidden&&this.cast.line)this.cast.interrupt();
    };
    window.addEventListener('blur',lost,{signal});
    window.addEventListener('resize',()=>this.resize(),{signal});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)lost();
      else if(!this.stopped&&!this.cast.finished)this.cast.repeat();
    },{signal});
    ctx.signal.addEventListener('abort',()=>this.dispose(),{once:true,signal});
    root.focus({preventScroll:true});this.resize();
    // Project the HUD only after the valley has applied this frame's lens.
    const scene=ui.view.scene;
    const observer=scene.onAfterRenderObservable.add(()=>{
      if(!this.ready||this.disposed)return;
      try{
        const info=this.overlay.draw(this.theatre,this.display(0),this.controls.pull);
        if(this.page==='game')this.meters!.draw(this.game,this.theatre.lens,info);
      }catch(error){queueMicrotask(()=>this.fail(error));}
    });
    signal.addEventListener('abort',()=>scene.onAfterRenderObservable.remove(observer),{once:true});
    this.bail=window.setTimeout(()=>this.fail('风窗载入超时'),60000);
    if(ctx.signal.aborted){this.dispose();return;}
    void this.theatre.load(signal).then(()=>{this.loaded=true;}).catch(error=>this.fail(error));
  }
  private notify(s:string){
    if(this.disposed)return;
    this.notice=3.8;this.label.hidden=false;this.label.textContent=s;
  }
  private fail(error:unknown){
    if(this.disposed)return;
    console.warn('兜住一阵风',this.n,error);
    this.ctx.leave('这阵风暂时没能赶来，稍后可在原地重试。');
  }
  private resize(){
    const {screen,theatre}=this;
    const w=Math.max(1,screen.clientWidth),h=Math.max(1,screen.clientHeight);
    theatre.lens.view.width=w;theatre.lens.view.height=h;
    this.overlay.resize(w,h,Math.min(2,devicePixelRatio||1));this.controls.clear();
  }
  private display(dt:number):Display{return {page:this.page,game:this.game,dt,time:this.clock,still:this.still,
    cast:this.cast,who:this.cast.line?.actor,phrase:this.phrase,choice:this.choice,voice:this.ui.voices,twist:this.twist};}
  private audioIcon(){
    const on=this.ui.audio.enabled;
    if(on===this.air||this.disposed)return;
    this.air=on;
    const b=this.screen.querySelector<HTMLElement>('[data-bz="audio"]')!;
    b.innerHTML=symbol(on?'voice':'mute');
    b.setAttribute('aria-label',b.title=on?'关闭声音和配音':'开启声音和配音');
  }
  private async sound(on:boolean){
    const {ui}=this;
    const line=this.cast.line;
    if(!on)this.cast.interrupt();
    try{
      await ui.audio.set(on);ui.soundIcon();ui.onSound(on);
      if(this.disposed)return;
      this.audioIcon();
      if(on&&!ui.audio.mix.speech)this.notify('设置里的对白音量为零');
      else if(on&&line&&line===this.cast.line&&!this.stopped)this.cast.repeat();
    }catch{this.notify('声音暂时没能打开，请再轻点一次');}
  }

  private setPage(page:Page,markup:string){
    this.cast.clear();this.controls.clear();this.twist=0;
    this.stopped=false;this.popup.hidden=true;this.box.inert=false;
    this.screen.querySelector<HTMLElement>('.bz-head')!.inert=false;
    this.page=page;this.screen.dataset.page=page;
    this.label.hidden=true;this.notice=0;
    this.box.innerHTML=markup;this.lag=0;
    this.screen.focus({preventScroll:true});
    const back=this.screen.querySelector<HTMLElement>('[data-bz="back"]')!;
    back.setAttribute('aria-label',back.title=page==='game'?'暂停':'返回');
  }
  private begin(){
    this.album=false;this.phrase=0;
    this.game=new WindGame(this.n);this.overlay.clear();
    this.setPage('game',sport(this.n,this.ui.input.touch));
    this.meters=new Meters(this.box,this.ui.input.touch);
  }
  private lines(){
    const scene=story(this.n);
    return this.page==='outro'?scene.ends[this.choice-1].reply:scene.intro;
  }
  private say(outro:boolean){
    if(!outro)this.album=false;
    this.setPage(outro?'outro':'intro',dialogue(this.n,outro,this.book));
    this.phrase=0;this.autoIcon();
    this.cast.quote(this.lines()[0]);
  }
  private autoIcon(){
    const btn=this.box.querySelector<HTMLElement>('[data-bz="auto"]')!;
    btn.setAttribute('aria-pressed',String(this.auto));btn.textContent=this.auto?'自动中':'手动';
  }
  private advance(skip=false){
    if(this.page!=='intro'&&this.page!=='outro')return;
    if(!skip&&this.phrase+1<this.lines().length){this.cast.quote(this.lines()[++this.phrase]);return;}
    if(this.page==='intro')this.begin();else this.collect(this.album);
  }
  private collect(album:boolean){
    this.album=album;
    this.setPage(album?'album':'prize',award(this.n,this.game,this.choice,this.book,album));

  }
  private pause(){
    if(this.stopped||!this.ready)return;
    this.controls.clear();this.stopped=true;
    this.cast.interrupt();this.box.inert=true;
    this.screen.querySelector<HTMLElement>('.bz-head')!.inert=true;
    this.popup.innerHTML=how(this.n,this.page==='game',this.ui.input.touch);
    this.popup.hidden=false;
    this.popup.querySelector<HTMLButtonElement>('[data-bz="resume"]')!.focus({preventScroll:true});
  }
  private resume(){
    this.stopped=false;this.popup.hidden=true;this.popup.replaceChildren();this.box.inert=false;
    this.screen.querySelector<HTMLElement>('.bz-head')!.inert=false;
    this.screen.focus({preventScroll:true});
    this.cast.repeat();
  }
  back(){
    if(this.disposed)return;
    if(this.stopped){this.resume();return;}
    if(this.ready&&this.page==='game'){this.pause();return;}
    if(this.ready&&this.page==='outro'){this.collect(this.album);return;}
    if(this.ready&&this.page==='album'){this.say(false);return;}
    this.ctx.leave();
  }
  private click(k:string){
    if(this.disposed)return;
    if(k==='back'){this.back();return;}
    if(!this.ready||this.stopped&&!['retry','resume','leave'].includes(k))return;
    if(k!=='audio')this.ui.input.gesture();
    const {n,ui,page,game:g}=this;
    switch(k){
      case 'audio':void this.sound(!ui.audio.enabled);return;
      case 'help':this.pause();return;
      case 'resume':this.resume();return;
      case 'leave':this.ctx.leave();return;
      case 'forward':this.ctx.leave();this.ctx.track('breeze-'+(n%9+1));return;
      case 'visit0':case 'visit1':{
        const id=story(n).pair[k==='visit0'?0:1];
        this.ctx.leave();this.ctx.track('rain-'+id);return;
      }
      case 'retry':this.begin();return;
      case 'reprise':this.say(true);return;
      case 'auto':this.auto=!this.auto;this.autoIcon();return;
      case 'repeat':if(!ui.audio.enabled)void this.sound(true);else this.cast.repeat();return;
      case 'line':this.advance();return;
      case 'skip':this.advance(true);return;
      case 'gift1':case 'gift2':{
        const pick=k==='gift1'?1:2;
        if(this.book.best(n,pick)){this.choice=pick;this.collect(true);}
        return;
      }
      case 'throw':
        if(page==='game'&&!this.controls.pull&&(g.loaded||g.falling)){
          if(g.queued)g.resetAim();else g.serve();
        }
        return;
      case 'window1':case 'window2':{
        if(page!=='game'||!g.loaded||k==='window2'&&!g.last)return;
        if(this.controls.hint(k==='window1'?1:2))this.fx.play(ui.audio,'pick');
        else this.notify('先往旁边挪两步，再试一次。');
        return;
      }
    }
  }
  private event(e:Event){
    const {game:g,ui,cast,fx}=this,s=story(this.n);
    this.overlay.add(e);
    switch(e.kind){
      case 'centre':case 'basket':cast.react(s.basket);fx.play(ui.audio,'pick');break;
      case 'throw':fx.play(ui.audio,'cast');break;
      case 'miss':cast.react(s.miss);fx.play(ui.audio,'miss');break;
      case 'brush':fx.play(ui.audio,'hit');break;
      case 'bank':cast.react(s.skill);fx.play(ui.audio,'switch');break;
      case 'gift':case 'perfect':
        if(e.kind==='perfect')cast.react(s.skill);
        fx.play(ui.audio,'gate');break;
      case 'turn':cast.react(s.last);fx.play(ui.audio,'reveal');break;
      case 'bow':this.choice=g.choice!;this.book.record(this.n,g.result!);fx.play(ui.audio,'burst');break;
    }
  }
  frame(dt:number){
    if(this.disposed||!this.loaded)return;
    this.audioIcon();
    if(document.hidden||this.stopped)dt=0;
    try{
      if(!this.ready){
        if(!this.theatre.ready())return;
        clearTimeout(this.bail);
        this.screen.dataset.ready='true';this.ready=true;
        this.ui.rememberPlace('breeze',this.n);
        this.say(false);dt=0;
      }
      this.clock+=dt;
      if(dt>0){
        if(this.page==='game'){
          this.lag+=dt;
          const g=this.game;
          while(this.lag>=step){
            this.lag-=step;
            this.controls.step();g.step();
            for(const e of g.take())this.event(e);
          }
          this.cast.step(dt,true);
          if(g.phase==='done'&&this.cast.quiet)this.say(true);
        }else if(this.page==='intro'||this.page==='outro'){
          this.cast.step(dt,false);if(this.auto&&this.cast.finished)this.advance();
        }
        if(this.notice>0&&(this.notice-=dt)<=0)this.label.hidden=true;
      }
      return this.theatre.paint(this.display(dt));
    }catch(error){this.fail(error);}
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;clearTimeout(this.bail);
    this.events.abort();this.detach();
    this.cast.clear();this.controls.clear();this.theatre.dispose();
    const glass=this.screen.querySelector('canvas')!;
    glass.width=glass.height=0;
    this.screen.remove();this.screen.replaceChildren();
  }
}
