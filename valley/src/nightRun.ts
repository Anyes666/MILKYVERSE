import type {Adventure,Controls,Foe} from './simulation.ts';
import {isStrike,comboSlot,type CharacterId} from './characters.ts';
import {distance,facing,type Point} from './world.ts';

// The meadow southwest of 留声石环 has no solid footprint within 13 m.
export const meadow={x:61,z:155};
export const nightRadius=10.7, catchRadius=2.05, goldTime=.68;
export const lampNames=['灶边小灯','渡口风灯','团圆花灯'];
const aimAt=(a:Point,b:Point)=>facing(b.x-a.x,b.z-a.z);
const offset=(p:Point,a:number,r:number)=>({x:p.x+r*Math.sin(a),z:p.z+r*Math.cos(a)});
type Spot=Point&{y:number};
type Finish='团圆灯到家了'|'灯火熄灭'|'错过归期'|'提前返程';

/** Only ordinary party actions persist. Moths are combat targets but never
 * enter Adventure.foes, the guardian roster, discoveries or the kill journal. */
export class NightRun {
  private g:Adventure;
  private back={x:0,y:0,z:0,yaw:0};
  private heading=0;
  private flightFrom:Spot={...meadow,y:0};
  private flightTo:Spot={...meadow,y:0};
  private lastOwner?:CharacterId;
  private hitAt=-Infinity;
  private handoffAt=-Infinity;
  private attempt=0;
  private cueUntil=0;
  private message='';
  private resultUntil=0;
  private earnedAtStart=0;
  private seq=0;
  storm=false;
  crew=new Set<CharacterId>();
  private seals=0;
  get armor(){return this.seals;}
  isCaptain(e:Foe){return this.storm&&this.round===3&&e===this.foes[0];}
  isArcher(e:Foe){return this.storm&&e===this.foes.at(-1);}
  private breakSeal(e:Foe){
    if(!this.isCaptain(e)||!this.seals)return;
    this.seals--;this.g.sound('chime',e);
    this.say(this.seals?'风甲裂开 · 再接力或敲碗一次':'风甲破碎 · 全力进攻！',1.5);
  }
  onReward:(score:number,rounds:number)=>void=()=>{};
  active=false;
  foes:Foe[]=[];
  lamp:Spot={...meadow,y:0};
  light=100;
  seconds=0;
  score=0;
  round=0;
  cleared=0;
  chain=0;
  bestChain=0;
  flight=0;
  flash=0;
  result:Finish|null=null;
  constructor(g:Adventure){this.g=g;}
  get reason(){
    const g=this.g;
    if(this.active)return '正在巡灯';
    if(g.pending.has('nightReward'))return '上次夜航正在结算';
    if(g.inBattle||g.drum.encore)return '先脱离战斗，再去巡灯';
    if(g.cart.active)return '先下栗壳车，再去巡灯';
    if(g.activity||g.festival.race||g.wildlife.guiding>=0||g.save.supper.parcel==='carrying')
      return '先结束手边的活动，再去巡灯';
    if(g.busy||g.hero.mode!=='ground'||g.world.deep(g.hero.x,g.hero.z))return '在岸上站稳后再出发';
    return '';
  }
  get resultVisible(){return !this.active&&!!this.result&&this.g.now<this.resultUntil;}
  get resultLabel(){
    if(!this.cleared)return '未护送到站';
    if(this.g.save.lantern.earned>=this.earnedAtStart+this.cleared)return '奶花灯签 ×'+this.cleared;
    return this.g.pending.has('nightReward')?'结算中':'灯签未保存';
  }
  get left(){return this.foes.filter(f=>f.mode!=='down').length;}
  get cue(){return this.g.now<this.cueUntil?this.message:'';}
  get close(){return distance(this.lamp,this.g.hero)<=catchRadius;}
  get golden(){return this.foes.some(e=>e.mode==='tell'&&e.clock<=goldTime);}
  get canRing(){return this.golden&&this.g.echoCooldown<=1e-6;}
  get target(){
    const h=this.g.hero;
    return this.foes.filter(f=>f.mode!=='down').sort((a,b)=>distance(a,h)-distance(b,h))[0];
  }
  private say(text:string,duration=1.55){this.message=text;this.cueUntil=this.g.now+duration;}
  private spot(p:Point):Spot{return {x:p.x,z:p.z,y:this.g.world.ground(p.x,p.z)};}
  start(storm=false){
    if(this.reason)return false;
    const g=this.g,h=g.hero;
    this.back={x:h.x,y:h.y,z:h.z,yaw:h.yaw};this.earnedAtStart=g.save.lantern.earned;
    this.storm=storm;this.crew.clear();this.seals=0;
    this.active=true;this.result=null;this.light=100;this.cleared=this.score=this.bestChain=this.chain=0;
    this.flash=this.flight=0;this.round=1;this.attempt++;this.heading=g.cameraYaw;
    this.hitAt=this.handoffAt=-Infinity;this.lastOwner=undefined;
    g.inBattle=true;g.near=undefined;g.heard=null;g.dancing=false;
    g.pulses=[];g.seeds=[];g.combat.clear();g.combo=0;g.waitingAttack=false;
    g.teleport(offset(meadow,this.heading,-4.8));h.yaw=this.heading;
    this.lamp=this.spot(offset(meadow,this.heading,.6));
    this.spawn();this.say(storm?'逆风 · 追击蓝翼，金圈敲碗':'护住奶家的灯火，击退紫色灯蛾',3.5);
    g.sound('chime',this.lamp);
    return true;
  }
  private spawn(){
    const n=this.round+(this.storm?2:1);
    this.seals=this.storm&&this.round===3?2:0;
    this.seconds=32+this.round*4;
    const heading=aimAt(this.g.hero,this.lamp);
    this.foes=Array.from({length:n},(_,i):Foe=>{
      // Enter from the wings, clear of the instruction at the top centre.
      const a=heading+(i-(n-1)*.5)*(this.round===1?2.82:1.44)+Math.sin(this.attempt*3+i)*.22;
      let p=offset(this.lamp,a,5.6+((this.attempt+i)%3)*.83);
      if(distance(p,meadow)>nightRadius-.6)p=offset(meadow,aimAt(meadow,p),nightRadius-.6);
      const hp=(this.storm&&this.round===3&&i===0?155:[0,34,46,59][this.round]+(this.storm?14:0))+(i===n-1&&this.round===3?28:0);
      return {...this.spot(p),id:'night-'+(++this.seq),kind:'wisp',yaw:aimAt(p,this.lamp),
        health:hp,max:hp,mode:'pursue',clock:0,attack:'seed',phase:1,count:0,struck:false,flash:0,
        origin:p,wetUntil:0,markUntil:0,spreadAfter:0,refractAfter:0,awayTime:0};
    });
  }
  aim(action:string){
    if(!this.active||!(isStrike(action)||action==='Slam'||action==='Burst'||action==='Charged'))return;
    const g=this.g,h=g.hero,target=this.target;
    const reach=isStrike(action)?g.profile[comboSlot[action]].reach:action==='Charged'?g.profile.finish.reach+.35:14;
    if(target&&distance(target,h)<reach+.7)h.yaw=aimAt(h,target);
  }
  /** Return true for a handled virtual target, including late projectiles. */
  damage(e:Foe,amount:number,owner:CharacterId,knock=0,origin:Point=this.g.hero){
    if(!e.id.startsWith('night-'))return false;
    if(!this.active||!this.foes.includes(e)||e.mode==='down'||!(amount>0))return true;
    const g=this.g,now=g.now;
    if(now-this.hitAt>4)this.chain=0;
    const pass=this.chain>0&&owner!==this.lastOwner&&now-this.handoffAt>.5;
    this.crew.add(owner);
    if(pass){
      this.handoffAt=now;this.score+=35;
      this.light=Math.min(100,this.light+5);
      this.say('接力合击 · 灯火 +5',1.25);
      g.sound('chime',e);
    }
    this.lastOwner=owner;this.hitAt=now;this.chain++;this.bestChain=Math.max(this.bestChain,this.chain);
    if(pass)this.breakSeal(e);
    const guarded=this.isCaptain(e)&&this.seals>0;
    const power=Math.max(1,Math.round(amount*(guarded?.23:1)*(pass?1.65:1)*(e.mode==='exposed'?1.3:1)));
    const value=Math.min(e.health,power);e.health-=value;e.flash=.16;
    if(knock&&!guarded&&e.health>0){
      let p=offset(e,aimAt(origin,e),knock);
      if(distance(p,meadow)>nightRadius)p=offset(meadow,aimAt(meadow,p),nightRadius);
      Object.assign(e,this.spot(p));
      if(Math.abs(knock)>.3&&e.mode!=='exposed'){
        e.clock=e.mode==='recover'?Math.max(e.clock,.52):.52;e.mode='recover';
      }
    }
    g.signals.push({type:'hit',x:e.x,y:e.y,z:e.z,label:'',value,source:owner,target:e.id});
    this.score+=value+Math.min(10,this.chain);
    if(e.health<=0){e.mode='down';this.score+=50;g.sound('vanish',e);}
    return true;
  }
  private ring(){
    const g=this.g;
    if(!this.golden)return;
    for(const e of this.foes){
      if(e.mode!=='tell'||e.clock>goldTime)continue;
      this.breakSeal(e);e.mode='exposed';e.clock=2.6;
      this.damage(e,17,g.character);
    }
    g.combat.gain(g.character,10);g.sound('chime',this.lamp);
    this.say('碗声震退灯蛾 · 回响 +10');this.score+=40;
  }
  private advance(e:Foe,i:number,dt:number){
    if(e.mode==='down')return;
    const g=this.g;
    e.flash=Math.max(0,e.flash-dt);
    e.clock-=dt;
    if(e.mode==='tell'){
      if(e.clock>0)return;
      const amount=g.combat.absorb(this.round*2+7);
      if(amount){
        this.light=Math.max(0,this.light-amount);this.flash=.45;
        this.chain=0;this.say('灯火 −'+amount+' · 金圈时敲碗');
        g.sound('slam',this.lamp);
      }
      g.combat.beam(e,this.lamp,'#ff7e89',.36);
      // A woven shield can defeat this attacker during absorb().
      if(e.health<=0)return;
      e.mode='recover';e.clock=2.35;e.count++;
      return;
    }
    if(e.clock>0)return;
    e.mode='pursue';
    const d=distance(e,this.lamp);
    if(d<(this.isArcher(e)?5.35:1.38)){
      e.clock=1.8-this.round*.13+i*.07;e.mode='tell';g.sound('tell',e,'seed');return;
    }
    const speed=(.78+.14*this.round+.07*i)*dt*(this.storm?1.22:1);
    e.yaw=aimAt(e,this.lamp)+.27*Math.sin(i+g.now*1.7);
    e.x+=Math.sin(e.yaw)*speed;e.z+=Math.cos(e.yaw)*speed;e.y=g.world.ground(e.x,e.z);
  }
  tick(dt:number,input:Controls){
    if(!this.active)return;
    const g=this.g,h=g.hero;
    g.inBattle=true;g.near=undefined;
    const d=distance(h,meadow);
    if(d>nightRadius){
      const p=offset(meadow,aimAt(meadow,h),nightRadius);
      h.x=p.x;h.z=p.z;
      if(h.mode==='ground')h.y=g.world.ground(h.x,h.z);
    }
    if(g.now-this.hitAt>4)this.chain=0;
    this.flash=Math.max(0,this.flash-dt);
    if(this.flight>0){
      this.flight=this.flight<=dt+1e-8?0:this.flight-dt;
      const u=1-this.flight/2.4,k=u*u*(3-2*u),a=this.flightFrom,b=this.flightTo;
      this.lamp={x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,y:a.y+(b.y-a.y)*k+2.4*Math.sin(Math.PI*u)};
      if(!this.flight)this.spawn();
      return;
    }
    if(input.press.has('bowl')&&g.echoCooldown<=1e-6){
      g.echoCooldown=2.5;g.sound('bowl');this.ring();
    }
    this.foes.forEach((e,i)=>this.advance(e,i,dt));
    // Crossing the ring on the final simulation tick counts. The next tick is already too late.
    this.seconds=this.seconds<=dt+1e-8?0:this.seconds-dt;
    if(this.light<=0){this.finish('灯火熄灭');return;}
    if(!this.left&&this.close){
      this.cleared++;this.score+=100+Math.ceil(this.seconds*3-1e-8);
      g.sound('collect',this.lamp);g.sound('chime',this.lamp);
      if(this.cleared===3){this.score+=this.light*2;this.finish('团圆灯到家了');return;}
      this.round++;this.foes=[];this.flight=2.4;
      this.flightFrom=this.lamp;
      const sign=(this.attempt%2?1:-1)*(this.round===2?1:-1);
      this.flightTo=this.spot(offset(meadow,this.heading+sign*(this.round===2?1.05:1.6),4.65));
      this.say('第 '+this.cleared+' 盏已护送 · 跟紧花灯',2.4);
      this.light=Math.min(100,this.light+12);
      return;
    }
    if(!this.seconds)this.finish('错过归期');
  }
  cancel(){if(this.active)this.finish('提前返程');}
  private finish(result:Finish){
    const g=this.g;
    this.active=false;this.result=result;this.resultUntil=g.now+5.5;
    this.foes=[];this.flight=0;this.flash=0;
    g.busy=null;g.combo=0;g.waitingAttack=false;g.inBattle=false;g.combat.clear();g.pulses=[];g.seeds=[];
    g.teleport(this.back);g.hero.y=this.back.y;g.hero.yaw=this.back.yaw;g.hero.clip='Idle';g.hero.speed=0;g.near=undefined;
    if(this.cleared)this.onReward(this.score,this.cleared);
  }
}
