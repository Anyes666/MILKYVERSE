import story from '../art/starfall/catch-script.json' with {type:'json'};
import {characters,isCharacter,type CharacterId,type StarId} from './characters.ts';
import type {Adventure,Controls,Foe,Signal} from './simulation.ts';
import type {RainStage} from './rainStage.ts';
import {distance,facing,type Point} from './world.ts';
import {meadow} from './nightRun.ts';

export type StartBeat='bowl'|'signature';
export type CatchPhase=StartBeat|'guard'|'home';
export const rent=story.shop;
const descriptions:Record<StarId,[string,string]>={
  sunny:['两只伞各抢了半张放晴申请。让晴铃把一滴雨弹到另一只伞上。','雨珠弹跳'],
  eve:['泠汐带来一篮迟开的花。先用水沾湿小伞，再让伊芙琳把水珠折成光。','雨里折光'],
  verna:['薇尔娜还想多站一班。请她留下三把影剑，再由澪亲手唤出每一把。','三把影剑'],
  peach:['星柚请桃绒加固外套。桃绒织好护盾，接下雨点，让绒线弹回去。','丝线回弹'],
  aster:['星柚点名，小满盯梢。换阿鼠上场，看小满会不会追上移动的伞。','小满追击'],
  shiori:['顺着杏橙色的线，找到藏信的那把伞。栞盖印，再让晴铃亲手拆信。','收到回信'],
  mio:['米露点起星灯。趁灯还没转好，让澪打中小伞，替她抢回两秒。','交班提前'],
  milu:['米露想替女王站一次岗。先点亮橡果星灯，再让瑟琳娜迎上落雨。','星灯挡雨'],
  serenna:['知更鸟不肯落脚。请晴铃打湿伞面，再让瑟琳娜把水滴冻成小桥。','水滴成桥']
};
export function lessonCard(id:StarId){
  const deck=story.cases[id],partner=deck.partner;
  if(!isCharacter(partner)||partner===id)throw Error('无效搭档');
  const [summary,task]=descriptions[id];
  return {...deck,partner,summary,task};
}

type Spot=Point&{y:number};
type Instruction={hint:string;act?:string;switchTo?:CharacterId};
const short=(id:CharacterId)=>id==='mio'?'澪':id==='shiori'?'栞':id==='mouse'?'阿鼠':characters[id].name;
const swing=1.65;
const limit=(n:number)=>Math.max(0,n);

/** These lessons observe the real combat signals and results of one fixed
 * step. Pressing a key, aiming or playing an animation alone earns nothing. */
export class CatchLesson {
  private readonly g:Adventure;
  private readonly n:RainStage;
  readonly id:StarId;
  readonly pair:ReturnType<typeof lessonCard>;
  readonly lamp:Spot;
  phase:CatchPhase;
  private next=.58;
  private pending?:{phase:CatchPhase;after:number};
  private clock=0;
  private cursor=0;
  private previousMilu=0;
  private sealed=false;
  private moist=false;
  private spoken=false;
  private message='';
  private hideAt=0;
  private retryAt=0;
  private blades=0;
  private serial=0;
  private wet=new Set<string>();
  private hunted=new Set<string>();
  private lastSwords=0;
  private spokenAt=-10;
  wave=1;
  private continuing=false;
  wicks=3;
  breaks=0;
  guardHits=0;
  constructor(g:Adventure,n:RainStage,phase:StartBeat){
    this.g=g;this.n=n;this.id=n.id;this.phase=phase;this.pair=lessonCard(this.id);
    this.lamp=this.point(0,-3.05);
    this.enter(phase);
  }
  private point(x:number,z:number):Spot{
    const {cameraYaw,world}=this.g,c=Math.cos(cameraYaw),s=Math.sin(cameraYaw);
    const a=meadow.x+c*x+s*z,b=meadow.z+c*z-s*x;
    return {x:a,z:b,y:world.ground(a,b)};
  }
  private spawn(i:number,total:number):Foe{
    const dx=i-(total-1)*.5,guard=this.phase==='guard';
    const wing=this.pair.num%2?1:-1;
    const p=!guard?this.point(dx*1.61,-.18):this.wave===1?this.point(dx*2.9,.9):
      this.wave===2?this.point(wing*(i===0?-4.9:i===1?4.6:1.9),i===0?-.9:i===1?-.15:3.7):
      this.point(wing*dx*2.45,i===1?3.35:1.5);
    const hp=this.phase==='bowl'?520:guard?(this.wave===1?91:this.wave===2?92:i===1?175:61):290;
    return {...p,id:'rain-pair-'+(++this.serial),kind:'wisp',yaw:this.g.cameraYaw+Math.PI,
      max:hp,health:hp,mode:'pursue',clock:0,attack:'seed',phase:1,count:0,struck:false,flash:0,origin:{...p},
      wetUntil:0,markUntil:0,spreadAfter:0,refractAfter:0,awayTime:0};
  }
  private enter(phase:CatchPhase){
    const g=this.g,n=this.n,h=g.hero;
    this.pending=undefined;this.phase=phase;this.next=phase==='guard'?(this.wave===1?1.7:1.1):.62;
    this.blades=0;this.lastSwords=0;
    n.squall=null;
    if(phase==='home'){
      n.foes=[];n.score=this.breaks;n.dawn=1;g.sound('chime',this.lamp);
      this.flash('灯还亮着，回去吧',1);return;
    }
    if(this.continuing&&phase==='guard'){
      this.continuing=false;this.wicks=Math.min(3,this.wicks+1);
      const total=this.wave===2?2+this.pair.num%2:3;
      n.foes=Array.from({length:total},(_,i)=>this.spawn(i,total));
      for(const id of g.party.state.order){
        const m=g.party.state.members[id];
        m.skillCd=0;
        m.energy=Math.min(characters[id].cost,m.energy+26);
      }
      g.party.switchCd=0;this.flash(this.wave===2?'两边都有伞！':'大伞藏在后面',1.6);return;
    }
    // Starting a fresh exercise clears the loaned party's skill state,
    // not the player's travel cooldowns, moves or training.
    g.combat.clear();g.echoCooldown=0;g.party.switchCd=0;
    g.busy=null;g.combo=0;g.dodging=0;g.waitingAttack=false;
    for(const id of g.party.state.order){
      const m=g.party.state.members[id];
      m.burstCd=m.skillCd=0;m.energy=characters[id].cost;
    }
    g.teleport(this.point(0,phase==='guard'?-1.9:-1.95));h.yaw=g.cameraYaw;h.speed=0;h.clip='Idle';
    const total=phase==='guard'?(this.wave===1?2:this.wave===2?2+this.pair.num%2:3):phase==='signature'&&(this.id==='sunny'||this.id==='aster')?2:1;
    n.foes=Array.from({length:total},(_,i)=>this.spawn(i,total));
    if(phase==='guard')this.wicks=3;
    this.retryAt=this.clock+.45;
  }
  private flash(text:string,duration=1.4){
    this.message=text;this.hideAt=this.clock+duration;
  }
  get caption(){return this.clock-this.spokenAt<3.25?this.pair.catch:undefined;}
  get feedback(){return this.clock<this.hideAt?this.message:'';}
  get assisted(){return this.phase==='bowl';}
  get gold(){return !!this.n.squall&&this.n.squall.left<=(this.assisted?.76:.31)+1e-8;}
  get close(){return !!this.n.squall&&distance(this.n.squall,this.g.hero)<=2.3;}
  get fill(){return this.n.squall?1-this.n.squall.left/swing:0;}
  get counts(){return this.phase==='guard'?this.wicks:this.id==='verna'&&this.phase==='signature'?this.blades:0;}
  get label(){
    if(this.pending&&this.pending.phase!==this.phase)return this.feedback;
    switch(this.phase){
      case 'bowl':return this.g.combat.lantern.catchBeat?'接住余响':'跟我敲碗';
      case 'signature':return this.pair.task;
      case 'guard':return ['守灯 · 初雨','守灯 · 夹击','守灯 · 回潮'][this.wave-1];
      case 'home':return '两个人的回音';
    }
  }
  get time(){
    const beat=this.g.combat.lantern.catchBeat;
    if(beat)return (Math.ceil(beat.left*10)/10).toFixed(1)+'秒';
    if(this.phase==='guard')return this.wicks+' 芯';
    if(this.phase==='signature'&&this.id==='verna')return this.blades+' / 3';
    return this.phase==='bowl'?'一':'二';
  }
  get canRestart(){return !this.pending&&this.phase!=='home'&&this.clock>this.retryAt;}
  restart(){
    if(!this.canRestart)return;
    this.enter(this.phase);this.flash('这一拍，重新来');
  }
  private success(text:string,phase:CatchPhase){
    if(this.pending)return;
    const g=this.g;
    this.n.squall=null;this.pending={phase,after:this.clock+.92};
    this.flash(text,.95);g.sound('chime');
    if(!this.spoken){
      this.spoken=true;this.spokenAt=this.clock;
      g.stars.onLine(this.pair.catch.who,this.pair.catch.text);
    }
  }
  private answer(){
    const g=this.g,n=this.n;
    if(this.assisted&&g.character!==this.pair.partner){
      this.flash('先让'+short(this.pair.partner)+'来敲碗');return;
    }
    if(!this.close){this.flash(n.squall?'要站进圈里敲':'等红圈出现');return;}
    if(!this.gold){this.flash('稍早了，再敲一次',.55);return;}
    g.combat.lantern.armCatch();
    g.combat.gain(g.character,12);
    g.sound('reply',n.squall!,'回声招架',12);
    n.squall=null;this.next=2.25;
    this.flash('敲准了，轮到搭档了！');
  }
  before(input:Controls){
    const g=this.g,c=g.combat,n=this.n;
    this.cursor=g.signals.length;
    if(this.pending||this.phase==='home')return;
    if(input.press.has('bowl')&&(this.phase==='guard'||this.assisted&&!c.lantern.catchBeat))this.answer();
    if(this.phase!=='signature')return;
    this.previousMilu=g.party.state.members.milu.skillCd;
    this.lastSwords=c.star.swords;
    this.sealed=n.foes.some(e=>c.star.sealed(e));
    this.wet.clear();this.hunted.clear();
    for(const e of n.foes){
      if(e.wetUntil>g.now)this.wet.add(e.id);
      if(c.star.hunted(e))this.hunted.add(e.id);
    }
    this.moist=this.wet.size>0;
  }
  private accomplished(signals:Signal[]){
    const g=this.g,n=this.n,c=g.combat,id=g.character;
    const effect=(label:string)=>signals.some(s=>s.type==='star'&&s.source===this.id&&s.label===label);
    const hit=(who:CharacterId)=>signals.some(s=>s.type==='hit'&&s.source===who&&s.value>0);
    switch(this.id){
      case 'sunny':return effect('bounce')&&hit('sunny');
      case 'eve':return this.moist&&id==='eve'&&signals.some(s=>s.type==='reaction'&&s.label==='折光共鸣')&&hit('eve');
      case 'verna':
        if(effect('skill')&&c.star.swords===3)this.blades=0;
        if(c.star.swords<this.lastSwords&&signals.some(s=>s.type==='star'&&s.label==='echo'&&s.source==='verna'&&s.target)){
          if(id==='mio')this.blades++;else this.blades=0;
        }
        return this.blades>=3;
      case 'peach':return effect('thorn')&&hit('peach')&&signals.some(s=>s.type==='block'&&s.value>0&&s.label.includes('绒线'));
      case 'aster':return id==='mouse'&&hit('aster')&&signals.some(s=>s.type==='star'&&s.label==='pounce'&&s.target&&this.hunted.has(s.target));
      case 'shiori':return id==='sunny'&&this.sealed&&effect('ink')&&hit('sunny');
      case 'mio':return id==='mio'&&this.previousMilu>0&&effect('skill')&&hit('mio')&&g.party.state.members.milu.skillCd<this.previousMilu-.001;
      case 'milu':return id==='serenna'&&signals.some(s=>s.type==='block'&&s.value>0&&s.label.includes('星灯'));
      case 'serenna':return id==='serenna'&&effect('skill')&&hit('serenna')&&n.foes.some(e=>this.wet.has(e.id)&&c.star.frozen(e));
    }
  }
  private rain(dt:number){
    const g=this.g,n=this.n,h=g.hero,guard=this.phase==='guard';
    const shield=this.id==='peach'||this.id==='milu';
    if(this.phase==='signature'&&!shield||this.assisted&&g.combat.lantern.catchBeat)return;
    if(!n.squall){
      if((this.next-=dt)>0)return;
      const p=guard?this.lamp:h;
      n.squall={x:p.x,y:g.world.ground(p.x,p.z),z:p.z,left:swing};
      g.sound('tell',p,'seed');
      return;
    }
    const q=n.squall;
    if((q.left-=dt)>1e-8)return;
    g.sound('slam',q);n.spark(q,'strike');
    if(guard){
      const guarded=this.close&&(g.combat.star.wings||g.combat.absorb(8)===0);
      if(!guarded){
        this.wicks--;this.breaks++;
        this.flash('雨打灭了一根灯芯');
        if(!this.wicks){
          this.pending={phase:'guard',after:this.clock+1.1};
          this.flash('重挑灯芯，只重来守灯这一段',1.08);
        }
      }else{this.guardHits++;this.flash('帮灯挡住了');}
    }else if(this.assisted)this.flash('等圈收成金色，再敲碗');
    else if(!this.close)this.flash('站进雨圈里接');
    else if(g.combat.absorb(9)){
      this.flash('这次打在纸伞上，再来');
    }
    n.squall=null;this.next=guard?1.75:1.02;
  }
  step(dt:number){
    const n=this.n,g=this.g,h=g.hero;
    this.clock+=dt;
    if(this.pending){if(this.clock>=this.pending.after)this.enter(this.pending.phase);return;}
    if(this.phase==='home')return;
    for(const e of n.foes){
      if(e.mode==='down')continue;
      e.flash=limit(e.flash-dt);
      const p=this.phase==='guard'?this.lamp:h;
      e.yaw=facing(p.x-e.x,p.z-e.z);
      if(e.mode==='recover'&&(e.clock-=dt)>0)continue;
      e.mode='pursue';
      const d=distance(e,p);
      if(d>1.86&&!e.flash){
        const move=Math.min(d-1.86,dt*1.65);
        e.x+=Math.sin(e.yaw)*move;e.z+=Math.cos(e.yaw)*move;
        e.y=g.world.ground(e.x,e.z);
      }
    }
    const alive=n.foes.filter(e=>e.mode!=='down').length;
    if(this.phase==='guard'&&!alive){
      if(this.wave===3)this.success('碗灯还亮着','home');
      else{
        n.squall=null;this.wave++;this.continuing=true;
        this.pending={phase:'guard',after:this.clock+.9};
        this.flash(this.wicks===3?'灯芯没湿，一起迎下一阵':'补亮一根灯芯',.95);g.sound('collect',this.lamp);
      }
      return;
    }
    this.rain(dt);
    const signals=g.signals.slice(this.cursor);
    if(this.assisted&&signals.some(e=>e.type==='catch'&&e.source===this.pair.partner&&g.character===this.id)){
      this.success('两声合成了一拍','signature');return;
    }
    if(this.phase==='signature'&&this.accomplished(signals)){
      this.success(this.pair.task+' · 做到了','guard');return;
    }
    if(this.phase!=='guard'&&(!alive||this.id==='sunny'&&this.phase==='signature'&&alive===1)){
      this.pending={phase:this.phase,after:this.clock+.72};
      this.flash('再借一把伞，继续试',.75);
    }
    if(this.phase==='signature'){
      // Mistakes don't require waiting a full field cooldown. Keep Milu's
      // original countdown in Mio's exercise so the refund is observable.
      for(const id of g.party.state.order){
        const m=g.party.state.members[id];
        if(!(this.id==='mio'&&id==='milu'))m.skillCd=Math.min(m.skillCd,2.1);
      }
    }
  }
  instruction(touch:boolean):Instruction{
    const g=this.g,c=g.combat,n=this.n,h=g.hero,active=g.character,star=c.star;
    const key=(keyboard:string,label:string)=>touch?'点'+label:'按 '+keyboard;
    const swap=(who:CharacterId):Instruction=>({hint:touch?'点头像换'+short(who):'按 '+(g.party.state.order.indexOf(who)+1)+' 换'+short(who),switchTo:who});
    const strike={hint:touch?'点普攻，接住余响':'按 J 普攻接拍',act:'attack'};
    const block={hint:this.close?(touch?'金圈亮了，点敲碗':'按 G 现在敲碗'):'靠近金圈，站进圈里',act:this.close?'bowl':''};
    if(this.pending||this.phase==='home')return {hint:this.feedback||'接到了'};
    if(this.phase==='bowl'){
      const b=c.lantern.catchBeat;
      if(b)return b.swapped?strike:swap(this.id);
      if(active!==this.pair.partner)return swap(this.pair.partner);
      if(this.gold)return block;
      return {hint:n.squall&&!this.close?'先站回雨圈里':'等红圈收成金色，再敲碗'};
    }
    if(this.phase==='guard'){
      if(this.gold&&this.close)return block;
      if(n.squall&&!this.close&&this.wicks===1)return {hint:'只剩一根灯芯，回碗边接雨'};
      const beat=c.lantern.catchBeat;
      if(beat)return beat.swapped?strike:swap(active===this.id?this.pair.partner:this.id);
      if(active==='mouse'&&(g.party.current.burstCd>0||g.party.current.energy<g.profile.cost))return swap('aster');
      const ready=!g.party.current.burstCd&&g.party.current.energy>=g.profile.cost;
      if(ready)return {hint:key('Q','爆发')+' 清掉灯边雨影',act:'burst'};
      if(distance(h,this.lamp)>2.8)return {hint:'回到碗灯旁，拦住冲过来的伞'};
      return {hint:g.ability<=0?key('E','战技')+' 守住碗灯':'连续普攻，别让雨淋灭灯',act:g.ability<=0?'wave':'attack'};
    }
    const use=(who:CharacterId,goal:string):Instruction=>{
      if(active!==who)return swap(who);
      if(n.target&&distance(n.target,h)>4.2)return {hint:'靠近紫伞再出招'};
      if(g.ability>0)return {hint:short(who)+'的战技还差 '+Math.ceil(g.ability)+' 秒'};
      return {hint:key('E','战技')+' '+goal,act:'wave'};
    };
    const damp=n.foes.some(e=>e.wetUntil>g.now);
    switch(this.id){
      case 'sunny':return use('sunny','让雨滴跳到另一把伞');
      case 'eve':return damp?use('eve','用花钟折光'):use('brook','先打湿伞面');
      case 'verna':return !star.swords?use('verna','留下三把影剑'):active!=='mio'?swap('mio'):
        {hint:key('J','普攻')+' 唤出影剑 '+this.blades+'/3',act:'attack'};
      case 'peach':return star.woven?{hint:n.squall&&!this.close?'回到圈里，接住雨点':'靠近伞，站在圈里等绒线弹回'}:use('peach','织一面盾');
      case 'aster':return n.foes.some(e=>star.hunted(e))?active==='mouse'?{hint:'等小满扑向星柚点名的伞'}:swap('mouse'):use('aster','让小满盯住一把伞');
      case 'shiori':return n.foes.some(e=>star.sealed(e))?active==='sunny'?{hint:key('J','普攻')+' 拆开信',act:'attack'}:swap('sunny'):use('shiori','给雨影盖印');
      case 'mio':return g.party.state.members.milu.skillCd>0?use('mio','给米露抢回两秒'):use('milu','先点起星灯');
      case 'milu':return !star.lit?use('milu','点起星灯'):active==='serenna'?{hint:n.squall&&!this.close?'站进雨圈里':'站在圈里，让灯替你挡雨'}:swap('serenna');
      case 'serenna':return damp?use('serenna','冻住湿伞'):use('sunny','先把雨影打湿');
    }
  }
}
