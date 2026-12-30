import {avatar,button,escape,glyph,mini,pad} from '../ink.ts';
import {onAir} from '../tickets.ts';
import {backdrop} from '../cabin.ts';
import {voiceActor} from '../../starWords.ts';
import {isCharacter} from '../../characters.ts';
import type {StarVoices} from '../../starDubbing.ts';
import type {Voyage} from '../book.ts';
import {PocketLens} from './viewer.ts';
import {adjacent,cargo,lamps,loaded,locate} from './collection.ts';

export function porcelainPage(v:Voyage,enabled:boolean){
  const order=loaded(v);
  const controls=order.length>1;
  return `<article class="vd-miniature">
    <div class="vd-po-sky"></div>
    <header class="vd-po-head">
      <div>${mini('back','back','收起小车站')}<h2>碗底小车站</h2></div>
      <span>${glyph('rail')}<b>${pad(order.length)}</b> / 48 ${onAir(enabled)}</span>
    </header>
    <div class="vd-po-stage">
      <div class="vd-po-dial"></div>
      <span class="vd-po-instruct">拖动旋转　·　轻触放大</span>
      <canvas tabindex="0" role="button" aria-label="拖动旋转，轻触放大，也可用方向键与回车键"></canvas>
      <i hidden>小车站暂时无法显示，回信还在。</i>
      <div>${mini('item-zoom','lens','放大或还原物件')}${mini('item-reset','loop','回到正面')}</div>
    </div>
    <aside class="vd-po-letter">
      <div class="vd-po-page" tabindex="0" aria-live="polite"></div>
      <footer>${button('item-play','听回信','voice','vd-gold')}
        ${controls?button('item-auto','逐站听','play','vd-soft'):''}
        ${button('item-album','看手记','book','vd-soft')}</footer>
    </aside>
    <div class="vd-po-nav">${controls?mini('item-prev','back','上一件留念物'):''}
      <div class="vd-rail">${order.map(i=>`<button aria-label="第${i}站 · ${escape(cargo(v,i)!.token)}" data-vdo="item-to:${i}"><span>${pad(i)}</span></button>`).join('')}</div>
      ${controls?mini('item-next','next','下一件留念物'):''}
    </div></article>`;
}

// An album reads the saved first reply only. Nothing here writes to a slot.
// Let one complete line release its channel before scheduling the next letter.
export class MiniatureShelf{
  private lens?:PocketLens;
  private screen:HTMLElement;
  private order:number[];
  private v:Voyage;
  private voices:StarVoices;
  private resize:ResizeObserver;
  private number=0;
  private timer=0;
  private queue=0;
  private serial=0;
  private dead=false;
  get station(){return this.number;}
  get auto(){return this.queue>0;}
  get near(){return !!this.lens?.close;}
  onPick=(_station:number)=>{};
  constructor(screen:HTMLElement,v:Voyage,low:boolean,voices:StarVoices){
    this.screen=screen;this.v=v;this.order=loaded(v);this.voices=voices;
    this.resize=new ResizeObserver(()=>this.center());
    this.resize.observe(this.find('.vd-rail'));
    const c=this.find<HTMLCanvasElement>('canvas');
    const fallback=()=>{
      this.lens?.dispose();this.lens=undefined;c.hidden=true;
      this.find('.vd-po-stage>i').hidden=false;this.find('.vd-po-instruct').hidden=true;this.find('.vd-po-stage>div:last-child').hidden=true;
    };
    try{
      const lens=this.lens=new PocketLens(c,lamps(v),low);
      lens.onError=fallback;
      lens.onZoom=on=>{
        this.find('[data-vdo="item-zoom"]').setAttribute('aria-pressed',String(on));
        this.find('.vd-po-stage').classList.toggle('is-near',on);
        this.find('.vd-po-instruct').textContent=on?'拖动旋转　·　轻触还原':'拖动旋转　·　轻触放大';
      };
    }catch{fallback();}
  }
  private find<T extends HTMLElement=HTMLElement>(selector:string){return this.screen.querySelector<T>(selector)!;}
  select(preferred:number,sound=true,keepPlaying=false){
    if(!keepPlaying)this.cancel();
    const id=locate(this.v,preferred),row=cargo(this.v,id);
    if(this.dead||!row)return;
    this.number=id;this.onPick(id);
    const {chapter,token,place,letter,title}=row;
    this.lens?.select(row);
    this.find('.vd-miniature').style.setProperty('--vd-picture',`url("${backdrop(chapter)}")`);
    const page=this.find('.vd-po-page'),who=voiceActor(letter.who);
    page.innerHTML=`<small>${pad(id)}　${escape(title)}　<span>${escape(place)}</span></small><h2>${escape(token)}</h2>
      <p>${escape(letter.text)}</p>
      <div>${isCharacter(who)&&letter.who!=='小晚'?avatar(who):glyph('mail')} ${escape(letter.who)}</div>`;
    page.scrollTop=0;
    this.screen.querySelectorAll('[data-vdo^="item-to:"]').forEach(b=>{
      b.setAttribute('aria-pressed',String(b.getAttribute('data-vdo')==='item-to:'+id));
    });
    this.center();
    if(sound)this.play();
  }
  private center(){
    if(!this.number||this.dead)return;
    const rail=this.find('.vd-rail'),current=this.find('[data-vdo="item-to:'+this.number+'"]');
    rail.scrollLeft=current.offsetLeft+(current.offsetWidth-rail.offsetWidth)*.5;
  }
  step(d:-1|1){this.select(adjacent(this.order,this.number,d));}
  zoom(){this.lens?.zoom();}
  reset(){this.lens?.reset();this.lens?.zoom(false);}
  cancel(){
    this.serial++;clearTimeout(this.timer);this.queue=0;
    const a=this.screen.querySelector<HTMLButtonElement>('[data-vdo="item-auto"]');
    if(a){a.setAttribute('aria-pressed','false');a.innerHTML=glyph('play')+'<span>逐站听</span>';}
  }
  toggle(){
    if(this.auto){this.cancel();this.voices.stop();return;}
    this.queue=this.order.length;
    const a=this.find('[data-vdo="item-auto"]');
    a.setAttribute('aria-pressed','true');a.innerHTML=glyph('pause')+'<span>停在这</span>';
    this.play(true);
  }
  play(continueCurrent=false){
    const row=cargo(this.v,this.number);
    if(!row||this.dead)return;
    const serial=++this.serial;
    clearTimeout(this.timer);
    const sound=continueCurrent&&this.voices.speaking?Promise.resolve(true):this.voices.say(row.letter.who,row.letter.text);
    void sound.then(started=>{
      if(this.dead||this.serial!==serial||!this.auto)return;
      if(!started){this.cancel();return;}
      const next=()=>{
        if(this.dead||this.serial!==serial)return;
        if(document.hidden){this.cancel();return;}
        if(this.voices.speaking){this.timer=window.setTimeout(next,128);return;}
        if(this.queue<=1){this.cancel();return;}
        this.timer=window.setTimeout(()=>{
          if(this.serial!==serial||this.dead)return;
          if(document.hidden){this.cancel();return;}
          this.queue--;
          this.select(adjacent(this.order,this.number,1),true,true);
        },720);
      };
      next();
    });
  }
  dispose(){
    this.dead=true;this.resize.disconnect();this.cancel();this.lens?.dispose();this.lens=undefined;
  }
}
