import type {Quality} from './settings.ts';

export type QualityChoice=Quality|'auto';
const levels:Quality[]=['low','medium','high'];

export function autoSelected(value:string|null,touch:boolean,trial:boolean){
  return touch&&(value==='auto'||(!trial&&!levels.includes(value as Quality)));
}

// Observe elapsed time between render callbacks, never simulation ticks. No GL readback.
// Only make changes between action sequences. A slow scene can lower the
// ceiling, and repeated failed upgrades incur progressively longer waits.
export class AutoQuality {
  private elapsed=0;
  private frames=0;
  private late=0;
  private good=0;
  private slow=0;
  private hold=1250;
  private retry=0;
  private setbacks=0;
  private target=0;
  enabled:boolean;
  constructor(enabled:boolean){this.enabled=enabled;}
  reset(enabled=this.enabled){
    this.enabled=enabled;
    this.clearWindow();
    this.good=this.slow=this.setbacks=this.retry=0;
    this.hold=1250;
  }
  private clearWindow(){this.elapsed=this.frames=this.late=0;}
  sample(current:Quality,elapsed:number,rate:number,canChange:boolean):Quality|undefined {
    if(!this.enabled)return;
    if(this.target!==rate){
      this.reset();this.target=rate;
    }
    if(!canChange||!Number.isFinite(elapsed)||elapsed<=0||elapsed>600||rate<=0){
      this.clearWindow();
      this.hold=Math.max(this.hold,650);
      this.good=this.slow=0;
      return;
    }
    this.retry=Math.max(0,this.retry-elapsed);
    if(this.hold>0){this.hold-=elapsed;return;}
    this.frames++;this.elapsed+=elapsed;
    if(elapsed>1550/rate)this.late++;
    if(this.elapsed<1650)return;
    const ratio=1000*this.frames/this.elapsed/rate,jank=this.late/this.frames;
    this.clearWindow();
    this.good=ratio>.948&&jank<.05?this.good+1:0;
    this.slow=ratio<.813||jank>.21?this.slow+1:0;
    const index=levels.indexOf(current);
    const down=this.slow>=2&&index>0;
    const up=this.good>=4&&index<levels.length-1&&this.retry<=0;
    if(!down&&!up)return;
    if(down){
      this.retry=Math.min(180000,30000*2**this.setbacks);
      this.setbacks=Math.min(3,this.setbacks+1);
    }
    this.hold=1800;
    this.good=this.slow=0;
    return levels[index+(down?-1:1)];
  }
}
