import type {Adventure,Controls} from './simulation.ts';
import {distance,type Place} from './world.ts';
import {score,voices} from './supper.ts';

// Each line has a two-beat pickup. Unequal gaps in the last two lines
// belong to both the call and the response, including in silent mode.
const lines=[
  {beat:.8,notes:score,at:[0,1,2,3]},
  {beat:.72,notes:[1,0,1,2,1],at:[0,1,2,4,5]},
  {beat:.6,notes:[2,1,2,0,1,0],at:[0,1,2,3.5,4.5,6]},
] as const;
const count=lines.reduce((sum,line)=>sum+line.notes.length,0);
const keys=['use','bowl','attack'] as const;
type Phase='idle'|'ready'|'listen'|'play'|'result';
export class Duet {
  private g:Adventure;
  private clock=0;
  private pickup=0;
  private tapped:number[]=[];
  private earned=0;
  private phrase(phase:'listen'|'play'){
    this.phase=phase;this.index=0;this.clock=-2*this.line.beat;this.pickup=0;
    this.marks=[];this.tip='';this.flash=-1;
    this.g.hero.clip=phase==='play'?'Groove':'Idle';
  }
  phase:Phase='idle';
  practice=false;
  round=0;index=0;hits=0;extra=0;points=0;
  marks:string[]=[];
  flash=-1;struckAt=-100;tip='';verdict='';
  constructor(g:Adventure){this.g=g;}
  get active(){return this.phase!=='idle';}
  get line(){return lines[this.round];}
  get until(){return this.index<this.line.notes.length?this.line.at[this.index]*this.line.beat-this.clock:0;}
  get status(){
    const {phase,round,index,until,points,hits,extra,practice}=this;
    return {phase,round,index,notes:this.line.notes,until,points,hits,extra,practice};
  }
  get pickupLeft(){return Math.max(0,Math.ceil(-this.clock/this.line.beat-1e-6));}
  get window(){return this.practice?.29:.23;}
  get leader(){return this.g.character==='aban'?'奶蛙':'阿斑';}
  start(p:Place){
    const g=this.g,h=g.hero;
    if(this.active||p.kind!=='score'||g.save.supper.song!==score.length)return;
    if(g.inBattle||g.busy||h.mode!=='ground'||g.festival.race||distance(h,p)>2.8){
      g.sound('note',p,'先脱离战斗，在谱架旁站稳');return;
    }
    h.speed=0;h.clip='Idle';g.dancing=false;
    g.festival.melodyStart=-1;g.festival.flash=-1;
    this.phase='ready';this.practice=false;this.round=this.index=0;
    this.points=this.hits=this.extra=0;this.tip=this.verdict='';
  }
  cancel(){
    if(!this.active)return;
    this.g.hero.clip='Idle';this.g.festival.flash=-1;
    this.tapped=[];this.phase='idle';
  }
  tap(voice:number){if(this.active)this.tapped.push(voice);}
  private sound(n:number){
    const g=this.g;
    this.flash=g.festival.flash=n;this.struckAt=g.now;
    g.festival.flashEnd=g.now+.38;
    g.sound('duetTone',g.world.places.get('voice'+n),voices[n],n);
  }
  private answer(taps:number[]){
    const error=this.until;
    if(taps.length){
      if(this.index===this.line.notes.length||Math.abs(error)>this.window){
        this.extra+=taps.length;this.tip='多敲了，等金圈合拢';return;
      }
      const n=taps[0],ok=taps.length===1&&n===this.line.notes[this.index];
      this.extra+=taps.length-1;
      this.sound(n);
      if(ok){
        const exact=Math.abs(error)<=.125;
        this.hits++;this.earned+=exact?10:7;
        this.tip=exact?'正好！':error>0?'早了一点':'晚了一点';
        this.marks.push(exact?'perfect':'good');
      }else{
        this.tip=taps.length>1?'一次只敲一只碗':'这拍是'+voices[this.line.notes[this.index]]+'纹碗';
        this.marks.push('miss');
      }
      this.index++;
    }else if(error < -this.window){
      this.tip='漏了一拍';this.marks.push('miss');this.index++;
    }
  }
  private finish(){
    const g=this.g;
    this.points=Math.max(0,Math.round((this.earned-this.extra*4)*10/count));
    this.phase='result';this.clock=0;this.flash=-1;
    g.hero.clip=this.points>=80?'Groove':'Idle';
    if(this.points>0)g.sound('duetWin');
    const best=g.save.picnic.duets;
    this.verdict=this.points===100?'林子也跟着唱了！':this.points>=80?'好合拍！':'跟着金圈，再听一遍吧';
    if(this.points<=best||g.pending.has('duet'))return;
    this.verdict='正在记下合奏…';
    g.commit('duet',{type:'duet',points:this.points},o=>{
      if(this.phase==='result')this.verdict=o.ok?(best?'刷新了最高分！':'首次合奏得分，蜜果 +1'):o.state.picnic.duets>=this.points?'已保留最高分':'记录失败，请重试';
    });
  }
  tick(dt:number,input:Controls){
    if(!this.active)return;
    if(input.press.has('jump')||input.press.has('dodge')){this.cancel();return;}
    const taps=this.tapped;this.tapped=[];
    keys.forEach((key,i)=>{if(input.press.has(key))taps.push(i);});
    this.clock+=dt;
    if(this.phase==='ready'||this.phase==='result'){
      if(this.phase==='result'&&this.clock<.28)return;
      if(taps.length===1&&taps[0]<2){
        this.round=this.hits=this.extra=this.points=this.earned=0;
        this.practice=taps[0]===1;this.phrase('listen');
      }
      return;
    }
    const {beat,at,notes}=this.line;
    if(this.flash>=0&&this.g.now-this.struckAt>.36)this.flash=this.g.festival.flash=-1;
    if(this.pickup<2&&this.clock>=(-2+this.pickup)*beat-1e-6){
      this.g.sound('duetCount',this.g.hero,'',this.pickup++);
    }
    if(this.phase==='listen'){
      if(this.index<notes.length&&this.until<=1e-6)this.sound(notes[this.index++]);
    }else this.answer(taps);
    if(this.clock<at[at.length-1]*beat+beat-1e-6)return;
    if(this.phase==='listen')this.phrase('play');
    else if(this.practice){
      this.phase='ready';this.tip='试敲接上 '+this.hits+' / 4 拍';this.g.hero.clip='Idle';
    }else if(this.round+1<lines.length){
      this.round++;this.phrase('listen');
    }else this.finish();
  }
}
