import type {Interface} from '../ui.ts';
import type {Reply} from '../voyage/book.ts';
import type {Address,Neighbours} from './book.ts';
import {Workbench} from './controls.ts';
import {StreetStage,type FestivalStreet} from './venue.ts';

type Client={
  ready():void;failed():void;
  tick(dt:number,still:boolean):void;
  align(stage:StreetStage):void;
  pause(on:boolean):void;
};

export class WindowScene{
  private readonly root:HTMLElement;
  private readonly ui:Interface;
  private readonly owner:Client;
  private readonly story:FestivalStreet;
  private readonly media=matchMedia('(prefers-reduced-motion: reduce)');
  private stop=new AbortController();
  private stamp=0;
  private frame=0;
  private ticket=0;
  private timeout=0;
  private repair=0;
  private blocked=false;
  private closed=false;
  private showing=false;
  private ready=false;
  private hold=false;
  stage?:StreetStage;
  constructor(root:HTMLElement,ui:Interface,story:FestivalStreet,owner:Client){
    this.root=root;this.ui=ui;this.owner=owner;this.story=story;
    document.addEventListener('visibilitychange',()=>this.mode(),{signal:this.stop.signal});
  }
  get status(){return {ready:this.ready,stage:this.stage?.status,paused:!this.showing};}
  pause(on:boolean){this.hold=on;this.mode();}
  private mode(){
    if(this.closed)return;
    const show=!this.blocked&&!this.hold&&!document.hidden&&this.ready;
    if(show===this.showing)return;
    this.showing=show;this.stamp=performance.now();
    this.owner.pause(!show);
  }
  async open(){
    if(this.closed)return;
    const ticket=++this.ticket;
    const fail=()=>{
      if(this.ticket!==ticket||this.closed)return;
      this.ticket++;this.ready=false;this.showing=false;
      this.owner.pause(true);clearTimeout(this.timeout);clearTimeout(this.repair);
      this.stage?.dispose();this.stage=undefined;this.owner.failed();
    };
    this.timeout=window.setTimeout(fail,38000);
    try{
      const canvas=document.createElement('canvas');
      canvas.setAttribute('aria-hidden','true');
      this.root.replaceChildren(canvas);
      const stage=this.stage=new StreetStage(canvas,this.story,this.ui.voices,this.ui.view.quality==='low',this.media.matches,lost=>{
        if(this.ticket!==ticket||this.closed)return;
        this.blocked=lost;clearTimeout(this.repair);
        if(lost)this.repair=window.setTimeout(fail,9500);
        this.root.classList.toggle('dm-lost',lost);
        this.mode();
      });
      await stage.prepare();
      if(this.ticket!==ticket||this.closed)return;
      this.ready=true;clearTimeout(this.timeout);
      this.mode();this.owner.ready();
      this.owner.align(stage);
      const paint=(now:number)=>{
        if(this.closed||this.ticket!==ticket)return;
        if(this.showing&&now-this.stamp>=(this.media.matches?38:15.4)){
          const dt=Math.min(.105,(now-this.stamp)*.001);
          this.stamp=now;
          try{
            this.owner.tick(dt,this.media.matches);
            if(this.closed)return;
            stage.draw(dt);
            this.owner.align(stage);
          }catch{fail();return;}
        }
        this.frame=requestAnimationFrame(paint);
      };
      this.frame=requestAnimationFrame(paint);
    }catch{fail();}
  }
  dispose(){
    if(this.closed)return;
    this.closed=true;this.ticket++;this.stop.abort();
    clearTimeout(this.timeout);clearTimeout(this.repair);cancelAnimationFrame(this.frame);
    this.stage?.dispose();this.stage=undefined;
  }
}

// During the nine decisions the answer buttons remain the same ordinary
// theatre buttons, even if the model, GPU or optional scene is unavailable.
export class Corner{
  readonly board:Workbench;
  private readonly host:HTMLElement;
  private readonly frame:WindowScene;
  private active=false;
  private done=false;
  private readonly audio:Interface;
  constructor(host:HTMLElement,ui:Interface,row:Address,neighbours:Neighbours){
    this.host=host;this.audio=ui;
    const root=document.createElement('div');root.className='dm-view';
    host.querySelector('.vd-options')!.before(root);
    this.board=new Workbench(host,row,ui,q=>this.frame.stage?.speak(q));
    const game=this.board;
    this.frame=new WindowScene(root,ui,{row,hand:game.hand,neighbours},{
      ready:()=>{
        this.active=true;host.classList.add('dm-corner');
        if(!document.activeElement||!document.activeElement.getClientRects().length)
          host.parentElement?.focus({preventScroll:true});
      },
      failed:()=>{this.active=false;host.classList.remove('dm-corner');root.remove();},
      tick:(dt,still)=>game.step(dt,still),
      align:stage=>game.locate(stage),pause:on=>{
        game.pause(on);
        if(on&&this.active)ui.voices.stop();
      }
    });
    void this.frame.open();
  }
  get status(){return {active:this.active,...this.frame.status,...this.board.status};}
  get selected():Reply{
    const h=this.board.hand;
    return this.active&&!h.holding&&h.aimed===h.value.side?h.value.side:0;
  }
  key(e:KeyboardEvent){
    if(!this.active||this.done)return false;
    return this.board.key(e);
  }
  pause(on:boolean){this.frame.pause(on);}
  sound(on:boolean){if(this.active)this.board.audio(on);}
  dispose(){
    if(this.done)return;
    this.done=true;this.frame.dispose();this.board.dispose();
    this.host.querySelector('.dm-view')?.remove();
    this.host.classList.remove('dm-corner');this.audio.voices.stop();
  }
}
