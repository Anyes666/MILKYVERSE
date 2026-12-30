import {characters,partyOrder,isCharacter,isStar,starOrder,portrait,type CharacterId,type StarId} from '../characters.ts';
import {lessonCard,rent,type StartBeat} from '../catchLesson.ts';
import {sleeves} from '../knot/book.ts';
import {canRead,reward,type Episode,type Branch} from '../starBook.ts';
import {theme} from '../starEmblems.ts';
import {button,conversation,lockReason,pairPlan,pairStory,settlement,stamp,trial} from '../starPanels.ts';
import {rainCast,tales,type RainLine} from '../starTales.ts';
import {callouts,portraitActor} from '../starWords.ts';
import {FieldGuest} from './guest.ts';
import type {FieldAction,FieldContext,FieldLens} from './live.ts';
import {rainMeadow,rainNext,rainPoint,rainStops,reading,visitChapter} from './rainRoute.ts';

export {rainStops};
type Mode='story'|'visit'|'run'|'rules'|'duet'|'pair'|'plan'|'fish'|'prize';
const name=(id:CharacterId)=>characters[id].name;
const leave=()=>button('leave','告辞');
const track=(id:string,label:string)=>'<button class="sf-btn sf-gold" data-track="'+id+'">'+stamp('run')+label+'</button>';

export function startRain(ctx:FieldContext,index:number):FieldAction{
  return new RainVisit(ctx,index);
}

class RainVisit implements FieldAction{
  private ctx:FieldContext;
  private guest:FieldGuest;
  private root=document.createElement('section');
  private mode:Mode='visit';
  private active:StarId='sunny';
  private fish:CharacterId='frog';
  private actor:CharacterId='sunny';
  private clip='Idle';
  private episode:Episode='sunny';
  private branch?:Branch;
  private line=0;
  private pairLines:{who:string;text:string}[]=[];
  private home=false;
  private auto=false;
  private wait=0;
  private spoken?:RainLine;
  private voiceDelay=0;
  private busy=false;
  private keepsake='';
  private framed?:{source:FieldLens;shot:FieldLens};
  private get g(){return this.ctx.ui.sim;}
  private get b(){return this.g.save.stars;}
  get status(){return {mode:this.mode,id:this.active,actor:this.actor,chapter:this.episode,line:this.line,
    branch:this.branch,voice:this.ctx.ui.voices.playing,auto:this.auto,busy:this.busy};}

  constructor(ctx:FieldContext,index:number){
    const site=rainStops()[index];
    if(!site)throw Error('没有找到这处屋檐');
    this.ctx=ctx;
    this.guest=new FieldGuest(ctx);
    const {ui,signal}=ctx,r=this.root;
    r.className='rain-visit';r.tabIndex=-1;
    r.setAttribute('role','dialog');r.setAttribute('aria-label',site.title);
    ctx.host.append(r);
    r.addEventListener('click',event=>{
      if(this.busy||!(event.target instanceof Element))return;
      const el=event.target.closest<HTMLElement>('button,.sf-line');
      if(!el||el.matches(':disabled'))return;
      if(el.dataset.do!=='audio')ui.input.gesture();
      void this.activate(el);
    },{signal});
    r.addEventListener('keydown',e=>{
      if(!['KeyF','Space','Enter'].includes(e.code))return;
      if(e.code!=='KeyF'&&e.target instanceof HTMLButtonElement)return;
      if(this.mode!=='story'&&this.mode!=='pair')return;
      e.preventDefault();e.stopPropagation();
      if(!e.repeat&&!this.busy)this.advance();
    },{signal});
    if(site.actor!=='mouse'){
      this.active=site.actor;
      const id=visitChapter(this.b,this.active);
      if(id&&!this.b.choices[id])this.story(id);
      else this.render('visit');
      return;
    }
    const menu=ui.stars,partner=menu.rainPartner,returning=menu.rainReturn;
    const paper=menu.rainPaper;
    menu.rainPartner=menu.rainReturn=undefined;menu.rainPaper=false;
    const j=this.g.stars,p=j.pair,receipt=j.receipt;
    j.onChange=()=>{
      if(signal.aborted)return;
      if(this.mode==='prize'||this.mode==='plan')this.render(this.mode);
      else if(p?.status==='failed')this.note('短篇还没记下，听完可以重新保存。');
    };
    signal.addEventListener('abort',()=>{j.onChange=()=>{};},{once:true});
    if(receipt&&(returning?.kind==='run'||receipt.status==='failed'||receipt.status==='saving')){
      this.active=receipt.id;this.render('prize');
    }else if(p&&(returning?.kind==='pair'||p.status==='failed')){
      this.active=p.id;
      if(p.cancelled||p.status==='failed')this.render('plan');
      else this.pair(true);
    }else if(returning?.kind==='fish'){
      this.fish=returning.id;this.render('fish');
      if(returning.done&&this.g.sleeve.book.mask(this.fish)===3)this.speak([name(this.fish),sleeves[this.fish].home]);
      else this.note(returning.done?'练习结束':'已收起纸鱼');
    }else{
      const preferred=partner??this.g.character;
      if(isStar(preferred))this.active=preferred;
      this.fish=preferred;this.render(paper||partner&&!isStar(partner)?'fish':'run');
    }
  }

  frame(dt:number){
    const shot=this.guest.frame(dt,this.actor,this.clip);
    // Wait for the current speaker's rig on a cold load. A broken model
    // must never take the subtitles, replay or audio hostage.
    if(this.spoken&&this.voiceDelay>0&&dt>0){
      this.voiceDelay-=dt;
      if(!shot&&!this.guest.failed&&this.voiceDelay>0)return;
      this.voiceDelay=0;
      this.play(this.spoken);
    }
    if(this.auto&&this.wait>0&&!this.busy&&dt>0){
      this.wait=Math.max(0,this.wait-dt);
      if(!this.wait){
        if(this.ctx.ui.voices.speaking)this.wait=.35;
        else this.advance();
      }
    }
    if(!shot||this.mode==='story'||this.mode==='pair')return shot;
    if(this.framed?.source===shot)return this.framed.shot;
    // The stall sits to the right in landscape. Pan from the same vetted
    // eye position, keeping the guest clear of the controls and the terrain.
    const {view}=this.ctx.ui,aspect=view.engine.getAspectRatio(view.camera);
    if(aspect<=1)return shot;
    const {eye}=shot,target=shot.target.clone();
    const shift=Math.min(.35,.42*aspect*Math.tan(shot.fov/2));
    target.x-=(shot.target.z-eye.z)*shift;
    target.z+=(shot.target.x-eye.x)*shift;
    this.framed={source:shot,shot:{...shot,target}};
    return this.framed.shot;
  }
  back(){
    if(this.busy)return;
    if(this.mode==='rules')this.render('run');
    else if(this.mode==='pair'||this.mode==='plan')this.render('duet');
    else this.ctx.leave();
  }
  dispose(){this.ctx.ui.voices.stop();this.guest.dispose();this.root.remove();}

  private note(message:string){
    const status=this.root.querySelector('.rv-status');
    if(status)status.textContent=message;
  }
  private speak(row:RainLine){
    this.spoken=row;this.voiceDelay=3;
  }
  private play(row:RainLine){
    const {ui}=this.ctx;
    void ui.voices.say(row[0],row[1]).then(played=>{
      if(!played&&this.spoken===row&&!this.ctx.signal.aborted&&ui.audio.enabled&&!ui.voices.speaking)
        ui.audio.letter(row[0],true);
    });
  }
  private story(id:Episode){
    if(!canRead(this.b,id)||tales[id].who!==this.active)return;
    this.episode=id;this.line=0;this.branch=undefined;
    this.keepsake='';this.auto=false;this.render('story');
    if(id==='verna'&&this.g.save.voyage?.pages?.[16]?.reply)this.note('早些时候　·　薇尔娜第一次去岸上换哨的那晚。');
  }
  private get sequence(){return reading(this.episode,this.b,this.line,this.branch);}
  private pair(home:boolean){
    const p=lessonCard(this.active);
    this.home=home;this.line=0;this.auto=false;
    this.pairLines=home?p.home:[rent,...p.opening];
    this.render('pair');
  }
  private advance(){
    if(this.mode==='pair'){
      if(this.line===this.pairLines.length-1){this.render('plan');return;}
    }else if(this.mode==='story'){
      const seq=this.sequence;
      if(seq.choosing)return;
      if(seq.last){void this.finish();return;}
    }else return;
    this.line++;this.render(this.mode);
  }
  private async work(fn:()=>Promise<boolean>){
    if(this.busy)return false;
    this.busy=true;this.root.setAttribute('aria-busy','true');
    try{
      if(!await fn()){this.note(this.g.stars.error||'暂时没能保存，请再试一次');return false;}
      return !this.ctx.signal.aborted;
    }catch{this.note('暂时没能保存，请再试一次');return false;}
    finally{this.busy=false;this.root.removeAttribute('aria-busy');}
  }
  private async finish(){
    const id=this.episode,branch=this.branch,was=this.b.choices[id];
    if(!branch||!this.sequence.last)return;
    if(was!==branch&&!await this.work(async()=>!!await this.g.stars.request({type:'rainChapter',id,branch})))return;
    this.keepsake=tales[id].forks[branch-1].keepsake+(was?'　·　留念已收好':'　·　雨笺 +'+reward(id));
    this.render('visit');
    if(!was){
      this.g.sound('chime');
      if(id==='sunny'){this.clip='Welcome';this.speak([name(id),rainCast.sunny.intro]);}
    }
  }
  private async start(kind?:StartBeat|'fish'){
    const ok=await this.work(()=>kind==='fish'?this.g.stars.practiseWith(this.fish):this.g.stars.begin(this.active,kind));
    if(ok){
      this.ctx.leave();
      if(kind!=='fish')this.ctx.ui.voices.call(this.g.character,'swap');
    }
  }

  private visit(){
    const id=this.active,t=tales[id];
    if(!canRead(this.b,id))return '<h2>'+name(id)+'</h2><p>先去营地，听晴铃讲讲那场下了七天的雨。</p><footer>'+
      leave()+track(rainPoint('sunny'),'标记晴铃')+'</footer>';
    const next=rainNext(this.b);
    const aim=next==='meadow'?track(rainMeadow,'标记追雨场'):next&&tales[next].who!==id?
      track(rainPoint(next),'标记'+name(tales[next].who)):'';
    const dawn=id==='sunny'?(canRead(this.b,'dawn')?button('dawn',(this.b.choices.dawn?'重听':'终幕')+' · '+tales.dawn.title,'sf-gold'):
      '<small>《第十三只碗》还需要'+lockReason(this.b)+'。</small>'):'';
    return '<small>借一场晴　·　'+name(id)+'</small><h2>'+t.title+'</h2>'+
      (this.keepsake?'<p class="rv-award">'+this.keepsake+'</p>':'')+
      '<p>'+(this.keepsake&&id==='sunny'&&this.episode==='sunny'?rainCast.sunny.intro:t.lead)+'</p>'+
      (id==='sunny'?'<p>晴铃已加入。可在伙伴邀约中使用雨笺。</p>':'')+dawn+
      '<footer>'+button('story','重听这段话')+aim+'</footer>'+
      '<footer>'+leave()+button('invite','星雨邀约')+'</footer>';
  }
  private roster(){
    const fish=this.mode==='fish',active=fish?this.fish:this.active;
    const slots=(fish?partyOrder:starOrder).map(id=>{
      const done=fish?this.g.sleeve.book.mask(id)===3:isStar(id)&&(this.mode==='duet'?this.b.together?.includes(id):this.b.clears[id]);
      return '<button data-actor="'+id+'" aria-pressed="'+(id===active)+'" title="'+name(id)+'" aria-label="'+name(id)+'">'+
        '<img alt="" src="'+portrait(id)+'">'+(done?stamp('yes'):'')+'</button>';
    });
    return '<nav aria-label="挑选搭档" class="rv-roster">'+slots.join('')+'</nav>';
  }
  private stall(){
    if(this.mode==='prize'){
      const r=this.g.stars.receipt!;
      const ending=r.status==='saved'&&canRead(this.b,'dawn')&&!this.b.choices.dawn;
      return settlement(r)+(ending?track(rainPoint('dawn'),'终幕 · 回营地找晴铃'):'');
    }
    if(this.mode==='plan'){
      const p=this.g.stars.pair;
      return pairPlan(this.active,!!this.b.together?.includes(this.active),this.ctx.ui.input.touch,this.home,
        p?.id===this.active&&p.status==='failed');
    }
    if(this.mode==='rules')return '<h2>雨镜上的分数</h2><p>每面雨镜 100 分，连续收集另加 40 分，闪避穿镜再加 60 分。驱散一只雨影 120 分，被雷击扣 45 分。</p>'+
      '<p>送达加 200 分，剩余时间每秒加 5 分。送达得一星，2400 分二星，3000 分三星。</p>'+
      '<p>每人首次送达获 5 张雨笺，之后按星数给 1 至 3 张。通关另得 2 份晴丝。</p>'+button('run','知道了');
    const tabs=[['run','追雨试用'],['duet','接一拍'],['fish','纸鱼练习']].map(([key,label])=>
      '<button data-do="'+key+'" aria-pressed="'+(this.mode===key)+'">'+label+'</button>').join('');
    let content='';
    if(this.mode==='fish'){
      const id=this.fish,book=this.g.sleeve.book;
      content='<h2>'+name(id)+' · 纸鱼练习</h2><p>普攻命中后，再打中一次让搭档追击，或闪避请搭档护身。</p>'+
        '<small>追击 '+(book.saw(id,'strike')?'✓':'○')+'　护身 '+(book.saw(id,'cover')?'✓':'○')+'</small>'+
        (book.mask(id)===3?'<p class="rv-award">'+sleeves[id].home+'</p>':'')+
        '<footer>'+button('paper','放出纸鱼','sf-gold')+'</footer>';
    }else if(this.mode==='duet'){
      const p=lessonCard(this.active),done=this.b.together?.includes(this.active);
      content='<h2>'+p.title+'</h2><small>'+name(p.partner)+' × '+name(this.active)+'</small><p>'+p.summary+'</p>'+
        '<footer>'+button('lesson','看招式')+button('pair-intro','听开场','sf-gold')+(done?button('pair-replay','听尾声'):'')+'</footer>';
    }else content=trial(this.g.save,this.active);
    return '<nav class="rv-modes" aria-label="租碗摊">'+tabs+'</nav><small class="rv-rent">阿鼠的租碗摊　·　可借用未相遇的伙伴</small>'+this.roster()+content;
  }

  private render(mode:Mode){
    const {ui}=this.ctx,audio=ui.audio.enabled;
    this.mode=mode;this.actor=this.active;this.clip='Idle';this.spoken=undefined;this.voiceDelay=0;
    this.wait=0;ui.voices.stop();
    let html='',row:RainLine|undefined;
    if(mode==='story'){
      const {lines,choosing,last}=this.sequence;
      row=lines[this.line];this.actor=portraitActor(row[0])??this.active;this.clip=row[2]??'Idle';
      html=conversation(this.episode,this.b,row,this.actor,this.line,lines.length,choosing,last,this.auto,audio);
      if(!last&&!choosing)this.wait=Math.max(1.6,row[1].length*(audio ? .095 : .16));
    }else if(mode==='pair'){
      const line=this.pairLines[this.line];
      row=[line.who,line.text];this.actor=portraitActor(line.who)??this.active;
      html=pairStory(this.active,line,this.actor,this.line,this.pairLines.length,this.home,this.auto,audio);
      if(this.line+1<this.pairLines.length)this.wait=Math.max(1.6,line.text.length*(audio ? .095 : .16));
    }else{
      if(mode==='fish')this.actor=this.fish;
      if(mode==='prize'&&this.g.stars.receipt?.status==='saved'){
        this.clip='Greet';row=[name(this.active),callouts[this.active].win];
      }
      const content=mode==='visit'?this.visit():this.stall();
      html='<article class="rv-card"><button class="sf-circle" data-do="leave" aria-label="结束交谈">'+stamp('close')+'</button>'+content+'</article>';
    }
    const r=this.root;
    r.dataset.mode=mode;r.setAttribute('style',theme(this.active));
    r.innerHTML=html+'<p class="rv-status" role="status"></p>';
    r.focus({preventScroll:true});
    if(row)this.speak(row);
  }
  private async activate(el:HTMLElement){
    const d=el.dataset,{ui,signal}=this.ctx;
    if(d.track){this.ctx.leave();this.ctx.track(d.track);return;}
    if(d.actor&&isCharacter(d.actor)){
      if(this.mode!=='fish'&&isStar(d.actor))this.active=d.actor;
      this.fish=d.actor;
      this.render(this.mode);
      this.root.querySelector<HTMLElement>('[data-actor="'+d.actor+'"]')?.focus({preventScroll:true});
      this.clip='Greet';this.speak([name(d.actor),callouts[d.actor].swap]);return;
    }
    switch(d.do){
      case 'return':case 'leave':this.ctx.leave();break;
      case 'invite':this.ctx.leave();ui.openStar();break;
      case 'story':this.story(this.active);break;
      case 'dawn':this.story('dawn');break;
      case 'finish':case 'next':this.advance();break;
      case 'prior':
        if(this.line>0){
          this.line--;
          if(this.mode==='story'&&this.line<=this.sequence.turn)this.branch=undefined;
          this.render(this.mode);
        }
        break;
      case 'auto':
        this.auto=!this.auto;el.textContent=this.auto?'自动 · 开':'自动';this.root.focus({preventScroll:true});break;
      case 'jump':
        this.line=this.branch?this.sequence.lines.length-1:this.sequence.turn;this.render('story');break;
      case 'pick1':case 'pick2':
        if(this.sequence.choosing){this.branch=d.do==='pick1'?1:2;this.line++;this.render('story');}
        break;
      case 'audio':case 'repeat':{
        if(d.do==='audio'||!ui.audio.enabled){
          this.busy=true;
          try{
            await ui.audio.set(!ui.audio.enabled);ui.soundIcon();ui.onSound(ui.audio.enabled);
            if(!signal.aborted)this.render(this.mode);
          }catch{this.note('声音切换失败，请再试一次。');}
          finally{this.busy=false;}
        }else if(this.spoken)this.speak(this.spoken);
        break;
      }
      case 'run':case 'fish':case 'duet':case 'rules':this.render(d.do);break;
      case 'start':await this.start();break;
      case 'paper':await this.start('fish');break;
      case 'lesson':this.home=false;this.render('plan');break;
      case 'pair-return':this.render('duet');break;
      case 'pair-intro':this.pair(false);break;
      case 'pair-replay':if(this.b.together?.includes(this.active))this.pair(true);break;
      case 'pair-jump':
        if(this.home){this.line=this.pairLines.length-1;this.render('pair');}
        else this.render('plan');
        break;
      case 'pair-sign':await this.start('signature');break;
      case 'pair-bowl':await this.start('bowl');break;
      case 'pair-save':this.g.stars.rememberPair();this.render('plan');break;
      case 'claim':this.g.stars.claim();this.render('prize');break;
    }
  }
}
