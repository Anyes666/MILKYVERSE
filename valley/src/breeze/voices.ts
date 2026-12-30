import {characters} from '../characters.ts';
import type {Interface} from '../ui.ts';
import type {Line} from './route.ts';
import {stageLine} from './pages.ts';

// A short rally can finish before a line has even decoded. Queue the next
// reaction and let it finish before cutting to the two-shot. Pausing and
// returning to a hidden tab both restart the interrupted line from its head.
export class Cast{
  private ui:Interface;
  private layer:HTMLElement;
  private elapsed=0;
  private rest=0;
  private speaking=false;
  private waiting=false;
  private generation=0;
  private ended=false;
  private played=false;
  private pending:Line[]=[];
  private read=new Set<string>();
  line?:Line;
  private notify:(s:string)=>void;
  constructor(ui:Interface,layer:HTMLElement,notify:(s:string)=>void){
    this.ui=ui;this.layer=layer;this.notify=notify;
  }
  get quiet(){return !this.line&&!this.pending.length;}
  get finished(){return !!this.line&&this.ended;}
  get take(){return this.generation;}
  // Even with sound turned off, use the same emphasis and stretch it
  // across the subtitle. A late decoder holds the opening pose.
  age(length:number){
    if(this.waiting||!this.line)return 0;
    if(this.played){
      const live=this.ui.voices;
      return live.playing?live.seconds:length+this.rest;
    }
    return this.elapsed*(length+.21)/this.caption;
  }
  private get caption(){return Math.max(1.76,(this.line?.text.length??0)*.154);}
  quote(line:Line){
    const {actor,text}=line;
    const {voices,audio}=this.ui;
    const ticket=++this.generation;
    this.line=line;
    this.elapsed=this.rest=0;this.ended=this.played=this.speaking=this.waiting=false;
    voices.stop();
    const banter=this.layer.querySelector<HTMLElement>('.bz-banter');
    if(banter){
      banter.hidden=false;
      banter.querySelector('strong')!.innerHTML=stageLine(actor);
      banter.querySelector('span')!.textContent=text;
    }else{
      const bar=this.layer.querySelector('.bz-dialogue')!;
      bar.querySelector('b')!.innerHTML=stageLine(actor);
      bar.querySelector('p')!.textContent=text;
    }
    if(!audio.enabled||!audio.mix.speech)return;
    this.waiting=true;
    void voices.soloLine(characters[actor].name,text).then(heard=>{
      if(ticket!==this.generation)return;
      this.waiting=false;this.played=heard;
      if(!heard&&audio.enabled&&!document.hidden)this.notify('这句配音暂时没能播放，已保留字幕');
    });
  }
  react(line:Line){
    if(this.read.has(line.text))return;
    this.read.add(line.text);
    if(this.line)this.pending.push(line);
    else this.quote(line);
  }
  interrupt(){
    this.generation++;
    this.waiting=false;
    this.ui.voices.stop();
  }
  clear(){
    this.interrupt();this.ended=false;this.line=undefined;
    this.pending.length=0;this.read.clear();
  }
  repeat(){if(this.line)this.quote(this.line);}
  step(dt:number,game:boolean){
    if(!this.line||this.ended)return;
    this.elapsed+=dt;
    const {voices}=this.ui;
    if(this.waiting&&this.elapsed>8){this.waiting=false;this.interrupt();this.notify('声音还在路上，先读字幕吧');}
    if(this.waiting)return;
    this.speaking=!!voices.playing;
    if(this.speaking&&this.elapsed<20)return;
    this.rest+=dt;
    if(this.elapsed<(this.played?1.15:this.caption)||this.rest<(game?.15:.35))return;
    if(game){
      const next=this.pending.shift();
      if(next)this.quote(next);
      else{
        this.line=undefined;
        const scope=this.layer.querySelector<HTMLElement>('.bz-banter');
        if(scope)scope.hidden=true;
      }
    }else this.ended=true;
  }
}
