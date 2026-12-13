import {by,type Input} from './input.ts';
import type {Adventure,Key} from './simulation.ts';
import {arrow,messages,missives} from './postmark.ts';

export class PostOfficeHud{
  private g:Adventure;private input:Input;
  private panel=by('mailYard');
  private last='';
  constructor(g:Adventure,input:Input){
    this.g=g;this.input=input;
    by('blowWind').onclick=()=>input.press.add('bowl');
    by('endLetter').onclick=()=>input.press.add('dodge');
    this.panel.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(b=>{
      b.onclick=()=>{input.gesture();g.office.tap(Number(b.dataset.step));};
    });
    this.panel.querySelectorAll<HTMLButtonElement>('[data-letter]').forEach(b=>{
      b.onclick=()=>{input.gesture();g.office.selection=Number(b.dataset.letter);};
    });
    this.panel.querySelectorAll<HTMLButtonElement>('[data-mail]').forEach(b=>{
      b.onclick=()=>{input.gesture();input.press.add(b.dataset.mail as Key);};
    });
  }
  update(){
    const {office:m,save:{mail}}=this.g;
    const float=by('mailFloat');
    if(m.sailing===float.hidden){
      float.hidden=!m.sailing;document.body.classList.toggle('floating-letter',m.sailing);
    }
    if(m.sailing){
      const b=by<HTMLButtonElement>('blowWind');
      b.disabled=m.wind>0;
      b.textContent=m.wind>0?'顺着风走':this.input.touch?'吹一阵风':'G  吹一阵风';
    }
    if(!m.active){
      if(!this.panel.hidden){this.panel.hidden=true;document.body.classList.remove('sorting');this.last='';}
      return;
    }
    if(this.panel.hidden){this.panel.hidden=false;document.body.classList.add('sorting');}
    const phase=m.phase,stage=m.stage,best=mail.best[stage],touch=this.input.touch;
    const hash=[phase,stage,m.covered,m.steps,m.prompt,m.hintDir,best,m.selection,touch].join('/');
    if(hash===this.last)return;
    this.last=hash;this.panel.dataset.phase=phase;
    by('mailStage').textContent='水帘邮局　'+(stage+1)+' / '+missives.length;
    by('mailName').textContent=missives[stage].name;
    by('mailMeter').textContent='落戳 '+m.covered+'/'+m.board.boxes.length+'　'+m.steps+' 步'+(best?'　最佳 '+best:'');
    by('mailWalk').textContent=touch?'轻点箭头，走一步':'WASD 或方向键移动';
    by('mailHint').textContent=m.prompt;
    const undo=by<HTMLButtonElement>('mailUndo');
    undo.disabled=!m.steps;
    undo.textContent=touch?'撤一步':'G  撤一步';
    by('mailHelp').textContent=touch?'问阿鼠':'E  问阿鼠';
    by('mailReset').textContent=touch?'重摆':'空格  重摆';
    by('mailExit').textContent=touch?'离开':'Esc  离开';
    for(const [i,b] of this.panel.querySelectorAll<HTMLButtonElement>('[data-step]').entries()){
      b.textContent=arrow[i];b.classList.toggle('lit',i===m.hintDir);
    }
    const writing=phase==='write',final=stage===missives.length-1;
    by('mailResult').textContent=writing?'这封信，寄给守钟的大个子':m.first?'盖好啦！体力上限 +2　蜜果 +1':m.record?'刷新投递纪录':'盖好啦！';
    by('mailStory').textContent=writing?touch?'选一句最想说的话。':'左右选择你想寄出的话。':missives[stage].line;
    for(const [i,b] of this.panel.querySelectorAll<HTMLButtonElement>('[data-letter]').entries()){
      b.textContent=messages[i];b.setAttribute('aria-pressed',String(i===m.selection));
    }
    by('mailAdvance').textContent=(touch?'':'F　')+(writing?'交给纸船':final?'写回信':'拆下一封');
  }
}
