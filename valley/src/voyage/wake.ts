import {characters,partyOrder} from '../characters.ts';
import type {CharacterId} from '../characters.ts';
import type {StarVoices} from '../starDubbing.ts';
import type {Voyage} from './book.ts';
import {stations,routes} from './levels.ts';
import {routeName,variant} from './ending.ts';
import {avatar,button,escape,glyph,name,pad} from './ink.ts';
import {underLamp} from './loom/inside.ts';
import {lastDiscovery} from './prism/discoveries.ts';
import {arrived} from './shore.ts';

type Recording={
  after:number;
  who:string;
  actor?:CharacterId;
  title:string;
  text:string;
  trace:string;
};
const household=new Map<string,CharacterId>(partyOrder.map(id=>[characters[id].name,id]));
household.set('阿鼠','mouse');

// A turntable reads only the player's first passage. Missing choices in
// old journals must not invent either a new gift or a second version of it.
export function recordings(v:Voyage,n:number){
  const page=v.pages[n],s=stations[n-1],rows:Recording[]=[];
  if(!page||!s)return rows;
  for(let i=0;i<page.result.length&&i<8;i++){
    const route=s.sequence[i],after=i+1,clue=s.clues[routes.indexOf(route)];
    if(route==='loom'){
      const {who,text,clue:trace}=underLamp(n);
      rows.push({who,actor:household.get(who),text,title:'灯纸背面',after,trace});
      continue;
    }
    const q=arrived(v,n,after);
    if(!q)continue;
    let trace=variant({station:n,route})==='prism'?lastDiscovery(n)??clue:clue;
    if(q.from){
      const fork=stations[q.from-1].forks[v.pages[q.from]!.reply-1];
      trace=`还记得第 ${pad(q.from)} 站的「${fork.token}」`;
    }else if(q.favor)trace=q.favor==='hand'?'你先牵住了那只手':'你先接住了热汤';
    rows.push({after,actor:q.actor,who:characters[q.actor].name,text:q.text,
      title:q.title??'锅沿来信',trace});
  }
  return rows;
}

export function turntable(v:Voyage,n:number){
  const list=recordings(v,n);
  if(!list.length)return '';
  return `<button type="button" class="vd-needle-link" data-vdo="recordings"
    aria-label="过桥以后，重听本站的 ${list.length} 段留言">${glyph('voice')}过桥以后</button>`;
}

export function sleeve(n:number,rows:Recording[]){
  const s=stations[n-1];
  return `<div class="vd-songbook" data-wake="${n}">
    <header><h2>过桥以后</h2><span>${pad(n)}　/　${s.title}</span></header>
    <div class="vd-spin-room">
      <div class="vd-turntable" aria-hidden="true">
        <div class="vd-disc"><div class="vd-ring"></div><div class="vd-label"></div></div>
        <svg class="vd-arm" viewBox="0 0 100 100">
          <path d="M84 12v38L69 76" fill="none" stroke="#0c1826" stroke-width="4.3"/>
          <path d="M84 12v38L69 76" fill="none" stroke="#ffc275" stroke-width="2.3"/>
          <path d="M83.5 12v38L68.5 76" fill="none" stroke="#ffebc0" stroke-width=".7"/>
          <circle cx="84" cy="12" r="6" fill="#173344" stroke="#cc8753"/>
          <circle cx="84" cy="12" r="3.6" fill="#ffdf9f"/>
          <path d="m69 68 5 2-6 10-5-2Z" fill="#fee2ac" stroke="#bb834d"/>
        </svg>
      </div>
      <div class="vd-talkback"><div aria-live="polite" class="vd-wake-caption"></div>
        <div class="vd-spindle" aria-hidden="true"><i></i></div>
      </div>
    </div>
    <div class="vd-record-sides" role="group" aria-label="已走过的路">
      ${s.sequence.map((route,i)=>{
        const row=rows.find(r=>r.after===i+1);
        const label=row?routeName(n,route):'未收录';
        return `<button type="button" aria-label="第${i+1}段，${label}${row?'，'+escape(row.title):''}"
          data-vdo="track:${i+1}" ${row?'':'disabled'}>${glyph(row?variant({station:n,route}):'lock')}
          <span>${row?label:pad(i+1)}</span></button>`;
      }).join('')}
    </div>
    <div class="vd-turn-keys"><small role="status"></small>
      ${button('one-track','重听','voice','vd-soft')}
      ${button('spin','整站连听','play','vd-gold')}
    </div>
  </div>`;
}

// An uninterrupted side plays at the recorded audio clock. Stop immediately
// on a new selection, a closed popup, a hidden page, or a failed request.
export class Turntable{
  private plate:HTMLElement;
  private needle:HTMLElement;
  private state:HTMLElement;
  private spinning:HTMLButtonElement;
  private one:HTMLButtonElement;
  private at=0;
  private frame=0;
  private serial=0;
  private continuous=false;
  private active=false;
  private gone=()=>{if(document.hidden)this.stop('已停止');};
  private panel:HTMLElement;
  private rows:Recording[];
  private voices:StarVoices;
  private enabled:()=>boolean;
  private unmute:()=>Promise<void>;
  constructor(panel:HTMLElement,rows:Recording[],voices:StarVoices,enabled:()=>boolean,unmute:()=>Promise<void>){
    this.panel=panel;this.rows=rows;this.voices=voices;this.enabled=enabled;this.unmute=unmute;
    this.plate=panel.querySelector('.vd-songbook')!;
    this.needle=panel.querySelector('.vd-spindle i')!;
    this.state=panel.querySelector('[role=status]')!;
    this.spinning=panel.querySelector('[data-vdo=spin]')!;
    this.one=panel.querySelector('[data-vdo=one-track]')!;
    document.addEventListener('visibilitychange',this.gone);
    this.voices.stop();
    this.paint();
    this.status('选一段听听');
  }
  private paint(){
    const r=this.rows[this.at];
    this.plate.querySelector('.vd-label')!.innerHTML=r.actor?avatar(r.actor):glyph('voyage');
    this.plate.querySelector('.vd-wake-caption')!.innerHTML=`<small>${glyph('crest')} ${escape(r.trace)}</small>
      <h3>${escape(r.title)}<span>${escape(r.actor?name(r.actor):r.who)}</span></h3>
      <p>${escape(r.text)}</p>`;
    for(const b of this.plate.querySelectorAll<HTMLButtonElement>('.vd-record-sides button'))
      b.setAttribute('aria-pressed',String(b.dataset.vdo==='track:'+r.after));
    this.needle.style.transform='scaleX(0)';
    this.plate.style.setProperty('--read','0');
  }
  private status(label:string){
    this.state.textContent=pad(this.rows[this.at].after)+' / 08　'+label;
    const all=this.continuous;
    this.spinning.innerHTML=all?glyph('pause')+'<span>停止连听</span>':glyph('play')+'<span>'+(this.rows.length<8?'从头连听':'整站连听')+'</span>';
    this.one.innerHTML=this.active&&!all?glyph('pause')+'<span>停止</span>':glyph('voice')+'<span>重听</span>';
    this.spinning.setAttribute('aria-pressed',String(all));
    this.plate.classList.toggle('vd-is-playing',this.active);
  }
  stop(text='已停止'){
    ++this.serial;
    cancelAnimationFrame(this.frame);
    this.active=this.continuous=false;
    this.voices.stop();
    this.status(text);
  }
  dispose(){
    document.removeEventListener('visibilitychange',this.gone);
    this.stop();
  }
  private alive(serial:number){
    return serial===this.serial&&this.panel.isConnected&&!document.hidden;
  }
  private async begin(index:number,all:boolean){
    if(!this.rows[index])return;
    this.stop();
    this.at=index;
    const serial=this.serial,r=this.rows[index];
    this.paint();
    this.continuous=all;this.active=true;
    this.status('落针中');
    if(!this.enabled())await this.unmute();
    if(!this.alive(serial))return;
    if(!this.enabled()){this.stop('请重试');return;}
    const started=await this.voices.say(r.who,r.text);
    if(!this.alive(serial))return;
    if(!started){this.stop('请重试');return;}
    this.status(all?'连听中':'正在听');
    const tick=()=>{
      if(!this.alive(serial))return;
      const t=this.voices.playhead;
      if(!this.voices.speaking){
        this.needle.style.transform='scaleX(1)';
        this.plate.style.setProperty('--read','1');
        if(all&&index+1<this.rows.length){
          void this.begin(index+1,true);
        }else this.stop('听完啦');
        return;
      }
      this.needle.style.transform=`scaleX(${t})`;
      this.plate.style.setProperty('--read',String(t));
      this.frame=requestAnimationFrame(tick);
    };
    tick();
  }
  spin(){if(this.continuous)this.stop();else void this.begin(0,true);}
  play(){if(this.active&&!this.continuous)this.stop();else void this.begin(this.at,false);}
  select(after:number){void this.begin(this.rows.findIndex(r=>r.after===after),false);}
  step(dir:number){void this.begin((this.at+dir+this.rows.length)%this.rows.length,false);}
}
