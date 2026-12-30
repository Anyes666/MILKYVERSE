import {characters,type StarId} from '../characters.ts';
import {symbol} from '../starEmblems.ts';
import type {Interface} from '../ui.ts';
import {valleyLine} from '../valleyVoices.ts';
import {paths} from '../walkNotes.ts';
import {Foley} from '../voyage/runner.ts';
import type {Sound} from '../voyage/base.ts';
import {drops} from './drops.ts';
import {seams} from './seams.ts';
import {skies} from './skies.ts';
import {H,W,type Chime,type ObjectPlay} from './objects.ts';
import {closeups,landmarks,missingKit} from './script.ts';
import {LocationShot} from './staging.ts';
import {Tracks} from './tracks.ts';
import type {Guest} from './after/guest.ts';
import {Hand} from './hands.ts';

const makers={...drops,...seams,...skies};
const surfaces:Record<Chime,Sound>={tick:'pick',water:'splash',tap:'switch',light:'gate',cloth:'dodge',wings:'cast',clear:'reveal'};
type Page='call'|'ask'|'a'|'b'|'guide'|'echo';
type Action='answer1'|'answer2'|'leave'|'find'|'again'|'skip'|'voice'|'replay'|'later';
const button=(action:Action,text:string,emblem='')=>
  `<button type="button" data-keep="${action}">${emblem}${text}</button>`;

export class Visit{
  readonly id:StarId;
  readonly hand=new Hand();
  private ui:Interface;
  private signal=new AbortController();
  private foley=new Foley();
  private shot:LocationShot;
  private readonly reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  private page:Page='call';
  private layer:HTMLElement;
  private canvas:HTMLCanvasElement;
  private brush:CanvasRenderingContext2D;
  private game:ObjectPlay;
  private missing=false;
  private tracks?:Tracks;
  private ticks=0;
  private debt=0;
  private hint='';
  private ready=false;
  private chain=false;
  private beat=0;
  private saved='';
  private wait=0;
  private readyAt=0;
  private surface='';
  private resetBook:(answer:1|2)=>string;
  private guide:()=>void;
  private later:()=>void;
  get answered(){return this.page==='a'||this.page==='b'||this.page==='echo';}
  private audioNow=false;
  private callQueued=false;
  private reading=0;
  private failedModel=false;
  private issue='';
  constructor(ui:Interface,id:StarId,layer:HTMLElement,guest:Guest,commit:(answer:1|2)=>string,guide:()=>void,later:()=>void){
    this.later=later;
    this.id=id;this.ui=ui;this.layer=layer;this.guide=guide;this.resetBook=commit;
    this.game=this.make();
    const {sim:s}=ui;
    this.missing=id==='milu'&&!s.wildlife.rescues.includes(0);
    if(this.missing)this.tracks=new Tracks(s);
    const site=s.world.places.get(paths[id].site)!,name=characters[id].name,tale=landmarks[id];
    this.shot=new LocationShot(ui,id,this.reduced,guest);
    layer.dataset.id=id;layer.style.setProperty('--sky-ink',characters[id].color);
    layer.innerHTML=`<div class="keep-wash"></div>
      <header class="keep-title"><i>${symbol(id)}</i>
        <div><small>留 一 步　 /　 ${site.title}</small><h2>${this.missing?'空空的小窝':tale.name}</h2></div></header>
      <nav aria-label="相遇">
        <button type="button" data-keep="voice"></button>
        <button type="button" data-keep="leave" aria-label="离开">${symbol('close')}</button>
      </nav>
      <section class="keep-work">
        <canvas tabindex="0" width="600" height="420" role="application" aria-label="${tale.name}，用手指、鼠标或方向键移动，空格按住，松开时放手"></canvas>
        <div class="keep-task"><span></span><div aria-hidden="true"><b></b></div></div>
      </section>
      <footer class="keep-dialogue">
        <div class="keep-who"><strong>${name}</strong><button type="button" aria-label="重听本句" data-keep="replay">${symbol('play')}</button><small></small></div>
        <p aria-live="polite"></p>
        <span></span>
      </footer>
      <aside class="keep-options"></aside>
      <small class="keep-fault" role="status"></small>`;
    this.canvas=this.node('canvas');
    this.brush=this.canvas.getContext('2d')!;
    if(this.tracks){
      this.canvas.setAttribute('role','img');this.canvas.setAttribute('aria-label','小糯的爪印。'+this.tracks.caption);
      this.node('.keep-task span').textContent=this.tracks.caption;this.node('.keep-task div').hidden=true;
    }else this.hand.bind(this.canvas,this.signal.signal);
    layer.addEventListener('click',e=>{
      const key=(e.target as HTMLElement).closest('button')?.dataset.keep;
      if(key)this.act(key as Action);
    },{signal:this.signal.signal});
    // The user may still be holding a lamp when its answers light up.
    // Consume the original press through keyup even after moving focus.
    const carrying=new Set<string>();
    window.addEventListener('blur',()=>carrying.clear(),{signal:this.signal.signal});
    const key=(e:KeyboardEvent)=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
      const down=e.type==='keydown';
      if(carrying.has(e.code)){
        if(!down){carrying.delete(e.code);this.hand.key(e.code,false);}
      }else if(e.code==='Tab'&&down){
        const controls=Array.from(layer.querySelectorAll<HTMLElement>('button, canvas')).filter(node=>node.tabIndex>=0&&node.getClientRects().length);
        const n=controls.indexOf(document.activeElement as HTMLElement);
        controls[(n+(e.shiftKey?-1:1)+controls.length)%controls.length]?.focus({preventScroll:true});
      }else if(['Digit1','Digit2','Numpad1','Numpad2'].includes(e.code)&&this.page==='ask'){
        if(down&&!e.repeat)this.act(e.code.endsWith('1')?'answer1':'answer2');
      }else if(!this.missing&&this.page==='call'&&(!(e.target instanceof HTMLButtonElement)||!['Space','Enter','NumpadEnter'].includes(e.code))&&this.hand.key(e.code,down)){
        if(down){carrying.add(e.code);this.canvas.focus({preventScroll:true});}
      }else return;
      e.preventDefault();e.stopImmediatePropagation();
    };
    for(const event of ['keydown','keyup'] as const)window.addEventListener(event,key,{signal:this.signal.signal,capture:true});
    this.audioNow=ui.audio.enabled;this.icon();
    this.present(this.missing?'guide':'call');
    this.callQueued=true;
    void this.shot.enter().then(()=>{
      if(!this.signal.signal.aborted){layer.classList.add('keep-lit');this.sayOpening();}
    }).catch(()=>{
      if(this.signal.signal.aborted)return;
      this.shot.dispose();
      this.failedModel=true;this.warn(this.issue);
      this.sayOpening();
    });
    (this.missing?this.node('[data-keep=find]'):this.canvas).focus({preventScroll:true});
  }
  private node<T extends HTMLElement=HTMLElement>(name:string){return this.layer.querySelector<T>(name)!;}
  private make(){
    return makers[this.id]({keepsake:this.ui.sim.save.voyage.training[this.id].reply,reduced:this.reduced,
      play:event=>this.foley.play(this.ui.audio,surfaces[event])});
  }
  private sayOpening(){
    if(!this.callQueued)return;
    this.callQueued=false;this.speak();
  }
  private warn(text=''){
    if(this.signal.signal.aborted)return;
    this.issue=text;
    const volume=this.ui.audio.mix.speech===0?'角色语音为零，可在设置里调高。':'';
    const model=this.failedModel?'模型暂未载入，仍可读字幕。':'';
    this.node('.keep-fault').textContent=model+(volume||text);
  }
  private icon(){
    const label=this.ui.audio.enabled?'关闭游戏声音':'打开游戏声音';
    const play=this.node('[data-keep=replay]');
    const again=this.ui.audio.enabled?'重听本句':'打开游戏声音并重听本句';
    play.setAttribute('aria-label',again);play.title=again;
    this.warn();
    const b=this.node('[data-keep=voice]');
    b.setAttribute('aria-label',label);b.title=label;
    b.innerHTML=symbol('voice')+(this.ui.audio.enabled?'':'<s></s>');
  }
  private speak(){
    this.callQueued=false;this.wait=0;
    const {id,page,ui:{voices}}=this;
    const who=page==='echo'?'哞哞':characters[id].name;
    const line=valleyLine(who,this.surface);
    voices.stop();
    this.shot.direct(page,line?.[1]??this.surface);
    this.chain=page==='b'&&id==='verna';this.beat=0;
    const reading=++this.reading;
    this.warn();
    if(line&&this.ui.audio.enabled){
      void voices.soloLine(line[0],line[1]).then(started=>{
        if(reading!==this.reading||this.signal.signal.aborted||document.hidden||!this.ui.audio.enabled)return;
        if(!started)this.warn('配音没能载入，点名字旁的播放键重听。');
      });
    }
  }
  private present(page:Page){
    this.page=page;this.wait=0;
    const {id,layer}=this,tale=landmarks[id],walk=paths[id],end=page==='a'||page==='b'||page==='echo';
    const special=page==='a'&&!!tale.first;
    this.surface=page==='guide'?missingKit:page==='call'?tale.call:page==='ask'?walk.question:
      page==='echo'?'给你盛着呢。':special?tale.first!:walk.replies[page==='a'?0:1][1];
    const name=page==='echo'?'哞哞':characters[id].name;
    const spoken=valleyLine(name,this.surface)?.[1]??this.surface.replaceAll(/[“”]/g,'');
    layer.dataset.page=page;layer.classList.toggle('keep-end',end);
    this.node('.keep-who strong').textContent=name;
    this.node('.keep-who small').textContent=end?this.saved:'';
    this.node('.keep-dialogue p').textContent=spoken;
    const note=this.node('.keep-dialogue > span');
    note.textContent=page==='echo'?'墙上第二道影子跟着她往家走。':end?closeups[id][page==='a'?0:1]:'';
    const hideTask=page!=='call';
    this.node('.keep-task').hidden=hideTask&&!this.tracks;
    this.canvas.tabIndex=hideTask?-1:0;
    this.node('.keep-options').innerHTML=page==='guide'?button('find','沿着脚印找小糯',symbol('run')):
      page==='call'?button('skip','直接回答',symbol('next')):
      page==='ask'?walk.replies.map((r,i)=>button(i?'answer2':'answer1',r[0],`<b>${i+1}</b>`)).join(''):
      button('again','再试一次')+button('later','看看后来',symbol('lens'))+button('leave','回到山谷',symbol('yes'));
    if(page!=='call'&&page!=='guide')this.speak();
  }


  private act(key:Action){
    const {ui,page}=this;
    ui.input.gesture();
    switch(key){
      case 'answer1':case 'answer2':{
        if(page!=='ask')break;
        const choice=key==='answer1'?1:2;
        this.game.finish(choice);
        this.saved=this.resetBook(choice);
        this.present(choice===1?'a':'b');
        this.node('[data-keep=again]').focus({preventScroll:true});break;
      }
      case 'find':this.guide();break;
      case 'again':{
        this.hand.reset();this.game=this.make();this.saved='';this.hint='';this.ticks=0;
        this.ready=false;this.readyAt=0;this.debt=0;
        this.present('call');this.speak();this.canvas.focus({preventScroll:true});break;
      }
      case 'skip':
        if(page==='call')this.ask();
        break;
      case 'voice':{
        if(ui.audio.enabled){this.reading++;ui.voices.stop();}
        ui.sound(!ui.audio.enabled,text=>this.warn(text));
        break;
      }
      case 'replay':
        if(!ui.audio.mix.speech){this.warn();break;}
        if(!ui.audio.enabled)ui.sound(true,text=>this.warn(text));
        else this.speak();
        break;
      case 'later':this.later();break;
      case 'leave':ui.panel('');break;
    }
  }
  private ask(){
    this.hand.reset();this.present('ask');
    if(document.activeElement===this.canvas||document.activeElement===document.body)
      this.node('[data-keep=answer1]').focus({preventScroll:true});
  }
  step(dt:number){
    const {ui,canvas:c,game,hand}=this;
    this.wait+=dt;
    if(this.audioNow!==ui.audio.enabled){
      this.audioNow=ui.audio.enabled;this.icon();
      if(this.audioNow&&!this.callQueued)this.speak();
    }
    if(this.callQueued&&this.wait>1.3)this.sayOpening();
    if(this.chain){
      this.beat=ui.voices.speaking?0:this.beat+dt;
      if(this.wait>.48&&this.beat>(ui.audio.enabled?.19:1.65))this.present('echo');
    }
    this.debt+=Math.min(.2,dt)*60;
    while(this.debt>=1){
      if(!this.missing)game.step(hand.step());
      this.ticks++;this.debt--;
    }
    if(this.page==='call'){
      if(game.ready&&!this.ready){this.ready=true;this.readyAt=this.ticks;}
      if(this.ready&&this.ticks-this.readyAt>=19&&!ui.voices.speaking&&!this.callQueued)this.ask();
      if(this.hint!==game.hint){
        this.hint=game.hint;this.node('.keep-task span').textContent=this.hint;
        c.title=this.hint;c.setAttribute('aria-description',this.hint);
      }
      this.node('.keep-task b').style.transform='scaleX('+game.progress+')';
    }
    const dim=Math.max(32,Math.round(c.clientWidth*Math.min(2,devicePixelRatio)/10)*10);
    if(c.width!==dim){c.width=dim;c.height=dim*H/W;}
    const g=this.brush;
    g.setTransform(c.width/W,0,0,c.height/H,0,0);g.clearRect(0,0,W,H);
    g.save();
    if(this.tracks)this.tracks.paint(g,this.ticks/60,this.reduced);else game.paint(g);
    g.restore();
    if(this.page==='call')hand.paint(g);
  }
  get status(){
    return {id:this.id,page:this.page,missing:this.missing,ticks:this.ticks,hint:this.game.hint,progress:this.game.progress,
      solved:this.ready,actor:this.shot.ready,lip:this.shot.lip,sound:this.ui.voices.playing};
  }
  dispose(){
    this.signal.abort();this.ui.voices.stop();this.shot.dispose();this.layer.replaceChildren();
    this.layer.classList.remove('keep-lit');
  }
}

