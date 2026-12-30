/** Resting, photo filters and the lamp voyage are independent. Previewing a
 * sunset must not satisfy the real evening requirement on the bridge card. */
export type SkyLook='journey'|'sun'|'dusk'|'stars';
export const skyLooks:Record<SkyLook,string>={
  journey:'随旅程',sun:'晴昼',dusk:'晚霞',stars:'星夜'
};
export function nextLook(look:SkyLook):SkyLook{
  return look==='journey'?'sun':look==='sun'?'dusk':look==='dusk'?'stars':'journey';
}
export class StarClock {
  eveningStars=false;
  preview:SkyLook='journey';
  dusk=0;
  stars=0;
  evening=false;
  private last:SkyLook='journey';
  update(rest:boolean,voyage:boolean,dt?:number){
    this.evening=rest||voyage;
    const natural=this.preview==='journey';
    const late=natural?this.evening:this.preview!=='sun';
    const night=natural?voyage||(rest&&this.eveningStars):this.preview==='stars';
    // The shutter is available as soon as a photo preset is selected.
    // Day/night transitions during play should still take a couple of seconds.
    const instant=dt===undefined||!natural||this.last!==this.preview;
    const k=instant?1:1-Math.exp(-Math.max(0,dt!)*1.75);
    this.dusk+=(Number(late)-this.dusk)*k;
    this.stars+=(Number(night)-this.stars)*k;
    if(Math.abs(Number(late)-this.dusk)<.001)this.dusk=Number(late);
    if(Math.abs(Number(night)-this.stars)<.001)this.stars=Number(night);
    this.last=this.preview;
  }
}

