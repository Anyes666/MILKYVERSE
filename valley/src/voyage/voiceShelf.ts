import {characters,clipName,type CharacterId} from '../characters.ts';
import {records} from '../valleyChatter.ts';
import type {LanternStudio} from '../lanternStudio.ts';
import type {StarVoices} from '../starDubbing.ts';
import {button,escape,glyph,pad} from './ink.ts';

export function recordList(id:CharacterId){
  return `<div class="vd-records" aria-label="旅伴留声">${records(id).map((row,i)=>
    `<button class="vd-song" data-vdo="line:${i}" type="button" aria-pressed="false">
      <b>${pad(i+1)}</b><span><strong>${row.title}</strong>${escape(row.text)}</span>
      <i>${glyph('play')}${glyph('pause')}</i><u aria-hidden="true"></u></button>`).join('')}</div>`;
}
export function recordBar(){
  return button('queue','连播全部','play','vd-gold')+button('skip-song','下一句','next','vd-soft');
}

// Only the currently selected character owns this shelf. Changing actors or
// closing the panel cancels pending advances, even during an audio fetch.
export class VoiceShelf{
  private voices:StarVoices;
  private studio:LanternStudio;
  private rows:ReturnType<typeof records>;
  private keys:string[];
  private id:CharacterId;
  private buttons:HTMLButtonElement[];
  private queue:HTMLButtonElement;
  private auto=false;
  private raf=0;
  private timer=0;
  private index=-1;
  private playing=-1;
  private hidden=()=>{if(document.hidden)this.cancel();};
  constructor(host:HTMLElement,id:CharacterId,voices:StarVoices,studio:LanternStudio){
    this.id=id;this.voices=voices;this.studio=studio;
    this.rows=records(id);
    this.keys=this.rows.map(row=>voices.key(characters[id].name,row.text));
    this.buttons=Array.from(host.querySelectorAll<HTMLButtonElement>('.vd-song'));
    this.queue=host.querySelector<HTMLButtonElement>('[data-vdo="queue"]')!;
    document.addEventListener('visibilitychange',this.hidden);
    this.reflect();
  }
  private setQueue(on:boolean){
    this.auto=on;this.queue.setAttribute('aria-pressed',String(on));
    this.queue.innerHTML=glyph(on?'pause':'play')+'<span>'+(on?'停止连播':'连播全部')+'</span>';
  }
  private mark(i:number){
    if(this.playing===i)return;
    if(this.playing>=0){
      const b=this.buttons[this.playing];
      b.setAttribute('aria-pressed','false');b.style.removeProperty('--at');
    }
    this.playing=i;
    if(i<0)return;
    this.index=i;
    const b=this.buttons[i];
    b.setAttribute('aria-pressed','true');
    b.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  private tick=()=>{
    const v=this.voices;
    if(!v.cue){
      this.mark(-1);
      if(this.auto&&this.index+1<this.rows.length){
        this.timer=window.setTimeout(()=>this.play(this.index+1),370);
      }else if(this.auto)this.setQueue(false);
      return;
    }
    const i=this.keys.indexOf(v.cue);
    this.mark(i);
    if(i<0){this.cancel();return;}
    this.buttons[i].style.setProperty('--at',String(v.playhead));
    this.raf=requestAnimationFrame(this.tick);
  };
  reflect(){
    clearTimeout(this.timer);cancelAnimationFrame(this.raf);
    this.raf=requestAnimationFrame(this.tick);
  }
  private play(index:number){
    const r=this.rows[index];
    if(!r||document.hidden){this.cancel();return;}
    this.index=index;this.studio.listen(true);
    const clip=r.pose==='Greet'&&this.id==='mouse'?'GreetEar':clipName(this.id,r.pose);
    this.studio.gesture(clip,r.pose==='Idle');
    void this.voices.say(characters[this.id].name,r.text);
    this.reflect();
  }
  select(index:number){
    if(this.playing===index){this.cancel();this.voices.stop();return;}
    this.play(index);
  }
  skip(){this.play((this.index+1)%this.rows.length);}
  toggle(){
    if(this.auto){this.cancel();this.voices.stop();}
    else{this.setQueue(true);this.play(0);}
  }
  cancel(){
    clearTimeout(this.timer);cancelAnimationFrame(this.raf);
    this.mark(-1);
    if(this.auto)this.setQueue(false);
  }
  dispose(){this.cancel();this.studio.listen(false);document.removeEventListener('visibilitychange',this.hidden);}
}
