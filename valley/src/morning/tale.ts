import {places,words,type Chapter,type Phrase,type Scenery} from './book.ts';

export type Task='ring'|'pane'|'bridge'|'knob'|'left'|'right'|'handle'|'pick'|'post';
type Beat=Task|'speech'|'finished';
type Motion='call'|'touch'|'reach'|'release'|'punch'|'ride'|'print'|'send';
export type Sound='tap'|'answer'|'rattle'|'step'|'latch'|'open'|'hole'|'wheel'|'stamp'|'fly'|'tinkle';
export type Mark=0|1|2;
const clamp=(v:number)=>Math.max(0,Math.min(v,1));
const ease=(v:number)=>{v=clamp(v);return v*v*(3-2*v);};
const bell=(v:number)=>Math.sin(Math.PI*clamp(v));
const pulse=(x:number)=>bell(x)**2;
const landscape=['','goose','quilt','smoke'] as const;
const holdable:Task[]=['bridge','knob','handle','post'];

export class Morning{
  readonly chapter:Chapter;
  readonly favor:1|2;
  step:Beat='speech';
  age=0;
  since=0;
  turn=0;
  spoken?:Phrase;
  anim?:Motion;
  private then?:Beat;
  private dialogue:Phrase[]=[];
  private hold=0;
  private grip=0;
  private prev=0;
  private length=0;
  private from=0;
  private to:Scenery=1;
  private taps:number[]=[];
  private delay=.39;
  private readonly play:(s:Sound)=>void;
  private readonly save:(c:Chapter,n:0|Scenery)=>void;
  knocks=0;
  holding=false;
  readonly door={age:0,open:0,ring:0,knob:0,reply:0,bridge:1,mist:0,mark:0 as Mark};
  readonly train={age:0,distance:0,handle:0,punched:0,press:0,stamp:0 as 0|Scenery,post:0};
  constructor(id:Chapter,favor:1|2,play:(s:Sound)=>void=()=>{},save:(c:Chapter,n:0|Scenery)=>void=()=>{}){
    this.chapter=id;this.favor=favor;this.play=play;this.save=save;
    this.door.mist=id==='well'?1:0;
    if(id==='well')this.say(['moor'],'ring');
    if(id==='key')this.say(['early','awake'],'ring');
    if(id==='train')this.say(['shift','blank'],'left');
  }
  private cut(next:Beat){
    this.since=this.prev=0;this.step=next;this.turn++;
    this.spoken=undefined;
    this.holding=false;this.hold=this.grip=0;
    if(next==='finished')this.save(this.chapter,this.train.stamp);
  }
  private say(list:Phrase[],next:Beat){
    this.dialogue=list.slice();this.then=next;this.next();
  }
  next(){
    if(this.anim||this.step==='finished'||!this.then)return false;
    const first=this.dialogue.shift();
    const next=this.then;
    this.cut(first?'speech':next);
    this.spoken=first;
    if(!first)this.then=undefined;
    if(first==='old')this.play('answer');
    return true;
  }
  get text(){return this.spoken&&words[this.spoken];}
  get task():Task|undefined{return this.step==='speech'||this.step==='finished'||this.anim?undefined:this.step;}
  get canHold(){return !!this.task&&holdable.includes(this.task);}
  get view(){return this.to;}
  get charge(){return this.grip;}
  get hint(){
    const k=this.task;
    if(!k)return '';
    if(k==='ring')return this.chapter==='well'?'敲一敲铜牌':'敲一敲门环';
    if(k==='pane')return this.favor===1?'把勺子搁在窗沿':'手心贴上圆窗';
    if(k==='bridge')return '把踏板拉回来';
    if(k==='knob')return this.holding?'松开，让它来开门':'握住门把，试着拧一拧';
    if(k==='left')return '给小晚的票打孔';
    if(k==='right')return '给自己的票打孔';
    if(k==='handle')return '摇动窗边的把手';
    if(k==='pick')return '盖章 · '+places[this.view];
    return '投进阿鼠的邮袋';
  }
  private begin(kind:Motion,duration:number){
    this.anim=kind;this.since=this.prev=0;this.length=duration;this.turn++;
    this.holding=false;this.hold=0;
  }
  grasp(){
    if(!this.canHold||this.holding)return false;
    this.holding=true;this.hold=0;this.grip=0;return true;
  }
  drag(amount:number){
    if(this.holding&&Number.isFinite(amount))this.grip=Math.max(this.grip,clamp(amount));
  }
  cancel(){
    if(!this.holding)return;
    this.holding=false;this.grip=this.hold=0;this.door.knob=0;this.train.handle=this.train.post=0;
    if(this.task==='bridge')this.door.bridge=0;
  }
  release(){
    if(!this.holding)return false;
    return this.act();
  }
  another(){
    if(this.task!=='pick')return false;
    this.moveTo((this.to%3+1) as Scenery);return true;
  }
  private moveTo(place:Scenery){
    this.from=this.train.distance;this.to=place;
    this.begin('ride',Math.abs(this.from-place)>1?2.43:1.68);this.play('wheel');
  }
  get echoing(){return this.anim==='call'&&this.taps.length<4&&this.since<this.delay;}
  act(){
    if(this.echoing){
      if(this.since-this.taps.at(-1)!<.087)return false;
      this.knocks++;this.taps.push(this.since);this.play('tap');
      this.delay=this.since+.39;this.length=this.delay+this.since+.99;
      return true;
    }
    switch(this.task){
      case 'ring':this.knocks++;this.begin('call',1.38);this.taps=[0];this.play('tap');break;
      case 'pane':this.door.mark=this.favor;this.begin('touch',.72);this.play('tap');break;
      case 'bridge':this.begin('reach',1.06);break;
      case 'knob':this.begin('release',2.29);break;
      case 'left':case 'right':this.begin('punch',.56);break;
      case 'handle':this.moveTo(1);break;
      case 'pick':this.begin('print',1.05);break;
      case 'post':this.begin('send',1.73);this.play('fly');break;
      default:return false;
    }
    return true;
  }
  private finish(motion:Motion){
    this.anim=undefined;
    switch(motion){
      case 'call':
        if(this.chapter==='well')this.say(['old','less','echo','hush'],'pane');
        else this.say(['caught','both'],'knob');
        break;
      case 'touch':this.say(this.favor===1?['ladle','hot','cool']:['guess','palm','left'],'bridge');break;
      case 'reach':this.say(['road','ask'],'finished');break;
      case 'release':this.say(['welcome','back','again','run'],'finished');break;
      case 'punch':
        this.train.punched++;this.train.press=0;
        if(this.train.punched===1)this.cut('right');else this.say(['what'],'handle');
        break;
      case 'ride':this.say([landscape[this.to]],'pick');break;
      case 'print':this.train.stamp=this.to;this.cut('post');break;
      case 'send':this.say(['rush','slowly','next'],'finished');break;
    }
  }
  tick(dt:number){
    if(!(dt>0)||!Number.isFinite(dt))return;
    this.age+=dt;this.since+=dt;
    const d=this.door,c=this.train;
    d.age=c.age=this.age;
    if(this.holding){
      this.hold+=dt;this.drag(this.hold/1.07);
      const amount=ease(this.grip);
      if(this.step==='knob')d.knob=.78*amount+Math.sin(this.hold*27)*amount*.048;
      if(this.step==='bridge')d.bridge=.61*amount;
      if(this.step==='post')c.post=.23*amount;
      if(this.step==='handle')c.handle=.61*amount;
    }
    const anim=this.anim;
    if(!anim)return;
    const t=clamp(this.since/this.length);
    const cross=(n:number)=>this.prev<n&&t>=n;
    if(anim==='call'){
      d.reply=d.ring=0;
      for(const at of this.taps){
        d.ring=Math.max(d.ring,pulse((this.since-at)/.243));
        d.reply=Math.max(d.reply,pulse((this.since-at-this.delay)/.265));
        if(this.since-dt<at+this.delay&&this.since>=at+this.delay)this.play('answer');
      }
      const beat=clamp(1-(this.length-this.since)/.99);
      const earlier=clamp(1-(this.length-this.since+dt)/.99);
      if(this.chapter==='well'){
        d.bridge=1-ease((beat-.11)/.82);
        if(earlier<.42&&beat>=.42)this.play('step');
      }else{
        d.knob=-.48*pulse((beat-.37)/.59)+.07*Math.sin(beat*42)*pulse((beat-.49)/.43);
        if(earlier<.58&&beat>=.58)this.play('rattle');
      }
    }else if(anim==='touch'){
      d.mist=1-.54*ease(t);d.reply=pulse((t-.19)/.81);
      if(cross(.36))this.play('answer');
    }else if(anim==='reach'){
      const at=.61*ease(this.grip);
      d.bridge=at+(1-at)*ease(t);
      d.reply=pulse((t-.62)/.38);d.ring=d.reply*.4;
      if(cross(.27)||cross(.58))this.play('step');
      if(cross(.75))this.play('answer');
    }else if(anim==='release'){
      const at=.78*ease(this.grip);
      d.knob=at*(1-ease(t/.22))+(1-at)*.6*pulse(t/.21)-.79*pulse((t-.16)/.45);
      d.open=ease((t-.32)/.68);
      if(cross(.26))this.play('latch');
      if(cross(.38))this.play('open');
    }else if(anim==='punch'){
      c.press=pulse(t);
      if(cross(.46))this.play('hole');
    }else if(anim==='ride'){
      c.distance=this.from+(this.to-this.from)*ease(t);
      c.handle=.61*ease(this.grip)*(1-t)+ease(t);
      if(cross(.85))this.play('tinkle');
    }else if(anim==='print'){
      if(cross(.51)){c.stamp=this.to;this.play('stamp');}
    }else if(anim==='send'){
      const at=.23*ease(this.grip);
      c.post=at+(1-at)*ease(t);
      if(cross(.78))this.play('tinkle');
    }
    this.prev=t;
    if(t===1)this.finish(anim);
  }
}
