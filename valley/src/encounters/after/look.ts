import {characters,type StarId} from '../../characters.ts';
import {symbol} from '../../starEmblems.ts';
import type {Interface} from '../../ui.ts';
import {clearForeground} from '../staging.ts';
import type {Guest} from './guest.ts';
import {FieldFoley} from './noises.ts';
import {AfterLens} from './lens.ts';
import {afterwards,Neighbour,type Answer} from './neighbour.ts';
import {porch} from './porch.ts';
import {Souvenir} from './souvenir.ts';

export class Look{
  readonly id:StarId;
  private ui:Interface;
  private n:Answer;
  private lens:AfterLens;
  private actor?:Neighbour;
  private layer:HTMLElement;
  private piece:Souvenir;
  private still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  private release:()=>void;
  private signal=new AbortController();
  private time=0;
  private foley=new FieldFoley();
  private queued=false;
  private onStart:()=>void;
  private age=-1;
  private audio=false;
  private reading=0;
  private late=false;
  private missing=false;
  private statusLine='';
  private description='';
  constructor(ui:Interface,id:StarId,n:Answer,layer:HTMLElement,guest:Guest,onStart:()=>void){
    this.onStart=onStart;
    const {sim:s,view:v}=ui,{actor,item,anchor}=porch(s.world,id,s.save.groveBridge);
    this.ui=ui;this.id=id;this.layer=layer;this.n=n;
    const {object,text}=afterwards(id,n);
    this.description=text;
    layer.dataset.page='later';layer.dataset.id=id;
    layer.setAttribute('aria-label','明天还在这里 · '+object);
    layer.style.setProperty('--sky-ink',characters[id].color);
    layer.innerHTML=`<div class="after-wash"></div>
      <div class="after-drag" aria-hidden="true"></div>
      <header class="keep-title"><i>${symbol(id)}</i>
        <div><small>明天还在这里　/　${anchor.title}</small><h2>${object}</h2></div>
      </header>
      <nav aria-label="回访">
        <button type="button" data-keep="voice"></button>
        <button type="button" data-keep="leave" aria-label="回到山谷">${symbol('close')}</button>
      </nav>
      <footer class="keep-dialogue">
        <div class="keep-who"><strong>${characters[id].name}</strong><button type="button" data-keep="replay">${symbol('play')}</button></div>
        <p aria-live="polite">${text}</p>
      </footer>
      <aside class="keep-options">
        <button type="button" data-keep="breeze">${symbol('thread')}<span>接风</span></button>
        <button type="button" data-keep="closer" aria-pressed="false">${symbol('lens')}<span>细看</span>${ui.input.touch?'':'<kbd>Z</kbd>'}</button>
      </aside>
      <small class="keep-fault" role="status"></small>`;
    const lens=this.lens=new AfterLens(ui,id,actor,item,this.still);
    this.piece=new Souvenir(v.scene,id,n,item,v.quality==='low').stand(v);
    this.piece.animate({time:0,age:-1,near:1,still:this.still});
    const hero=v.hero,shade=v.heroShadow;
    const visible=hero.isEnabled(),lit=shade.isEnabled(),previous=v.meetingFocus;
    v.walk.release();
    hero.setEnabled(false);shade.setEnabled(false);
    v.meetingFocus={x:actor.x,y:actor.y+1,z:actor.z,fov:.59};
    v.stopLens=dt=>{
      clearForeground(ui,id);
      lens.place(dt);this.actor?.frame(!lens.insert);
    };
    this.release=()=>{
      v.stopLens=undefined;v.meetingFocus=previous;v.tracking=null;
      hero.setEnabled(visible);shade.setEnabled(lit);
    };
    this.icon();
    this.bind();
    void guest.ask(id).then(a=>{
      if(this.signal.signal.aborted)return;
      if(!a)throw Error('No guest');
      this.actor=new Neighbour(ui,id,a,lens.person,this.still);
      if(this.age<0&&!this.queued)this.replay();
    }).catch(()=>{
      if(this.signal.signal.aborted)return;
      this.missing=true;this.warn();
      if(this.age<0&&!this.queued)this.replay();
    });
  }
  private node<T extends HTMLElement=HTMLElement>(selector:string){return this.layer.querySelector<T>(selector)!;}
  private warn(message=''){
    if(this.signal.signal.aborted)return;
    this.statusLine=message;
    this.node('.keep-fault').textContent=(this.missing?'人物暂未载入。':'')+
      (!this.ui.audio.mix.speech?'角色语音为零，可在设置里调高。':message);
  }
  private icon(){
    this.audio=this.ui.audio.enabled;
    const b=this.node('[data-keep=voice]'),r=this.node('[data-keep=replay]');
    b.title=this.audio?'关闭游戏声音':'打开游戏声音';b.setAttribute('aria-label',b.title);
    b.innerHTML=symbol('voice')+(this.audio?'':'<s></s>');
    r.title=this.audio?'重听本句':'打开游戏声音并重听本句';r.setAttribute('aria-label',r.title);
    this.warn(this.statusLine);
  }
  private replay(){
    const {ui,actor,id,description}=this;
    this.age=-1;this.queued=true;this.warn();ui.voices.stop();actor?.turn(0);
    const stamp=++this.reading;
    const start=()=>{
      this.queued=false;this.age=0;this.foley.reset();this.onStart();
      this.actor?.turn(this.n);
    };
    if(!ui.audio.enabled||!ui.audio.mix.speech){start();return;}
    void ui.voices.soloLine(characters[id].name,description).then(ok=>{
      if(stamp!==this.reading||this.signal.signal.aborted)return;
      start();
      if(!ok&&!document.hidden&&ui.audio.enabled)
        this.warn('这句没能载入，点名字旁的播放键重听。');
    });
  }
  detail(){
    const button=this.node('[data-keep=closer]');
    this.lens.toggle();button.setAttribute('aria-pressed',String(this.lens.detail));
    this.node('[data-keep=closer] span').textContent=this.lens.detail?'退后':'细看';
  }
  private bind(){
    const {layer,ui,lens}=this,signal=this.signal.signal;
    layer.addEventListener('click',e=>{
      const action=(e.target as HTMLElement).closest('button')?.dataset.keep;
      if(!action)return;
      ui.input.gesture();
      if(action==='leave'){ui.panel('');return;}
      if(action==='closer')this.detail();
      if(action==='breeze')ui.breeze.invite(this.id);
      if(action==='replay'){
        if(!ui.audio.mix.speech){this.warn();return;}
        if(!ui.audio.enabled)ui.sound(true,s=>this.warn(s));
        else this.replay();
      }
      if(action==='voice'){
        if(ui.audio.enabled)ui.voices.stop();
        ui.sound(!ui.audio.enabled,s=>this.warn(s));
      }
    },{signal});
    const drag=this.node('.after-drag');
    let finger:{id:number;x:number;y:number}|undefined;
    drag.addEventListener('pointerdown',e=>{
      if(finger||e.button!==0)return;
      drag.setPointerCapture(e.pointerId);finger={id:e.pointerId,x:e.clientX,y:e.clientY};
    },{signal});
    drag.addEventListener('pointermove',e=>{
      if(e.pointerId!==finger?.id)return;
      const unit=Math.max(260,Math.min(innerWidth,innerHeight));
      lens.move((finger.x-e.clientX)*2.05/unit,(e.clientY-finger.y)*.81/unit);
      finger.x=e.clientX;finger.y=e.clientY;
    },{signal});
    drag.addEventListener('lostpointercapture',e=>{if(finger?.id===e.pointerId)finger=undefined;},{signal});
    drag.addEventListener('dblclick',()=>lens.reset(),{signal});
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
      if(e.code==='Tab'){
        const controls=Array.from(layer.querySelectorAll('button'));
        const i=controls.indexOf(document.activeElement as HTMLButtonElement);
        controls[(i+(e.shiftKey?-1:1)+controls.length)%controls.length]?.focus({preventScroll:true});
      }else if(e.code==='ArrowLeft'||e.code==='ArrowRight')lens.move(e.code==='ArrowLeft'?-.07:.07,0);
      else if(e.code==='ArrowUp'||e.code==='ArrowDown')lens.move(0,e.code==='ArrowUp'?.052:-.052);
      else if(e.code==='Home')lens.reset();
      else return;
      e.preventDefault();e.stopImmediatePropagation();
    },{signal,capture:true});
    this.node('[data-keep=closer]').focus({preventScroll:true});
  }
  step(dt:number){
    const {ui,actor,n,still}=this;
    this.time+=dt;
    if(this.audio!==ui.audio.enabled){
      this.icon();
      if(this.audio&&this.age>=0)this.replay();
    }
    if(!this.late&&this.time>2.2){
      this.late=true;
      if(this.age<0&&!this.queued)this.replay();
    }
    if(this.age>=0){
      this.age+=dt;this.foley.step(ui.audio,this.id,n,this.age);
    }
    const active=this.age>=0&&(ui.voices.speaking||this.age<Math.max(3.5,this.description.length*.18));
    actor?.step(dt,active?n:0);
    this.piece.animate({age:this.age,time:this.time,near:1,still});
  }
  get status(){
    return {id:this.id,page:'later',actor:!!this.actor,lip:this.actor?.lip??0,sound:this.ui.voices.playing,
      detail:this.lens.detail,age:this.age,choice:this.n};
  }
  dispose(){
    this.signal.abort();this.ui.voices.stop();this.actor?.leave();this.piece.dispose();
    this.release();this.layer.replaceChildren();this.layer.setAttribute('aria-label','留一步');
  }
}
