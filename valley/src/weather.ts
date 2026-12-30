export const weatherNames={clear:'晴空',rain:'绵雨',bow:'雨后虹',snow:'初雪'} as const;
export type Weather=keyof typeof weatherNames;
export const conditions=Object.keys(weatherNames) as Weather[];
export function climate(input?:string|null):Weather{
  return conditions.find(mode=>mode===input)??'clear';
}

export class WeatherClock {
  chosen:Weather='clear';
  preview:Weather|'journey'='journey';
  rain=0;
  bow=0;
  snow=0;
  private last:Weather|'journey'='journey';
  private started=false;
  get current(){return this.preview==='journey'?this.chosen:this.preview}
  advance(){
    const cycle=(['journey','rain','bow','snow','clear'] as const).filter(m=>m!==this.chosen);
    this.preview=cycle[(cycle.indexOf(this.preview)+1)%cycle.length];
  }
  update(dt:number){
    // A photo taken just after changing weather should have the selected
    // light in the very next rendered frame. Field changes ease in.
    const instant=!this.started||this.preview!=='journey'||this.preview!==this.last;
    const a=instant?1:1-Math.exp(-2.08*Math.max(0,dt));
    const ease=(x:number,k:Weather)=>{
      const aim=Number(this.current===k),y=x+(aim-x)*a;
      return Math.abs(y-aim)<.001?aim:y;
    };
    this.rain=ease(this.rain,'rain');this.bow=ease(this.bow,'bow');this.snow=ease(this.snow,'snow');
    this.started=true;this.last=this.preview;
  }
}
