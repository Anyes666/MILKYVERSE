import {VoiceTakes} from './voiceTakes.ts';
import type {ValleyAudio} from './audio.ts';
import type {Signal} from './simulation.ts';
import {characters,isStar,type CharacterId} from './characters.ts';
import {callouts,rainScript,voiceActor} from './starWords.ts';
import {valleyLine} from './valleyVoices.ts';
import {localAsset} from './assets.ts';
import {articulate,sunnyJaw,lipRate as seconds,type Articulated} from './visemes.ts';

const script=rainScript();
type Take=Articulated&{buffer:AudioBuffer;partner?:Articulated&{actor:string;offset:number;duration:number}};
type Playback=Take&{source:AudioBufferSourceNode;level:GainNode;actor:string;start:number;key:string;field:boolean};
type Cue=keyof typeof callouts.sunny;

// Sample a short moving window at the actual playback clock. Decode once,
// then share this envelope with the studio and the travelling character.
export function syllables(samples:Float32Array,rate:number){
  const step=rate/seconds;
  const env=new Float32Array(Math.ceil(samples.length/step)+1);
  for(let j=0;j<env.length-1;j++){
    const a=Math.max(0,Math.floor((j-.45)*step)),b=Math.min(samples.length,Math.ceil((j+1.45)*step));
    let value=0;
    for(let i=a;i<b;i++)value+=samples[i]*samples[i];
    const power=Math.sqrt(value/Math.max(b-a,1));
    const amount=Math.max(0,Math.min(1,(Math.sqrt(power)-.052)*3.35));
    const prev=env[j-1]||0;
    env[j]=prev+(amount-prev)*(amount>prev?.69:.48);
  }
  return env;
}

export class StarVoices{
  private audio:ValleyAudio;
  private sound?:Playback;
  private serial=0;
  private aside=false;
  private last=-10;
  private cooling=new Map<string,number>();
  private takes=new VoiceTakes<Take>();
  private waiting?:string;
  private fieldRequest=false;
  private failed=new Set<string>();
  onFault=()=>{};
  constructor(audio:ValleyAudio){
    this.audio=audio;
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stop();});
  }
  get cue(){return this.sound?.key||this.waiting||'';}
  get playing(){return this.sound?.key||'';}
  key(who:string,text:string){return script.seen.get(who+'\n'+text)||'';}
  get seconds(){
    const s=this.sound;
    return s?Math.max(0,Math.min(s.buffer.duration,s.source.context.currentTime-s.start)):0;
  }
  get playhead(){
    const s=this.sound;
    return s?Math.min(1,Math.max(0,(s.source.context.currentTime-s.start)/s.buffer.duration)):0;
  }
  get faults(){return [...this.failed];}
  get speaking(){return !!this.cue;}
  mouth(actor:CharacterId,channel?:'curve'){
    return this.opening(actor==='frog'&&this.sound?.actor==='wan'?'wan':actor,channel);
  }
  mouthFor(who:string,channel?:'curve'){return this.opening(voiceActor(who),channel);}
  private opening(actor:string,channel?:'curve'){
    const s=this.sound;
    if(!s||!this.audio.dialogueBus)return 0;
    const voice=s.partner?.actor===actor?s.partner:undefined;
    if(!voice&&s.actor!==actor)return 0;
    const t=Math.max(0,s.source.context.currentTime-s.start-(voice?.offset??0));
    const samples=(voice??s)[channel??'opening'];
    const i=t*seconds,low=Math.floor(i);
    const opening=samples[low]||0,after=samples[low+1]||0;
    const ease=Math.min(1,t/.065,Math.max(0,((voice?.duration??s.buffer.duration)-t)/.135));
    const amp=opening+(after-opening)*(i-low);
    if(!channel&&actor==='sunny'){
      const widths=(voice??s).curve;
      const width=(widths[low]||0)*(1-(i-low))+(widths[low+1]||0)*(i-low);
      return ease*sunnyJaw(amp,width);
    }
    return ease*amp;
  }
  private load(key:string,context:AudioContext){
    return this.takes.read(key,async signal=>{
      const url=localAsset('voice/'+key+'.mp3');
      const res=await fetch(url,{signal});
      if(!res.ok)throw Error('Missing '+key);
      const bytes=await res.arrayBuffer();
      if(signal.aborted)throw new DOMException('Skipped dialogue','AbortError');
      const buffer=await context.decodeAudioData(bytes);
      if(signal.aborted)throw new DOMException('Skipped dialogue','AbortError');
      const energy=syllables(buffer.getChannelData(0),buffer.sampleRate);
      return {buffer,...articulate(key,energy,url.split('?v=')[1])};
    });
  }
  // A chorus and an answer across the door share one caption each. Keep the
  // sources separate on disk, but let pause, skip and autoplay see one turn.
  private async turn(key:string,context:AudioContext,who:string,text:string):Promise<Take>{
    const family=who==='奶蛙和奶蛋'&&text==='小晚！';
    const chorus=family||who==='两个人'&&text==='换哨！';
    const reply=who==='薇尔娜'&&text==='收班！';
    if(!chorus&&!reply)return this.load(key,context);
    const second=script.seen.get(family?'奶蛋\n小晚！':chorus?'奶蛙\n换哨！':'哞哞\n给你盛着呢。')!;
    const [a,b]=await Promise.all([this.load(key,context),this.load(second,context)]);
    const lead=a.buffer.getChannelData(0),response=b.buffer.getChannelData(0);
    const rate=a.buffer.sampleRate,start=chorus?Math.round(rate*.052):lead.length+Math.round(rate*.19);
    const buffer=context.createBuffer(1,Math.max(lead.length,start+response.length),rate);
    const mix=buffer.getChannelData(0);
    for(let i=0;i<lead.length;i++)mix[i]=lead[i]*(chorus?.65:1);
    for(let i=0;i<response.length;i++)mix[start+i]+=response[i]*(chorus?.55:.83);
    // The voice from inside the house must not move the lips of the speaker outside.
    const partner=chorus?{actor:script.cues[second].actor,offset:start/rate,opening:b.opening,curve:b.curve,duration:b.buffer.duration}:undefined;
    return {buffer,opening:a.opening,curve:a.curve,partner};
  }
  stop(){this.interrupt();}
  private interrupt(keep?:string){
    this.serial++;
    if(!keep||this.waiting!==keep)this.takes.cancel();
    this.waiting=undefined;
    const s=this.sound;
    if(!s)return;
    this.sound=undefined;
    const now=s.source.context.currentTime;
    s.level.gain.setTargetAtTime(0,now,.009);
    s.source.stop(now+.04);
  }
  stopAside(){if(this.aside)this.stop();}
  say(who:string,text:string,field=false,aside=false){
    return this.read(who,text,field,aside,false);
  }
  // A scene with a cut to the second speaker schedules each caption itself.
  // The old walk notebook and choruses still play one joined buffer.
  soloLine(who:string,text:string){
    return this.read(who,text,false,false,true);
  }
  private async read(who:string,text:string,field:boolean,aside:boolean,solo:boolean){
    const key=this.audio.enabled&&!document.hidden?script.seen.get(who+'\n'+text):undefined;
    this.interrupt(key);this.aside=aside;
    if(!key)return false;
    const token=this.serial;
    this.waiting=key;this.fieldRequest=field;
    try{
      if(!this.audio.dialogueBus)await this.audio.set(true);
      const bus=this.audio.dialogueBus;
      if(!bus||token!==this.serial)return false;
      const {context,output}=bus;
      const take:Take=await (solo?this.load(key,context):this.turn(key,context,who,text));
      if(token!==this.serial||document.hidden||!this.audio.dialogueBus)return false;
      const source=context.createBufferSource(),level=context.createGain();
      source.buffer=take.buffer;
      source.connect(level);level.connect(output);
      level.gain.value=field?.91:1.13;
      this.sound={...take,level,source,key,start:context.currentTime,actor:script.cues[key].actor,field};
      source.onended=()=>{
        source.disconnect();level.disconnect();
        if(this.sound?.source===source)this.sound=undefined;
      };
      source.start();
      this.failed.delete(key);
      return true;
    }catch{
      if(token===this.serial){
        this.takes.cancel();
        if(this.failed.size===0)this.onFault();
        this.failed.add(key);
      }
      return false;
    }finally{if(token===this.serial)this.waiting=undefined;}
  }
  valley(who:string,text?:string){
    const row=valleyLine(who,text);
    if(!row){this.stop();return;}
    if(script.seen.get(row[0]+'\n'+row[1])!==this.cue)void this.say(row[0],row[1]);
  }
  call(id:CharacterId,cue:Cue){
    if(this.audio.mix?.calls===false)return;
    const ctx=this.audio.dialogueBus?.context;
    // A quick swap into a finisher shouldn't silence the finisher.
    // Dialogue (including a line still loading) always has priority.
    if(!ctx||this.waiting&&!this.fieldRequest||this.sound&&!this.sound.field)return;
    const now=ctx.currentTime,word=callouts[id][cue];
    if((this.cooling.get(word)??0)>now)return;
    if(cue!=='burst'&&(this.speaking||now-this.last<.8))return;
    this.last=now;this.cooling.set(word,now+(cue==='swap'?11:4));
    void this.say(characters[id].name,word,true);
  }
  signal(e:Signal,leader:CharacterId){
    if(e.type==='swap'){this.stopAside();this.call(leader,'swap');}
    if(!isStar(leader)&&e.type==='charge'&&e.label===leader)this.call(leader,'cast');
    if(!isStar(leader)&&e.type==='burst'&&e.label===characters[leader].burst)this.call(leader,'burst');
    if(e.type==='star'&&e.source&&isStar(e.source)&&(e.label==='skill'||e.label==='burst'))
      this.call(e.source,e.label==='skill'?'cast':'burst');
  }
}
