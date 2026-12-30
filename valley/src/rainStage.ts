import {comboSlot,isStar,isStrike,type CharacterId,type StarId} from './characters.ts';
import {CombatManager} from './combat.ts';
import {CatchLesson,type StartBeat} from './catchLesson.ts';
import {meadow} from './nightRun.ts';
import {maxStamina} from './save.ts';
import type {Adventure,Controls,Foe} from './simulation.ts';
import {distance,facing,type Point} from './world.ts';

export const stageRadius=10.7,mirrorRadius=1.65,squallRadius=2.3,squallWarning=1.45;
export const rainDuration=80,mirrorCount=12;
import {rainWins as rainStars} from './starBook.ts';
export {rainStars};
export interface RainResult {id:StarId;score:number;stars:number;cancelled:boolean}
type Spot=Point&{y:number};
type Splash=Spot&{age:number;kind:'rain'|'dash'|'break'|'strike'|'sun'};
const angle=(a:Point,b:Point)=>facing(b.x-a.x,b.z-a.z);
// Screen up is forward. Steering uses this angle on the ground plane,
// independent of how strongly the camera foreshortens a diagonal.
export const rainBearing=(from:Point,to:Point,cameraYaw:number)=>angle(from,to)-cameraYaw;
function confine(p:Point,r=stageRadius){
  const d=distance(p,meadow);
  if(d>r){
    p.x=meadow.x+(p.x-meadow.x)*r/d;
    p.z=meadow.z+(p.z-meadow.z)*r/d;
  }
}

/** A run borrows the trial party and the normal combat pipeline. Never add
 * these targets to Adventure.foes, where a kill would persist in the valley. */
export class RainStage {
  private g:Adventure;
  private back={x:0,y:0,z:0,yaw:0,stamina:0,dodging:0,invincible:0};
  private seq=0;
  private nextStrike=0;
  private lastEvade=false;
  private cueTime=0;
  private message='';
  private route:Spot[]=[];
  id:StarId='sunny';
  lesson?:CatchLesson;
  fish?:{actor:CharacterId;strike:boolean;cover:boolean;start:number};
  active=false;
  drops=0;
  dashes=0;
  seconds=0;
  chain=0;
  comboLeft=0;
  score=0;
  dawn=0;
  foes:Foe[]=[];
  splashes:Splash[]=[];
  squall:(Spot&{left:number})|null=null;
  onFinish:(result:RainResult)=>void=()=>{};
  constructor(g:Adventure){this.g=g;}
  get cue(){return this.cueTime>0?this.message:'';}
  get home(){return this.drops===mirrorCount;}
  get mirror(){return this.route[this.drops];}
  get preview(){return !this.lesson&&this.drops%4!==3&&!this.foes.length?this.route[this.drops+1]:undefined;}
  get target(){
    let nearest:Foe|undefined;
    for(const e of this.foes)if(e.mode!=='down'&&(!nearest||distance(e,this.g.hero)<distance(nearest,this.g.hero)))nearest=e;
    return nearest;
  }
  private say(text:string){this.message=text;this.cueTime=1.05;}
  private spot(x:number,z:number):Spot{return {x,z,y:this.g.world.ground(x,z)};}
  private splash({x,y,z}:Spot,kind:Splash['kind']){this.splashes.push({x,y,z,kind,age:0});}
  spark(p:Spot,kind:Splash['kind']){this.splash(p,kind);}
  practice(phase:StartBeat){if(this.active)this.lesson=new CatchLesson(this.g,this,phase);}
  practiseWith(actor:CharacterId){
    if(!this.active)return;
    const g=this.g,h=g.hero,p=this.spot(meadow.x,meadow.z);
    const range=Math.min(2.8,Math.max(1.45,g.profile.light.reach-.28));
    const angle=g.cameraYaw-.15;
    g.teleport({x:p.x-Math.sin(angle)*range,z:p.z-Math.cos(angle)*range});
    h.yaw=angle;
    const e:Foe={...p,id:'rain-fish',kind:'wisp',yaw:angle+Math.PI,health:600,max:600,mode:'pursue',
      clock:0,attack:'',phase:1,count:0,struck:false,flash:0,origin:p,wetUntil:0,markUntil:0,
      spreadAfter:0,refractAfter:0,awayTime:0};
    this.foes=[e];this.fish={actor,strike:false,cover:false,start:g.now};
    g.sleeve.setPractice({actor,answer:kind=>{
      const f=this.fish;
      if(!f||this.dawn)return;
      f[kind]=true;this.splash(e,'dash');
      if(f.strike&&f.cover){this.splash(e,'sun');this.dawn=3.3;}
    }});
  }
  private resumeField?:()=>void;
  // Duration-based effects and absolute deadlines belong to one simulation.
  // Save them together. Let the paper fish use its own combat manager and
  // discard the time it advances, as the valley stays paused while we play.
  private pauseField(){
    const g=this.g;
    const {combat,now,heard,heardUntil,combo,comboUntil,pulses,seeds,dancing,
      waitingAttack,actionAge,impactDone,dodgeVector,near}=g;
    g.combat=new CombatManager(g);
    this.resumeField=()=>Object.assign(g,{combat,now,heard,heardUntil,combo,comboUntil,
      pulses,seeds,dancing,waitingAttack,actionAge,impactDone,dodgeVector,near});
  }
  start(id:StarId,paper=false){
    const g=this.g,h=g.hero;
    if(this.active||!isStar(id)||g.night.active||g.inBattle||g.busy||g.activity||g.cart.active||h.mode!=='ground')return false;
    if(paper)this.pauseField();
    this.back={x:h.x,y:h.y,z:h.z,yaw:h.yaw,stamina:h.stamina,dodging:g.dodging,invincible:g.invincible};
    this.id=id;this.active=true;this.seconds=rainDuration;
    this.drops=this.dashes=this.chain=this.score=this.comboLeft=this.cueTime=this.dawn=0;
    this.lastEvade=false;this.foes=[];this.splashes=[];this.squall=null;
    const c=Math.cos(g.cameraYaw),s=Math.sin(g.cameraYaw);
    const point=(x:number,z:number)=>this.spot(meadow.x+c*x+s*z,meadow.z+c*z-s*x);
    // Three opening drops straight ahead. The last approach also points
    // forward so the roof stays in view, clear of the following camera.
    const side=id==='verna'||id==='aster'?-1:1,wing=id==='eve'||id==='aster'?4.6:6.9;
    this.route=[[0,-4.7],[0,.6],[0,6],[6,6],
      [wing,0],[6,-6],[0,-6],[-6,-6],
      [-wing,0],[0,0],[0,-6],[6,-6],[6,1]].map(([x,z])=>point(side*x,z));
    g.inBattle=true;g.near=undefined;g.heard=null;g.dancing=false;
    g.pulses=[];g.seeds=[];g.combat.clear();g.combo=g.dodging=g.invincible=0;g.waitingAttack=false;
    g.teleport(point(0,-9));h.yaw=g.cameraYaw;h.speed=0;h.clip='Idle';h.stamina=maxStamina(g.save);
    g.sound('chime',this.mirror);
    return true;
  }
  aim(action:string){
    if(!this.active||!this.foes.length)return;
    const g=this.g,h=g.hero,e=this.target;
    const reach=isStrike(action)?g.profile[comboSlot[action]].reach:action==='Charged'?g.profile.finish.reach+.35:
      action==='Slam'||action==='Burst'?14:0;
    if(e&&reach&&distance(h,e)<reach+.7)h.yaw=angle(h,e);
  }
  private spawn(){
    const g=this.g,p=this.route[this.drops-1],a=angle(p,meadow);
    const n=this.drops===4?2:3,hp=n===2?54:74;
    this.foes=Array.from({length:n},(_,i):Foe=>{
      const yaw=a+(i-(n-1)*.5)*.73;
      const q=this.spot(p.x+3.3*Math.sin(yaw),p.z+3.3*Math.cos(yaw));
      return {...q,id:'rain-'+(++this.seq),kind:'wisp',yaw:angle(q,g.hero),health:hp,max:hp,
        mode:'pursue',clock:0,attack:'seed',phase:1,count:0,struck:false,flash:0,origin:q,
        wetUntil:g.now+8,markUntil:0,spreadAfter:0,refractAfter:0,awayTime:0};
    });
    // Even if the player practised skills on the way here, both casts
    // are available on arrival. This state belongs to the temporary party.
    g.ability=0;g.party.current.energy=g.profile.cost;g.party.current.burstCd=0;
    this.nextStrike=2.45;this.chain=this.comboLeft=0;
  }
  damage(e:Foe,amount:number,owner:CharacterId,knock=0,origin:Point=this.g.hero){
    if(!e.id.startsWith('rain-'))return false;
    if(!this.active||!this.foes.includes(e)||e.mode==='down'||!(amount>0))return true;
    const g=this.g,value=Math.min(e.health,Math.max(1,Math.round(amount)));
    e.health-=value;e.flash=.18;
    // The paper fish only registers real contacts, never awards a kill.
    if(this.fish){
      e.health=Math.max(1,e.health);
      g.signals.push({type:'hit',x:e.x,y:e.y,z:e.z,label:'',value,source:owner,target:e.id});
      return true;
    }
    g.signals.push({type:'hit',x:e.x,y:e.y,z:e.z,label:'',value,source:owner,target:e.id});
    if(e.health<=0){
      e.mode='down';this.splash(e,'break');g.sound('vanish',e);
      if(!this.lesson){this.score+=120;this.say('雨影消散  +120');}
    }else if(knock){
      const a=angle(origin,e);e.x+=Math.sin(a)*knock;e.z+=Math.cos(a)*knock;
      confine(e,stageRadius-.5);e.y=g.world.ground(e.x,e.z);
    }
    return true;
  }
  private fight(dt:number){
    const g=this.g,h=g.hero;
    if(!this.target){
      this.foes=[];this.squall=null;g.sound('chime',this.mirror);
      return;
    }
    for(const e of this.foes){
      if(e.mode==='down')continue;
      e.flash=Math.max(0,e.flash-dt);e.yaw=angle(e,h);
      if(e.mode==='recover'){
        if((e.clock-=dt)>0)continue;
        e.mode='pursue';
      }
      const d=distance(h,e);
      // Close on a retreating player, hold formation in melee range.
      if(d>2.25&&!e.flash){
        const step=Math.min(d-2.25,dt*1.35);
        e.x+=Math.sin(e.yaw)*step;e.z+=Math.cos(e.yaw)*step;
        e.y=g.world.ground(e.x,e.z);
      }
    }
    if(!this.squall){
      if((this.nextStrike-=dt)<=0){
        this.squall={...this.spot(h.x,h.z),left:squallWarning};
        g.sound('tell',h,'seed');
      }
      return;
    }
    const q=this.squall;
    if((q.left-=dt)>1e-8)return;
    this.splash(q,'strike');g.sound('slam',q);
    if(distance(q,h)<=squallRadius&&g.invincible<=0){
      // A trial cannot trigger the whole-party wipe or reset a field boss.
      const damage=g.combat.absorb(9);
      if(damage){
        h.hp=Math.max(1,h.hp-damage);this.score=Math.max(0,this.score-45);
        this.say('淋湿了  −45');g.sound('hurt',h,g.character,damage);
      }else this.say('护盾挡雨！');
    }else this.say('躲开了！');
    this.squall=null;this.nextStrike=2.6;
  }
  private collect(evade:boolean){
    const g=this.g,p=this.mirror;
    if(this.home){
      this.score+=200+Math.floor(this.seconds*5+1e-8);
      this.dawn=.95;this.splash(p,'sun');g.sound('chime',p);g.sound('collect',p);
      return;
    }
    const bonus=this.comboLeft>0?40:0,delta=100+bonus+(evade?60:0);
    this.chain=bonus?this.chain+1:1;this.comboLeft=2.35;
    this.score+=delta;this.drops++;if(evade)this.dashes++;
    g.hero.stamina=Math.min(maxStamina(g.save),g.hero.stamina+12);
    this.splash(p,evade?'dash':'rain');g.sound(evade?'chime':'collect',p,'',this.chain);
    this.say((evade?'闪避穿镜':bonus?'连收 '+this.chain+' 滴':'接住雨声')+'  +'+delta);
    if(this.drops===4||this.drops===8)this.spawn();
  }
  tick(dt:number,_input:Controls){
    if(!this.active||!(dt>0))return;
    const g=this.g,h=g.hero;
    g.inBattle=true;g.near=undefined;
    if(distance(h,meadow)>stageRadius){
      confine(h);if(h.mode==='ground')h.y=g.world.ground(h.x,h.z);
    }
    for(const s of this.splashes)s.age+=dt;
    if(this.splashes.length&&this.splashes[0].age>1)this.splashes=this.splashes.filter(s=>s.age<=1);
    if(this.fish){
      const e=this.foes[0];
      e.yaw=angle(e,h);e.flash=Math.max(0,e.flash-dt);e.health=e.max;
      if(e.mode==='recover')e.mode='pursue';
      if(!this.dawn)return;
    }
    if(this.dawn>0){
      if(this.dawn<=dt+1e-8)this.finish(true,false);else this.dawn-=dt;
      return;
    }
    if(this.lesson){this.lesson.step(dt);return;}
    this.cueTime-=dt;this.comboLeft=Math.max(0,this.comboLeft-dt);
    if(!this.comboLeft)this.chain=0;
    this.seconds=this.seconds<=dt+1e-8?0:this.seconds-dt;
    // advanceAction can end Evade just after locomotion took its last step.
    const evade=g.busy==='Evade';
    if(this.foes.length)this.fight(dt);
    else if(distance(h,this.mirror)<=mirrorRadius)this.collect(evade||this.lastEvade);
    this.lastEvade=evade;
    if(!this.seconds&&!this.dawn)this.finish(false,false);
  }
  cancel(){if(this.active)this.finish(this.dawn>0,!this.dawn);}
  private finish(won:boolean,cancelled:boolean){
    const g=this.g,b=this.back;
    if(this.fish){g.sleeve.setPractice();this.fish=undefined;}
    this.active=false;this.lesson=undefined;this.foes=[];this.squall=null;this.splashes=[];this.dawn=0;
    g.busy=null;g.combo=0;g.waitingAttack=false;g.inBattle=false;g.combat.clear();g.pulses=[];g.seeds=[];
    g.teleport(b);Object.assign(g.hero,{y:b.y,yaw:b.yaw,stamina:b.stamina,clip:'Idle',speed:0});
    g.invincible=b.invincible;g.dodging=b.dodging;g.near=undefined;
    this.resumeField?.();this.resumeField=undefined;
    this.onFinish({id:this.id,score:this.score,stars:won?rainStars(this.score):0,cancelled});
  }
}
