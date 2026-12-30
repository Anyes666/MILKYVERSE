import type {FieldAction,FieldContext,FieldLens} from './live.ts';
import type {FieldMachine} from './machine.ts';
import {passage} from './passage.ts';
import {games} from '../voyage/modes.ts';
import {limit,type Activity,type Leg,type Canvas} from '../voyage/base.ts';
import type {Dispatch} from '../voyage/rail/rules.ts';
import type {Loom} from '../voyage/loom/rules.ts';
import {railMachine} from '../voyage/rail/field.ts';
import {loomMachine} from '../voyage/loom/field.ts';
import {Controls} from '../voyage/control.ts';
import {course,coursePause,Foley,type CourseStop} from '../voyage/roadHud.ts';
import {JourneyVoice} from '../voyage/journeyVoice.ts';
import {promptFor,touchHint} from '../voyage/controlsText.ts';

type Hooks={done:(a:Activity)=>void;door:(a:Activity,from:number)=>void;quit:()=>void};

/** One outdoor activity, including the back/continue controls. The only
 * clock is the valley frame loop. The transparent canvas holds guides and
 * text hit areas, all scenery, actors and devices use the main GL surface. */
class Crossing implements FieldAction {
  private outer=document.createElement('div');
  private root:HTMLElement;
  private sheet:HTMLCanvasElement;
  private ctx:CanvasRenderingContext2D;
  private card!:Canvas;
  private pixel=1;
  private ctl:Controls;
  private banter:JourneyVoice;
  private fx=new Foley();
  private target:HTMLElement;
  private tip:HTMLElement;
  private notice:HTMLElement;
  private score:HTMLElement;
  private health:HTMLElement;
  private power:HTMLElement;
  private fill:HTMLElement;
  private lineup:HTMLElement[];
  private stageSlot=-1;
  private stageClip='';
  private activity:Activity;
  private machine?:FieldMachine;
  private route?:ReturnType<typeof passage>;
  private debt=0;
  private dead=false;
  private ready=false;
  private paused=false;
  private stopped?:CourseStop;
  private door=false;
  private callout:HTMLElement;
  private lastLens?:FieldLens;
  private generation=0;
  private timeout=0;
  private subscriptions=new AbortController();

  constructor(private field:FieldContext,private leg:Leg,private hooks:Hooks){
    const {ui,host}=field;
    const a=this.activity=games[leg.route].create(leg);
    this.outer.className='vd on-path';
    this.outer.innerHTML=course(leg,ui.input.touch,a.guide,true)+
      '<div class="trail-callout" hidden role="dialog" aria-label="途中休息"></div>';
    host.append(this.outer);
    const pick=(q:string)=>this.outer.querySelector<HTMLElement>(q)!;
    this.root=pick('.vd-course');this.root.tabIndex=-1;
    this.sheet=pick('.vd-overlay') as HTMLCanvasElement;
    this.ctx=this.sheet.getContext('2d',{alpha:true})!;
    this.target=pick('.vd-target');this.tip=pick('.vd-tip');this.notice=pick('.vd-notice');
    this.score=pick('.vd-points b');this.health=pick('.vd-points i');this.power=pick('.vd-points em');this.fill=pick('.vd-live i b');
    this.lineup=[...this.root.querySelectorAll<HTMLElement>('.vd-squad button')];
    this.callout=pick('.trail-callout');
    this.ctl=new Controls(this.root);
    this.banter=new JourneyVoice(ui.voices,this.root);
    this.ctl.pause=()=>this.suspend('help');
    const {signal}=this.subscriptions;
    this.outer.addEventListener('click',evt=>{
      const key=(evt.target as Element)?.closest<HTMLElement>('button')?.dataset.vdo;
      if(!key||this.dead)return;
      ui.input.gesture();
      switch(key){
        case 'pause':this.suspend('help');break;
        case 'resume':this.resume();break;
        case 'again':this.begin(true);break;
        case 'return':this.hooks.quit();break;
        case 'heard':this.finish();break;
      }
    },{signal});
    this.outer.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.suspend('help');},{signal});
    window.addEventListener('blur',()=>this.suspend('help'),{signal});
    window.addEventListener('resize',()=>this.resize(),{signal});
    field.signal.addEventListener('abort',this.abort,{once:true});
    this.begin();
  }
  private get voices(){return this.field.ui.voices;}
  private abort=()=>this.dispose();
  private begin(retry=false){
    if(this.dead)return;
    const {leg,field}=this;
    clearTimeout(this.timeout);
    const gen=++this.generation;
    this.machine?.dispose();this.machine=undefined;this.route=undefined;
    if(retry){
      this.activity=games[leg.route].create(leg);
      this.banter=new JourneyVoice(this.voices,this.root);
      this.root.querySelector('.vd-banter')!.textContent='';this.notice.textContent='';
      this.stageSlot=-1;this.stageClip='';
    }
    const a=this.activity;
    this.debt=0;this.paused=false;this.ready=false;this.door=false;
    this.stopped=undefined;this.lastLens=undefined;
    this.ctl.enabled=false;this.ctl.reset();
    this.callout.hidden=true;this.root.inert=false;this.root.focus({preventScroll:true});
    this.root.dataset.waiting='1';
    this.target.textContent=leg.clue;
    this.tip.textContent=promptFor(a.guide,field.ui.input.touch);
    this.resize();this.ctx.clearRect(0,0,this.sheet.width,this.sheet.height);
    const start=()=>{
      if(this.dead||gen!==this.generation)return;
      clearTimeout(this.timeout);
      this.ready=true;delete this.root.dataset.waiting;
      if(document.hidden)this.suspend('help');
      else if(!this.paused)this.ctl.enabled=true;
    };
    try{
      if(leg.route==='rail')this.machine=railMachine(field,a as Dispatch);
      else if(leg.route==='loom')this.machine=loomMachine(field,a as Loom);
      else{
        this.route=passage(field,a);
        this.machine=this.route.machine;
        this.timeout=window.setTimeout(()=>this.error(new Error('旅伴未能及时到场'),gen),45000);
        void this.route.ready.then(start).catch(e=>this.error(e,gen));return;
      }
      start();
    }catch(e){this.error(e,gen);}
  }
  private error(error:unknown,gen:number){
    if(this.dead||gen!==this.generation)return;
    console.warn('现场道具暂时无法显示',error);
    ++this.generation;this.ready=false;this.machine?.dispose();this.machine=undefined;
    this.suspend('error');
  }
  private resize(){
    const w=this.root.clientWidth,h=this.root.clientHeight;
    if(!w||!h)return;
    const px=this.pixel=Math.min(devicePixelRatio||1,2,Math.max(1,1920/w));
    this.sheet.width=Math.round(w*px);this.sheet.height=Math.round(h*px);
    const top=this.root.querySelector<HTMLElement>('.vd-bar')!.offsetHeight;
    const bottom=this.activity.guide.stick===false?limit(h*.04,18,26):limit(h*.192,72,141);
    this.card={ctx:this.ctx,w,h,top,bottom,touch:this.field.ui.input.touch};
  }
  private suspend(reason:CourseStop){
    if(this.dead||this.paused&&reason==='help')return;
    this.stopped=reason;this.paused=true;this.ctl.enabled=false;this.ctl.reset();
    this.banter.pause();this.voices.stop();
    this.callout.innerHTML=coursePause(this.leg,this.activity.guide,this.field.ui.input.touch,reason);
    this.root.inert=true;this.callout.hidden=false;this.callout.querySelector<HTMLElement>('.vd-gold')?.focus({preventScroll:true});
  }
  private resume(){
    if(this.dead||document.hidden||this.stopped!=='help')return;
    this.callout.hidden=true;this.root.inert=false;this.root.focus({preventScroll:true});
    this.paused=false;this.stopped=undefined;this.debt=0;this.ctl.enabled=this.ready;
    this.banter.resume();
  }
  back(){
    if(this.paused){if(this.stopped==='help')this.resume();else this.hooks.quit();}
    else this.suspend('help');
  }
  private finish(){
    if(this.dead||this.paused||this.activity.status!=='clear')return;
    this.ctl.enabled=false;this.hooks.done(this.activity);
  }
  frame(dt:number):FieldLens|undefined{
    if(!this.ready||this.dead||!this.machine||!this.card)return;
    const a=this.activity;
    if(this.paused)dt=0;
    this.debt+=limit(dt,0,.2)*60;
    while(this.debt>=1&&!this.paused&&a.status==='playing'){
      const read=this.machine.read(this.ctl.read());
      if(this.paused)return this.lastLens;
      if(a.guide.team===false)read.slot=undefined;
      a.step(read);this.debt--;
    }
    const {ctx,card}=this;
    ctx.setTransform(this.pixel,0,0,this.pixel,0,0);ctx.clearRect(0,0,card.w+1,card.h+1);
    ctx.save();
    try{this.lastLens=this.machine.draw(dt,card);}
    finally{ctx.restore();}
    if(this.paused)return this.lastLens;
    this.render();
    if(a.status==='clear'&&this.banter.atDoor){
      this.debt=0;
      if(!this.door){
        this.door=true;this.hooks.door(a,this.banter.doorFrom);
        const skip=document.createElement('button');
        skip.type='button';skip.className='vd-btn vd-dark vd-skip-door';skip.dataset.vdo='heard';
        skip.textContent='略过应答';this.root.append(skip);
      }
    }else if(a.status==='clear'){this.finish();return;}
    else if(a.status==='failed')this.suspend('failed');
    return this.lastLens;
  }
  private render(){
    const {activity:a}=this,{audio}=this.field.ui;

    const m=a.meter();
    const set=(e:HTMLElement,text:string)=>{if(e.textContent!==text)e.textContent=text;};
    const objective=a.leg.route==='trail'?m.aim.replace(/\s+(\d+\/\d+)$/,' · 足迹 $1'):m.aim;
    set(this.target,objective);set(this.tip,this.root.dataset.touch==='true'?touchHint(m.hint):m.hint);set(this.notice,a.leg.route==='toll'&&a.leg.station===48?'':m.flash??'');set(this.score,String(m.score));
    const percent=(el:HTMLElement,value:number)=>{
      const pct=String(Math.round(limit(value)*100));
      if(el.getAttribute('aria-valuenow')!==pct)el.setAttribute('aria-valuenow',pct);
    };
    percent(this.fill.parentElement!,m.progress);
    this.fill.style.transform='scaleX('+limit(m.progress)+')';
    for(const [e,n] of [[this.health,m.health],[this.power,m.power]] as const){
      e.hidden=n===undefined;
      if(n!==undefined){
        percent(e,n);
        e.style.setProperty('--amount',limit(n)*100+'%');
      }
    }
    if(this.ready&&!this.paused)this.banter.step(a,m);
    const id=a.leg.party[a.slot]?.id;
    if(a.slot!==this.stageSlot){
      if(this.stageSlot>=0&&id&&!(a.leg.route==='toll'&&a.leg.station===48))this.voices.call(id,'swap');
      this.root.dataset.slot=String(a.slot);this.stageSlot=a.slot;
      this.lineup.forEach((b,i)=>b.setAttribute('aria-pressed',String(a.slot===i)));
    }
    const clip=a.pose()?.clip??'';
    const speakingAtHome=a.leg.route==='toll'&&a.leg.station===48;
    if(!speakingAtHome&&this.ready&&id&&this.stageClip!==clip&&(clip==='Burst'||clip==='Slam'))this.voices.call(id,clip==='Burst'?'burst':'cast');
    this.stageClip=clip;
    for(const s of new Set(a.sounds)){
      this.fx.play(audio,s);
      if(!speakingAtHome&&id&&(s==='cast'||s==='burst'))this.voices.call(id,s);
    }
    a.sounds.length=0;
  }

  get status(){
    const a=this.activity;
    return {station:a.leg.station,index:a.leg.index,route:a.leg.route,ready:this.ready,paused:this.paused,status:a.status,
      slot:a.slot,ticks:a.ticks,pose:a.pose(),echo:a.echo?.(),meter:a.meter(),details:a.probe?.(),location:this.route?.location};
  }
  dispose(){
    if(this.dead)return;
    this.dead=true;this.ready=false;
    this.field.signal.removeEventListener('abort',this.abort);
    this.subscriptions.abort();clearTimeout(this.timeout);this.ctl.dispose();
    this.voices.stop();this.machine?.dispose();this.outer.remove();
  }
}
export function startCourse(ctx:FieldContext,leg:Leg,hooks:Hooks):FieldAction{
  return new Crossing(ctx,leg,hooks);
}

