import {by} from './input.ts';
import {icon,type Interface} from './ui.ts';
import {characters} from './characters.ts';
import {Take,arrange,colours,limitMs,maxNotes,readBell,songKey,tones,type Beat,type Bell,type Partner,type Tap} from './song.ts';

const glyph=(path:string)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
const icons={
  record:glyph('M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'),
  stop:glyph('M5 5h14v14H5z'),
  undo:glyph('m8 4-5 5 5 5M3 9h11a5 5 0 1 1 0 10H9'),
  listen:glyph('M6 4v16l13-8Z'),
  tone:glyph('M8 17V6l11-3v12M8 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M19 15a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0'),
  done:glyph('m4 12 5 5L20 6')
};

type Playback={beats:Beat[],index:number,start:number,kind:'try'|'answer'|'feast'|'sample'};

export class Songbook {
  onStrike:(index:number,reply:boolean,feast:boolean)=>void=()=>{};
  private ui:Interface;
  private key:string;
  private saved:Bell|null;
  private root:HTMLElement;
  private keys:HTMLButtonElement[];
  private feast:HTMLElement;
  private board:HTMLElement;
  private dots:HTMLElement;
  private tip:HTMLElement;
  private meter:HTMLElement;
  private tone=0;
  private take=new Take();
  private armed=false;
  private beforeTake?:Take;
  private free:Tap[]=[];
  private playing?:Playback;
  private storageFailed=false;
  private pressed=new Map<number,{key:number,at:number}>();
  private paused=false;
  private tap?:{id:number,x:number,y:number,button:HTMLButtonElement};
  private release?:{until:number,x:number,y:number};
  get open(){return this.ui.openPanel==='song';}
  get custom(){return !!this.saved?.selected;}
  get partner():Partner{
    const sim=this.ui.sim;
    const tone=this.open?this.tone:this.saved?.tone??0;
    const others=sim.party.state.unlocked.filter(id=>id!==sim.character);
    const friend=tones[tone].friend;
    return others.includes(friend)?friend:others[0]??'moomoo';
  }
  private get name(){return this.partner==='moomoo'?'哞哞':characters[this.partner].name;}

  constructor(ui:Interface,journal:string){
    this.ui=ui;
    this.key=songKey(journal);
    this.saved=this.load();
    const root=this.root=document.createElement('section');
    root.id='songbook';root.hidden=true;root.tabIndex=-1;
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','写一支饭铃曲');
    root.innerHTML=`
      <header>
        <h2>${icon('bell')}饭铃小调</h2>
        <button data-song="original">改用原曲</button>
        <p class="song-tip" role="status"></p>
        <button data-song="sound"></button>
        <button data-song="close" title="离开琴台（Esc）">${icon('close')}离开</button>
      </header>
      <div class="song-score"><div class="song-dots"></div><div class="song-meter"><i></i></div></div>
      <footer>
        <div class="song-tools">
          <button data-song="tone" aria-expanded="false"></button>
          <button data-song="record" title="录一段或停录（R）"></button>
          <button data-song="undo" title="撤掉最后一音（退格）">${icons.undo}撤一音</button>
          <button data-song="play" title="试听或停止（空格）"></button>
          <button data-song="save"></button>
        </div>
        <div class="song-keys" role="group" aria-label="数字 1 到 6，从低到高，可滑奏">
        ${colours.map((color,i)=>`<button data-bowl="${i}" aria-label="第${i+1}只碗" style="--glaze:${color}">
          <span class="song-bowl"><b>${i+1}</b></span></button>`).join('')}
        </div>
        <div class="song-tones" hidden>${tones.map((t,i)=>`<button data-song="pick" data-tone="${i}"><b>${t.name}</b><small></small></button>`).join('')}</div>
      </footer>`;
    this.feast=document.createElement('div');this.feast.id='songFeast';this.feast.hidden=true;
    by('stage').append(root,this.feast);
    this.keys=[...root.querySelectorAll<HTMLButtonElement>('[data-bowl]')];
    this.board=root.querySelector('.song-tones')!;
    this.dots=root.querySelector('.song-dots')!;
    this.tip=root.querySelector('.song-tip')!;
    this.meter=root.querySelector('.song-meter i')!;
    this.bind();
    ui.onSong=()=>this.enter();
    ui.audio.onSupper=()=>{
      if(!this.saved?.selected)return false;
      this.play(this.saved.notes,this.saved.tone,'feast');
      return true;
    };
    ui.view.scene.onBeforeRenderObservable.add(()=>{if(this.open||this.playing)this.frame();});
  }

  private load(){
    try{return readBell(localStorage.getItem(this.key));}catch{return null;}
  }

  private store(bell:Bell){
    this.saved=bell;
    try{
      localStorage.setItem(this.key,JSON.stringify(bell));
      this.storageFailed=false;
    }catch{this.storageFailed=true;}
    this.update(this.storageFailed?'只在本页生效，浏览器没能保存。':
      bell.selected?'收好啦！下次开饭就敲这支曲子。':'晚饭改回原曲了，你的曲子还在。');
  }

  private enter(){
    const {sim,input}=this.ui;
    if(this.ui.openPanel||sim.activity||sim.inBattle||by('hud').hidden)return;
    if(!this.storageFailed)this.saved=this.load();
    this.paused=input.paused;
    this.ui.openPanel='song';input.paused=true;input.reset();
    by('hud').inert=true;document.body.classList.add('song-active');
    this.root.hidden=false;this.board.hidden=true;
    this.beforeTake=undefined;this.take=new Take();
    this.take.notes=this.saved?.notes.slice()??[];
    this.tone=this.saved?.tone??0;
    if(!tones[this.tone].ready(sim.save))this.tone=0;
    this.update(this.take.notes.length?'试听上次的曲子，或敲几下试试。':
      '试试 1 3 4 5，停一停，'+this.name+'会接上。');
    this.root.focus({preventScroll:true});
  }

  private exit(){
    this.stop();
    this.armed=false;this.pressed.clear();this.tap=undefined;
    this.root.hidden=true;
    by('hud').inert=false;document.body.classList.remove('song-active');
    this.ui.openPanel='';
    const input=this.ui.input;
    input.paused=this.paused;input.reset();input.canvas.focus({preventScroll:true});
  }

  private button(id:string){return this.root.querySelector<HTMLButtonElement>('[data-song="'+id+'"]')!;}

  private update(message?:string){
    const notes=this.take.notes,playing=this.playing?.kind==='try',enabled=this.ui.audio.enabled;
    const same=this.custom&&this.tone===this.saved?.tone&&JSON.stringify(notes)===JSON.stringify(this.saved?.notes);
    this.button('original').hidden=!this.custom;
    this.button('tone').innerHTML=icons.tone+tones[this.tone].name+' ﹀';
    this.button('tone').setAttribute('aria-expanded',String(!this.board.hidden));
    this.button('tone').disabled=this.armed;
    this.button('sound').innerHTML=icon(enabled?'sound':'mute')+(enabled?'静音':'开声音');
    this.button('sound').classList.toggle('song-accent',!enabled);
    this.button('record').innerHTML=this.armed?icons.stop+'停录':icons.record+(notes.length?'重录':'录一段');
    this.button('record').setAttribute('aria-pressed',String(this.armed));
    this.button('undo').disabled=!notes.length;
    this.button('play').innerHTML=playing?icons.stop+'停止':icons.listen+'试听';
    this.button('play').disabled=!notes.length;
    this.button('save').innerHTML=same?icons.done+'已设为饭铃':icon('bell')+'设为饭铃';
    this.button('save').disabled=!notes.length||same;
    if(message)this.tip.textContent=message;
    this.dots.parentElement!.hidden=!notes.length&&!this.armed;
    this.dots.replaceChildren(...notes.map((n,i)=>{
      const dot=document.createElement('i');
      dot.style.setProperty('--glaze',colours[n.key]);dot.textContent=String(n.key+1);
      // Reserve one readable position per press, then share the extra space
      // among the rests. Two notes in a chord stay side by side.
      if(i)dot.style.marginLeft=(18*(n.ms-notes[i-1].ms)/limitMs)+'%';
      return dot;
    }));
    this.meter.style.transform='scaleX(0)';
  }

  private choose(){
    this.board.hidden=!this.board.hidden;
    if(!this.board.hidden){
      for(const b of this.board.querySelectorAll<HTMLButtonElement>('button')){
        const id=Number(b.dataset.tone),tone=tones[id];
        b.disabled=!tone.ready(this.ui.sim.save);
        b.setAttribute('aria-pressed',String(this.tone===id));
        b.querySelector('small')!.textContent=b.disabled?tone.hint:id===this.tone?'正在用':'换上听听';
      }
    }
    this.update();
  }

  private async sound(){
    const b=this.button('sound'),on=!this.ui.audio.enabled;
    b.disabled=true;
    try{
      await this.ui.audio.set(on);
      this.ui.soundIcon();this.ui.onSound(on);
      this.update(on?'声音开啦，点一点或滑过彩碗。':'已静音，彩碗照样能录。');
    }catch{this.update('还没能打开声音，再点一下试试。');}
    finally{b.disabled=false;}
  }

  private action(b:HTMLButtonElement){
    if(b.disabled||!this.open)return;
    const action=b.dataset.song;
    if(action!=='tone'&&!this.board.hidden)this.choose();
    const notes=this.take.notes;
    switch(action){
      case 'close':this.exit();break;
      case 'sound':void this.sound();break;
      case 'tone':this.choose();break;
      case 'pick':
        this.stop();this.tone=Number(b.dataset.tone);
        this.update(this.name+'来接唱，试试'+tones[this.tone].name+'的声音。');
        this.play([{key:0,ms:0},{key:3,ms:210}],this.tone,'sample');
        break;
      case 'record':
        if(this.armed){this.finish();break;}
        this.stop();this.beforeTake=this.take;this.take=new Take();this.armed=true;
        this.update('敲第一声开录，最多 8 秒、24 音。');break;
      case 'undo':
        this.stop();this.take.undo();this.armed=true;
        this.update('敲一下补回这一音，或直接试听。');break;
      case 'play':
        if(this.playing?.kind==='try'){this.stop();this.update('停下来啦。');break;}
        this.armed=false;
        this.play(notes,this.tone,'try');
        this.update('你的曲子 · '+notes.length+' 音');break;
      case 'save':
        this.armed=false;
        this.store({selected:true,tone:this.tone,notes:notes.slice()});break;
      case 'original':
        if(this.saved)this.store({...this.saved,selected:false});break;
    }
  }

  private finish(){
    this.armed=false;
    if(this.beforeTake?.notes.length&&!this.take.notes.length){
      this.take=this.beforeTake;this.beforeTake=undefined;
      this.update('上一段还在，点试听就能听到。');return;
    }
    this.update(this.take.notes.length?'录好了，试听一下？喜欢就设为饭铃。':'轻敲彩碗，停一停，让'+this.name+'接唱。');
  }

  private strike(key:number,now:number){
    if(!this.board.hidden){this.choose();return;}
    if(this.playing){this.stop();this.update('敲一小段，停下来听'+this.name+'接唱。');}
    if(this.armed&&this.take.full(now))this.finish();
    this.ui.audio.playBowls(this.tone,[{key,ms:0,reply:false}],this.partner);
    this.flash({key,ms:0,reply:false},false);
    if(this.armed){
      this.beforeTake=undefined;this.take.tap(key,now);
      this.update();
      if(this.take.notes.length>=maxNotes)this.finish();
    }else{
      this.free.push({key,ms:now});
      if(this.free.length>3)this.free.shift();
    }
  }

  private flash(beat:Beat,meal:boolean){
    const {key,reply}=beat;
    this.onStrike(key,reply,meal);
    if(meal){
      this.feast.hidden=false;
      this.feast.style.setProperty('--glaze',colours[key]);
      this.feast.textContent='♫  '+(reply?this.name+'接唱':'我的饭铃曲')+' · '+(key+1);
      return;
    }
    const bowl=this.keys[key].firstElementChild!;
    for(const old of bowl.getAnimations())old.cancel();
    bowl.animate([{transform:'translateY(3%) scaleY(.88)'},{transform:'translateY(-10%)',filter:'brightness(1.42)',offset:.25},{transform:'none'}],{duration:320,easing:'ease-out'});
  }

  private stop(){
    this.playing=undefined;this.free=[];
    this.ui.audio.stopBowls();this.feast.hidden=true;
  }

  private play(notes:Tap[],tone:number,kind:Playback['kind']){
    this.stop();
    const beats=arrange(notes,this.partner,kind==='answer');
    const delay=this.ui.audio.playBowls(tone,beats,this.partner,kind==='feast');
    this.playing={beats,index:0,start:performance.now()+delay,kind};
  }

  private frame(){
    const now=performance.now();
    if(this.armed&&this.take.running){
      const ms=this.take.elapsed(now);
      if(ms>=limitMs)this.finish();
      else{
        const label='录着呢 · '+this.take.notes.length+' 音 · 还剩 '+Math.ceil((limitMs-ms)/1000)+' 秒';
        if(label!==this.tip.textContent)this.tip.textContent=label;
        this.meter.style.transform='scaleX('+ms/limitMs+')';
      }
    }
    if(this.free.length&&now-this.free.at(-1)!.ms>710)this.play(this.free,this.tone,'answer');
    const run=this.playing;
    if(!run)return;
    const feast=run.kind==='feast',elapsed=now-run.start;
    if(feast&&!this.ui.sim.festival.feast){this.feast.hidden=true;this.playing=undefined;return;}
    while(run.index<run.beats.length&&run.beats[run.index].ms<=elapsed){
      const beat=run.beats[run.index++];
      this.flash(beat,feast);
      if(feast)continue;
      if(beat.reply)this.tip.textContent=this.name+'接唱 · '+(beat.key+1);
      else if(run.kind==='try')this.dots.children[run.index-1]?.classList.add('heard');
    }
    if(elapsed>=run.beats.at(-1)!.ms+720){
      this.playing=undefined;this.feast.hidden=true;
      if(!feast)this.update(run.kind==='sample'?'换上'+tones[this.tone].name+'了，试着敲一段吧。':run.kind==='answer'?'接着敲，或点「录一段」写支饭铃曲。':'喜欢就设为饭铃，下次开饭一起敲。');
    }
  }

  private bind(){
    const root=this.root;
    window.addEventListener('keydown',e=>{
      if(!this.open||e.altKey||e.metaKey||e.ctrlKey)return;
      e.stopImmediatePropagation();
      if(e.code==='Tab'){
        const list=[...root.querySelectorAll<HTMLButtonElement>('button:enabled')].filter(b=>b.getClientRects().length);
        const i=list.indexOf(document.activeElement as HTMLButtonElement);
        list[(i+(e.shiftKey?-1:1)+list.length)%list.length]?.focus();e.preventDefault();return;
      }
      if(e.code==='Enter')return;
      e.preventDefault();if(e.repeat)return;
      if(e.code==='Escape'){if(this.board.hidden)this.exit();else this.choose();return;}
      const n=/^(?:Digit|Numpad)([1-6])$/.exec(e.code);
      if(n)this.strike(Number(n[1])-1,e.timeStamp);
      if(e.code==='KeyR')this.action(this.button('record'));
      if(e.code==='Backspace')this.action(this.button('undo'));
      if(e.code==='Space')this.action(this.button('play'));
    },{capture:true});
    root.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      const b=(e.target as HTMLElement).closest('button');
      if(!b){if(!this.board.hidden)this.choose();return;}
      if(b.dataset.bowl!==undefined){
        e.preventDefault();root.setPointerCapture(e.pointerId);
        const key=Number(b.dataset.bowl);this.pressed.set(e.pointerId,{key,at:e.timeStamp});this.strike(key,e.timeStamp);
      }else if(e.isPrimary&&e.pointerType==='touch'){
        this.tap={button:b,id:e.pointerId,x:e.clientX,y:e.clientY};
      }
    });
    root.addEventListener('pointermove',e=>{
      const previous=this.pressed.get(e.pointerId);if(previous===undefined)return;
      const b=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-bowl]');
      if(!b)return;
      const key=Number(b.dataset.bowl);
      const delta=key-previous.key,steps=Math.abs(delta);
      // Browsers can coalesce pointer moves. Keep every bowl crossed, but do
      // not turn a pause on a key into a long, artificial glissando.
      const span=Math.min(100,e.timeStamp-previous.at);
      for(let i=1;i<=steps;i++)this.strike(previous.key+i*Math.sign(delta),e.timeStamp-span*(1-i/steps));
      this.pressed.set(e.pointerId,{key,at:e.timeStamp});
    });
    root.addEventListener('pointerup',e=>{
      this.pressed.delete(e.pointerId);
      const tap=this.tap;if(e.pointerId!==tap?.id)return;
      this.tap=undefined;
      if(Math.hypot(tap.x-e.clientX,tap.y-e.clientY)<12&&tap.button.contains(document.elementFromPoint(e.clientX,e.clientY))){
        this.release={until:performance.now()+420,x:e.clientX,y:e.clientY};
        this.action(tap.button);
      }
    });
    root.addEventListener('pointercancel',e=>{this.pressed.delete(e.pointerId);if(this.tap?.id===e.pointerId)this.tap=undefined;});
    root.addEventListener('lostpointercapture',e=>this.pressed.delete(e.pointerId));
    window.addEventListener('click',e=>{
      const tap=this.release;
      if(tap&&e instanceof PointerEvent&&e.pointerType==='touch'&&performance.now()<tap.until&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<16){
        this.release=undefined;e.preventDefault();e.stopImmediatePropagation();
      }
    },{capture:true});
    root.addEventListener('click',e=>{
      if(e instanceof PointerEvent&&e.pointerType==='touch')return;
      const b=(e.target as HTMLElement).closest('button');if(!b)return;
      if(b.dataset.song)this.action(b);
      else if(!e.detail&&b.dataset.bowl!==undefined)this.strike(Number(b.dataset.bowl),e.timeStamp);
    });
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden||!this.open&&!this.playing)return;
      this.stop();this.pressed.clear();this.tap=undefined;
      if(this.armed)this.finish();else if(this.open)this.update();
    });
  }
}
