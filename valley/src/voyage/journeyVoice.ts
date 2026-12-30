import type {StarVoices} from '../starDubbing.ts';
import type {Activity,Meter} from './base.ts';
import {chats} from './levels.ts';
import type {Dispatch} from './rail/rules.ts';
import intercom from '../../art/starfall/carriage-script.json' with {type:'json'};
import type {Toll} from './toll/rules.ts';
import {gathering} from './toll/score.ts';
import {stationCall,dispatcher} from './stationCalls.ts';

type Line={who:string;text:string};
const calls:Readonly<Record<number,readonly string[]>>=intercom;
// Remember two recurring switch tutorials only while this player's audio
// session exists. A fresh visit or asking the dispatcher restores them.
const instructions=new WeakMap<StarVoices,Set<string>>();
function reminder(a:Dispatch,text:string,voices:StarVoices){
  if(!a.index||a.index===a.runs.length-1||a.assisted||a.slow||a.cars.some(c=>c.back||c.hold))return true;
  if(!a.linked&&!(a.run.bridge.some(Boolean)&&a.cars.some(c=>!c.aboard)))return true;
  let heard=instructions.get(voices);
  if(!heard)instructions.set(voices,heard=new Set());
  if(heard.has(text))return false;
  heard.add(text);return true;
}

// Optional conversations are fired by what just happened on the route.
// They run on the same channel as dialogue, ahead of incidental combat calls.
// The subtitles remain available with the system audio switched off.
export class JourneyVoice{
  private voices:StarVoices;
  private tag:HTMLElement;
  private caption='';
  private start=-1;
  private until=-1;
  private part=0;
  private lastPair=-1;
  private cue?:Line;
  private called=new Set<string>();
  private playedAt=-1000;
  private suspended=false;
  constructor(voices:StarVoices,host:HTMLElement){
    this.voices=voices;
    this.tag=host.querySelector<HTMLElement>('.vd-banter')!;
  }
  private display(text:string){
    if(this.caption===text)return;
    this.caption=text;this.tag.textContent=text;
  }
  private say(line:Line,ticks:number,subtitle:boolean){
    this.cue=line;
    this.start=ticks;
    this.until=ticks+Math.max(155,line.text.length*13);
    this.playedAt=ticks;
    if(subtitle)this.display(line.who+'　'+line.text);
    void this.voices.say(line.who,line.text);
  }
  pause(){this.suspended=!!this.cue&&(this.voices.speaking||document.hidden);}
  get atDoor(){return this.lastPair>=0&&(this.lastPair<gathering.length-1||!!this.cue&&this.voices.speaking);}
  get doorFrom(){return Math.max(0,this.lastPair);}
  resume(){
    if(this.suspended&&this.cue)void this.voices.say(this.cue.who,this.cue.text);
    this.suspended=false;
  }
  step(a:Activity,m:Meter){
    const leg=a.leg,t=a.ticks;
    const home=leg.route==='toll'&&leg.station===48;
    if(a.status!=='playing'&&!(home&&a.status==='clear')||t<1)return;
    if(this.cue&&t>=this.until&&!this.voices.speaking){
      this.cue=undefined;this.display('');this.start=-1;this.until=t+18;
    }
    if(home){
      const toll=a as Toll,pair=Math.min(gathering.length-1,Math.floor(toll.progress/2));
      if(this.lastPair>=pair||this.voices.speaking)return;
      // A late decode or a pause can span a handover. Give each returning
      // traveller a turn, including the one already at the front door.
      const [who,text]=gathering[++this.lastPair];
      this.say({who,text},t,true);
      return;
    }
    if(this.voices.speaking||this.start>=0||this.until>t)return;
    if(leg.route==='rail'){
      const game=a as Dispatch;
      // Both inner points are locked. Use the quiet crossing before the
      // middle of the timetable, then leave room for Mio's last platform.
      const at=Math.max(1,Math.floor(game.runs.length*.46)-1);
      if(!this.part&&game.next&&game.index>=at&&game.index<game.runs.length-2&&
        !game.slow&&t-this.playedAt>=210&&!game.cars.some(c=>c.back||c.hold)){
        const [who,text]=calls[leg.station];
        this.part++;this.say({who,text},t,true);
        return;
      }
      const text=stationCall(game);
      // A reminder is spoken once per trip. Repeated reversals should
      // never cause a flood of overlapping retries.
      if(!text||this.called.has(text)||t-this.playedAt<210||t-game.started>330)return;
      if(!reminder(game,text,this.voices))return;
      this.called.add(text);
      this.say({who:dispatcher,text},t,false);
    }else if(leg.route==='trail'||leg.route==='wind'){
      if(this.part>=2||(!this.part&&m.progress<(leg.route==='trail'?.29:.39)))return;
      const line=chats[leg.station-1][leg.route][this.part++];
      this.say(line,t,true);
    }
  }
}
