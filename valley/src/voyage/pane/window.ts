import stories from '../../../art/starfall/pane-script.json' with {type:'json'};
import {characters,isStar,starOrder,type CharacterId} from '../../characters.ts';
import type {StarVoices} from '../../starDubbing.ts';
import type {Line} from '../dialogueCast.ts';
import {mini,glyph,name,pad} from '../ink.ts';
import {onAir} from '../tickets.ts';
import {backdrop,roster} from '../cabin.ts';
import {paintFor} from './drawing.ts';
import {choices,type Choice} from './trace.ts';
import {MistGlass} from './glass.ts';

export interface WindowActor{
  readonly status?:{speaker?:string};
  readonly speakerLip:number;
  show(host:HTMLElement,info:Line):Promise<void>;
  restart():void;
  dispose():void;
}

export function windowPage(enabled:boolean,local=false){
  const sides=local?'<b></b>':mini('pane-prev','back','前一位旅伴')+'<b></b>'+mini('pane-next','next','后一位旅伴');
  const background=local?'':`style="--city:url('${backdrop(8)}')"`;
  return `<section class="vd-wp" ${background} aria-label="雾窗借一笔">
    ${local?'':'<div class="wp-room"></div>'}
    <div class="wp-person" aria-hidden="true"></div>
    <header>
      ${mini('back','back',local?'离开雾窗':'回到同行')}
      <div class="wp-location"><span>雾窗借一笔</span><small></small></div>
      <div class="wp-nav">${sides}</div>
      ${onAir(enabled)}
    </header>
    <aside class="wp-voice">
      <div><b></b><span></span>${mini('pane-play','voice','重听这一句')}</div>
      <p role="status" aria-live="polite" aria-atomic="true"></p>
    </aside>
    <div class="wp-frame">
      ${local?'':'<div class="wp-city"></div>'}
      <div class="wp-glass">
        <canvas aria-hidden="true"></canvas>
        ${choices.map(k=>`<button type="button" class="wp-pick" data-vdo="pane-pick:${k}" aria-keyshortcuts="${k==='a'?1:2}"><span></span></button>`).join('')}
      </div>
      <div class="wp-corners" aria-hidden="true">${glyph('crest')}${glyph('crest')}</div>
    </div>
    <footer>
      <div class="wp-help">${glyph('act')}从水珠划到一幅画，也可以点选<span>1 / 2</span></div>
      <button type="button" class="wp-again" data-vdo="pane-again" aria-keyshortcuts="R" hidden>${glyph('loop')}擦去重画</button>
    </footer></section>`;
}

/** Player marks are deliberately ephemeral. Only this controller owns the
 * current stroke. No saves, rolls or unlocks are required at the window. */
export class WindowSeat{
  private host:HTMLElement;
  private id:CharacterId;
  private stage:WindowActor;
  private voices:StarVoices;
  private sheet:MistGlass;
  private pick?:Choice;
  private text='';
  private token=0;
  private timer=0;
  private recover=false;
  private ready=false;
  private audible:()=>boolean;
  private changed:(id:CharacterId)=>void;
  private button=(k:Choice)=>this.host.querySelector<HTMLButtonElement>(`[data-vdo="pane-pick:${k}"]`)!;
  constructor(el:HTMLElement,id:CharacterId,stage:WindowActor,voices:StarVoices,enabled:()=>boolean,change:(id:CharacterId)=>void){
    this.id=id;this.stage=stage;this.voices=voices;this.changed=change;
    this.host=el.querySelector('.vd-wp')!;
    this.audible=enabled;
    this.sheet=new MistGlass(this.host.querySelector('.wp-glass')!,id,key=>this.show(key));
    this.enableTap();
    this.show();document.addEventListener('visibilitychange',this.visibility);
  }
  // Chrome can suppress the first compatibility click after a drag is
  // cancelled. Commit a one-finger tap on release, and consume that tap's
  // synthetic mouse events. Leave pen, mouse and keyboard clicks native.
  private enableTap(){
    let tap:{x:number;y:number;id:number;button:HTMLButtonElement}|undefined;
    this.host.addEventListener('touchstart',e=>{
      const touch=e.touches[0];
      const button=e.target instanceof Element?e.target.closest<HTMLButtonElement>('button[data-vdo]'):null;
      tap=e.touches.length===1&&button?{x:touch.clientX,y:touch.clientY,id:touch.identifier,button}:undefined;
    },{passive:true});
    const cancel=()=>{tap=undefined;};
    this.host.addEventListener('touchcancel',cancel,{passive:true});
    this.host.addEventListener('touchmove',e=>{
      const t=e.touches[0];
      if(tap&&(!t||Math.hypot(t.clientX-tap.x,t.clientY-tap.y)>12))cancel();
    },{passive:true});
    this.host.addEventListener('touchend',e=>{
      const last=tap,t=e.changedTouches[0];
      cancel();
      if(!last||!e.cancelable||e.touches.length||last.id!==t.identifier||
        !last.button.contains(document.elementFromPoint(t.clientX,t.clientY)))return;
      e.preventDefault();
      last.button.click();
    },{passive:false});
  }
  frame(dt:number){this.sheet.frame(dt);}
  cancelStroke(){return this.sheet.cancelStroke();}
  get status(){return {...this.sheet.status,scene:this.stage.status,lip:this.stage.speakerLip,text:this.text,ready:this.ready};}
  private visibility=()=>{
    if(document.hidden){this.recover=this.recover||this.voices.speaking||!this.ready;return;}
    if(this.recover&&this.audible()){this.recover=false;this.replay();}
  };
  move(sign:number){
    const i=(roster.indexOf(this.id)+roster.length+sign)%roster.length;
    this.id=roster[i];this.changed(this.id);this.clear();
  }
  clear(){
    this.sheet.reset(this.id);this.show();
  }
  choose(k:Choice){this.sheet.answer(k);}
  private show(key?:Choice){
    const {host,id,stage,voices}=this;
    this.pick=key;
    const story=stories[id],who=characters[id].name;
    const branch=key??'mark',text=this.text=key?story[key].text:story.prompt;
    host.style.setProperty('--tint',paintFor(id));
    host.dataset.id=id;
    host.querySelector('.wp-location small')!.textContent=story.title;
    host.querySelector('.wp-nav b')!.textContent=pad(1+roster.indexOf(id))+' / '+roster.length;
    host.querySelector('.wp-voice b')!.textContent=name(id);
    host.querySelector('.wp-voice p')!.textContent=text;
    host.querySelector<HTMLElement>('.wp-help')!.hidden=!!key;
    const again=host.querySelector<HTMLButtonElement>('.wp-again')!;
    const focus=document.activeElement;
    const restore=focus===again||choices.some(k=>this.button(k)===focus);
    again.hidden=!key;
    for(const k of choices){
      const b=this.button(k);b.hidden=!!key;
      b.querySelector('span')!.textContent=story[k].label;
      b.setAttribute('aria-label','接着画'+story[k].label);
    }
    const glass=host.querySelector<HTMLElement>('.wp-glass')!;
    glass.setAttribute('role','group');
    glass.setAttribute('aria-label',key?story.mark+'。'+story[key].draw:story.mark+'。划向一幅画或点选它。');
    if(restore)(key?again:this.button('a')).focus({preventScroll:true});
    const image=host.querySelector<HTMLElement>('.wp-person')!;
    const serial=++this.token;
    image.classList.remove('wp-failed');
    if(stage.status?.speaker!==id)image.classList.add('wp-wait');
    clearTimeout(this.timer);voices.stop();this.recover=false;this.ready=false;
    let spoken=false;
    const speak=()=>{
      if(serial!==this.token||spoken)return;
      spoken=true;
      if(this.audible()&&!document.hidden)void voices.say(who,text);
    };
    this.timer=window.setTimeout(speak,1270);
    void stage.show(image,{chapter:isStar(id)?starOrder.indexOf(id)+2:1,who,text,solo:true,
      index:key?key==='a'?1:2:0,choosing:false,pane:{id,branch}})
      .then(()=>{if(serial===this.token)image.classList.remove('wp-wait');})
      .catch(()=>{if(serial===this.token)image.classList.add('wp-failed');})
      .finally(()=>{
        if(serial!==this.token)return;
        this.ready=true;clearTimeout(this.timer);speak();
      });
  }
  replay(){
    if(!this.ready){this.show(this.pick);return;}
    this.stage.restart();
    if(this.audible())void this.voices.say(characters[this.id].name,this.text);
  }
  dispose(){
    ++this.token;clearTimeout(this.timer);
    document.removeEventListener('visibilitychange',this.visibility);
    this.sheet.dispose();this.stage.dispose();this.voices.stop();
  }
}
