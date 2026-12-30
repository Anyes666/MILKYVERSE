import type {Interface} from './ui.ts';
import type {SailingPass} from './voyage/menu.ts';
import {LanternStudio} from './lanternStudio.ts';
import {characters,isStar,type CharacterId,type StarId} from './characters.ts';
import {localAsset} from './assets.ts';
import {isGuest,missingGuests,passes,type Drop,type StarRequest} from './starBook.ts';
import {rainCast} from './starTales.ts';
import {callouts} from './starWords.ts';
import {rainPoint,rainMeadow} from './field/rainRoute.ts';
import {mist,symbol,theme} from './starEmblems.ts';
import {Mailbox} from './ferry/mailbox.ts';
import {bloom,prepareLake,sailing} from './ferry/presentation.ts';
import {soundOfMail} from './ferry/sound.ts';
import {arrival,cards,curtain,heading,invite,overlay,summoning,type Preview,type StarPage,type WindowName} from './starPanels.ts';
type Mode='normal'|'summon'|'arrive'|'cards';
type Show={actor:CharacterId;clip?:string;voice?:[string,string];near?:boolean};
const short=(key:StarId)=>characters[key].name;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
export class StarMenu{
  private ui:Interface;
  private root=document.createElement('section');
  private body:HTMLElement;
  private popup:HTMLElement;
  private message:HTMLElement;
  private studio=new LanternStudio(true);
  private page:StarPage='wish';
  private active:StarId='sunny';
  rainPartner?:CharacterId;
  rainPaper=false;
  rainReturn?:{kind:'run'|'pair'}|{kind:'fish';id:CharacterId;done:boolean};
  private changingSound=false;
  private mode:Mode='normal';
  private dialog?:WindowName;
  private updateId=0;
  private pending=false;
  private wantsClose=false;
  private timer=0;
  private flash=0;
  private acting?:Preview;
  readonly mail=new Mailbox();
  private repeating?:StarId;
  private reviewing=false;
  private stopArt?:()=>void;
  private draws:Drop[]=[];
  private arrivalIndex=0;
  private focusBack?:HTMLElement;
  private lowerFocus?:HTMLElement;
  private currentVoice?:[string,string];
  private previousActor?:CharacterId;
  constructor(ui:Interface){
    this.ui=ui;
    const r=this.root;
    r.id='starMenu';r.hidden=true;r.tabIndex=-1;
    r.setAttribute('role','dialog');r.setAttribute('aria-modal','true');r.setAttribute('aria-label','伙伴邀约');
    r.innerHTML='<div class="sf-night"></div>'+mist()+'<div class="sf-shell"></div><div class="sf-layer"></div><div class="sf-note" role="status"></div>';
    r.querySelector<HTMLElement>('.sf-night')!.style.backgroundImage='url("'+localAsset('rain-palace.webp')+'")';
    this.body=r.querySelector('.sf-shell')!;this.popup=r.querySelector('.sf-layer')!;this.message=r.querySelector('.sf-note')!;
    document.getElementById('stage')!.append(r);
    this.studio.mouth=(id,c)=>ui.voices.mouth(id,c);
    this.studio.onZoom=near=>{
      const lens=r.querySelector('[data-do="zoom"]');
      lens?.setAttribute('aria-label',near?'查看全身':'查看近景');
      lens?.setAttribute('aria-pressed',String(near));
    };
    this.studio.onTap=()=>{
      if(this.mode==='normal')this.motion('Greet');
      else if(this.mode==='arrive')this.studio.toggleZoom();
    };
    r.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse'||this.mode!=='cards'||reduced())return;
      const gift=event.target instanceof Element?event.target.closest<HTMLElement>('[data-kind]'):null;
      if(!gift)return;
      const box=gift.getBoundingClientRect();
      gift.style.setProperty('--glint-x',((event.clientX-box.left)/box.width*100).toFixed(1)+'%');
      gift.style.setProperty('--glint-y',((event.clientY-box.top)/box.height*100).toFixed(1)+'%');
    });
    r.addEventListener('click',event=>{
      if(!(event.target instanceof Element)||r.hidden)return;
      const b=event.target.closest<HTMLButtonElement>('button');
      if(this.pending){
        // Honour the same request as Back, after the journal settles.
        // Don't interpret a covered heading or a detached node as a close.
        if(!this.dialog&&b?.dataset.do==='close'&&!b.disabled&&this.body.contains(b))
          this.closeAfterSave();
        return;
      }
      if(this.dialog&&!b&&event.target.matches('.sf-veil')){this.dismiss();return;}
      if(this.dialog&&!this.popup.contains(event.target))return;
      if(!b||b.disabled||!r.contains(b))return;
      if(b.dataset.do!=='audio'){ui.input.gesture();this.syncSound();}
      void this.activate(b);
    });
    r.addEventListener('keydown',e=>{
      if(r.hidden)return;
      if(e.repeat&&(e.code==='Space'||e.code==='Enter')){e.preventDefault();return;}
      if(e.code==='Tab'){
        const available=[...(this.dialog?this.popup:this.body).querySelectorAll<HTMLElement>('button:not(:disabled),canvas[tabindex]')].filter(el=>el.offsetWidth);
        if(!available.length)return;
        const i=available.indexOf(document.activeElement as HTMLElement);
        if(i<0||!e.shiftKey&&i===available.length-1||e.shiftKey&&i===0){
          e.preventDefault();available[e.shiftKey?available.length-1:0].focus({preventScroll:true});
        }
        return;
      }
    });
    ui.sim.stars.onLine=(who,text)=>{void this.ui.voices.say(who,text);};
    ui.sim.stars.onReturn=()=>{
      this.rainReturn={kind:this.g.stars.pair?'pair':'run'};
      this.g.sound('chime');
      this.ui.field.resume(rainMeadow);
    };
    ui.sim.stars.onSleeves=(id,done)=>{
      this.rainReturn={kind:'fish',id,done};
      this.ui.field.resume(rainMeadow);
    };
  }
  private get g(){return this.ui.sim;}
  private get save(){return {...this.g.save,party:this.g.party.state};}
  private get b(){return this.g.save.stars;}
  get status(){return {page:this.page,mode:this.mode,id:this.active,replay:this.repeating,lastMail:this.reviewing,dialog:this.dialog,clip:this.acting,voice:this.ui.voices.playing,
    mouth:this.ui.voices.mouth(this.previousActor||this.active),failures:this.ui.voices.faults,
    reading:this.mode==='arrive'?this.studio.recital:undefined,near:this.mode==='arrive'&&this.studio.closeUp};}
  open(who?:CharacterId,_prize=false){
    if(!this.root.hidden)return;
    this.focusBack=document.activeElement as HTMLElement;
    this.root.hidden=false;this.pending=false;this.wantsClose=false;
    this.repeating=undefined;this.reviewing=false;
    this.ui.voices.stop();
    if(who&&isStar(who)){this.active=who;this.go('cast');}
    else this.go('wish');
    document.getElementById('hud')!.inert=true;
    this.root.focus({preventScroll:true});
  }
  hide(){
    this.stopArt?.();this.stopArt=undefined;
    this.updateId++;this.root.hidden=true;this.studio.dispose();this.previousActor=undefined;
    this.body.replaceChildren();this.popup.replaceChildren();this.dialog=undefined;
    this.message.textContent='';clearTimeout(this.timer);clearTimeout(this.flash);
    this.ui.voices.stop();document.getElementById('hud')!.inert=false;
    if(this.focusBack?.isConnected)this.focusBack.focus({preventScroll:true});
    this.focusBack=undefined;this.lowerFocus=undefined;
  }
  refresh(){
    if(this.root.hidden||this.pending||this.mode!=='normal'||this.dialog==='replace')return;
    this.render();
    if(this.dialog)this.showDialog(this.dialog);
  }
  back(){
    if(this.pending||this.g.deskBusy){this.wantsClose=true;return;}
    if(this.dialog){this.dismiss();return;}
    if(this.repeating||this.mode==='cards'&&this.reviewing){this.backToMail();return;}
    if(this.mode==='summon'||this.mode==='arrive'){this.showCards();return;}
    if(this.mode!=='normal'){this.resume();return;}
    this.exit();
  }
  private exit(){this.ui.panel('');}
  private track(id:string){
    this.exit();
    this.ui.field.track(id);
  }
  closeAfterSave(){this.wantsClose=true;}
  private note(text:string){
    clearTimeout(this.flash);
    const target=this.dialog?this.root.querySelector<HTMLElement>('.sf-popup h2'):null;
    const slot=target&&target.offsetWidth?target:this.message;
    const label=slot.dataset.original??(slot===this.message?'':slot.textContent!);
    slot.dataset.original=label;slot.textContent=text;
    this.flash=window.setTimeout(()=>slot.textContent=label,3200);
  }
  private showDialog(name:WindowName){
    if(!this.dialog)this.lowerFocus=document.activeElement as HTMLElement;
    this.dialog=name;this.message.textContent='';
    this.popup.innerHTML=overlay(name,this.save,this.active,name==='record'?this.mail.latest(this.b.draws):undefined);
    this.body.inert=true;
    this.popup.querySelector<HTMLButtonElement>('[data-do=dismiss]')!.focus({preventScroll:true});
  }
  private dismiss(){
    this.popup.replaceChildren();this.dialog=undefined;this.body.inert=false;
    if(this.lowerFocus?.isConnected)this.lowerFocus.focus({preventScroll:true});
    this.lowerFocus=undefined;
  }
  private go(page:StarPage,prefer?:StarId){
    this.dismiss();this.page=page;this.mode='normal';this.acting=undefined;
    this.repeating=undefined;this.reviewing=false;
    if(page==='wish'){
      prepareLake();
      const waiting=missingGuests(this.save);
      this.active=this.mail.focus(waiting,prefer);
      if(waiting.includes(this.active))this.mail.choose(this.active);
    }

    this.render();
  }
  invitation(_pass?:SailingPass){
    if(!this.root.hidden&&this.mode==='normal'&&!this.pending)this.go('wish',this.active);
  }
  private resume(){
    if(this.reviewing||this.repeating){this.backToMail();return;}
    this.go('wish');
  }
  private render(perform?:Show){
    this.stopArt?.();this.stopArt=undefined;
    const s=this.save;
    clearTimeout(this.timer);this.message.textContent='';
    this.currentVoice=undefined;this.ui.voices.stop();
    let html='';
    const generation=++this.updateId;
    if(this.mode==='normal'){
      html=heading(s,this.page,this.ui.audio.enabled)+(this.page==='cast'?curtain(s,this.active):invite(s,this.active));
      perform??={actor:this.active,clip:'Idle'};
    }else if(this.mode==='cards')html=cards(this.draws,undefined,passes(this.b,s.voyage),this.reviewing);
    else if(this.mode==='summon')html=summoning(!!this.repeating);
    else if(this.mode==='arrive'){
      html=arrival(this.active,this.arrivalIndex+1<this.draws.filter(isGuest).length,!!this.repeating);
      perform={actor:this.active,clip:'Welcome',voice:[short(this.active),rainCast[this.active].intro]};
    }
    this.acting=undefined;
    const k=perform?.actor||this.active;
    this.root.setAttribute('style',theme(isStar(k)?k:this.active));
    this.root.dataset.mode=this.mode;this.root.dataset.page=this.page;this.root.dataset.member=k;
    const old=this.body.querySelector<HTMLElement>('.sf-form[data-model]');
    this.body.innerHTML=html;
    this.syncSound();
    const slot=this.body.querySelector<HTMLElement>('.sf-form');
    if(slot&&old&&old.dataset.model===k){
      // Retire the initial fade before reparenting the live portrait.
      old.dataset.continuous='';slot.replaceWith(old);
    }
    if(this.mode==='arrive'){
      this.stopArt=bloom(this.body,this.active,reduced());
    }
    const landing=this.mode==='summon'?'skip':this.mode==='arrive'?(this.repeating?'back-mail':'reveal-next'):
      this.mode==='cards'?'continue':'';
    if(landing)this.body.querySelector<HTMLButtonElement>('[data-do="'+landing+'"]')?.focus({preventScroll:true});
    else if(!this.dialog&&!this.root.contains(document.activeElement))this.root.focus({preventScroll:true});
    if(perform&&slot)void this.act(perform,generation);
    else{this.studio.hide();this.previousActor=undefined;}
  }
  private async act(show:Show,generation:number){
    const holder=this.body.querySelector<HTMLElement>('.sf-form')!;
    const same=holder.dataset.model===show.actor;
    this.previousActor=show.actor;
    this.currentVoice=show.voice;
    if(!same)await this.studio.show(holder,show.actor);
    if(generation!==this.updateId||this.root.hidden)return;
    if(holder.dataset.failed)holder.querySelector('span')!.textContent='模型暂未到达　·　正在展示肖像';
    this.studio.toggleZoom(show.near??(same&&this.mode==='normal'&&this.studio.closeUp));
    if(this.mode==='arrive')this.welcome();
    else if(show.clip)this.studio.gesture(show.clip,false,false);
    if(show.voice)await this.speak(show.voice);
  }
  private welcome(first=true){
    const voice=this.ui.voices,key=this.active+'-01';
    this.studio.welcome(()=>voice.playing===key?voice.playhead:voice.cue===key?'waiting':undefined,first);
  }
  private async replay(){
    if(!this.currentVoice)return;
    if(this.mode==='arrive')this.welcome(false);
    await this.speak(this.currentVoice);
  }
  private async speak([who,text]:[string,string]){
    this.currentVoice=[who,text];
    if(!await this.ui.voices.say(who,text)&&this.currentVoice?.[1]===text&&this.ui.audio.enabled&&!this.ui.voices.speaking)
      this.ui.audio.letter(who,true);
  }
  private motion(name:Preview){
    const id=this.active;
    const toggle=this.acting===name&&(name==='Run'||name==='Groove');
    this.acting=toggle?undefined:name;
    const clip=this.acting||'Idle',c=characters[id];
    if(name!=='Greet')this.studio.toggleZoom(false);
    this.studio.gesture(clip,clip==='Run'||clip==='Groove',!toggle);
    this.body.querySelectorAll<HTMLElement>('[data-motion]').forEach(b=>b.setAttribute('aria-pressed',String(this.acting===b.dataset.motion)));
    const detail=this.body.querySelector('.sf-detail');
    if(detail&&this.page==='cast'){
      detail.textContent=clip==='Slam'||clip==='Burst'?(clip==='Slam'?c.skill:c.burst)+'　·　'+c.description:rainCast[id].tactic;
    }
    const voice=name==='Greet'?rainCast[id].intro:name==='Slam'?callouts[id].cast:name==='Burst'?callouts[id].burst:'';
    if(voice)void this.speak([short(id),voice]);
    else{this.currentVoice=undefined;this.ui.voices.stop();}
  }
  private async work<T>(f:()=>Promise<T>){
    if(this.pending)return;
    this.pending=true;this.root.setAttribute('aria-busy','true');
    try{return await f();}
    catch{this.note('暂时没能保存，请再试一次');return;}
    finally{
      this.pending=false;this.root.removeAttribute('aria-busy');
      if(this.wantsClose){
        this.wantsClose=false;
        if(!this.g.rainStage.active)this.exit();
      }
    }
  }
  private async change(request:StarRequest){
    const before=this.b.draws.length;
    const result=await this.work(()=>this.g.stars.request(request));
    if(result&&request.type==='rainInvite')this.mail.posted(result.state.stars.draws,before);
    if(!result&&!this.root.hidden){
      this.refresh();this.note(this.g.stars.error||'请稍后再试');
    }
    return !this.root.hidden&&result||undefined;
  }
  private async invite(count:1|10){
    const focus=this.active;
    if(!isGuest(focus)||this.mode!=='normal'||this.page!=='wish')return;
    if(!this.b.choices.sunny||passes(this.b,this.g.save.voyage)<count){this.showDialog('guide');return;}
    const start=this.b.draws.length;
    const result=await this.change({type:'rainInvite',focus,rolls:Array.from({length:count},()=>Math.random())});
    if(!result)return;
    this.draws=result.state.stars.draws.slice(start);
    this.repeating=undefined;this.reviewing=false;
    this.launchBoat();
  }
  private launchBoat(){
    this.arrivalIndex=-1;
    this.mode='summon';this.render();
    if(reduced()){this.reveal();return;}
    const generation=this.updateId;
    const finish=()=>{
      if(this.updateId===generation&&this.mode==='summon'&&!this.root.hidden)this.reveal();
    };
    const canvas=this.body.querySelector<HTMLCanvasElement>('.sf-crossing')!;
    const items=this.repeating?[this.repeating]:this.draws;
    // The sealed letter can only show a result already committed by the journal.
    // If canvas creation fails, keep the short, skippable CSS animation.
    try{
      const fx=soundOfMail(this.ui.audio.foleyBus,items);
      this.stopArt=()=>fx?.dispose();
      const stop=sailing(canvas,this.active,items,finish,fx?.tick);
      this.stopArt=()=>{stop();fx?.dispose();};
      this.timer=window.setTimeout(finish,6800);
    }catch{
      this.stopArt?.();this.stopArt=undefined;canvas.hidden=true;
      canvas.parentElement?.classList.add('sf-dry');
      this.timer=window.setTimeout(finish,1940);
    }
  }
  private backToMail(){
    const remembered=this.repeating;
    this.go('wish');this.showDialog('record');
    const selector=remembered?'[data-revisit="'+remembered+'"]':'[data-do="last-mail"]';
    this.popup.querySelector<HTMLButtonElement>(selector)?.focus({preventScroll:true});
  }
  private reveal(){
    if(this.repeating){this.mode='arrive';this.render();return;}
    const k=this.draws.filter(isGuest)[++this.arrivalIndex];
    if(!k){this.showCards();return;}
    this.active=k;this.mode='arrive';this.render();
  }
  private showCards(){
    if(this.repeating){this.reveal();return;}
    this.active=this.draws.find(isGuest)||this.active;
    this.mode='cards';this.render();
  }
  private async lead(replace?:number){
    const s=this.g.party.state;
    if(!s.unlocked.includes(this.active))return;
    if(!s.members[this.active].hp){this.note('伙伴需要先回营地休息');return;}
    if(this.active===s.active){this.ui.panel('');return;}
    const order=[...s.order];
    if(!order.includes(this.active)){
      if(order.length<4)order.push(this.active);
      else if(replace===undefined){this.showDialog('replace');return;}
      else if(replace>=0&&replace<order.length)order[replace]=this.active;
      else return;
    }
    const id=this.active;
    const success=await this.work(()=>this.g.joinFamily({order,active:id}));
    if(!success){
      if(!this.root.hidden){this.dismiss();this.note('队伍已变化，请重新选择');}
      return;
    }
    if(!this.root.hidden)this.ui.panel('');
    this.g.sound('swap',this.g.hero,short(id));
  }
  private async wear(id:StarId|null){
    if(!await this.change({type:'rainThread',id}))return;
    const offset=this.popup.querySelector('.sf-scroll')?.scrollTop??0;
    this.render();this.showDialog('weave');
    this.popup.querySelector('.sf-scroll')!.scrollTop=offset;
    this.popup.querySelector<HTMLButtonElement>(id?'[data-weave="'+id+'"]':'[data-do=dismiss]')?.focus({preventScroll:true});
    this.note(id?'已佩戴「'+rainCast[id].trail+'」':'已取下步迹');
  }
  private syncSound(){
    const b=this.root.querySelector<HTMLButtonElement>('[data-do=audio]');
    if(!b)return;
    const enabled=this.ui.audio.enabled;
    const label=enabled?'关闭声音':'开启声音';
    if(b.title!==label){
      b.innerHTML=symbol(enabled?'voice':'mute');b.setAttribute('aria-label',label);b.title=label;
    }
    b.setAttribute('aria-pressed',String(enabled));b.disabled=this.changingSound;
    const replay=this.root.querySelector<HTMLButtonElement>('[data-do=repeat], [data-do=talk]');
    if(replay){
      const action=replay.dataset.do==='talk'?'重听见面问候':'重听本句';
      replay.title=(enabled?'':'开启声音并')+action;replay.setAttribute('aria-label',replay.title);
    }
  }
  private async sound(preview=true){
    if(this.changingSound)return;
    this.changingSound=true;this.syncSound();
    const enabled=!this.ui.audio.enabled;
    if(!enabled)this.ui.voices.stop();
    try{
      await this.ui.audio.set(enabled);
      this.ui.onSound(this.ui.audio.enabled);
      if(!this.root.hidden&&this.ui.audio.enabled&&preview){
        if(this.currentVoice)void this.replay();
        else if(this.mode==='normal')this.motion('Greet');
      }
    }catch{this.note('声音切换失败，请再点一次');}
    finally{this.changingSound=false;this.ui.soundIcon();this.syncSound();}
  }
  private async activate(b:HTMLButtonElement){
    const d=b.dataset;
    if(d.tab==='lamp'){this.ui.openLamp('draw');return;}
    if(d.tab==='cast'||d.tab==='wish'){this.go(d.tab,this.active);return;}
    if(d.track){this.track(d.track);return;}
    if((d.do==='talk'||d.do==='repeat')&&!this.ui.audio.enabled){
      const generation=this.updateId;
      await this.sound(false);
      if(!this.ui.audio.enabled||generation!==this.updateId)return;
    }
    if(d.who){
      this.active=d.who as StarId;
      if(this.page==='wish'&&isGuest(this.active)&&!this.g.party.state.unlocked.includes(this.active))this.mail.choose(this.active);
      const words=this.page==='cast'?rainCast[this.active].intro:callouts[this.active].swap;
      this.render({actor:this.active,clip:'Greet',voice:[short(this.active),words]});
      this.body.querySelector<HTMLButtonElement>('[data-who="'+this.active+'"]')?.focus({preventScroll:true});
      return;
    }
    if(d.revisit){
      const target=d.revisit;
      if(this.dialog!=='record'||!isStar(target as CharacterId)||!this.b.choices.sunny||
        target!=='sunny'&&(!isGuest(target)||!this.b.draws.includes(target)))return;
      this.dismiss();
      this.active=this.repeating=target as StarId;this.reviewing=false;this.draws=[];
      this.launchBoat();return;
    }
    if(d.recipient){
      const who=d.recipient;
      if(this.mode!=='cards'||!isGuest(who)||!this.draws.includes(who))return;
      this.active=who;this.root.dataset.member=who;
      const choices=this.body.querySelectorAll<HTMLButtonElement>('[data-recipient]');
      for(const choice of choices){
        choice.setAttribute('aria-pressed',String(choice===b));
        if(choices.length>1)choice.parentElement!.querySelector('small')!.textContent=choice===b?'已选中':'新伙伴';
      }
      const lead=this.body.querySelector('[data-do="lead"]')!;
      lead.textContent='让'+short(who)+'出场';
      lead.setAttribute('aria-label','让'+short(who)+'在山谷出场');
      const request=this.updateId;
      if(!this.ui.audio.enabled)await this.sound(false);
      if(request===this.updateId&&this.active===who&&this.ui.audio.enabled)void this.speak([short(who),rainCast[who].intro]);
      return;
    }
    if(d.slot!==undefined){
      const squad=this.g.party.state,i=Number(d.slot);
      if(this.dialog!=='replace')return;
      if(squad.revision!==Number(d.version)||squad.order[i]!==d.rest){
        this.dismiss();
        if(squad.order.length===4&&!squad.order.includes(this.active))this.showDialog('replace');
        this.note('编队刚刚有变动，请重新选一次。');return;
      }
      await this.lead(i);return;
    }
    if(d.weave){await this.wear(d.weave as StarId);return;}
    if(d.motion){this.motion(d.motion as Preview);return;}
    switch(d.do){
      case 'close':this.exit();break;
      case 'dismiss':this.dismiss();break;
      case 'odds':case 'record':case 'guide':case 'weave':this.showDialog(d.do);break;
      case 'clear-thread':await this.wear(null);break;
      case 'test':case 'go-race':
        this.rainPartner=this.active;this.rainPaper=false;this.track(rainMeadow);break;
      case 'audio':await this.sound();break;
      case 'talk':this.motion('Greet');break;
      case 'repeat':await this.replay();break;
      case 'invite':this.go('wish',this.active);break;
      case 'next-guest':this.go('wish');break;
      case 'last-mail':{
        if(this.dialog!=='record')return;
        const saved=this.mail.latest(this.b.draws);
        if(saved){
          this.dismiss();this.draws=saved;this.repeating=undefined;this.reviewing=true;
          this.showCards();
        }else this.showDialog('record');
        break;
      }
      case 'back-mail':if(this.repeating)this.backToMail();break;
      case 'prologue':this.track(rainPoint('sunny'));break;
      case 'zoom':this.studio.toggleZoom();break;
      case 'lead':await this.lead();break;
      case 'single':await this.invite(1);break;
      case 'ten':await this.invite(10);break;
      case 'continue':this.resume();break;
      case 'skip':this.showCards();break;
      case 'reveal-next':this.reveal();break;
    }
  }
}

