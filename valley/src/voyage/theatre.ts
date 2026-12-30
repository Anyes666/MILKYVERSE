import {escape,glyph,mini,button,pad} from './ink.ts';
import {onAir,background} from './tickets.ts';
import {DialogueStage} from './dialogueStage.ts';
import type {StarVoices} from '../starDubbing.ts';
import type {StarId} from '../characters.ts';
import {isStar} from '../characters.ts';
import {portraitActor} from '../starWords.ts';
import {colour} from './cabin.ts';

import type {Corner} from '../street/window.ts';

export type Say={who:string;text:string};
export type Piece={
  chapter:number;small:string;title:string;scene:string;lines:Say[];
  station?:number;choices?:string[];last?:string;review?:boolean;solo?:boolean;
  next:(answer:1|2|0)=>void|Promise<void>;
};
const quotes=(s:string)=>s.replace(/[「『]/g,'“').replace(/[」』]/g,'”');
const performer=(who:string)=>{
  const id=portraitActor(who);
  const art=id&&isStar(id)?id:undefined;
  return {art,glow:id?colour(id):'#f3cf89'};
};
function speaker(who:string,art?:StarId){
  return `<div class="vd-speaker">${glyph(art??'crest')}<b>${escape(who)}</b><i></i></div>`;
}
export class Theatre{
  private voices:StarVoices;
  private stage:DialogueStage;
  private piece?:Piece;
  private host?:HTMLElement;
  private serial=0;
  private timer=0;
  private begun=0;
  private shown=false;
  private muted=false;
  private suspended=false;
  private auto=false;
  private index=0;
  private moving=false;
  private choice=false;
  private foreground=0;
  private offer?:(host:HTMLElement,station:number)=>Corner|undefined;
  private counter?:Corner;
  constructor(voices:StarVoices,offer?:(host:HTMLElement,station:number)=>Corner|undefined){
    this.offer=offer;
    this.voices=voices;
    this.stage=new DialogueStage((id,c)=>voices.mouth(id,c),(who,c)=>voices.mouthFor(who,c));
    document.addEventListener('visibilitychange',()=>{
      clearTimeout(this.foreground);
      if(document.hidden){clearTimeout(this.timer);return;}
      const serial=this.serial;
      if(!this.piece||!this.shown||this.suspended||this.choice||this.moving)return;
      // The audio context is opened on the first gesture. Its visibility
      // listener can run later in this event than the dialogue listener.
      this.foreground=window.setTimeout(()=>{
        if(serial!==this.serial||document.hidden||this.suspended||this.choice||this.moving||!this.shown)return;
        if(!this.voices.speaking)this.repeat();
        this.schedule();
      },0);
    });
  }
  get status(){
    if(!this.piece)return;
    const l=this.piece.lines[this.index];
    return {title:this.piece.title,index:this.index,count:this.piece.lines.length,who:l?.who,text:l?.text,
      auto:this.auto,ready:this.shown,choice:this.choice,stage:this.stage.status,corner:this.counter?.status};
  }
  start(host:HTMLElement,piece:Piece,on:boolean){
    clearTimeout(this.timer);
    this.counter?.dispose();this.counter=undefined;
    this.host=host;this.piece=piece;this.index=0;this.moving=false;this.choice=false;this.muted=!on;this.suspended=false;
    host.innerHTML=`<article class="vd-play" ${background(piece.chapter)}>
      <div class="vd-paint"></div><div class="vd-wash"></div>
      <div class="vd-actors" aria-hidden="true"></div>
      <button class="vd-turn" data-vdo="advance" aria-label="继续对话"></button>
      <header class="vd-speech-nav">
        ${mini('back','back','稍后再看')}
        <div><small>${escape(piece.small)}</small><b>${escape(piece.title)}</b></div>
        <aside>${onAir(on)}${mini('history','record','已听对话')}
         <button data-vdo="auto" aria-pressed="${this.auto}">${glyph('play')}自动</button>
         ${piece.lines.length>1?`<button data-vdo="jump">${glyph('skip')}略过</button>`:''}</aside>
      </header><div class="vd-stage-note"></div>
      <div class="vd-options"></div><div class="vd-caption" aria-live="polite"></div>
    </article>`;
    this.show();
  }
  private get current(){return this.piece?.lines[this.index];}
  private select(css:string){return this.host!.querySelector<HTMLElement>(css)!;}
  private show(){
    const p=this.piece;
    if(!p||!this.host)return;
    const l=this.current;
    if(!l)return;
    const version=++this.serial;
    this.shown=false;
    this.voices.stop();
    const who=l.who,actor=performer(who);
    const speakerLine=who!=='旁白'?who:p.lines.slice(0,this.index).reverse().find(x=>x.who!=='旁白')?.who;
    const other=[...p.lines.slice(this.index+1),...p.lines.slice(0,this.index).reverse()].find(x=>x.who!=='旁白'&&x.who!==speakerLine);
    const all=this.select('.vd-play'),caption=this.select('.vd-caption');
    all.classList.toggle('asking',this.choice);
    all.classList.toggle('narration',who==='旁白');
    all.style.setProperty('--speak',actor.glow);
    caption.innerHTML=`<header>${speaker(who,actor.art)}${mini('repeat','voice','重听这句话')}</header>
      <button data-vdo="advance" class="vd-text">${escape(quotes(l.text))}</button>
      <footer><span>${p.review?'重温　':''}${pad(this.index+1)} / ${pad(p.lines.length)}</span>
        ${this.choice?'<b>选择你的回答</b>':`<button data-vdo="advance">${this.index+1===p.lines.length?(p.choices?'回答':p.last??'继续'):'继续'}${glyph('next')}</button>`}
      </footer>`;
    this.select('.vd-options').innerHTML=this.choice&&p.choices?p.choices.map((s,i)=>`<button data-vdo="choose:${i+1}">${glyph('crest')}<span>${escape(s)}</span>${glyph('next')}</button>`).join(''):'';
    const setting=this.select('.vd-stage-note');
    setting.textContent=this.index===0&&!this.choice?p.scene:'';
    if(setting.textContent)setting.classList.add('present');else setting.classList.remove('present');
    const host=this.select('.vd-actors');
    const animate=this.stage.show(host,{who,text:l.text,partner:who==='旁白'?speakerLine:other?.who,chapter:p.chapter,
      index:this.index,choosing:this.choice,solo:p.solo});
    const reveal=()=>{
      if(version!==this.serial||this.shown)return;
      this.shown=true;
      if(!this.choice)this.repeat(false);
      else if(p.station&&this.offer){
        this.counter=this.offer(all,p.station);
        if(this.suspended)this.counter?.pause(true);
      }
      this.schedule();
    };
    // Slow devices can always advance. A transient model failure must not
    // silence the dialogue or prevent a choice.
    void animate.catch(()=>{if(version===this.serial)host.dataset.fallback='true';}).then(reveal);
    window.setTimeout(reveal,1900);
    this.host.focus({preventScroll:true});
  }
  repeat(restart=true){
    // Stage completion and its fallback may run while the history log is
    // playing an older line. Only the active, revealed caption may take over.
    if(this.suspended||!this.shown)return;
    const l=this.current;
    this.begun=performance.now();
    if(!l||this.muted||document.hidden)return;
    if(restart&&!this.choice)this.stage.restart();
    void this.voices.say(l.who,l.text);
  }
  cornerKey(e:KeyboardEvent){
    if(!this.choice||!this.counter||this.suspended)return false;
    if(this.counter.key(e))return true;
    if(e.target instanceof HTMLButtonElement&&e.code==='Enter')return false;
    const n=e.code==='Digit1'?1:e.code==='Digit2'?2:
      e.code==='Enter'||e.code==='KeyJ'?this.counter.selected:0;
    if(!n)return false;
    e.preventDefault();this.choose(n);return true;
  }
  audio(on:boolean){
    this.muted=!on;
    if(this.counter)this.counter.sound(on);
    else if(on&&this.shown)this.repeat();
    if(!on)this.voices.stop();
  }
  pause(on:boolean,returningFromLog=false){
    this.suspended=on;this.counter?.pause(on);
    if(on)return;
    if(returningFromLog){this.voices.stop();if(this.counter)this.counter.sound(!this.muted);else this.repeat();}
    this.schedule();
  }
  private schedule(){
    clearTimeout(this.timer);
    if(!this.auto||!this.piece||this.suspended||this.choice||!this.shown||this.moving)return;
    let quiet=0;
    const check=()=>{
      if(this.suspended||!this.piece||!this.auto||this.moving||this.choice)return;
      if(!document.hidden&&!this.voices.speaking){
        const now=performance.now();
        quiet||=now;
        const chars=this.current?.text.length??0;
        if(now-quiet>430&&now-this.begun>Math.max(1460,chars*(this.muted?212:140)+660)){
          this.advance();return;
        }
      }else quiet=0;
      this.timer=window.setTimeout(check,95);
    };
    check();
  }
  toggleAuto(){
    if(!this.piece)return;
    this.auto=!this.auto;
    this.select('[data-vdo="auto"]').setAttribute('aria-pressed',String(this.auto));
    this.schedule();
  }
  log(){
    const p=this.piece!;
    return `<h2>${escape(p.title)}</h2>${p.scene?'<p>'+escape(p.scene)+'</p>':''}
      <div class="vd-log">${p.lines.slice(0,this.index+1).map((l,i)=>
        `<button data-vdo="listen:${i}">${glyph('voice')}<span><b>${escape(l.who)}</b>${escape(l.text)}</span></button>`).join('')}</div>`;
  }
  listen(i:number){const l=this.piece?.lines[i];if(l&&i<=this.index)void this.voices.say(l.who,l.text);}
  advance(skip=false){
    const p=this.piece;
    if(!p||this.moving||this.choice||this.suspended)return;
    clearTimeout(this.timer);
    if(!skip&&this.index+1<p.lines.length){this.index++;this.show();return;}
    if(p.choices){
      this.index=p.lines.length-1;this.choice=true;
      this.show();
    }else this.go(0);
  }
  choose(n:number){
    if(this.choice&&(n===1||n===2))this.go(n);
  }
  private go(n:0|1|2){
    const p=this.piece;
    if(!p||this.moving)return;
    this.moving=true;
    this.voices.stop();clearTimeout(this.timer);
    void Promise.resolve(p.next(n)).finally(()=>{if(p===this.piece)this.moving=false;});
  }
  dispose(){
    this.serial++;
    clearTimeout(this.timer);clearTimeout(this.foreground);
    this.counter?.dispose();this.counter=undefined;
    this.voices.stop();this.stage.dispose();this.host=undefined;this.piece=undefined;
  }
}
