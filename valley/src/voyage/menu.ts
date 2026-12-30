import type {Interface} from '../ui.ts';
import {localAsset} from '../assets.ts';
import {actionClue,goalTitle} from '../guidance.ts';
import {mixDesk} from '../mix.ts';
import {greeting} from '../valleyChatter.ts';
import {reunionFor} from './reunion.ts';
import {VoiceShelf} from './voiceShelf.ts';
import {MiniatureShelf,porcelainPage} from './pocket/shelf.ts';
import {characters,clipName,isCharacter,isStar,type CharacterId} from '../characters.ts';
import {callouts} from '../starWords.ts';
import {LanternStudio} from '../lanternStudio.ts';

import {latestReply,numbers,resumeAt,spent,type Order} from './book.ts';
import {stations,responses} from './levels.ts';
import {roster,cabin,formation,archive,actionNames} from './cabin.ts';
import {arrange,bondMemory,letterMemory,type Memory} from './records.ts';
import {inLight,lampPage,lightShelf} from './loom/leaf.ts';
import {collection,inscription,petalPage} from './flowers/press.ts';
import {Theatre} from './theatre.ts';
import {MorningBook,places as ticketsHome} from '../morning/book.ts';
import {recordings,sleeve,Turntable} from './wake.ts';
import {journal,marks,onAir,gifts,help,background,type RecordPage} from './tickets.ts';
import {button,glyph,mini,name,pad,avatar} from './ink.ts';

type Page=RecordPage|'crew'|'miniatures'|'lines'|'credits'|'photo';
export type SailingPass={
  actor:CharacterId;category:number;station:number;segment?:number;guest?:boolean;parcel?:boolean;
  destination?:'train'|'sail';train?:CharacterId;
};

type Popup='wake'|'lamp'|'petal'|'help'|'gifts'|'archive'|'formation'|'refund'|'history'|'marks';
type Upgrade=Extract<Order,{do:'rank'|'style'}>;

// This panel has no live activity. Only upgrades and the valley party can
// change here. All story orders belong to interactions in the field.
export class VoyageMenu {
  readonly mornings=new MorningBook();
  private intent?:{id:CharacterId;category:number}|'goal';
  private seenParty=-1;
  private page:Page='goal';
  private onBack=()=>this.ui.panel('');
  transient=false;
  private root=document.createElement('div');
  private screen:HTMLElement;
  private modal:HTMLElement;
  private toast:HTMLElement;
  private ui:Interface;
  private studio=new LanternStudio(true);
  private miniatures?:MiniatureShelf;
  private fromTable=false;
  private talk:Theatre;
  private dialog?:Popup;
  private player?:Turntable;
  private popupFocus?:HTMLElement;
  private restoreFocus?:HTMLElement;
  private pending=false;
  private serial=0;
  private timer=0;
  private tap=0;
  private chapter=1;
  private station=1;
  private actor:CharacterId='sunny';
  private category=0;
  private seenRevision=0;
  private backdrop=false;
  private castVisit?:{id:CharacterId;label:string;back:()=>void};
  constructor(ui:Interface){
    this.ui=ui;
    const r=this.root;
    r.id='voyage';r.className='vd';r.hidden=true;r.tabIndex=-1;
    r.setAttribute('role','dialog');r.setAttribute('aria-modal','true');r.setAttribute('aria-label','风起千屿 · 旅伴与行记');
    r.innerHTML='<div class="vd-screen" tabindex="-1"></div><div class="vd-modal" hidden></div><div class="vd-alert" role="status"></div><div class="vd-temporary" role="alert" hidden>临时旅程 · 无法保存，关闭或刷新后会丢失</div>';
    this.screen=r.querySelector('.vd-screen')!;this.modal=r.querySelector('.vd-modal')!;
    this.toast=r.querySelector('.vd-alert')!;
    document.getElementById('stage')!.append(r);
    this.talk=new Theatre(ui.voices);
    ui.voices.onFault=()=>{
      const note='这一句配音未能载入。字幕会保留，稍后可以重听。';
      if(!r.hidden)this.notice(note);else if(ui.openPanel!=='outing')ui.note(note);
    };
    this.studio.mouth=(id,c)=>ui.voices.mouth(id,c);
    this.studio.onZoom=on=>this.screen.querySelector('[data-vdo="zoom"]')?.setAttribute('aria-pressed',String(on));
    this.studio.onTap=()=>this.pose(['Greet','Groove','JabL','Slam','Burst','win'][this.tap++%6]);
    r.addEventListener('pointerdown',e=>{
      if(e.target instanceof Element&&e.target.closest('[data-vdo="audio"]'))return;
      this.gesture();
    },true);
    r.addEventListener('keydown',e=>this.key(e));
    r.addEventListener('click',event=>{
      const src=event.target;
      if(!(src instanceof Element)||this.pending||this.g.deskBusy)return;
      if(src===this.modal&&this.dialog){this.back();return;}
      const b=src.closest<HTMLButtonElement>('button[data-vdo]');
      if(!b||b.disabled||!r.contains(b)||this.dialog&&!this.modal.contains(b))return;
      const [act,arg='']=b.dataset.vdo!.split(':');
      void this.route(act,arg).catch(e=>this.problem(e));
    });
    r.addEventListener('wheel',e=>{
      const row=(e.target as HTMLElement).closest<HTMLElement>('.vd-rail');
      if(row&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&row.scrollWidth>row.clientWidth){
        e.preventDefault();row.scrollLeft+=e.deltaY;
      }
    },{passive:false});
  }
  private get g(){return this.ui.sim;}
  private get v(){return this.g.save.voyage;}
  private get enabled(){return this.ui.audio.enabled;}

  private get save(){return {...this.g.save,party:this.g.party.state};}
  get inField(){return false;}
  paintField(_dt:number){}
  get status(){
    const v=this.v;
    return {open:!this.root.hidden,page:this.page,dialog:this.dialog,chapter:this.chapter,station:this.station,
      seen:this.seenRevision,revision:v.revision,actor:this.actor,category:this.category,team:this.g.party.state.order,record:numbers(v),
      miniature:this.miniatures?{station:this.miniatures.station,auto:this.miniatures.auto,near:this.miniatures.near}:undefined,
      pose:this.page==='crew'?this.studio.speakingPose:undefined,
      pageMark:v.pages[this.station],training:v.training[this.actor],pending:this.pending,voice:this.ui.voices.cue,
      playing:this.ui.voices.playing,badAudio:this.ui.voices.faults,scene:this.talk.status,meetings:v.meetings};
  }
  crew(id:CharacterId=this.g.character,category=0){
    if(this.pending||this.g.deskBusy)return;
    if(!this.root.hidden){this.folio(id,category);return;}
    this.intent={id,category};this.ui.panel('voyage');this.intent=undefined;
  }
  journal(){
    if(this.pending||this.g.deskBusy)return;
    if(!this.root.hidden){this.book('goal');return;}
    this.intent='goal';this.ui.panel('voyage');this.intent=undefined;
  }
  performer(id:CharacterId,back:()=>void){
    if(this.ui.openPanel!=='breeze'||this.pending)return;
    this.castVisit={id,label:'回到纪念物',back};
    this.ui.panel('voyage');
    if(this.root.hidden)this.castVisit=undefined;
  }
  open(id?:CharacterId,table=false,pass?:SailingPass){
    this.restoreFocus=document.activeElement instanceof HTMLElement?document.activeElement:undefined;
    this.root.hidden=false;document.getElementById('hud')!.inert=true;
    this.root.querySelector<HTMLElement>('.vd-temporary')!.hidden=!this.transient;
    this.seenRevision=this.v.revision;

    this.seenParty=this.g.party.state.revision;
    this.pick(resumeAt(this.v));
    if(this.castVisit)this.folio(this.castVisit.id,2);
    else if(table)this.showMiniatures(this.latest(),true);
    else if(this.intent==='goal')this.book('goal');
    else if(this.intent)this.folio(this.intent.id,this.intent.category);
    else if(pass?.destination==='sail')this.book('goal');
    else if(pass?.destination==='train'&&pass.train)this.folio(pass.train,1);
    else if(pass)this.folio(pass.actor,pass.category);
    else if(id)this.folio(id,1);
    else this.book('goal');
  }
  hide(){
    this.clear();this.castVisit=undefined;
    this.root.hidden=true;this.screen.replaceChildren();this.portraits.clear();clearTimeout(this.timer);
    document.getElementById('hud')!.inert=false;
    if(this.restoreFocus?.isConnected)this.restoreFocus.focus({preventScroll:true});
    this.restoreFocus=undefined;
  }

  sync(){
    if(this.root.hidden||this.pending||this.seenRevision===this.v.revision&&this.seenParty===this.g.party.state.revision)return;
    this.seenRevision=this.v.revision;this.seenParty=this.g.party.state.revision;
    if(this.page==='crew')this.folio(this.actor,this.category,false,true);
    else if(this.page==='miniatures')this.showMiniatures(this.station,this.fromTable);
    else this.book(this.page==='goal'||this.page==='collection'?this.page:'album');
    this.notice('已接收另一窗口的旅程。');
  }
  private key(e:KeyboardEvent){
    if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||this.pending||this.root.hidden)return;
    if(!(e.target instanceof Element&&e.target.closest('[data-vdo="audio"]')))this.gesture();
    if(e.code==='Escape'){
      e.preventDefault();if(!e.repeat)this.back();return;
    }
    if(e.code==='Tab'){
      const targets=[...(this.dialog?this.modal:this.screen).querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),a[href],[tabindex="0"]')]
        .filter(x=>x.getClientRects().length&&x.offsetWidth>0);
      const n=targets.length;
      if(!n){e.preventDefault();return;}
      const here=targets.indexOf(document.activeElement as HTMLElement);
      if(here<0||e.shiftKey&&here===0||!e.shiftKey&&here===n-1){
        e.preventDefault();targets[e.shiftKey?n-1:0].focus();
      }
      return;
    }
    if(this.player&&!e.repeat){
      if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
        e.preventDefault();this.player.step(e.code==='ArrowRight'?1:-1);return;
      }
      if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){
        e.preventDefault();this.player.play();return;
      }
    }

    if(this.dialog||e.repeat)return;
    if(this.page!=='lines'&&(e.code==='KeyC'||e.code==='KeyJ')){
      e.preventDefault();
      if(e.code==='KeyC'){if(this.page==='crew')this.back();else this.crew();}
      else if(this.page==='goal')this.back();else this.journal();
      return;
    }
    if(e.target instanceof HTMLCanvasElement)return;
    if(this.page==='lines'&&(e.code==='Space'||e.code==='Enter')&&!(e.target instanceof HTMLButtonElement)){
      e.preventDefault();this.talk.advance();return;
    }
    const x=e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:0;

    if(x&&this.page==='miniatures'){e.preventDefault();this.miniatures?.step(x);return;}
    if(x&&this.page==='crew'){e.preventDefault();this.rotate(x);}
    if(x&&this.page==='album'){
      e.preventDefault();
      const list=stations.filter(s=>this.v.pages[s.id]?.reply);
      const at=list.findIndex(s=>s.id===this.station);
      if(at>=0)this.album(list[(at+list.length+x)%list.length].id);
    }
  }
  back(){
    if(this.pending||this.g.deskBusy||this.root.hidden)return;
    if(this.dialog){this.dismiss();return;}
    if(this.page==='lines'){this.onBack();return;}
    if(this.page==='photo'){this.roll(false);return;}
    if(this.page==='credits'){this.book('collection');return;}
    if(this.page==='miniatures'&&!this.fromTable){this.book('collection');return;}
    if(this.page==='crew'){
      if(this.backdrop){this.gallery(false);return;}
      if(this.castVisit){this.castVisit.back();return;}
    }
    this.ui.panel('');
  }
  private overflow?:ResizeObserver;
  private shelf?:VoiceShelf;
  private clear(keep:'studio'|'same'|'theatre'|''=''){
    ++this.serial;
    this.onBack=()=>this.ui.panel('');
    this.dismiss(false);
    this.toast.textContent='';clearTimeout(this.timer);
    this.overflow?.disconnect();this.overflow=undefined;
    this.shelf?.dispose();this.shelf=undefined;
    this.miniatures?.dispose();this.miniatures=undefined;
    if(keep!=='same'){
      if(keep!=='studio')this.studio.dispose();
      if(keep!=='theatre')this.talk.dispose();
      this.ui.voices.stop();
    }
    this.backdrop=false;this.root.classList.remove('vd-inspect');

  }
  // Upgrading a character replaces the cabin markup. Reuse each decoded
  // portrait (once per page), even when Android's URL cache is disabled.
  // Store only detached <img>s, never the old scene tree or its canvas.
  private portraits=new Map<string,HTMLImageElement>();
  private dressPage(html:string){
    for(const face of this.screen.querySelectorAll<HTMLImageElement>('img.vd-face')){
      const key=face.getAttribute('src');
      if(!key||face.complete&&!face.naturalWidth)continue;
      face.remove();this.portraits.set(key,face);
    }
    if(!this.portraits.size||!html.includes('vd-face')){this.screen.innerHTML=html;return;}
    const sheet=document.createElement('template');
    sheet.innerHTML=html;
    // Template nodes belong to an inert document. Adopting a loaded image
    // into it restarts the request on Android. Adopt the empty slots first.
    const anchors:[Comment,HTMLImageElement][]=[];
    for(const face of sheet.content.querySelectorAll<HTMLImageElement>('img.vd-face')){
      const key=face.getAttribute('src')||'',warm=this.portraits.get(key);
      if(warm&&(!warm.complete||warm.naturalWidth)){
        const spot=document.createComment('旅伴');
        face.replaceWith(spot);anchors.push([spot,warm]);
      }
      this.portraits.delete(key);
    }
    this.screen.replaceChildren(sheet.content);
    for(const [spot,face] of anchors)spot.replaceWith(face);
  }
  private pageTo(page:Page,s:string,keep:'studio'|'same'|'theatre'|''=''){
    this.clear(keep);this.page=page;
    this.root.dataset.view=page;
    this.dressPage(s);
    this.screen.focus({preventScroll:true});
    return this.serial;
  }
  private notice(message:string){
    clearTimeout(this.timer);this.toast.textContent=message;
    this.timer=window.setTimeout(()=>this.toast.textContent='',3600);
  }
  private problem(error:unknown){
    console.warn('行记',error);
    this.notice('没能打开这一页，请返回山谷再试一次。');
  }
  private popup(type:Popup,inner:string,closable=true){
    if(!this.dialog&&document.activeElement instanceof HTMLElement)this.popupFocus=document.activeElement;
    this.dialog=type;this.screen.inert=true;this.modal.hidden=false;
    this.talk.pause(true);
    this.modal.innerHTML=`<section class="vd-pop vd-pop-${type}" role="dialog" aria-modal="true" tabindex="-1">
      ${closable?mini('back','close','关闭'):''}${inner}</section>`;
    const panel=this.modal.querySelector<HTMLElement>('.vd-pop')!,title=panel.querySelector('h2');
    if(title){
      title.id='vd-popup-title';
      panel.setAttribute('aria-labelledby',title.id);
    }else panel.setAttribute('aria-label',type==='history'?'对话记录':'行记');
    panel.focus({preventScroll:true});
  }
  private dismiss(restore=true){
    if(!this.dialog)return;
    const log=this.dialog==='history';
    this.player?.dispose();this.player=undefined;
    if(this.dialog==='petal'||this.dialog==='lamp')this.ui.voices.stop();
    this.dialog=undefined;this.screen.inert=false;this.modal.hidden=true;
    this.modal.replaceChildren();
    if(restore){
      if(this.popupFocus?.isConnected)this.popupFocus.focus({preventScroll:true});
      else this.screen.focus({preventScroll:true});
      this.talk.pause(false,log&&this.page==='lines');
    }
    this.popupFocus=undefined;
  }

  private async train(request:Upgrade,message:string){
    const g=this.g,expected=this.v.revision;
    if(this.pending||g.deskBusy||this.page!=='crew'||this.category!==1)return;
    this.pending=g.deskBusy=true;
    try{
      await g.settle();
      const out=await g.journal.change({type:'voyage',request,expected});
      if(out.state.party.revision>g.party.state.revision){
        g.accept(out.state);
        await g.ensureActors(out.state.party.unlocked);
      }
      g.accept(out.state,true);
      this.seenRevision=this.v.revision;this.seenParty=g.party.state.revision;
      this.folio(this.actor,this.category,false,true);
      this.notice(out.ok?message:'记录已更新，请核对等阶和成长点。');
      if(out.ok)g.sound('chime');
    }catch(error){
      console.warn('旅伴培养',error);
      this.notice('未能同步旅伴记录，请检查存档后重试。');
    }finally{this.pending=g.deskBusy=false;}
  }
  private place(i:number){
    if(this.dialog!=='formation')return;
    const team=arrange(this.g.party.state,this.actor,i);
    if(!team||!this.g.configure(team)){this.notice('请保留一位能出场的队员。');return;}
    this.ui.update(0,true);
    this.folio(this.actor,this.category,false,true);
    this.notice('队伍已调整');
  }
  private pick(n:number){
    if(!stations[n-1])return;
    this.station=n;
    this.chapter=stations[n-1].chapter;
  }

  private book(page:RecordPage){
    if(page==='goal')this.pick(resumeAt(this.v));
    if(page==='album'&&!this.v.pages[this.station]?.reply)this.pick(this.latest());
    const goal=page==='goal'?this.ui.field.mainGoal():undefined;
    const n=goal?.id.startsWith('story-')?Number(goal.id.slice(6)):0;
    if(n)this.pick(n);
    const destination=goal&&!n?{...goal,title:goalTitle(this.g,goal),clue:goal.title+'　·　'+actionClue(this.g,goal,this.ui.input.touch)}:goal;
    this.pageTo(page,journal(this.v,page,this.station,this.enabled,destination));
    if(page==='album')this.center('.vd-mails');
  }
  private center(css:string){
    const strip=this.screen.querySelector<HTMLElement>(css);
    const current=strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if(!strip||!current)return;
    const a=strip.getBoundingClientRect(),b=current.getBoundingClientRect();
    if(b.top>=a.top&&b.bottom<=a.bottom&&b.left>=a.left&&b.right<=a.right)return;
    strip.scrollTop+=b.y+b.height/2-a.y-a.height/2;
    strip.scrollLeft+=b.x+b.width/2-a.x-a.width/2;
  }
  private album(n:number,say=true){
    if(!this.v.pages[n]?.reply)return;
    this.pick(n);this.book('album');
    if(say)this.readLetter();
  }
  private showMiniatures(prefer:number,table=false){
    if(!numbers(this.v).answers){this.book('album');return;}
    this.pageTo('miniatures',porcelainPage(this.v,this.enabled));
    this.fromTable=table;
    const shelf=this.miniatures=new MiniatureShelf(this.screen,this.v,this.ui.view.quality==='low',this.ui.voices);
    shelf.onPick=id=>this.pick(id);
    shelf.select(prefer);
  }
  private latest(){
    return latestReply(this.v)||1;
  }

  private folio(id:CharacterId,category:number,say=true,restore=false){
    if(!Number.isInteger(category)||category<0||category>4)category=0;
    const old=this.actor,same=this.page==='crew'&&id===old&&!!this.screen.querySelector('[data-doll]');
    const scroll=restore?this.screen.querySelector('.vd-bio')?.scrollTop??0:0;
    this.actor=id;this.category=category;
    if(!same)this.tap=0;
    const token=this.pageTo('crew',cabin(this.save,id,category,onAir(this.enabled)),same?'same':'studio');
    if(category===4)this.shelf=new VoiceShelf(this.screen,id,this.ui.voices,this.studio);
    this.center('.vd-portraits');
    const host=this.screen.querySelector<HTMLElement>('[data-doll]')!;
    const bio=this.screen.querySelector<HTMLElement>('.vd-bio')!;
    const fade=()=>bio.classList.toggle('tail',bio.scrollHeight-bio.clientHeight-bio.scrollTop>4);
    bio.scrollTop=scroll;fade();bio.addEventListener('scroll',fade,{passive:true});
    if(typeof ResizeObserver==='function'){
      this.overflow=new ResizeObserver(fade);this.overflow.observe(bio);
    }
    void this.studio.show(host,id).then(()=>{
      if(token!==this.serial)return;
      if(host.dataset.failed)this.notice('人物预览未载入。可以先看档案，或切换后重试。');
      else if(say&&!same&&!this.ui.voices.speaking){
        this.studio.greet();this.speak();
      }
    }).catch(error=>{if(token===this.serial)this.problem(error);});
  }
  private rotate(direction:number){
    const order=this.g.party.state.order,row=[...order,...roster.filter(k=>!order.includes(k))];
    this.folio(row[(row.indexOf(this.actor)+row.length+direction)%row.length],this.category);
  }
  private speak(){
    const id=this.actor;
    if(this.shelf&&this.enabled)this.studio.listen(true);
    void this.ui.voices.say(characters[id].name,greeting(id));
    this.shelf?.reflect();
  }
  private pose(k:string){
    if(!Object.hasOwn(actionNames,k))return;
    this.shelf?.cancel();
    const id=this.actor,win=k==='win';
    const clip=k==='Greet'&&id==='mouse'?'GreetEar':clipName(id,win?'Groove':k);
    if(!this.studio.gesture(clip,['Run','Glide','Groove','Idle'].includes(k),true))return;
    this.screen.querySelectorAll<HTMLElement>('.vd-moves [data-vdo]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vdo==='pose:'+k)));
    const line=k==='Greet'?'swap':win?'win':k==='Slam'?'cast':k==='Burst'?'burst':undefined;
    if(line)void this.ui.voices.say(characters[id].name,callouts[id][line]);
    else this.ui.voices.stop();
    this.shelf?.reflect();
  }
  private gallery(open:boolean){
    this.backdrop=open;this.root.classList.toggle('vd-inspect',open);
    const b=this.screen.querySelector<HTMLElement>('[data-vdo="art"]');
    if(b){
      b.setAttribute('aria-pressed',String(open));
      b.setAttribute('aria-label',open?'退出全屏鉴赏':'全屏鉴赏');
      b.innerHTML=glyph(open?'close':'glance');
    }
  }

  private replay(piece:Memory|undefined,leave:()=>void){
    if(!piece)return;
    this.pageTo('lines','','theatre');this.onBack=leave;
    this.talk.start(this.screen,{...piece,next:leave},this.enabled);
  }
  private reunion(id:CharacterId){
    const r=reunionFor(this.v,id),origin=this.page;
    if(!r||!(origin==='crew'&&this.actor===id&&this.category===2||origin==='album'&&this.station===r.station))return;
    this.replay({chapter:r.chapter,small:'后来的小事　·　第 '+pad(r.station)+' 站',title:r.title,
      scene:r.scene,lines:[{who:r.who,text:r.text}],solo:true,review:true,last:'返回'},
      ()=>origin==='album'?this.album(r.station,false):this.folio(id,2,false));
  }
  private readLetter(){
    const pick=this.v.pages[this.station]?.reply;
    if(!pick)return;
    const row=responses[this.station-1][pick-1];
    void this.ui.voices.say(row.who,row.text);
  }
  private playBack(){
    if(this.dialog||this.page!=='album')return;
    const rows=recordings(this.v,this.station);
    if(!rows.length)return;
    this.popup('wake',sleeve(this.station,rows));
    this.player=new Turntable(this.modal,rows,this.ui.voices,()=>this.enabled,()=>this.sound(true,false));
  }
  private lightCard(n:number){

    if(this.page!=='album')return;
    const all=lightShelf(this.v);
    if(!all.includes(n))return;
    this.popup('lamp',lampPage(n,all,this.enabled));
    if(this.enabled)void this.lightRead(1);
  }
  private async lightRead(side:number){
    const card=this.modal.querySelector<HTMLElement>('[data-lamp]');
    if(!card||this.dialog!=='lamp'||side!==0&&side!==1)return;
    if(!this.enabled)await this.sound(true,false);
    if(!this.enabled||!card.isConnected||this.dialog!=='lamp')return;
    const line=inLight(Number(card.dataset.lamp))[side];
    const instruction=card.querySelector('footer div:first-child span');
    if(instruction)instruction.textContent='点灯面或灯背再听';
    for(const b of card.querySelectorAll<HTMLButtonElement>('.vd-reading')){
      b.setAttribute('aria-label',b.getAttribute('aria-label')?.replace(/^开声音听/,'听')??'听');
    }
    card.dataset.heard=String(side);
    void this.ui.voices.say(line.who,line.text);
  }
  private pressedCard(n:number,playOnly=false){

    if(this.page!=='album')return;
    const all=collection(this.v);
    if(!all.includes(n))return;
    if(!playOnly)this.popup('petal',petalPage(n,all,this.enabled));
    if(this.dialog!=='petal'||!this.enabled)return;
    const line=inscription(n);
    void this.ui.voices.say(line.who,line.text);
  }
  private photo(){
    if(!this.v.pages[48]?.reply)return;
    const src=localAsset('voyage-family.webp');
    const save=window.EchoDisplay?.saveVoyagePhoto?button('save-photo','保存合照','heart','vd-gold'):
      `<a href="${src}" download="风起千屿·天亮以后.webp" class="vd-btn vd-gold">${glyph('heart')} 保存合照</a>`;
    this.pageTo('photo',`<article class="vd-photo" style="--portrait:url('${src}')">
      <button type="button" data-vdo="clean-photo" aria-pressed="false" aria-label="轻触照片隐藏或显示按钮" aria-describedby="vd-portrait">
        <img id="vd-portrait" src="${src}" alt="第一盏晨灯亮起，二十一位旅伴和小晚在码头的合照"></button>
      <footer>${button('credits','到家名单','back','vd-dark')}
        <span>轻触画面即可隐藏按钮</span>
        ${save}</footer></article>`);
  }
  private roll(say=true){
    if(!this.v.pages[48]?.reply)return;
    this.pick(48);
    const v=this.v;
    this.mornings.refresh();
    const m=this.mornings.saved,keyFirst=v.pages[48]!.reply===1;
    const door=button('go:morning-key',m.key?'前往门前':'前往小晚家','cabin',keyFirst?'vd-gold':'vd-soft');
    const train=button('go:morning-train',m.train?'票根 · '+ticketsHome[m.train]:'前往头班车','token',keyFirst?'vd-soft':'vd-gold');
    const actors=roster.map(id=>`<button data-vdo="gift:${id}" style="--ink:${characters[id].color}">
      ${avatar(id)}<span>${name(id)}</span>${v.training[id].bond===3?glyph('heart'):''}</button>`).join('');
    this.pageTo('credits',`<article class="vd-deck" ${background(12)}><div class="vd-paint"></div><div class="vd-dusk"></div>
      <section><small>风起千屿　·　旅伴</small><h2>今晚，谁到家了？</h2><div>${actors}</div>
        <p>${v.pages[48]!.reply===1?'小晚把钥匙系在围巾上，跑到门外敲了敲门。':'窗边留了两个座位。小晚翻开本子，写下了第一站的名字。'}</p>
        <nav class="vd-dawn">${keyFirst?door+train:train+door}</nav>
        <footer>${button('open-book','翻看回信','mail','vd-soft')}${button('photo','查看合照','heart','vd-gold')}${button('exit','回山谷','cabin','vd-soft')}</footer></section></article>`);
    const line=stations[47].last.find(x=>x.who==='小晚');
    if(say&&line)void this.ui.voices.say(line.who,line.text);
  }
  private gesture(){
    const before=this.enabled;
    this.ui.input.gesture();
    if(!before&&this.enabled) {
      this.syncAudio();
      if(this.page==='lines')this.talk.audio(true);
    }
  }
  private syncAudio(){
    const b=this.screen.querySelector('[data-vdo="audio"]');
    if(b)b.outerHTML=onAir(this.enabled);
  }
  private async sound(on=true,notify=true){
    try{
      if(!on){this.shelf?.cancel();this.miniatures?.cancel();this.ui.voices.stop();}
      await this.ui.audio.set(on);this.ui.soundIcon();this.ui.onSound(on);
      this.syncAudio();
      if(this.page==='lines')this.talk.audio(this.enabled);
      if(on&&notify&&this.page==='crew')this.speak();
      if(on&&notify&&this.page==='miniatures')this.miniatures?.play();
      if(on&&this.page==='album'&&this.dialog!=='petal'&&this.dialog!=='lamp'&&!this.player)this.readLetter();
    }catch{this.notice('声音暂时没能打开，请再试一次。');}
  }
  private track(id:string){
    this.ui.panel('');
    if(this.ui.openPanel)return;
    const actor=id.startsWith('walk-')?id.slice(5):'';
    if(isCharacter(actor)){this.ui.showWalks(actor);return;}
    // Goals can be a roaming guardian, a ring in the air, or the next
    // crossing. Follow the live route instead of pinning its current step.
    this.ui.field.track(this.page==='goal'&&id===this.ui.field.mainGoal()?.id?'':id);
  }
  private async route(act:string,arg:string){
    const i=Number(arg),id=this.actor;
    switch(act){
      case 'back':this.back();return;
      case 'exit':this.ui.panel('');return;

      case 'go':this.track(arg);return;
      case 'book':if(arg==='goal'||arg==='album'||arg==='collection')this.book(arg);return;
      case 'marks':if(this.v.pages[this.station]?.reply)this.popup('marks',marks(this.v,this.station));return;
      case 'replay':if(this.page==='album')this.replay(letterMemory(this.v,this.station,!!this.g.save.stars.choices.verna),()=>this.album(this.station,false));return;
      case 'companion':if(this.page==='crew'&&this.category===2)this.replay(bondMemory(this.v,id,i),()=>this.folio(id,2,false));return;
      case 'formation':this.popup('formation',formation(id,this.save));return;
      case 'archive':this.popup('archive',archive(this.save,id));return;
      case 'active':
        if(this.dialog==='formation'&&this.g.party.state.order.includes(id)&&this.g.party.state.members[id].hp>0){
          this.ui.panel('');this.ui.choose(id);
        }
        return;
      case 'place':this.place(i);return;
      case 'invite':if(isStar(id))this.ui.openStar(id);return;
      case 'pose-next':this.pose(Object.keys(actionNames)[this.tap++%Object.keys(actionNames).length]);return;
      case 'gather':this.track('story-'+this.station);return;
      case 'help':
        this.popup('help',help(this.v,this.transient));
        mixDesk(this.modal.querySelector('[data-mix]')!,this.ui.audio,this.ui.saveMix);
        return;
      case 'audio':await this.sound(!this.enabled);return;
      case 'miniatures':this.showMiniatures(this.station);return;
      case 'item-next':this.miniatures?.step(1);return;
      case 'item-prev':this.miniatures?.step(-1);return;
      case 'item-to':this.miniatures?.select(i);return;
      case 'item-album':this.album(this.station,false);return;
      case 'item-zoom':this.miniatures?.zoom();return;
      case 'item-reset':this.miniatures?.reset();return;
      case 'item-play':case 'item-auto':{
        const shelf=this.miniatures;
        if(!shelf)return;
        if(!this.enabled)await this.sound(true,false);
        if(this.enabled&&shelf===this.miniatures){
          if(act==='item-auto')shelf.toggle();else shelf.play();
        }
        return;
      }
      case 'memo':this.album(i);return;
      case 'unfold':this.lightCard(this.station);return;
      case 'recordings':this.playBack();return;
      case 'one-track':this.player?.play();return;
      case 'spin':this.player?.spin();return;
      case 'track':this.player?.select(i);return;
      case 'turn-lamp':if(this.dialog==='lamp')this.lightCard(i);return;
      case 'listen-lamp':await this.lightRead(i);return;
      case 'petal':this.pressedCard(this.station);return;
      case 'petal-to':if(this.dialog==='petal')this.pressedCard(i);return;
      case 'petal-read':{
        const card=this.modal.querySelector<HTMLElement>('[data-petal]');
        if(!card||this.dialog!=='petal')return;
        if(!this.enabled)await this.sound(true,false);
        if(this.enabled&&card.isConnected&&this.dialog==='petal'){
          const label=card.querySelector('[data-vdo="petal-read"] span');
          if(label)label.textContent='重听留言';
          this.pressedCard(Number(card.dataset.petal),true);
        }
        return;
      }
      case 'advance':this.talk.advance();return;

      case 'jump':this.talk.advance(true);return;
      case 'auto':this.talk.toggleAuto();return;
      case 'history':this.popup('history',this.talk.log());return;
      case 'listen':{
        const serial=this.serial;
        if(!this.enabled)await this.sound(true,false);
        if(this.enabled&&this.dialog==='history'&&serial===this.serial)this.talk.listen(i);
        return;
      }
      case 'repeat':if(!this.enabled)await this.sound();else this.talk.repeat();return;
      case 'reunion':if(isCharacter(arg))this.reunion(arg);return;
      case 'gift':if(isCharacter(arg))this.folio(arg,2);return;
      case 'who':if(isCharacter(arg))this.folio(arg,this.category);return;
      case 'gifts':this.popup('gifts',gifts(this.v));return;
      case 'open-book':this.album(this.station);return;
      case 'credits':this.roll();return;
      case 'photo':this.photo();return;
      case 'save-photo':
        if(this.page==='photo'&&this.v.pages[48]?.reply){
          try{window.EchoDisplay?.saveVoyagePhoto?.();}catch{this.notice('暂时无法打开文件选择器，请稍后重试。');}
        }
        return;
      case 'clean-photo':{
        const on=this.screen.querySelector('.vd-photo')?.classList.toggle('clean');
        this.screen.querySelector('[data-vdo="clean-photo"]')?.setAttribute('aria-pressed',String(!!on));return;
      }
      case 'read':if(!this.enabled)await this.sound();this.readLetter();return;
      case 'category':if(Number.isInteger(i)&&i>=0&&i<=4)this.folio(id,i,false);return;
      case 'line':case 'queue':case 'skip-song':{
        const shelf=this.shelf;
        if(!shelf)return;
        if(!this.enabled)await this.sound(true,false);
        if(!this.enabled||this.shelf!==shelf)return;
        if(act==='line')shelf.select(i);
        else if(act==='queue')shelf.toggle();
        else shelf.skip();
        return;
      }
      case 'speak':if(!this.enabled)await this.sound();else this.speak();return;
      case 'art':this.gallery(!this.backdrop);return;
      case 'zoom':this.studio.toggleZoom();return;
      case 'crew-prev':this.rotate(-1);return;
      case 'crew-next':this.rotate(1);return;
      case 'rank':case 'fill':await this.train({do:'rank',id,to:i},name(id)+'升到第 '+i+' 阶');return;
      case 'style':if(arg==='haven'||arg==='ember')await this.train({do:'style',id,style:arg},'已切换为'+(arg==='haven'?'护灯':'燃灯'));return;
      case 'refund':{
        const points=spent(this.v.training[id].rank);
        this.popup('refund',`<h2>重置${name(id)}的成长？</h2><p>返回初始阶位，退回 ${points} 点。已经看过的故事和赠礼都保留。</p>
          <footer>${button('back','取消','back','vd-soft')}${button('return','退回成长点','loop','vd-gold')}</footer>`);return;
      }
      case 'return':await this.train({do:'rank',id,to:0},'成长点已全部退回');return;
      case 'pose':this.pose(arg);return;

    }
  }
}
