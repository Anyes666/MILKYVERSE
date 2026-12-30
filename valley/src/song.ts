import type {CharacterId} from './characters.ts';
import type {Progress} from './save.ts';
import {frequency} from './music.ts';

export const colours=['#f58e7c','#f3b15c','#e1d669','#81c997','#67c5db','#b8a1e2'];
const pitches=[62,64,66,69,71,74];
export const tones=[
  {name:'瓷碗',friend:'egg',hint:'天生就会',ready:(_s:Progress)=>true},
  {name:'溪滴',friend:'frog',hint:'钓到一尾鱼',ready:(s:Progress)=>s.picnic.catches.some(Boolean)},
  {name:'木梆',friend:'mouse',hint:'唤醒一块回响石',ready:(s:Progress)=>s.stones.length>0},
  {name:'风哨',friend:'aban',hint:'穿过两道风环',ready:(s:Progress)=>s.supper.wind}
] as const;
export const maxNotes=24,limitMs=8000;
export type Partner=CharacterId|'moomoo';
const replyIntervals:Record<Partner,number>={
  moomoo:-2,egg:1,frog:-1,mouse:2,aban:3,ember:1,brook:-2,gale:3,moss:-1,
  volt:2,frost:-3,dune:-2,luna:1,sunny:3,eve:1,verna:-3,peach:2,aster:-1,
  shiori:-2,mio:2,milu:1,serenna:-3
};
export type Tap={key:number,ms:number};
export type Tune={tone:number,notes:Tap[]};
export type Bell=Tune&{selected:boolean};
export type Beat=Tap&{reply:boolean};

export const songKey=(journal:string)=>'echo-valley.song.'+journal;

export function readBell(raw:string|null):Bell|null{
  if(!raw||raw.length>2048)return null;
  try{
    const data=JSON.parse(raw);
    if(typeof data?.selected!=='boolean'||!Number.isInteger(data.tone)||!tones[data.tone]||
       !Array.isArray(data.notes)||!data.notes.length||data.notes.length>maxNotes)return null;
    const notes:Tap[]=[];
    for(const {key,ms} of data.notes){
      if(!Number.isInteger(key)||!pitches[key]||!Number.isInteger(ms)||ms<0||ms>limitMs||
        (!notes.length&&ms!==0)||ms<(notes.at(-1)?.ms??0))return null;
      notes.push({key,ms});
    }
    return {selected:data.selected,tone:data.tone,notes};
  }catch{return null;}
}

/** Times are relative to the first press. Undo waits for a new press to replace
 * that note at its old position, so thinking time never creeps into the tune. */
export class Take{
  notes:Tap[]=[];
  private start?:number;
  private resume=0;
  elapsed(now:number){return this.start===undefined?this.resume:Math.max(0,Math.round(now-this.start));}
  get running(){return this.start!==undefined;}
  full(now:number){return this.notes.length>=maxNotes||this.elapsed(now)>limitMs;}
  tap(key:number,now:number){
    if(this.full(now))return;
    this.start??=now-this.resume;
    this.notes.push({key,ms:Math.max(this.notes.at(-1)?.ms??0,this.elapsed(now))});
  }
  undo(){
    this.resume=this.notes.pop()?.ms??0;
    this.start=undefined;
  }
}

/** Answer the tail of the phrase, borrowing the player's intervals. Only the
 * answering part has a tempo range. The lead is always played verbatim. */
export function arrange(notes:Tap[],partner:Partner,onlyReply=false):Beat[]{
  const beats:Beat[]=onlyReply?[]:notes.map(n=>({...n,reply:false}));
  const tail=notes.slice(-3);
  if(!tail.length)return beats;
  const last=tail.at(-1)!;
  let ms=onlyReply?0:last.ms+525;
  const direction=replyIntervals[partner];
  for(const [i,note] of tail.entries()){
    if(i)ms+=Math.min(460,Math.max(140,note.ms-tail[i-1].ms));
    const key=i===tail.length-1&&tail.length>1?(last.key<3?0:5):(note.key+direction+6)%6;
    beats.push({key,ms,reply:true});
  }
  return beats;
}

export const sampleRate=24000;
const samples=new Map<number,Float32Array>();
/** Local, lazily generated strikes. Each key has its own decay rather than
 * simply speeding up a low bowl. The short-lived modes colour the attack. */
function strike(tone:number,key:number){
  const id=tone*6+key;
  let out=samples.get(id);
  if(out)return out;
  const hz=frequency(pitches[key]),tau=Math.PI*2,exp=Math.exp,sin=Math.sin;
  const span=[1.12,.72,.48,.89][tone];
  out=new Float32Array(Math.ceil(span*sampleRate));
  for(let i=0;i<out.length;i++){
    const t=i/sampleRate,p=tau*hz*t;
    let y=0;
    switch(tone){
      case 0: // glaze, rim and a quiet second mode just above the fundamental
        y=(.61*sin(p)+.145*sin(1.004*p))*exp(-5.2*t)+.19*sin(2.71*p)*exp(-14*t)+.06*sin(4.18*p)*exp(-46*t);
        break;
      case 1:{
        const drop=p-.0028*tau*hz*(1-exp(-105*t));
        y=(.82*sin(drop)+.145*sin(2*drop)*exp(-20*t))*exp(-7.9*t);
        break;
      }
      case 2:
        y=.8*sin(p)*exp(-15*t)+.17*sin(2.99*p)*exp(-28*t)+.1*sin(5.34*p)*exp(-92*t);
        break;
      case 3:{
        const pipe=p+.09*sin(tau*t*5.2);
        y=(.75*sin(pipe)+.118*sin(pipe*2)+.055*sin(pipe*3))*exp(-5.8*t);
        break;
      }
    }
    out[i]=y*Math.min(1,t/(tone===3 ? .046 : .004),(span-t)/.046);
  }
  samples.set(id,out);
  return out;
}

/** Mix the small score once. A six-finger chord or rapid slide never competes
 * for voice slots and a slow render frame cannot shift individual onsets. */
export function renderTune(tone:number,beats:Beat[]){
  const frames=Math.ceil(((beats.at(-1)?.ms??0)/1000+1.12)*sampleRate);
  const out=new Float32Array(frames);
  for(const {ms,key,reply} of beats){
    const wave=strike(reply?(tone===0?2:0):tone,key);
    const gain=reply ? .86 : 1,offset=Math.round(ms*sampleRate/1000);
    for(let j=0;j<wave.length;j++)out[j+offset]+=gain*wave[j];
  }
  // Preserve the solo waveform. Only dense chords enter the soft knee.
  for(let i=0;i<frames;i++){
    const level=Math.abs(out[i]);
    if(level>.78)out[i]=Math.sign(out[i])*(.78+.2*Math.tanh((level-.78)*5));
  }
  return out;
}
