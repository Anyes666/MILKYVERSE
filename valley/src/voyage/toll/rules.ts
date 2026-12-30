import {limit} from '../base.ts';
import type {Activity,Instructions,Leg,Meter,Orders,Pose,Sound} from '../base.ts';
import {captains,falseWhistle,gap,gathering,inSweep,lessons,movingPad,onThread,score,spanX,spanZ,start} from './score.ts';
import type {Spot,Stroke} from './score.ts';
import {lanternAnswers} from '../../lanternCombat.ts';

const titles=['开门','对灯','合奏'];
const sustain=24;
const here=(p:Spot)=>({x:p.x,z:p.z});
type Counter=''|'护灯'|'借晴'|'定针'|'守门'|'穿针'|'接哨'|'辨哨'|'退件'|'交班'|'挡石'|'护火';

export class Toll implements Activity {
  readonly leg:Leg;
  readonly guide:Instructions;
  readonly strokes:Stroke[];
  readonly finale:boolean;
  readonly full:boolean;
  readonly captain:string;
  ticks=0;
  status:Activity['status']='playing';
  slot=0;
  sounds:Sound[]=[];
  hero={...start};
  progress=0; // completed round trips
  incoming=0;
  returning=0;
  linked=false;
  held=0;
  stance=0;
  streak=0;
  peak=0;
  sparks=0;
  relays=0;
  perfect=0;
  timing:''|'早'|'合'|'迟'='';
  drops=0;
  points=0;
  flash='';
  flashUntil=0;
  lastHit=-1000;
  injured=-1000;
  lastLink=-1000;
  lastBell=-1000;
  lastPerfect=false;
  guardUntil=-1;
  skillAt=0;
  dashAt=0;
  swapAt=0;
  source:Spot={...start};
  spark=false;
  counter:Counter='';
  counterAt=-1000;
  ward=false;
  misled=false;
  private pinned?:Spot;
  private rendezvous?:Spot;
  private whistle?:Spot;
  private crossed=-1000;
  private swapped=false;
  private relay=false;
  private look=0;
  private moving=false;
  private clip='';
  private clipAt=0;
  private until=0;
  private pressed=-1000;
  private answered=-1000;
  private dashEnd=0;
  private direction={x:0,z:1};
  private steps:Pose[]=[];
  private ribbon:Pose[]=[];
  private frame=0;
  private parked?:Pose;

  constructor(leg:Leg){
    this.leg=leg;
    this.strokes=score(leg);
    this.full=leg.station%4===0;
    this.finale=leg.station===48;
    this.captain=this.finale?'晚饭还热':captains[leg.chapter-1];
    this.guide={
      name:'叩门',act:'叩响',skill:'留影',dash:'闪身',
      intro:this.finale?'家人们一人喊一声。走进金圈，按住叩响接住回答，最后回到桌前。':
        '站进金圈按住叩响，来光触圈就能送回。'+
        (this.full?'合奏时，巧接能挡下一拍红线。':
          leg.chapter===11?'换人可保护下一拍。':
          this.stroke.kind==='敲'?'脚下红线亮起，走开或闪身。':lessons[this.stroke.kind]+'。'),
      goal:this.finale?'光落时点按、闪身或换人。合拍十二次，失误不超过三次，至少留影或换人一次。':
        `青圈亮时点叩响，按住时原地闪身。抢拍不能重来。三星需合拍${this.target}次，失误不超3次，至少留影或换人一次。`
    };
  }
  get stroke(){return this.strokes[Math.min(this.progress,this.strokes.length-1)];}
  get travel(){return limit(this.incoming/this.stroke.from);}
  get phase(){return this.stroke.round;}
  get pad(){return this.pinned??movingPad(this.stroke,this.travel);}
  get aux(){return this.rendezvous??movingPad(this.stroke,this.travel,true);}
  get radius(){
    const rider=this.leg.party[this.slot];
    const help=rider.style==='haven'?.12+rider.rank*.013:0;
    return 1.23+help+(this.finale||this.leg.level===0?.18:0)+(this.late?.32:0)+(this.relay&&this.talent==='春潮'?.35:0);
  }
  get near(){return gap(this.hero,this.pad)<=this.radius;}
  get late(){return this.incoming>this.stroke.from+24;}
  get needsKey(){return ['门','线','救','火'].includes(this.stroke.kind);}
  get decoy(){return this.stroke.kind==='信';}
  get falseCall(){return this.stroke.kind==='救'&&[22,24,44].includes(this.leg.station)&&!this.linked;}
  get falseSpot(){return this.decoy?this.aux:(this.whistle??=falseWhistle(this.stroke));}
  get falseRadius(){return this.decoy?this.radius:.92;}
  get showFalse(){return (this.decoy||this.falseCall)&&!this.rejected;}
  get watch(){return this.stroke.kind==='救'&&!!this.parked;}
  get onDuty(){return this.stroke.kind==='救'&&this.linked&&!this.watch&&gap(this.hero,this.aux)<=this.radius;}
  get rejected(){return this.counter==='退件'||this.counter==='辨哨';}
  get steady(){return this.stroke.kind==='火'&&(this.focused&&this.linked||this.relay&&this.talent==='凝风');}
  get protected(){return !!this.counter||this.ward||this.guardUntil>=this.ticks;}
  get carries(){
    return !this.finale&&!!this.next&&(this.leg.chapter===11&&this.swapped||
      this.full&&this.next.round===2&&!!this.counter);
  }
  get hitStep(){return Math.round(this.stroke.from*.61);}
  get answer(){return gathering[Math.min(gathering.length-1,Math.floor(this.progress/2))];}
  get talent(){return lanternAnswers[this.leg.party[this.slot].id];}
  get ready(){
    if(this.needsKey||this.stroke.kind==='班')return this.linked;
    if(this.stroke.kind==='雨')return this.held>=sustain||this.spark;
    if(this.stroke.kind==='盾')return this.held>=sustain||this.guardUntil>=this.ticks||this.counter==='挡石';
    return true;
  }
  get next(){return this.strokes[this.progress+1];}
  get bonus(){return !this.needsKey&&!this.decoy&&!this.spark;}
  get charge(){return this.stroke.kind==='盾'||this.stroke.kind==='雨';}
  get target(){return this.finale?12:12+2*this.leg.level;}
  get beatWindow(){
    const wind=this.relay&&this.talent==='凝风';
    if(this.finale)return wind?19:11;
    return 17-this.leg.level+(wind?6:0)+(this.counter?3:0);
  }
  // The view advertises the next input step, including both edges of the window.
  get cue(){
    if(this.finale||this.returning||this.misled||!this.ready||!this.near||this.timing)return '';
    const left=this.stroke.from-this.incoming-1;
    if(Math.abs(left)<=this.beatWindow)return this.focused&&this.ticks+1>=this.dashAt?'闪身':'点叩响';
    return left>0&&this.incoming>=this.hitStep?'等青圈':'';
  }
  get focused(){
    // A quick tap at the front of a widened window must last until landing.
    return this.stance>0||this.ticks-this.answered<14||this.timing==='合'&&this.incoming<=this.stroke.from;
  }
  private pop(line:string,duration=42){this.flash=line;this.flashUntil=this.ticks+duration;}
  private animate(clip:string,time:number){this.clip=clip;this.clipAt=this.ticks;this.until=this.ticks+time;}
  private fumble(message:string){
    this.streak=0;this.drops++;
    this.sounds.push('miss');this.pop(message);
  }
  private trick(move:Counter){
    if(this.counter)return;
    this.counter=move;
    this.counterAt=this.ticks;
    this.sounds.push('reveal');
    this.pop(move+(this.carries?' · 下拍护送':this.incoming<this.hitStep&&this.stroke.warning?' · 红线可穿':' · 巧接'),33);
  }
  private contact(){
    if(this.stroke.kind==='救')this.rendezvous=this.aux;
    this.linked=true;
    this.misled=false;
    this.lastLink=this.ticks;
    this.sounds.push('pick');
    this.pop(this.stroke.kind==='门'?'一人守一门':this.stroke.kind==='火'?'护好火种':this.stroke.kind==='班'?'接班！':'接住了',26);
  }
  private summon(){
    // Re-run the actor's last route at double speed. A replay can latch
    // the second gate even if the player cast after running through it.
    this.ribbon=[...this.steps,this.pose()];
    this.frame=0;
    if(this.returning)return;
    this.relay=true;
    const kind=this.stroke.kind;
    if(kind==='班'&&!this.linked)this.contact();
    if(kind==='针'&&this.near&&!this.pinned){
      this.pinned=this.pad;
      this.trick('定针');
    }
    if((kind==='门'||kind==='救')&&!this.parked&&gap(this.hero,this.aux)<=this.radius)this.park(this.pose());
  }
  private park(p:Pose){
    this.parked={...p,clip:'Offer',age:0,yaw:Math.atan2(this.pad.x-p.x,this.pad.z-p.z)};
    if(!this.linked)this.contact();
    this.trick(this.stroke.kind==='救'?'接哨':'守门');
  }
  private replay(){
    for(let j=0;j<2&&this.frame<this.ribbon.length;j++){
      const p=this.ribbon[this.frame++];
      if(!this.returning&&!this.parked&&(this.stroke.kind==='门'||this.stroke.kind==='救')&&gap(p,this.aux)<=this.radius)
        this.park(p);
    }
  }
  private controls(i:Orders){
    const t=this.ticks;
    const swap=i.slot!==undefined&&Number.isInteger(i.slot)&&i.slot>=0&&i.slot<4&&i.slot!==this.slot&&t>=this.swapAt;
    if(swap||i.cast&&t>=this.skillAt){
      if(swap&&!this.returning)this.swapped=true;
      this.summon();
      if(swap){
        this.slot=i.slot!;
        this.swapAt=t+30;
        this.sounds.push('switch');
        this.animate(this.finale?'Greet':'Slam',16);
      }else{
        this.skillAt=t+72;
        this.sounds.push('cast');
        this.animate(this.finale?'Greet':'Burst',24);
      }
      this.guardUntil=t+(this.talent==='护月'?47:24);
      this.pressed=t;
    }
    let x=i.x,z=i.z;
    const evade=i.evade&&t>=this.dashAt;
    if(evade){
      // A neutral tap is an in-place parry, including on touch screens.
      this.direction={x,z};this.dashEnd=t+10;this.dashAt=t+35;
      this.guardUntil=t+19;this.pressed=t;
      this.animate('Evade',13);this.sounds.push('dodge');
    }
    const dash=t<this.dashEnd;
    if(dash)({x,z}=this.direction);
    const speed=(dash?.265:.144)/Math.max(1,Math.hypot(x,z));
    if(i.press)this.answered=this.pressed=t;
    // Leave a thumb time to move from knock to parry after a full charge.
    else if(!i.act&&this.stance>=sustain&&this.charge&&this.held>=sustain)this.answered=t;
    this.stance=i.act?this.stance+1:0;
    const gale=this.stroke.kind==='火'&&!this.returning&&this.incoming<this.stroke.from&&!dash&&!this.steady;
    this.hero.x+=x*speed+(gale?.037*this.stroke.sign:0);
    this.hero.z+=z*speed;
    const edge=Math.max(1,Math.hypot(this.hero.x/spanX,this.hero.z/spanZ));
    this.hero.x/=edge;this.hero.z/=edge;
    this.moving=Math.hypot(x,z)>.12;
    if(this.moving)this.look=Math.atan2(x,z);
    this.replay();
    return evade&&!this.moving&&this.focused?'parry':i.press?'knock':'';
  }
  private defend(answer:'parry'|'knock'|''){
    const s=this.stroke,t=this.ticks;
    const dash=t<this.dashEnd;
    // A false reply sticks to the player. Return it with a dash even if
    // already out of the red circle. A real paw also clears a false whistle.
    if(this.showFalse){
      const inside=gap(this.hero,this.falseSpot)<=this.falseRadius;
      if(dash&&(inside||this.misled)){
        this.misled=false;this.trick(this.decoy?'退件':'辨哨');
      }else if(inside&&!this.misled&&(this.falseCall||this.focused)){
        this.misled=true;
        this.sounds.push('miss');this.pop(this.falseCall?'假哨 · 找蓝爪或闪身':'假信 · 闪身退件',34);
      }
    }
    if(s.kind==='线'&&!this.linked&&dash&&this.moving&&!this.near&&onThread(this.aux,this.pad,this.hero)){
      this.contact();this.trick('穿针');
    }
    if(!this.decoy&&gap(this.hero,this.aux)<=this.radius){
      if(!this.linked&&this.needsKey){
        if(s.kind==='门')this.crossed=t;
        else this.contact();
      }else if(this.bonus){
        this.sparks++;this.spark=true;this.sounds.push('pick');this.lastLink=t;
        if(s.kind==='班'){
          if(!this.linked)this.contact();
          this.trick('交班');
        }else if(s.kind==='雨')this.trick('借晴');
        else if(s.kind==='敲')this.trick('护灯');
      }
    }
    if(s.kind==='火'&&this.linked&&this.stance>=12)this.trick('护火');
    if(s.kind==='盾'&&this.near&&this.guardUntil>=t&&this.incoming>=this.hitStep)this.trick('挡石');
    if(this.incoming===this.hitStep&&inSweep(s,this.hero)){
      if(this.protected){
        if(this.guardUntil>=t)this.sparks++;
        this.sounds.push('hit');this.pop(this.ward?'接力挡下红线':'借力穿过',24);
      }else{
        this.fumble('红线亮起时闪身');
        this.injured=t;this.animate('Hurt',13);
      }
    }
    if(this.near&&this.focused)this.held++;
    else this.held=0;
    // Before the sweep, starting a hold and actually defending are free.
    // Other neutral parries commit the beat, even if the cooldown expires.
    const defense=this.counterAt===t&&this.rejected||this.incoming<=this.hitStep&&this.guardUntil>=t+this.hitStep-this.incoming&&
      (s.kind==='盾'||inSweep(s,this.hero));
    const attempt=answer==='parry'?!defense:answer==='knock'&&this.incoming>this.hitStep;
    if(attempt&&!this.finale&&!this.timing&&this.near&&this.ready&&!this.misled){
      const diff=this.incoming-s.from;
      this.timing=diff < -this.beatWindow?'早':diff>this.beatWindow?'迟':'合';
      if(this.timing==='早')this.pop('早了 · 下拍等青圈',30);
    }
    if(this.incoming===s.from+25)this.fumble('落在原地了，补接就好');
    if(this.incoming>=s.from&&this.ready&&this.near&&this.focused)this.send();
  }
  private send(){
    const t=this.ticks,rider=this.leg.party[this.slot];
    if(this.misled)this.fumble('假信未退');
    this.returning=this.stroke.back;
    this.source=here(this.pad);
    const sharp=this.finale?t-this.pressed<=this.beatWindow&&this.incoming-this.stroke.from<=this.beatWindow:
      this.timing==='合'&&!this.misled&&this.incoming-this.stroke.from<=this.beatWindow;
    this.lastPerfect=sharp;
    if(sharp)this.perfect++;
    if(this.relay)this.relays++;
    this.peak=Math.max(this.peak,++this.streak);
    const power=rider.style==='ember'?rider.rank*6+80:0;
    this.points+=660+power+Math.min(this.streak,20)*13+(sharp?405:0)+(this.relay?this.talent==='连灯'?300:150:0)+(this.spark?110:0);
    this.lastHit=t;
    this.look=Math.atan2(-this.hero.x,7.6-this.hero.z);
    this.animate(this.finale?'Offer':sharp?'Burst':this.relay?'Slam':this.progress%2?'Bash':'Knock',26);
    this.sounds.push(this.finale?'pick':sharp?'burst':'hit');
    this.pop(this.finale?this.progress%2?this.answer[0]+' · 到家了':this.answer[0]:this.misled?'假信未退 · 下次闪身':
      sharp?this.counter?this.counter+' · 合拍！':this.relay?this.talent+' · 合拍！':'合拍！':
      this.timing==='早'?'早了 · 接住了':this.incoming>this.stroke.from?'补接成功':this.relay?'双人合奏':this.streak+' 连响',
      this.finale?this.stroke.back:25);
  }
  private receive(){
    this.lastBell=this.ticks;
    this.ward=this.carries;
    this.progress++;
    if(this.progress===this.strokes.length){
      this.status='clear';this.sounds.push('gate');
      this.pop(this.finale?'小晚，也到了。':this.leg.clue,120);
      return;
    }
    this.incoming=this.held=0;
    this.linked=this.relay=this.spark=this.misled=this.swapped=false;
    this.counter='';
    this.timing='';
    this.pinned=this.whistle=this.rendezvous=undefined;
    this.crossed=-1000;
    this.parked=undefined;
    if(this.phase!==this.strokes[this.progress-1].round&&this.full&&!this.finale){
      this.pop(this.phase===2?'合奏 · 巧接护下一拍':this.captain+' · '+titles[this.phase],52);
      this.sounds.push('reveal');
    }
  }
  step(input:Orders){
    if(this.status!=='playing')return;
    this.ticks++;
    const answer=this.controls(input);
    if(this.returning){
      if(--this.returning===0)this.receive();
    }else{
      ++this.incoming;
      this.defend(answer);
    }
    this.steps.push(this.pose());
    if(this.steps.length>96)this.steps.shift();
  }
  pose():Pose{
    const busy=this.ticks<this.until;
    return {...this.hero,y:0,slot:this.slot,yaw:this.look,scale:1.14,
      clip:busy?this.clip:this.moving?'Run':this.held>0?this.finale?'Greet':'Charged':'Idle',
      age:busy?(this.ticks-this.clipAt)/60:undefined};
  }
  echo():Pose|undefined{
    if(this.parked)return {...this.parked,age:(this.ticks-this.lastLink)/60};
    return this.frame<this.ribbon.length?this.ribbon[this.frame]:undefined;
  }
  private hint(){
    const s=this.stroke;
    if(this.status==='clear')return this.leg.clue;
    if(this.returning)return this.carries?'下一拍有护送，朝空心圈移动':this.next?'朝下一处空心圈移动':'把最后一声送回去';
    if(this.misled)return this.falseCall?'误接假哨，去碰蓝爪或闪身':'闪身退掉假信，再到金圈叩响';
    if(s.kind==='门'&&!this.linked)return this.ticks-this.crossed<92?'已走过蓝圈，留影能回去守门':lessons.门;
    if(this.falseCall&&!this.rejected)return '跟蓝爪或在爪上换人，避开红色假哨';
    if(s.kind==='班'&&!this.linked)return lessons.班;
    if(this.needsKey&&!this.linked||this.charge&&!this.ready)return lessons[s.kind];
    if(this.finale)return this.progress%2?'送进灯火里 · 按住叩响':this.answer[0]+' · 进金圈按住叩响';
    if(this.timing==='早')return '这拍早了，按住叩响仍能接住';
    if(this.incoming>=s.from+this.beatWindow)return '到金圈按住叩响，还来得及';
    if(this.timing==='合')return '留在金圈，接住这一拍';
    if(this.cue==='闪身')return '松开方向，点闪身合拍！';
    if(this.cue==='点叩响')return '青圈亮了，点一下叩响！';
    if(s.warning&&this.incoming<this.hitStep&&inSweep(s,this.hero)&&!this.counter&&!this.ward)return '移出红线，或亮起时闪身';
    if(s.kind==='火'&&!this.steady)return '按住叩响抵住风，回金圈';
    if(this.onDuty&&!this.counter)return '换人守哨挡红线，或直接回金圈';
    if(s.kind==='针'&&!this.pinned)return lessons.针;
    if(this.near&&this.focused&&this.charge)return '别松手，青圈亮时原地闪身';
    if(this.near&&this.bonus&&s.from-this.incoming>82&&s.kind==='敲')return '顺路拾灯花加分，回金圈叩响';
    if(this.near)return this.focused?'青圈亮时原地闪身合拍':'按住叩响可接光，等青圈点按能合拍';
    if(this.linked||this.counter)return '回到金圈按住叩响';
    return lessons[s.kind];
  }
  meter():Meter{
    const n=this.strokes.length;
    const name=this.finale?this.answer[0]:this.full?this.captain:this.leg.token;
    const full=this.perfect>=this.target&&this.drops<=3&&this.relays>0;
    const done=this.status==='clear';
    return {
      // An unclaimed arrival earns no route credit, even after a long pause.
      progress:done?1:(this.progress+(this.returning?1-this.returning/(this.stroke.from+this.stroke.back):0))/n,
      score:Math.min(this.points+this.sparks*75,99999),stars:!done?0:full?3:this.drops<=12?2:1,
      power:limit(1-(this.skillAt-this.ticks)/72),
      aim:name.slice(0,9)+' '+this.progress+'/'+n,hint:this.hint(),
      flash:this.flashUntil>this.ticks?this.flash:undefined
    };
  }
  probe(){
    return {captain:this.captain,verse:this.phase,stroke:this.progress,count:this.strokes.length,
      kind:this.stroke.kind,hero:here(this.hero),pad:this.pad,aux:this.aux,linked:this.linked,
      returning:this.returning,landing:this.stroke.from-this.incoming,streak:this.streak,
      perfect:this.perfect,relays:this.relays,drops:this.drops,counter:this.counter,ward:this.ward,misled:this.misled};
  }
}
export const create=(leg:Leg)=>new Toll(leg);
