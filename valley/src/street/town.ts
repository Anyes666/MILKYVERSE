import {glyph,avatar,escape,pad,name,mini,type Mark} from '../voyage/ink.ts';
import {onAir} from '../voyage/tickets.ts';
import type {Interface} from '../ui.ts';
import {addresses,arrival,lantern,deed,nameOf,silhouette,type Speech} from './book.ts';
import {WindowScene} from './window.ts';
import {tool,get,Workbench} from './controls.ts';
import {Walk} from './walk.ts';
import {CloseFoley} from '../morning/foley.ts';

const disc=(id:string,icon:Mark,aria:string)=>
  `<button class="dm-disc" type="button" title="${aria}" aria-label="${aria}" data-dm="${id}">${glyph(icon)}</button>`;
const steps=['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight'];
const visits=(w:Walk)=>Array.from({length:addresses.length+1},(_,i)=>{
  const a=addresses[i],ready=a?!!w.neighbours[i]:w.complete;
  const title=nameOf(i);
  const tint=a?silhouette[a.id]:0xc67450;
  const detail=a?ready?a.who:`第 ${a.station} 站回信`:ready?'小晚与奶蛙':'等九家亮灯';
  return `<button type="button" data-dm="go-${i}" data-light="${ready}" style="--dye:#${tint.toString(16).padStart(6,'0')}">
    <i>${ready?a?avatar(a.id):glyph('train'):glyph('mail')}</i>
    <span><b>${title}</b><small>${detail}</small></span><em>${pad(i+1)}</em></button>`;
}).join('');
export function townShell(w:Walk,on:boolean){
  return `<article class="dm-street" data-dm="street">
    <div class="dm-view" data-dm="stage"></div>
    <section data-dm="glass">
      <div class="dm-top">
        ${mini('back','back','返回')}
        <div class="dm-title"><small>明天街　·　${w.count} / 9</small><b data-dm="name"></b></div>
        <aside data-dm="camera">
          ${disc('dusk','sunny','日出与傍晚　T')}${disc('far','lens','远景与近景　V')}${disc('camera-off','glance','隐藏界面　H')}
        </aside>
        ${onAir(on)}
      </div>
      <div data-dm="roam">
        <div class="dm-pad" data-dm="pad" aria-hidden="true">${glyph('back')}${glyph('next')}<i></i></div>
        <div class="dm-guide" data-dm="directions"></div>
        <div class="dm-where">
          ${disc('prev','back','去上一家　Q')}
          ${tool('call','')}
          ${disc('next','next','去下一家　F')}
        </div>
        <aside class="dm-side">
          ${tool('leader','','换领队　1 – 4')}
          ${tool('map',glyph('voyage')+'<span>街坊图</span>','街坊图　M')}
        </aside>
      </div>
      <section data-dm="meet">
        <div class="dm-quote" role="status"><div><b data-dm="who"></b><small data-dm="part"></small></div>
          <p data-dm="speech"></p>${disc('repeat','voice','再听一遍　R')}</div>
        <div class="dm-ways">
          ${tool('auto','')+tool('try',glyph('act')+'试试两种摆法')+tool('more','')}
        </div>
      </section>
      <div class="dm-ways" data-dm="redo" hidden></div>
      <div class="dm-wait" role="status" data-dm="wait"><b>${glyph('rail')}搭起街景…</b></div>
      <div class="dm-wait" role="alert" data-dm="fail" hidden><b>没能搭起这条街</b>
        ${tool('retry',glyph('loop')+'再试一次')}</div>
    </section>
    <article class="dm-directory" data-dm="directory" hidden aria-label="明天街街坊图">
      <header>${disc('hide-map','back','回到街上')}<b>街坊图</b><span>${w.count} / 9　家亮着灯</span>${tool('intro',glyph('mail')+'街名的来历')}</header>
      <nav>${visits(w)}</nav>
      <footer><span data-dm="tip"></span>${tool('walk',glyph('footsteps')+'走过去')}${tool('jump',glyph('dash')+'直接到达')}</footer>
    </article>
  </article>`;
}

export class Town{
  private ui:Interface;
  private w:Walk;
  private area:HTMLElement;
  private frame?:WindowScene;
  private f:CloseFoley;
  private bench?:Workbench;
  private exit:()=>void;
  private stop=new AbortController();
  private held=new Set<string>();
  private touch?:number;
  private padX=0;
  private padZ=0;
  private directory=false;
  private camera=false;
  private speaking=false;
  private busy=false;
  private paused=true;
  private failed=false;
  private done=false;
  private repeat=false;
  private auto=true;
  private age=0;
  private queue=0;
  private pending=0;
  private where='';
  private printed=false;
  private address=0;
  constructor(root:HTMLElement,w:Walk,ui:Interface,exit:()=>void){
    this.w=w;this.area=get(root,'street');this.ui=ui;this.exit=exit;
    this.f=new CloseFoley(ui.audio);
    const signal=this.stop.signal;
    this.area.addEventListener('click',e=>{
      if(this.camera){this.photo();return;}
      if(!(e.target instanceof Element))return;
      const button=e.target.closest<HTMLButtonElement>('button[data-dm]');
      if(!button||button.disabled)return;
      this.act(button.dataset.dm!);
    },{signal});
    const joy=this.at('pad');
    const shift=(e:PointerEvent)=>{
      if(e.pointerId!==this.touch)return;
      const r=joy.getBoundingClientRect(),base=r.width*.333;
      const x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2;
      const m=Math.max(base,Math.hypot(x,z));
      this.padX=x/m;this.padZ=z/m;
      this.thumb(base*this.padX,base*this.padZ);
    };
    joy.addEventListener('pointerdown',e=>{
      if(this.blocked||w.inside||this.touch!==undefined||e.button!==0)return;
      this.touch=e.pointerId;joy.setPointerCapture(e.pointerId);
      shift(e);e.preventDefault();
    },{signal});
    joy.addEventListener('pointermove',shift,{signal});
    for(const k of ['pointerup','pointercancel','lostpointercapture'] as const)
      joy.addEventListener(k,e=>{if(e.pointerId===this.touch)this.release();},{signal});
    window.addEventListener('keyup',e=>this.held.delete(e.code),{signal});
    window.addEventListener('blur',()=>this.release(),{signal});
    this.mount();
  }
  get status(){
    return {...this.w.status,...this.frame?.status,directory:this.directory,address:this.address,auto:this.auto,
      photo:this.camera,busy:this.busy,failed:this.failed,board:this.bench?.status,playing:this.ui.voices.playing};
  }
  private at(k:string){return get(this.area,k);}
  private get blocked(){return this.done||this.paused||this.busy||this.failed||this.directory;}
  private thumb(x:number,z:number){this.at('pad').style.setProperty('--joy',`translate(${x}px,${z}px)`);}
  private release(){
    this.held.clear();this.touch=undefined;this.padX=this.padZ=0;this.thumb(0,0);
  }
  private focus(k?:string){
    (k?this.at(k):this.area.parentElement)?.focus({preventScroll:true});
  }
  private mount(){
    this.busy=true;this.failed=false;this.paused=true;this.release();this.hush();
    this.frame?.dispose();this.paint();
    const frame=this.frame=new WindowScene(this.at('stage'),this.ui,{walk:this.w},{
      tick:(dt,still)=>this.step(dt,still),align:stage=>this.bench?.locate(stage),
      ready:()=>{this.busy=false;this.display();},
      failed:()=>this.failure(),
      pause:on=>{
        this.paused=on;this.bench?.pause(on);
        if(on){this.release();this.f.stop();this.repeat=!!this.ui.voices.cue;this.hush();}
        else if(this.repeat&&!this.busy){
          if(this.bench)this.bench.audio(this.ui.audio.enabled);
          else this.play(this.w.phrase);
          this.repeat=false;
        }
      }
    });
    void frame.open();
  }
  private failure(){
    ++this.pending;this.busy=false;this.failed=true;this.paused=true;
    this.camera=this.directory=false;this.area.classList.remove('dm-photo');this.at('directory').hidden=true;this.at('glass').hidden=false;
    this.at('glass').inert=false;this.at('stage').classList.remove('dm-lost');
    this.hush();this.release();this.bench?.dispose();this.bench=undefined;
    if(this.w.mode==='call')this.w.leave();
    this.frame?.dispose();this.frame=undefined;
    this.paint();this.focus('retry');
  }
  private hush(){
    this.queue++;this.speaking=false;
    this.ui.voices.stop();
  }
  private play(line?:Speech){
    if(this.done)return;
    this.hush();this.age=0;this.printed=false;this.frame?.stage?.speak(line);
    if(!line||!this.ui.audio.enabled)return;
    if(this.paused){this.repeat=true;return;}
    const id=this.queue;
    this.speaking=true;
    void this.ui.voices.say(line.who,line.text).finally(()=>{
      if(!this.done&&this.queue===id){this.speaking=false;this.age=0;}
    });
  }
  sound(on:boolean){
    if(!on)this.hush();
    if(this.bench)this.bench.audio(on);
    else if(on&&!this.blocked)this.play(this.w.phrase);
    this.at('repeat').hidden=!on;
  }
  private display(){
    if(this.done)return;
    this.w.cancel();this.release();
    this.paint();this.focus();this.play(this.w.phrase);
  }
  private async change(){
    const frame=this.frame,stage=frame?.stage;
    if(!stage||this.done)return;
    this.hush();this.release();this.repeat=false;
    this.bench?.dispose();this.bench=undefined;
    stage.speak();this.busy=true;this.paint();
    const id=++this.pending;
    const timeout=window.setTimeout(()=>{if(!this.done&&id===this.pending)this.failure();},30000);
    try{
      const ok=await stage.visit();
      if(this.done||id!==this.pending)return;
      if(!ok){this.failure();return;}
      this.busy=false;this.display();
    }catch{if(!this.done&&id===this.pending)this.failure();}
    finally{clearTimeout(timeout);}
  }


  private photo(){
    this.camera=!this.camera;this.at('glass').hidden=this.camera;
    this.area.classList.toggle('dm-photo',this.camera);
    this.release();this.focus();
  }
  private browse(open:boolean){
    if(this.directory===open)return;
    this.directory=open;this.release();this.w.cancel();
    this.at('glass').inert=open;this.area.classList.toggle('dm-overlay',open);
    this.at('directory').hidden=!open;
    if(open){this.select(this.w.focus);this.focus('go-'+this.address);}
    else this.focus('map');
  }
  private select(i:number){
    if(!Number.isInteger(i)||i<0||i>addresses.length)return;
    this.address=i;
    const w=this.w,a=addresses[i];
    for(let j=0;j<=addresses.length;j++){
      const b=this.at('go-'+j);
      b.setAttribute('aria-pressed',String(i===j));b.dataset.visited=String(w.visited.has(j));
    }
    const choice=w.neighbours[i];
    this.at('tip').textContent=a?choice?
      a.title+'　·　'+(choice===1?a.left:a.right):'第 '+a.station+' 站寄出回信后，'+a.who+'就搬来这里。':
      w.complete?'最后一盏灯，等着你按亮。':'再收 '+(addresses.length-w.count)+' 封街坊的回信，点亮街尾的车。';
  }
  private act(key:string){
    if(this.done)return;
    if(this.directory){
      if(key.startsWith('go-'))this.select(Number(key.slice(3)));
      else if(key==='hide-map')this.browse(false);
      else if(key==='walk'||key==='jump'){
        this.browse(false);this.navigate(this.address,key==='jump');this.focus();
      }else if(key==='intro'){
        this.browse(false);if(this.w.intro())void this.change();
      }
      return;
    }
    if(this.failed&&key==='retry'){this.mount();return;}
    if(this.blocked)return;
    const w=this.w;
    if(w.mode==='roam'){
      switch(key){
        case 'dusk':w.dusk=w.dusk?0:1;this.paint();return;
        case 'far':w.far=!w.far;this.paint();return;
        case 'camera-off':this.photo();return;
        case 'map':this.browse(true);return;
        case 'leader':this.switchTo((w.roster.indexOf(w.actor)+1)%w.roster.length);return;
        case 'next':case 'prev':this.navigate((w.march??w.focus)+(key==='next'?1:-1));return;
        case 'call':
          if(w.marchActive){w.cancel();this.indicate();return;}
          if(w.knock()){
            this.f.play('latch');void this.change();return;
          }
          if(!w.local)this.navigate(w.focus);else this.browse(true);
          return;
      }
    }else if(key==='repeat')this.play(w.phrase);
    else if(key==='auto'){this.auto=!this.auto;this.paint();}
    else if(key==='more'||key==='leave')this.next();
    else if(key==='try'&&w.mode==='shop'&&w.place){
      this.hush();this.frame?.stage?.speak();
      const bench=this.bench=new Workbench(this.area,w.place,this.ui,q=>this.frame?.stage?.speak(q));
      w.exhibit(bench.hand);this.paint();this.focus();
    }else if(key==='reset')this.bench?.clear();
  }
  private navigate(i:number,jump=false){
    if(jump?this.w.skip(i):this.w.to(i)){
      this.release();this.f.play(jump?'step':'tap');
      this.indicate();
    }
  }
  private switchTo(i:number){
    const w=this.w;
    if(!w.canChange||!w.roster[i]||w.actor===w.roster[i])return;
    w.actor=w.roster[i];w.cancel();this.mount();
  }
  private advance(){
    const w=this.w;
    if(w.mode==='call')w.leave();else w.next();
    if(w.inside)this.display();
    else void this.change();
  }
  private next(){
    if(!this.w.inside||this.blocked)return;
    this.advance();
  }
  back(){
    if(this.directory){this.browse(false);return;}
    if(this.camera){this.photo();return;}
    if(!this.w.inside||this.failed||this.busy){this.exit();return;}
    this.w.leave();void this.change();
  }
  key(e:KeyboardEvent){
    const k=e.code;
    if(steps.includes(k)&&!this.directory&&(this.w.inside||!this.blocked)){
      if(this.w.mode==='roam'){
        this.held.add(k);
        if(!k.startsWith('Shift'))e.preventDefault();
        return;
      }
      if(this.bench?.key(e))return;
    }
    if(e.repeat)return;
    if(this.camera){
      if(k==='KeyH'||k==='Enter'||k==='Space'){this.photo();e.preventDefault();}
      return;
    }
    if(this.directory){
      if(k==='KeyM')this.browse(false);
      else if(k==='KeyJ')this.act('walk');
      else if(k==='ArrowRight'||k==='ArrowLeft'||k==='ArrowDown'||k==='ArrowUp'){
        const delta=k==='ArrowLeft'?-1:k==='ArrowRight'?1:k==='ArrowUp'?-5:5;
        this.select((this.address+delta+10)%10);this.focus('go-'+this.address);
      }else return;
    }else if(!this.blocked){
      const w=this.w;
      const advance=k==='KeyE'||k==='KeyJ'||(k==='Enter'||k==='Space')&&!(e.target instanceof HTMLButtonElement);
      if(!w.inside){
        const keys:Record<string,string>={KeyQ:'prev',KeyF:'next',KeyV:'far',KeyH:'camera-off',KeyT:'dusk',KeyM:'map'};
        if(advance)this.act('call');
        else if(keys[k])this.act(keys[k]);
        else if(k.startsWith('Digit'))this.switchTo(Number(k.slice(5))-1);
        else return;
      }else if(this.bench?.key(e))return;
      else if(advance)this.next();
      else if(k==='KeyB'&&w.mode==='shop')this.act('try');
      else if(k==='KeyR')this.act('repeat');
      else return;
    }else return;
    e.preventDefault();
  }
  private paint(){
    const w=this.w,m=w.mode;
    this.area.dataset.mode=m;
    const on=!this.busy&&!this.failed;
    this.at('wait').hidden=!this.busy;this.at('fail').hidden=!this.failed;
    this.at('roam').hidden=this.at('camera').hidden=!on||w.inside;
    this.at('meet').hidden=!on||!w.inside||m==='call';
    this.at('redo').hidden=m!=='call';
    this.at('name').textContent=m==='welcome'?'街名的来历':nameOf(w.focus);
    if(!on)return;
    if(!w.inside){
      this.where='';this.indicate();
      this.at('leader').innerHTML=avatar(w.actor)+glyph('loop');
      this.at('leader').setAttribute('aria-label',name(w.actor)+'领队，点击切换');
      this.at('leader').hidden=w.roster.length<2;
      this.at('far').setAttribute('aria-pressed',String(w.far));
      this.at('dusk').setAttribute('aria-pressed',String(!!w.dusk));
    }else if(m==='call'){
      const tips=deed[w.place.id];
      this.at('redo').innerHTML=tool('reset',glyph('loop')+'重摆')+tool('leave','回到街上'+glyph('next'));
      this.at('name').textContent=`${w.place.title} · 试摆`;
      this.at('redo').title=`${tips[1]}　/　${tips[2]}　·　原来的回信会保留`;
    }else{
      const line=w.phrase,call=m==='shop',end=m==='return',which=m==='welcome'?arrival:lantern;
      this.at('who').textContent=line?.who??'第十盏灯';
      this.at('part').textContent=end?'明天街　·　终点':call?'第 '+w.place.station+' 站　·　'+(w.choice===1?w.place.left:w.place.right):
        (w.index+1)+'　/　'+which.length;
      this.at('speech').textContent=line?.text??'小晚的那盏灯，正好照着我们走过的路。';
      this.at('more').innerHTML=(call||end?'回到街上':w.index+1<which.length?'下一句':m==='welcome'?'去逛逛':'再看一眼')+glyph('next');
      this.at('try').hidden=!call;
      const a=this.at('auto');
      a.title=this.auto?'停止自动前进':'自动播放到最后一句';
      a.setAttribute('aria-label',a.title);
      a.hidden=call||end;
      a.innerHTML=this.auto?glyph('pause')+'自动中':glyph('play')+'自动';
      a.setAttribute('aria-pressed',String(this.auto));
      this.at('repeat').hidden=!line||!this.ui.audio.enabled;
    }
  }



  private indicate(){
    const w=this.w;
    const key=[w.focus,w.march,w.local,w.canChange,w.trail>2].join('/');
    if(key===this.where)return;
    this.where=key;
    const to=w.march,marker=to??w.focus;
    (this.at('prev') as HTMLButtonElement).disabled=marker<=0;
    (this.at('next') as HTMLButtonElement).disabled=marker>=addresses.length;
    (this.at('leader') as HTMLButtonElement).disabled=!w.canChange;
    this.at('name').textContent=nameOf(w.focus);
    const a=this.at('call');
    const go=to!==undefined?`停下　·　去${nameOf(to)}`:w.local?w.sign:'走到'+nameOf(w.focus);
    const icon=to!==undefined?'pause':!w.local?'footsteps':w.calling?w.place?'heart':'train':'mail';
    a.innerHTML=glyph(icon)+'<span>'+escape(go)+'</span>';
    a.dataset.ready=String(w.calling&&!w.marchActive);
    const tip=this.at('directions');
    tip.textContent=matchMedia('(pointer:coarse)').matches?'推动摇杆，或点两边箭头':'方向键移动　·　E 拜访　·　M 街坊图';
    tip.hidden=w.trail>2||w.marchActive;
  }
  private step(dt:number,still:boolean){
    const w=this.w;
    if(this.blocked)return;
    if(!w.inside){
      const p=(a:string,b:string)=>Number(this.held.has(a)||this.held.has(b));
      const x=this.padX+p('KeyD','ArrowRight')-p('KeyA','ArrowLeft');
      const z=this.padZ+p('KeyS','ArrowDown')-p('KeyW','ArrowUp');
      const fast=this.held.has('ShiftLeft')||this.held.has('ShiftRight')||this.touch!==undefined&&Math.hypot(x,z)>.93;
      const old=w.march;
      w.move(x,z,fast,dt);
      if(old!==undefined&&w.march===undefined&&w.focus===old&&w.local)this.f.play('tinkle');
      this.indicate();
    }
    w.step(dt,still);
    if(this.bench){this.bench.step(dt,still,false);return;}
    if(w.mode!=='welcome'&&w.mode!=='window')return;
    if(this.speaking||this.ui.voices.speaking){this.age=0;if(this.ui.voices.playing)this.printed=true;return;}
    this.age+=dt;
    const min=this.printed&&this.ui.audio.enabled?.68:Math.max(2.45,(w.phrase?.text.length??16)*.22);
    if(this.auto&&this.age>min&&w.index+1<(w.mode==='welcome'?arrival:lantern).length){
      this.printed=false;this.advance();
    }
  }
  dispose(){
    if(this.done)return;
    this.done=true;this.pending++;this.stop.abort();
    this.bench?.dispose();this.frame?.dispose();this.hush();this.f.stop();
  }
}

