import {Engine} from '@babylonjs/core/Engines/engine';
import type {ValleyAudio} from '../audio.ts';
import type {StarVoices} from '../starDubbing.ts';
import {limit,type Sound,type Stage,type Activity,type Canvas,type Art,type Leg} from './base.ts';
import {JourneyVoice} from './journeyVoice.ts';
import {Controls} from './control.ts';
import {promptFor,touchHint} from './controlsText.ts';
import {games} from './modes.ts';
import {skyStage} from './skylight.ts';
import {themeFor} from './themes.ts';
import {Riders} from './riders.ts';
import {Foley} from './roadHud.ts';
export {Foley,course} from './roadHud.ts';

// Historical offline harness. The valley runtime uses field/course.ts.
export type Stop='finished'|'failed'|'error';
export class JourneyRun{
  readonly activity:Activity;
  private root:HTMLElement;
  private audio:ValleyAudio;
  private voices:StarVoices;
  private ctl:Controls;
  private banter:JourneyVoice;
  private fx=new Foley();
  private sky?:ReturnType<typeof skyStage>;
  private engine?:Engine;
  private riders?:Riders;
  private art?:Art;
  private frame=0;
  private stamp=0;
  private lastPaint=0;
  private debt=0;
  private dead=false;
  private low:boolean;
  private hz:number;
  private wet:HTMLCanvasElement;
  private sheet:HTMLCanvasElement;
  private ctx:CanvasRenderingContext2D;
  private card!:Canvas;
  private pixel=1;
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
  private playing=false;
  private events=new AbortController();
  ready=false;
  paused=false;
  onStop=(result:Stop)=>{};
  onDoor=(from:number)=>{};
  onPause=()=>{};
  constructor(root:HTMLElement,leg:Leg,audio:ValleyAudio,voices:StarVoices,low:boolean,hz=60,activity=games[leg.route].create(leg)){
    this.root=root;this.audio=audio;this.voices=voices;this.low=low;this.hz=hz;
    const pick=(selector:string)=>root.querySelector<HTMLElement>(selector)!;
    this.wet=pick('.vd-world') as HTMLCanvasElement;
    this.sheet=pick('.vd-overlay') as HTMLCanvasElement;
    this.ctx=this.sheet.getContext('2d',{alpha:true})!;
    this.target=pick('.vd-target');this.tip=pick('.vd-tip');this.notice=pick('.vd-notice');
    this.score=pick('.vd-points b');this.health=pick('.vd-points i');this.power=pick('.vd-points em');this.fill=pick('.vd-live i b');
    this.lineup=[...root.querySelectorAll<HTMLElement>('.vd-squad button')];
    this.activity=activity;
    this.ctl=new Controls(root);
    this.banter=new JourneyVoice(voices,root);
    this.ctl.pause=()=>this.pause();
    const signal=this.events.signal;
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.pause();},{signal});
    window.addEventListener('blur',()=>this.pause(),{signal});
    window.addEventListener('resize',()=>this.resize(),{signal});
    this.wet.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!this.dead)this.fail('绘图上下文中断');},{signal});
  }
  private resize(){
    const w=this.root.clientWidth,h=this.root.clientHeight;
    if(!w||!h)return;
    const px=this.pixel=Math.min(devicePixelRatio||1,2,Math.max(1,1860/w));
    this.sheet.width=Math.round(w*px);this.sheet.height=Math.round(h*px);
    const r=Math.min(px,(this.low?960:1660)/w,(this.low?585:1040)/h);
    this.engine?.setSize(Math.round(w*r),Math.round(h*r));
    const top=this.root.querySelector<HTMLElement>('.vd-bar')!.offsetHeight;
    const bottom=this.activity.guide.stick===false?limit(h*.04,18,26):limit(h*.192,72,141);
    this.card={ctx:this.ctx,w,h,top,bottom,touch:this.root.dataset.touch==='true'};
    if(this.ready&&this.paused)this.render(0);
  }
  async start(){
    // A delayed file should never trap the player behind a full-screen loader.
    const back=this.root.querySelector<HTMLButtonElement>('.vd-load-back');
    const rescue=window.setTimeout(()=>{if(back&&!this.dead&&!this.ready)back.hidden=false;},4500);
    const timeout=window.setTimeout(()=>{
      if(!this.dead&&!this.ready)this.fail('本段的场景资源暂时无法加载');
    },60000);
    const cancel=()=>{clearTimeout(rescue);clearTimeout(timeout);};
    this.events.signal.addEventListener('abort',cancel,{once:true});
    try{
      const a=this.activity,leg=a.leg,mode=games[leg.route];
      if(mode.dimension===3){
        this.engine=new Engine(this.wet,!this.low,{stencil:false,alpha:false,loseContextOnDispose:true,powerPreference:this.low?'low-power':'high-performance'},false);
        this.engine.onEffectErrorObservable.addOnce(({errors})=>{
          // A failed shader can otherwise leave whenReadyAsync pending forever.
          // Defer teardown until after this render pass has unwound.
          queueMicrotask(()=>{if(!this.dead)this.fail(errors);});
        });
        this.sky=skyStage(this.engine,leg,this.low);
      }else this.wet.hidden=true;
      this.resize();
      const stage=this.sky?.stage??{theme:themeFor(leg.chapter),low:this.low} as Stage;
      if(this.sky){
        this.riders=new Riders(stage);
        // Begin loading the party before the first frame's meshes are built.
        // Promise.all also owns the in-flight loads if the painter throws.
        const paint=async()=>{this.art=mode.paint(a,stage);};
        await Promise.all([this.riders.load(a),paint()]);
        if(this.dead)return;
        this.sky.finish();
        this.render(0);
        await Promise.race([stage.scene.whenReadyAsync(),new Promise<void>(resolve=>stage.scene.onDisposeObservable.addOnce(()=>resolve()))]);
      }else this.art=mode.paint(a,stage);
      if(this.dead)return;
      this.ready=true;this.render(0);
      this.root.querySelector('.vd-load')?.remove();
      this.playing=true;
      if(document.hidden||this.paused){this.paused=false;this.pause();}else this.resume();
    }catch(error){if(!this.dead)this.fail(error);}
    finally{cancel();this.events.signal.removeEventListener('abort',cancel);}
  }
  private fail(error:unknown){
    console.warn('夜渡场景',error);
    this.playing=false;this.ctl.enabled=false;
    cancelAnimationFrame(this.frame);
    this.onStop('error');
  }
  pause(){
    if(this.dead||this.paused)return;
    if(!this.ready){this.paused=true;return;}
    if(!this.playing)return;
    this.paused=true;this.ctl.enabled=false;this.ctl.reset();
    cancelAnimationFrame(this.frame);this.banter.pause();this.voices.stop();this.onPause();
  }
  resume(){
    if(!this.playing||this.dead||!this.ready||document.hidden)return;
    cancelAnimationFrame(this.frame);
    this.stamp=this.lastPaint=performance.now();
    this.paused=false;this.ctl.enabled=true;this.debt=0;this.banter.resume();
    this.frame=requestAnimationFrame(this.next);
  }
  private next=(t:number)=>{
    if(this.dead||!this.playing||this.paused)return;
    try{
      const a=this.activity;
      // Take time from RAF only. A hidden tab or a suspended device cannot
      // clear a run on its own, nor can a slow frame move several seconds.
      this.debt+=limit(t-this.stamp,0,200)*.06;this.stamp=Math.max(t,this.stamp);
      while(this.debt>=1&&a.status==='playing'){
        const read=this.ctl.read();
        if(this.paused)return;
        if(a.guide.team===false)read.slot=undefined;
        a.step(read);this.debt--;
      }
      if(t-this.lastPaint>=1000/this.hz-1.4||a.status!=='playing'){
        this.render(limit((t-this.lastPaint)/1000,0,.2));this.lastPaint=t;
      }
      if(a.status==='clear'&&this.banter.atDoor){
        // The destination is already reached. Preserve the last reply when a
        // player resumes after a pause or storage delayed a previous line.
        this.debt=0;
        if(!this.root.querySelector('[data-skip-door]')){
          this.onDoor(this.banter.doorFrom);
          const skip=document.createElement('button');
          skip.type='button';skip.className='vd-btn vd-dark vd-skip-door';skip.dataset.skipDoor='';
          skip.textContent='略过应答';
          skip.onclick=()=>{
            if(this.dead||this.paused||!this.playing)return;
            this.voices.stop();this.ctl.enabled=false;this.playing=false;
            this.onStop('finished');
          };
          this.root.append(skip);
        }
        this.frame=requestAnimationFrame(this.next);
      }else if(a.status!=='playing'){
        this.ctl.enabled=false;this.playing=false;
        this.onStop(a.status==='clear'?'finished':'failed');
      }else this.frame=requestAnimationFrame(this.next);
    }catch(e){this.fail(e);}
  };
  private render(dt:number){
    const {ctx,card,audio,activity:a}=this;
    if(!card||!this.art)return;
    ctx.setTransform(this.pixel,0,0,this.pixel,0,0);
    ctx.clearRect(0,0,card.w+1,card.h+1);
    ctx.save();
    this.art.draw(dt,card);
    ctx.restore();
    if(this.sky&&this.riders){
      this.sky.time(a.ticks/60);
      this.riders.draw(a,dt,(id,c)=>this.voices.mouth(id,c));
      this.sky.stage.scene.render();
    }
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
  get snapshot(){
    const a=this.activity;
    return {station:a.leg.station,index:a.leg.index,route:a.leg.route,ready:this.ready,paused:this.paused,status:a.status,
      slot:a.slot,ticks:a.ticks,pose:a.pose(),echo:a.echo?.(),meter:a.meter(),details:a.probe?.()};
  }
  dispose(){
    if(this.dead)return;
    this.dead=true;this.events.abort();this.ctl.dispose();
    cancelAnimationFrame(this.frame);
    this.voices.stop();this.art?.dispose?.();
    this.sky?.stage.scene.dispose();this.engine?.dispose();
  }
}
