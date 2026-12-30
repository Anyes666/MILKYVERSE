import {chapters,tickets} from '../lantern.ts';
import {characters,festivalOrder,type CharacterId} from '../characters.ts';
import {mark} from '../lanternMenuArt.ts';
import {ValleyReading} from '../valleyVoices.ts';
import type {Line} from '../voyage/dialogueCast.ts';
import {FieldGuest} from './guest.ts';
import {LampStory} from './lampStory.ts';
import type {FieldAction,FieldContext} from './live.ts';

function button(id:string,text:string,primary=false,disabled=false){
  return `<button type="button" data-action="${id}" ${primary?'class="lamp-primary"':''} ${disabled?'disabled':''}>${text}</button>`;
}

function storyBar(story:LampStory,index:number){
  const [speaker,text]=story.words;
  const {busy,locked,welcome,last,joined,auto,line,chapter}=story;
  const controls=locked?(story.previousMissing?button('track','追踪前一幕',true):button('close','知道了',true)):
    welcome?button('team','查看编队')+button('close','一起走吧',true):
    button('back','上一句',false,!line||busy)+
    (!last?`<button type="button" data-action="auto" aria-pressed="${auto}" aria-label="自动播放">${auto?'暂停':'自动'}</button>`+
      button('next','下一句 '+mark('next'),true):
      joined?button('team','查看家人')+button('close','结束交谈',true):
      button('invite',busy?'保存中…':'邀请'+story.name+'同行',true,busy));
  return `<header><small>第${'一二三四'[index]}幕　·　${chapter.title}</small>
    <span>${locked?'尚未相遇':welcome?'新家人加入　·　奶花灯签 +1':(line+1)+' / '+chapter.lines.length}</span></header>
    <div aria-live="polite"><b>${speaker}</b><p>${text}</p></div>
    <footer><span role="status">${story.error}</span>${controls}</footer>`;
}

function patrolBar(ctx:FieldContext,storm:boolean){
  const s=ctx.ui.sim.save;
  return `<header><small>巡灯夜航　·　奶花灯签 ${tickets(s)} 枚</small>
    <span>最高 ${storm?s.lantern.stormBest:s.lantern.best} 分</span></header>
    <div aria-live="polite"><b>${storm?'逆风 · 挑战':'归家'}</b>
      <p>${storm?'小心蓝翼灯蛾的远攻。末轮换人连击，或在金圈亮时敲碗，破除两层风甲。清场后进灯圈。':'金圈亮时敲碗反击。击退灯蛾，走进灯下光圈。跟紧花灯，护送三轮。'}每轮得一枚灯签。</p></div>
    <footer>${button('records','家信与记录')}${button('team','编队')}
      ${button('mode',storm?'换为归家':'换为逆风')}${button('run',storm?'逆风出发':'归家出发',true)}</footer>`;
}

/** The four lamps, meadow and invitation stall are distinct interactions.
 * Only the meadow can hand control to the existing real-time combat rules. */
export function startLamp(ctx:FieldContext,index:number):FieldAction{
  const {ui,host,signal}=ctx,sim=ui.sim;
  if(index===5){
    // Let the field shell install its action before yielding to the roster.
    queueMicrotask(()=>{if(!signal.aborted){ctx.leave();ui.openLamp('draw');}});
    return {frame:()=>undefined,back:()=>ctx.leave(),dispose(){}};
  }
  if(index!==4&&!chapters[index])throw new Error('未知星灯点位 '+index);
  const box=document.createElement('section');
  box.className='lamp-field';box.setAttribute('aria-label',chapters[index]?.title??'巡灯夜航');
  box.tabIndex=-1;box.setAttribute('role','dialog');
  host.append(box);
  let storm=false,disposed=false;
  let actor:CharacterId|undefined,script:Line|undefined;
  const guest=index===4?undefined:new FieldGuest(ctx);
  const story=index===4?undefined:new LampStory(index,sim,new ValleyReading(ui.voices),paint).waitForPortrait();
  function paint(){
    if(disposed||signal.aborted)return;
    if(story){
      const [who,text]=story.words;
      actor=festivalOrder.find(id=>characters[id].name===who)??story.chapter.id;
      script={who,text,chapter:index+1,index:story.line,choosing:false,solo:true};
    }
    const previous=box.contains(document.activeElement)?(document.activeElement as HTMLElement).dataset.action:undefined;
    box.innerHTML=`<button class="lamp-close" data-action="close" aria-label="离开">${mark('close')}</button>
      <article>${story?storyBar(story,index):patrolBar(ctx,storm)}</article>`;
    if(previous){
      const focus=box.querySelector<HTMLButtonElement>('[data-action="'+previous+'"]:enabled')??
        box.querySelector<HTMLButtonElement>('.lamp-primary:enabled')??box;
      focus.focus({preventScroll:true});
    }
  }
  const back=()=>{if(!story?.busy)ctx.leave();};
  function act(action:string){
    if(disposed||signal.aborted||story?.busy)return;
    ui.input.gesture();
    if(action==='close')return back();
    if(action==='team'){ctx.leave();ui.openLamp('team',story?.chapter.id);return;}
    if(story){
      if(action==='track'){ctx.leave();ctx.track('lamp'+(index-1));return;}
      void story.act(action);return;
    }
    if(action==='records'){ctx.leave();ui.openLamp('records');return;}
    if(action==='mode'){storm=!storm;paint();return;}
    if(action==='run'){
      ctx.leave();
      if(!sim.night.start(storm))ui.note(sim.night.reason);
    }
  }
  box.onclick=e=>{
    const b=(e.target as Element).closest<HTMLButtonElement>('button:enabled');
    if(b?.dataset.action)act(b.dataset.action);
  };
  box.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const primary=e.code==='KeyF'||e.target===box&&(e.code==='Enter'||e.code==='Space');
    if(primary){
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)box.querySelector<HTMLButtonElement>('.lamp-primary:enabled')?.click();
    }
  };
  if(story)story.show();else paint();
  box.focus({preventScroll:true});
  return {
    get status(){return {index,actor,line:story?.line,locked:story?.locked,welcome:story?.welcome,auto:story?.auto,busy:story?.busy,storm};},
    frame:dt=>{
      const shot=actor?guest?.frame(dt,actor,story?.welcome?'Greet':undefined,script):undefined;
      story?.frame(dt,!!shot||!!guest?.failed);
      return shot;
    },
    back,
    dispose(){
      disposed=true;story?.dispose();guest?.dispose();box.remove();
    }
  };
}
