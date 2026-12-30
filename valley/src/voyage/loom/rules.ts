import story from '../../../art/night-script.json' with {type:'json'};
import {limit,random,type Finish,type Instructions,type Leg,type Meter,type Orders,type Sound} from '../base.ts';

// Pick a line the traveller has already heard, so the pickup never spoils a fork.
const voices=[
  0,0,6,3, 2,5,4,2, 3,4,2,5, 3,2,4,0, 2,1,3,5, 3,5,2,4,
  1,0,4,4, 0,5,5,5, 4,5,4,0, 1,2,3,1, 5,2,4,5, 2,5,6,6
];
export const lineIndex=(station:number)=>voices[station-1];
export type Side=0|1;
export const other=(side:Side):Side=>side===0?1:0;
export const marks=['花','月','星','雨','雪','心'] as const;
export type Mark=typeof marks[number];
export type Catch={
  distance:number; // Number of wavefront cells to the next landing
  different:boolean;
  cross:boolean;
  mist?:'moon'|'lamps';
};
export type Ripple={
  moon:Mark;
  lamps:[Mark,Mark]; // order at the source
  gates:Catch[];
};

// o / x = keep the moon's seal / save the other one.
// Two signs on a raft mean a midstream knot followed by a shore catch.
// Printed in reading order. Each fourth station braids in its own coda.
const patterns=[
  ['o o o o',       'o o oo'],
  ['o o x o o x',   'x o x oo'],
  ['o oo o o oo',   'oo o oo oo'],
  ['o x o oo x',    'o x ox x'],
  ['oo o ox o oo',  'oo ox xo'],
  ['o x oo x ox o', 'o ox x xo'],
  ['x o xo o ox x', 'xo ox x xo'],
  ['oo x oo o x xo','oo xx xo ox'],
  ['ox o xo x oo',  'ox xo ox xo'],
  ['x xx o ox x oo','xx ox xo oo'],
  ['oo xo o xx x ox','xo xx oo ox'],
  ['oo x ox xo o xx','xx xo ox oo o']
];
const pairs=['花月星','雨月花','花星心','星月雨','花心月','星雨心',
  '心月花','月星雨','星心花','雪月心','月雨雪星','心花月雨雪星'];

function weave(leg:Leg,letters:number){
  const {station,chapter,span}=leg,verse=(station-1)%4;
  const rng=random(leg.seed+station*719+leg.choice*23209);
  const [theme,coda]=patterns[chapter-1].map(x=>x.split(' '));
  const pool=pairs[chapter-1] as string;
  const river:Ripple[]=[];
  let total=0,steps=0;
  const count=Math.max(letters,Math.round(span/(128-2*chapter-2*verse)));
  let last:Side=0,run=0;
  for(let i=0;steps<count;i++){
    const end=verse===3&&steps>=count-12;
    let signs=end?coda[i%coda.length]:theme[(i+verse+leg.choice)%theme.length];
    if(steps+signs.length>count)signs=signs[0];
    const first=station===1&&i<3;
    const a=first?0:Math.floor(rng()*pool.length);
    const b=(a+1+Math.floor(rng()*(pool.length-1)))%pool.length;
    const moon=pool[a] as Mark,decoy=pool[b] as Mark;
    let lane:Side=rng()>.5?1:0;
    const side=signs[0]==='x'?other(lane):lane;
    if(run>=2&&last===side)lane=other(lane);
    const lamps:[Mark,Mark]=lane===0?[moon,decoy]:[decoy,moon];
    const gates:Catch[]=[];
    for(const sign of signs){
      const different=sign==='x';
      const base=different?other(lane):lane;
      let cross=!first&&rng()<[.34,.51,.64,.55][verse];
      if(run>=3&&last===(cross?other(base):base))cross=!cross;
      if(cross)lane=other(lane);
      const to=different?other(lane):lane;
      run=to===last?run+1:1;last=to;
      // Breath between phrases. Tighter spacing within a double knot.
      const distance=(signs.length===2?91:105)+[0,8,-5,13][(i+verse)%4];
      const gate:Catch={distance,different,cross};
      // After the post office, seals sometimes disappear in the mist.
      // Read before the crossing and follow the strand, or wait at the quay.
      if(chapter>=7&&steps>=2&&(steps+verse+leg.choice)%(chapter<=8?4:3)===0){
        gate.mist=chapter===7||chapter===9?'lamps':chapter<=10?'moon':i%2?'lamps':'moon';
      }
      gates.push(gate);
      total+=distance;steps++;
    }
    river.push({moon,lamps,gates});
  }
  // Partition an integer length of water between consecutive landings.
  // Flooring prefix sums makes the final endpoint exactly span cells away.
  let units=0,from=0;
  for(const r of river)for(const g of r.gates){
    units+=g.distance;
    const to=Math.floor(units*span/total);
    g.distance=to-from;from=to;
  }
  return {river,count};
}

// Lateral position, in half the distance between needles. Shared by the
// filament, travelling lantern and hit test. Every landing ends at +/-1.
export function position(r:Ripple,gate:number,source:Side,t:number){
  let sign=source?1:-1;
  if(gate&&r.gates[0].cross)sign*=-1;
  return sign*(r.gates[gate].cross?Math.cos(Math.PI*t):1-.24*Math.sin(Math.PI*t));
}

export function create(leg:Leg){
  const voice=story.stations[leg.station-1].prologue[lineIndex(leg.station)];
  const glyphs=[...voice.text.matchAll(/[\p{Script=Han}]/gu)].map(m=>m.index!);
  const {river,count}=weave(leg,glyphs.length);
  const special=river.some(r=>r.gates.some(g=>g.different));
  const double=river.some(r=>r.gates.length===2);
  const guide:Instructions={
    name:'拾音',act:'',skill:'',dash:'',stick:false,
    intro:'看月心图案，循水线找'+(special?'同纹或异纹灯':'同纹灯')+'的落点，点左半屏或右半屏接住它（A / D）。'+
      (leg.chapter>=7?'双结要在河心、岸边各接一次，雾中记纹，停灯可补接。':
        double?'双结要在河心、岸边各接一次，留意月心换令。':'可以提前选边，灯停在岸边也能补接。'),
    goal:'金圈亮后以第一次选边为准。七成合拍且错接不超两次得三星。'
  };
  let previous=0,onBeat=false,release=false;
  const game={
    leg,guide,voice,glyphs,count,river,
    ticks:0,status:'playing' as Finish,slot:0,sounds:[] as Sound[],
    wave:0,knot:0,travel:0,landed:0,perfect:0,errors:0,points:0,
    armed:undefined as Side|undefined,
    miss:false,pausedAt:0,
    burst:undefined as {time:number;side:Side;mid:boolean;perfect:boolean;letter:string}|undefined,
    get ripple(){return river[this.wave];},
    get target(){return this.ripple.gates[this.knot];},
    get mid(){return this.ripple.gates.length===2&&!this.knot;},
    get phase(){return this.travel/this.target.distance;},
    get covered(){return this.phase>=.56&&this.phase<1?this.target.mist:undefined;},
    get revealed(){return Math.floor(this.landed*glyphs.length/count);},
    get window(){
      const rider=leg.party[this.slot];
      return 27+(rider.id==='peach'?6:0)+(rider.style==='haven'?Math.round(3+limit(rider.rank,0,20)*.35):0);
    },
    get needsRelease(){return release;},
    get committed(){return this.armed!==undefined&&onBeat;},
    get golden(){return this.target.distance-this.travel<=this.window&&this.phase<1;},
    get destination():Side{
      const s=this.ripple;
      const source:Side=(s.lamps[0]===s.moon)!==this.target.different?0:1;
      return position(s,this.knot,source,1)<0?0:1;
    },
    get rescue(){return this.phase===1&&(this.miss||this.ticks-this.pausedAt>=96);},
    step(input:Orders){
      if(this.status!=='playing')return;
      this.ticks++;
      if(input.slot!==undefined&&Number.isInteger(input.slot)&&leg.party[input.slot]&&input.slot!==this.slot){
        this.slot=input.slot;this.sounds.push('switch');
      }
      const key=Math.abs(input.x)>.5?Math.sign(input.x):0;
      const pick=input.tap?(input.tap.u<.5?0:1):key&&key!==previous?(key<0?0:1):undefined;
      previous=key;
      // Before the cue you may change your mind. Once the gold ring is
      // struck, honour the first beat and let the player see where it lands.
      if(!key||input.tap)release=false;
      if(pick!==undefined&&!release&&!this.committed){
        this.armed=pick;
        onBeat=this.golden;
        if(this.phase<1)this.sounds.push('cast');
      }
      // One cell per step even when changing rider, preselecting or retrying.
      const moving=this.phase<1;
      if(moving){
        this.travel++;
        if(this.travel===this.target.distance)this.pausedAt=this.ticks;
      }
      if(this.phase<1||this.armed===undefined)return;
      const to=this.destination;
      const attempt=this.armed,accent=onBeat;
      this.armed=undefined;onBeat=false;
      if(to!==attempt){
        release=key!==0&&!input.tap;
        this.errors++;this.miss=true;this.sounds.push('miss');
        return;
      }
      const perfect=moving&&accent;
      if(perfect)this.perfect++;
      const rider=leg.party[this.slot];
      this.points+=100+(perfect?75:0)+(rider.style==='ember'?5+limit(Math.floor(rider.rank),0,20):0);
      const before=this.revealed;
      this.landed++;
      const letter=this.revealed>before?voice.text[glyphs[before]]:'';
      this.burst={time:this.ticks,side:to,mid:this.mid,perfect,letter};
      this.sounds.push(letter?'reveal':perfect?'pick':'splash');
      if(this.landed===count){
        this.status='clear';
        return;
      }
      if(this.mid)this.knot=1;
      else {this.wave++;this.knot=0;}
      this.miss=false;this.travel=0;
    },
    meter():Meter{
      const clear=this.status==='clear',stop=this.phase===1;
      const verb=this.target.different?'异纹':'同纹';
      const aim='拾音 '+this.landed+'/'+count+' · 合拍 '+this.perfect;
      const hint=clear?'原音已接好':this.needsRelease?'先松开方向，再点亮着的那边':this.committed?(this.armed?'就接右边 · 等待落岸':'就接左边 · 等待落岸'):this.rescue?'灯还在，点'+(this.destination?'右半屏或按 D':'左半屏或按 A')+'补接':stop?'点灯所在的半屏补接'+verb+'灯':
        this.target.mist&&!this.golden?(this.covered?'雾中循线':'记下'+(this.target.mist==='moon'?'月心':'灯上')+'的纹样')+'，停灯后雾会散开':
        (this.mid?'河心一结':this.knot?'岸边二结':'看月心')+'，'+(this.golden?'现在':'按 A / D 或点左右')+'接'+verb+'灯';
      return {progress:this.landed/count,aim,hint,score:this.points,
        stars:!clear?0:this.perfect*10>=7*count&&this.errors<=2?3:this.perfect*10>=4*count&&this.errors*4<=count?2:1};
    },
    pose(){return undefined;},
    probe(){
      return {wave:this.wave,knot:this.knot,moon:this.covered==='moon'?null:this.ripple.moon,
        lamps:this.covered==='lamps'?null:this.ripple.lamps,pattern:this.ripple.gates,
        phase:this.phase,armed:this.armed,golden:this.golden,landed:this.landed,count,perfect:this.perfect,
        errors:this.errors,revealed:this.revealed};
    }
  };
  return game;
}
export type Loom=ReturnType<typeof create>;
