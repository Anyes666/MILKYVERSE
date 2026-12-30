import {MorningControls} from './controls.ts';
import {SetStage} from './stage.ts';
export {morningShell} from './controls.ts';

export class Performance extends MorningControls<SetStage>{
  private animation=0;
  constructor(...args:ConstructorParameters<typeof MorningControls>){
    super(...args);void this.load();
  }
  protected createSet(onLoss:(lost:boolean)=>void){
    const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
    this.element('.am-frame').replaceChildren(canvas);
    return new SetStage(canvas,this.game,this.ui.voices,this.ui.view.quality==='low',this.motion.matches,onLoss,this.seat);
  }
  protected loaded(){this.animation=requestAnimationFrame(this.render);}
  private render=(ms:number)=>{
    if(this.closed||!this.running)return;
    if(this.paused||document.hidden||ms-this.last<(this.motion.matches?42:16)){
      this.animation=requestAnimationFrame(this.render);return;
    }
    const dt=Math.min(.12,(ms-this.last)/1000);this.last=ms;
    try{
      this.advance(dt);this.stage?.paint(dt);this.locate();
      this.animation=requestAnimationFrame(this.render);
    }catch(error){this.interrupted(error);}
  };
  dispose(){cancelAnimationFrame(this.animation);super.dispose();}
}
