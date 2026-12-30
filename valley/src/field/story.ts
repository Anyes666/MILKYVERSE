import {escape,glyph} from '../voyage/ink.ts';
import {stations} from '../voyage/levels.ts';
import {startCourse} from './course.ts';
import {FieldGuest} from './guest.ts';
import type {FieldAction,FieldContext} from './live.ts';
import {StorySession,type StoryPrompt} from './storySession.ts';

export function startStory(ctx:FieldContext,n:number):FieldAction{
  const {host,ui,signal}=ctx,s=stations[n-1];
  const root=document.createElement('section');
  root.className='field-story';root.tabIndex=-1;
  root.setAttribute('role','dialog');root.setAttribute('aria-label',s?.title??'同行');
  let guest:FieldGuest|undefined,cue:StoryPrompt|undefined;
  let automatic=true;
  const button=(action:string,label:string,content=escape(label))=>
    '<button type="button" data-story="'+action+'" aria-label="'+escape(label)+'">'+content+'</button>';
  const sound=()=>button('sound',ui.audio.enabled?'关声音':'开声音',glyph(ui.audio.enabled?'voice':'mute'));
  const auto=()=>button('auto',automatic?'暂停自动播放':'自动播放',automatic?'Ⅱ 暂停':'▷ 自动');
  function paint(prompt:StoryPrompt,playing:boolean){
    cue=prompt;automatic=playing;
    root.dataset.phase=cue.phase;
    if(!root.isConnected)host.append(root);
    const keys=!ui.input.touch;
    const actions=(cue.buttons??[]).map(([title],i)=>
      button(String(i),title,(keys&&prompt.phase==='choice'&&i<2?'<kbd>'+(i+1)+'</kbd>':'')+escape(title))).join('');
    root.innerHTML='<header><span>'+glyph('crest')+escape(s?.title??'同行')+'</span>'+
      sound()+(cue.auto?auto():'')+(cue.skip?button('skip','略过'):'')+button('leave','稍后再来')+'</header>'+
      '<article><div class="fs-speaker">'+escape(cue.line.who)+
      (cue.spoken?button('repeat','重听这句话',glyph('voice')):'')+'</div>'+
      '<div aria-live="polite"><p>'+escape(cue.line.text)+'</p>'+
      (cue.detail?'<small>'+escape(cue.detail)+'</small>':'')+'</div>'+
      '<footer>'+actions+(cue.next?button('next',cue.next[0],(keys?'<kbd>F</kbd>':'')+escape(cue.next[0])+glyph('next')):'')+
      '</footer></article>';
    root.focus({preventScroll:true});
  }
  const story=new StorySession(ctx,n,{
    paint,play:startCourse,loading:()=>!guest?.failed,
    frame(dt,actor){
      if(!cue)return;
      guest??=new FieldGuest(ctx);
      return guest.frame(dt,actor,cue.spoken?undefined:'Idle',
        {...cue.line,chapter:s?.chapter??1,choosing:cue.phase==='choice',index:cue.index??0});
    },
    clear(){
      cue=undefined;
      guest?.dispose();guest=undefined;root.remove();
    }
  });
  async function audio(){
    const on=!ui.audio.enabled,was=cue;
    if(!on)ui.voices.stop();
    try{
      await ui.audio.set(on);
      ui.soundIcon();ui.onSound(on);
      if(!signal.aborted&&cue){
        root.querySelector('[data-story=sound]')!.outerHTML=sound();
        if(on&&cue===was)story.repeat();
      }
    }catch{ui.note('声音暂时没能打开，请再试一次。');}
  }
  root.addEventListener('click',e=>{
    if(!(e.target instanceof Element)||!cue)return;
    const key=e.target.closest<HTMLElement>('[data-story]')?.dataset.story;
    if(key==='sound'||key==='repeat'&&!ui.audio.enabled){void audio();return;}
    ui.input.gesture();
    if(key==='leave'){ctx.leave();return;}
    if(key==='auto'){
      story.toggleAuto();automatic=story.status.auto;
      root.querySelector('[data-story=auto]')!.outerHTML=auto();return;
    }
    if(key==='repeat')story.repeat();
    else if(key==='skip')story.skip();
    else if(key==='next'||!key&&e.target.closest('p'))story.advance();
    else if(key)story.select(Number(key));
  },{signal});
  window.addEventListener('keydown',e=>{
    if(!cue||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
    const digit=cue.phase==='choice'&&/^(Digit|Numpad)[12]$/.test(e.code);
    if(!digit&&!['KeyF','Space','Enter'].includes(e.code))return;
    if(!digit&&e.code!=='KeyF'&&e.target instanceof HTMLButtonElement)return;
    e.preventDefault();e.stopPropagation();
    if(e.repeat)return;
    ui.input.gesture();
    if(digit)story.select(Number(e.code.at(-1))-1);
    else story.advance();
  },{capture:true,signal});
  document.addEventListener('visibilitychange',()=>{
    if(cue&&!document.hidden)story.repeat();
  },{signal});
  return story;
}
