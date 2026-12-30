import type {Line} from '../voyage/dialogueCast.ts';
import {escape,mini} from '../voyage/ink.ts';
import {onAir} from '../voyage/tickets.ts';
import type {FieldContext} from './live.ts';

export function friendHost(ctx:FieldContext){
  const root=document.createElement('section');
  root.className='vd field-friends';
  root.tabIndex=-1;
  ctx.host.append(root);
  return root;
}

export function controls(ctx:FieldContext,root:HTMLElement,run:(key:string)=>void,repeat:()=>void,
  key:(code:string)=>string|undefined){
  const {ui,signal}=ctx;
  const sound=async(on:boolean)=>{
    try{
      if(!on)ui.voices.stop();
      await ui.audio.set(on);ui.soundIcon();ui.onSound(on);
      if(signal.aborted||!root.isConnected)return;
      const b=root.querySelector('[data-vdo=audio]');
      if(b)b.outerHTML=onAir(ui.audio.enabled);
      if(on)repeat();
    }catch{ui.note('声音暂时没能打开，请再试一次。');}
  };
  function act(action:string){
    if(signal.aborted)return;
    if(action==='audio')void sound(!ui.audio.enabled);
    else if(action==='repeat'||action==='pane-play'){
      if(ui.audio.enabled)repeat();else void sound(true);
    }else run(action);
  }
  root.addEventListener('click',e=>{
    const b=(e.target as Element).closest<HTMLButtonElement>('[data-vdo]');
    if(b&&!b.disabled)act(b.dataset.vdo!);
  },{signal});
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.repeat||document.hidden)return;
    if((e.code==='Enter'||e.code==='Space')&&e.target instanceof HTMLButtonElement&&root.contains(e.target))return;
    const action=key(e.code);
    if(!action)return;
    e.preventDefault();e.stopImmediatePropagation();act(action);
  },{capture:true,signal});
}

export class FriendVoice{
  private ctx:FieldContext;
  private begun=false;
  private age=0;
  private recover=false;
  line?:Line;
  constructor(ctx:FieldContext){
    this.ctx=ctx;
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)this.recover=ctx.ui.voices.speaking;
      else if(this.recover){this.recover=false;this.repeat();}
    },{signal:ctx.signal});
  }
  change(line?:Line){
    this.ctx.ui.voices.stop();this.line=line;this.begun=false;this.age=0;
  }
  repeat(){this.change(this.line);}
  tick(dt:number,ready:boolean){
    if(!this.line||document.hidden)return;
    this.age+=dt;
    if(!this.begun&&(ready||this.age>1.27)){
      this.begun=true;
      if(this.ctx.ui.audio.enabled)void this.ctx.ui.voices.say(this.line.who,this.line.text);
    }
    return this.begun&&!this.ctx.ui.voices.speaking&&this.age>Math.max(2,this.line.text.length*.21+.8);
  }
}

export function caption(ctx:FieldContext,title:string,line:Line,detail:string,buttons:string,extras=''){
  return `<header class="friend-heading">${mini('back','back','离开')}<b>${escape(title)}</b>${extras}${onAir(ctx.ui.audio.enabled)}</header>
    ${detail?' <aside class="friend-detail">'+escape(detail)+'</aside>':''}
    <article class="friend-line" aria-live="polite">
      <header><b>${escape(line.who)}</b>${mini('repeat','voice','重听这一句')}</header>
      <p>${escape(line.text)}</p><footer>${buttons}</footer>
    </article>`;
}
