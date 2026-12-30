import {characters} from '../characters.ts';
import {chapters,greetings,ready} from '../lantern.ts';
import type {Adventure} from '../simulation.ts';
import {ValleyReading} from '../valleyVoices.ts';

/** One conversation at a single lamp. Replaying a completed chapter reads
 * the original lines but never submits another invitation. */
export class LampStory {
  private sim:Pick<Adventure,'save'|'joinFamily'>;
  private reading:ValleyReading;
  private paint:()=>void;
  private disposed=false;
  private waiting?:{label:string;limit:number};
  private defer=false;
  readonly chapter:typeof chapters[number];
  line=0;
  auto=false;
  busy=false;
  welcome=false;
  error='';
  constructor(index:number,sim:Pick<Adventure,'save'|'joinFamily'>,reading:ValleyReading,paint:()=>void){
    this.chapter=chapters[index];this.sim=sim;this.reading=reading;this.paint=paint;
  }
  get joined(){return this.sim.save.party.unlocked.includes(this.chapter.id);}
  get previousMissing(){
    const prev=chapters[chapters.indexOf(this.chapter)-1];
    return !!prev&&!this.sim.save.party.unlocked.includes(prev.id);
  }
  get locked(){return !this.joined&&!ready(this.sim.save,this.chapter.id);}
  get last(){return this.line===this.chapter.lines.length-1;}
  get name(){return characters[this.chapter.id].name;}
  get words(){
    if(this.locked)return ['开启条件',this.chapter.goal];
    if(this.welcome)return [this.name,greetings[this.chapter.id]];
    return this.chapter.lines[this.line];
  }
  waitForPortrait(){this.defer=true;return this;}
  frame(dt:number,ready:boolean){
    const q=this.waiting;
    if(this.disposed||!q||!ready&&(q.limit-=dt)>0)return;
    this.waiting=undefined;
    this.speak(q.label);
  }
  show(){
    if(this.disposed)return;
    if(this.last||this.locked)this.auto=false;
    this.paint();
    const label=this.locked?'':this.words.join('｜');
    if(this.defer&&label){
      this.reading.cancel();
      this.waiting={label,limit:2.4};
      return;
    }
    this.waiting=undefined;
    this.speak(label);
  }
  private speak(label:string){
    const words=this.words;
    this.reading.show(label);
    this.reading.cancel();
    if(this.auto)this.reading.after(Math.max(1900,words[1].length*155),()=>this.act('next'));
  }
  async act(action:string){
    if(this.disposed||this.busy||this.locked||this.welcome)return;
    switch(action){
      case 'back':this.auto=false;this.line=Math.max(0,this.line-1);break;
      case 'next':if(this.last)return;this.line++;break;
      case 'auto':this.auto=!this.auto;break;
      case 'invite':{
        if(!this.last||this.joined)return;
        this.busy=true;this.error='';this.paint();
        const id=this.chapter.id;
        const result=await this.sim.joinFamily({id}).catch(()=>null);
        if(this.disposed)return;
        this.busy=false;
        this.welcome=result===id;
        if(!this.welcome&&!this.joined)this.error='没能保存，邀请可以重试。';
        this.show();return;
      }
      default:return;
    }
    if(this.defer&&action!=='auto')this.reading.show();
    this.error='';this.show();
  }
  dispose(){
    this.disposed=true;
    this.reading.show();
  }
}
