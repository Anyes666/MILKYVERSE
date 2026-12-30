import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {FieldAction,FieldContext,FieldLens} from '../field/live.ts';
import {onAir} from '../voyage/tickets.ts';
import type {Chapter} from './book.ts';
import {MorningSet} from './blocking.ts';
import {MorningControls,morningShell} from './controls.ts';

// Sample the floor along both sides of the set. The two porches face south
// and the passengers look west through the coach window.
function anchor({site,ui}:FieldContext,chapter:Chapter){
  const x=site.x,z=site.z-(chapter==='train'?.36:0);
  const depth=chapter==='key'?3.5:chapter==='well'?1.6:1;
  let y=site.y;
  for(const dx of [-2.7,0,2.7])for(const dz of [-1,0,depth]){
    y=Math.max(y,chapter==='train'?ui.sim.world.ground(x-dz,z+dx):ui.sim.world.ground(x+dx,z+dz));
  }
  return new Vector3(x,y+(chapter==='well'?.14:.08),-z);
}

class OutdoorMorning extends MorningControls<MorningSet> implements FieldAction{
  private ctx:FieldContext;
  constructor(ctx:FieldContext,id:Chapter){
    const {ui,host}=ctx,book=ui.voyage.mornings,pages=ui.sim.save.voyage.pages;
    book.refresh();
    host.innerHTML=morningShell(id,ui.audio.enabled,true);
    super(host,id,pages[1]?.result[0]?.favor==='hand'?2:1,ui,book,()=>ctx.leave(),
      ()=>this.sound(true),pages[24]?.reply??0);
    this.ctx=ctx;
    const {signal}=this.stop;
    this.page.addEventListener('click',e=>{
      const k=e.target instanceof Element?e.target.closest<HTMLElement>('[data-vdo]')?.dataset.vdo:undefined;
      if(k==='back')this.back();
      if(k==='audio')void this.sound(!ui.audio.enabled);
    },{signal});
    window.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
      if(!['KeyF','KeyJ','Space','Enter','ArrowRight'].includes(e.code))return;
      e.stopImmediatePropagation();
      if(!this.game.holding)this.key(e);
    },{capture:true,signal});
    ctx.signal.addEventListener('abort',()=>this.dispose(),{signal,once:true});
    if(ctx.signal.aborted)this.dispose();
    else void this.load();
  }
  private async sound(on:boolean){
    const {ui}=this;
    if(!on)ui.voices.stop();
    try{
      await ui.audio.set(on);
      ui.soundIcon();ui.onSound(ui.audio.enabled);
      if(this.closed)return;
      this.element('[data-vdo="audio"]').outerHTML=onAir(ui.audio.enabled);
      this.speak();
    }catch{if(!this.closed)ui.note('声音暂时没能打开，请再轻点一次');}
  }
  protected createSet(){
    const {ui,game}=this;
    return new MorningSet(ui.view.scene,game,ui.voices,ui.view.quality==='low',this.motion.matches,
      this.seat,anchor(this.ctx,game.chapter));
  }
  frame(dt:number):FieldLens|undefined{
    if(!this.running||!this.stage||this.closed)return;
    try{
      if(dt>0&&!document.hidden)this.advance(dt);
      const lens=this.stage.point(dt,Math.max(2,this.page.clientWidth),Math.max(2,this.page.clientHeight));
      this.stage.move(dt);this.locate();
      return lens;
    }catch(error){this.interrupted(error);}
  }
  back(){
    if(this.closed)return;
    if(this.game.holding)this.cancel();
    else this.ctx.leave();
  }
  dispose(){
    if(this.closed)return;
    super.dispose();this.page.remove();
  }
}

export function startMorning(ctx:FieldContext,id:Chapter):FieldAction{
  return new OutdoorMorning(ctx,id);
}
