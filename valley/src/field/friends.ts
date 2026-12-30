import type {CharacterId} from '../characters.ts';
import {companionHint} from '../voyage/book.ts';
import {caption,controls,friendHost,FriendVoice} from './friendsHud.ts';
import {button,name} from '../voyage/ink.ts';
import {letters} from '../voyage/levels.ts';
import {WindowSeat,windowPage} from '../voyage/pane/window.ts';
import {OutdoorPane} from '../voyage/pane/outdoor.ts';
import {FieldGuest} from './guest.ts';
import {bondStory} from './friendsStory.ts';
import {writeStory} from './storyJournal.ts';
import type {FieldContext,FieldAction} from './live.ts';
export {startPair} from './friendsPair.ts';

export function startMist(ctx:FieldContext,id:CharacterId):FieldAction{
  const {ui}=ctx,root=friendHost(ctx);
  root.innerHTML=windowPage(ui.audio.enabled,true)+
    '<div class="friend-fault" hidden>'+button('retry','重新邀请'+name(id),'loop')+'</div>';
  const stage=new OutdoorPane(ctx,id,root.querySelector<HTMLElement>('.wp-glass')!);
  const seat=new WindowSeat(root,id,stage,ui.voices,()=>ui.audio.enabled,()=>{});
  const fault=root.querySelector<HTMLElement>('.friend-fault')!;
  const back=()=>{if(!seat.cancelStroke())ctx.leave();};
  controls(ctx,root,action=>{
    if(action==='back')back();
    if(action==='retry'){stage.retry();seat.replay();}
    if(action==='pane-pick:a'||action==='pane-pick:b')seat.choose(action==='pane-pick:a'?'a':'b');
    if(action==='pane-again')seat.clear();
  },()=>seat.replay(),code=>/^(Digit|Numpad)1$/.test(code)?'pane-pick:a':
    /^(Digit|Numpad)2$/.test(code)?'pane-pick:b':code==='KeyR'?'pane-again':undefined);
  return {
    get status(){return {id,...seat.status,failed:stage.failed};},
    frame(dt){seat.frame(dt);fault.hidden=!stage.failed;return stage.frame(dt);},
    back,dispose(){seat.dispose();root.remove();}
  };
}

export function startBond(ctx:FieldContext,id:CharacterId):FieldAction{
  const {ui}=ctx,root=friendHost(ctx),guest=new FieldGuest(ctx),voice=new FriendVoice(ctx);
  const letter=letters[id],book=()=>ui.sim.save.voyage;
  const mist=button('mist','雾窗借一笔','act');
  let story:ReturnType<typeof bondStory>,reply=false,busy=false,closed=false;
  let stage=Math.min(2,book().training[id].bond);
  const alive=()=>!closed&&!ctx.signal.aborted;
  const back=()=>{if(!busy)ctx.leave();};
  function paint(){
    reply=false;
    const state=book().training[id];
    story=bondStory(book(),id,stage);
    const steps=letter.stages.map((s,n)=>button('companion:'+n,
      (n<state.bond?'重温 · ':'')+s.title,undefined,n===stage?'vd-gold':'vd-soft',n>state.bond||n===stage)).join('');
    const nav='<nav class="friend-steps">'+steps+'</nav>';
    if(!story){
      voice.change();
      root.innerHTML=`<article class="friend-line"><header><b>${name(id)} · ${letter.title}</b></header>
        <p>${companionHint(book(),id,stage)}，就能听「${letter.stages[stage].title}」。</p>
        ${nav}<footer>${mist}${button('back','下次见','back','vd-gold')}</footer></article>`;
      return;
    }
    const s=story;
    voice.change({who:s.who,text:s.text,chapter:s.chapter,index:0,solo:true,choosing:false});
    const actions=s.choices?s.choices.map((x,i)=>button('choose:'+(i+1),x.option,'crest','vd-gold')).join(''):
      button('advance',s.review?'听完了':stage===2?'收下礼物':'下次见','next','vd-gold');
    root.innerHTML=caption(ctx,letter.title+' · '+s.title+(s.review?'　重温':''),voice.line!,s.scene,actions,mist)+nav;
  }
  async function answer(n?:1|2){
    const s=story;
    if(!s||busy||reply||!!s.choices!==!!n)return;
    const request=s.order(n);
    if(request){
      busy=true;root.setAttribute('aria-busy','true');
      const result=await writeStory(ctx,request,s.rev);
      busy=false;if(!alive())return;
      root.removeAttribute('aria-busy');
      if(result==='conflict'){
        ctx.leave('这段故事已有新记录，请重新交谈。');return;
      }
      if(result==='error'){
        let issue=root.querySelector('.friend-issue');
        if(!issue){issue=document.createElement('p');issue.className='friend-issue';root.querySelector('article')!.append(issue);}
        issue.textContent='暂时没能保存，重新点选即可再试。';return;
      }
    }
    if(n){
      reply=true;
      voice.change({...voice.line!,index:1,text:letter.forks[n-1].answer});
      root.innerHTML=caption(ctx,letter.title+' · '+s.title,voice.line!,'',button('advance','下次见','next','vd-gold'));
    }else if(stage===2){
      reply=true;voice.change();
      root.innerHTML=`<article class="friend-line"><header><b>${s.review?'重温':'收下了'}「${letter.token}」</b></header>
        <p>${letter.note}</p><footer>${button('advance','收好','keepsake','vd-gold')}</footer></article>`;
    }else ctx.leave(s.review?undefined:'已记下这次见面。');
  }
  controls(ctx,root,key=>{
    if(busy||!alive())return;
    if(key==='back')back();
    else if(key==='mist'){
      ctx.track('mist-'+id);
      ctx.leave(ui.input.touch?'轻点身旁的雾窗提示，和'+name(id)+'一起画。':'在这里按 F，和'+name(id)+'一起画。');
    }else if(key==='advance'){
      if(reply)back();else void answer();
    }else if(key==='choose:1'||key==='choose:2')void answer(key==='choose:1'?1:2);
    else if(key==='retry')guest.retry();
    else if(key.startsWith('companion:')){stage=Number(key.split(':')[1]);paint();}
  },()=>{guest.hide();voice.repeat();},code=>['KeyF','Enter','Space'].includes(code)?'advance':
    /^(?:Digit|Numpad)[12]$/.test(code)?'choose:'+code.slice(-1):undefined);
  paint();
  return {
    get status(){return {id,stage,reply,busy,review:story?.review,text:voice.line?.text,bond:book().training[id].bond};},
    frame(dt){
      const shot=guest.frame(dt,id,voice.line?undefined:'Idle',voice.line);
      voice.tick(dt,!!shot);
      const retry=root.querySelector('.friend-fault');
      if(guest.failed&&!retry)root.insertAdjacentHTML('beforeend','<div class="friend-fault">'+button('retry','重新邀请'+name(id),'loop')+'</div>');
      else if(!guest.failed)retry?.remove();
      return shot;
    },
    back,dispose(){closed=true;voice.change();guest.dispose();root.remove();}
  };
}
