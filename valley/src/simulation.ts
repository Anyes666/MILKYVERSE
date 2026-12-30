import {Valley,clamp,climbingRadius,distance,deltaAngle,facing,ZONES,waterY,solidAt} from './world.ts';
import type {Plateau,Place,Point,Spawn} from './world.ts';
import {numbers} from './voyage/book.ts';
import {maxStamina} from './save.ts';
import {traversableBounds as bounds,updraft,updraftRadius} from './space.ts';
import type {Change,Journal,Outcome,Progress} from './save.ts';
import {PartyManager} from './party.ts';
import {CombatManager} from './combat.ts';
import {moveFoe,updateEnemies,answerBeat,separateActors,contactGap,seedAtHeight} from './enemy.ts';
import {NutCart} from './nutCart.ts';
import {Fishing} from './fishing.ts';
import {Kitchen} from './kitchen.ts';
import {Wildlife} from './wildlife.ts';
import {Springs} from './springs.ts';
import {Duet} from './duet.ts';
import {deckHalf,railLimit,deckEnd,deckPull,deckMouth} from './world.ts';
import {Relay,newCharm,healFriends,canWear} from './charms.ts';
import {Fireflies} from './fireflies.ts';
import {Regatta,ports} from './regatta.ts';
import {EchoPlay} from './echoPlay.ts';
import {PostOffice} from './postOffice.ts';
import {DrumTrial} from './drum.ts';
import {drawCandidate} from './lantern.ts';
import type {LanternId} from './characters.ts';
import {NightRun} from './nightRun.ts';
import {RainStage} from './rainStage.ts';
import {Sleeve} from './knot/sleeve.ts';
import {StarJourney} from './starJourney.ts';
import {Festival} from './festival.ts';
import {footprints,shaft} from './pedestrians.ts';
import {bellWait,dinnerHost} from './homecoming.ts';
import {stoneVoices} from './supper.ts';
import {inspectBowl,tableStop} from './voyage/pocket/table.ts';
import {chapterPlaces,recruitQuests,recruitReady,type RecruitId} from './story.ts';
import {characters,comboSlot,isStar,isStrike,founders,partyOrder,type CharacterId} from './characters.ts';

export type Key='attack'|'charged'|'wave'|'burst'|'jump'|'dodge'|'use'|'eat'|'bowl'|'cart';
export interface Controls {x:number;z:number;sprint:boolean;press:Set<Key>;held?:Set<Key>;nudge?:number}
export const neutral=():Controls=>({x:0,z:0,sprint:false,press:new Set()});
export type Clip='Idle'|'Run'|'Jump'|'Glide'|'Climb'|'JabL'|'JabR'|'Bash'|'Slam'|'Evade'|'Hurt'|'Burst'|'Charged'|'Cheer'|'Groove';
type Act='JabL'|'JabR'|'Bash'|'Slam'|'Burst'|'Charged'|'Evade'|'Hurt';
export interface Signal {type:string;x:number;y:number;z:number;label:string;value:number;source?:CharacterId;target?:string;yaw?:number}
export interface Foe extends Spawn {y:number;yaw:number;health:number;max:number;mode:'idle'|'pursue'|'tell'|'lunge'|'recover'|'exposed'|'down';clock:number;attack:string;phase:number;count:number;struck:boolean;flash:number;origin:Point;wetUntil:number;markUntil:number;spreadAfter:number;refractAfter:number;awayTime:number}
export interface Pulse extends Point {y:number;radius:number;elapsed:number;hits:Set<string>;source:CharacterId;reach:number;speed:number;damage:number;push:number}
export interface Seed extends Point {y:number;dx:number;dz:number;life:number}
const levelHP={beast:116,wisp:82,boss:1120};
function makeHero(party:PartyManager){return {x:0,y:0,z:0,yaw:Math.PI-.38,get hp(){return party.current.hp;},set hp(value:number){party.current.hp=clamp(value,0,characters[party.id].hp);},stamina:100,vy:0,mode:'ground' as 'ground'|'air'|'glide'|'climb',clip:'Idle' as Clip,speed:0};}
export class Adventure {
  // The currently occupied stretch of the public path. Nothing is written
  // to the world map, so a changing keepsake can't invalidate an old route.
  readonly visitors:(Point&{y:number})[]=[];
  night=new NightRun(this);
  rainStage=new RainStage(this);
  stars=new StarJourney(this);
  readonly sleeve=new Sleeve(this);
  world:Valley;save:Progress;journal:Journal;
  party:PartyManager;combat:CombatManager;hero:ReturnType<typeof makeHero>; places:Place[];
  private partyWork:Promise<void>|null=null;private partyDirty=false;private checkpointAgain=false;
  foes:Foe[]; pulses:Pulse[]=[];seeds:Seed[]=[];signals:Signal[]=[];
  echoCooldown=0;relay:Relay;fireflies:Fireflies;sail:Regatta;duet:Duet;duo:EchoPlay;drum:DrumTrial;festival:Festival;fishing:Fishing;kitchen:Kitchen;wildlife:Wildlife;springs:Springs;
  cart:NutCart;
  office=new PostOffice(this);
  get activity(){return this.office.active||this.office.sailing||this.sail.active||this.duet.active||this.duo.active||this.festival.scene||this.kitchen.active||this.fishing.active||this.springs.active;}
  now=0;cameraYaw=0;dancing=false;busy:Act|null=null;actionAge=0;dodging=0;invincible=0;combo=0;comboUntil=0;
  get character(){return this.party.id;}
  get cooldowns(){return Object.fromEntries(partyOrder.map(id=>[id,this.party.state.members[id].skillCd]));}
  get shellGuard(){return this.combat.shieldTime;}
  heard:Place|null=null;heardUntil=0;
  waitingAttack=false; impactDone=false; dodgeVector={x:0,z:0};cliff:Plateau|null=null;climbYaw=0;
  private pin:string|null=null;
  onTrack:(id:string|null)=>void=()=>{};
  get target(){return this.pin;}
  set target(id:string|null){if(id!==this.pin){this.pin=id;this.onTrack(id);}}
  // A single nearby field interaction competes with ordinary props for F.
  // Keep the rule engine independent of the 3D and browser controllers.
  field?:{goal:()=>Place|undefined;near:(current:Place|undefined)=>Place|undefined;use:(p:Place)=>void;label:(p:Place)=>string};
  area='camp';near:Place|undefined;inBattle=false;uptime=0;combatTime=0;
  pending=new Map<string,Promise<Outcome|undefined>>(); clock:()=>number; onSave:(s:Progress)=>void=()=>{};
  constructor(world:Valley,state:Progress,journal:Journal,clock=()=>Date.now()){
    this.world=world;this.save=state;this.journal=journal;this.clock=clock;
    this.party=new PartyManager(state.party);this.hero=makeHero(this.party);this.combat=new CombatManager(this);
    this.night.onReward=(score,rounds)=>{
      if(rounds>0)this.commit('nightReward',{type:'nightReward',score,rounds,storm:this.night.storm,crew:[...this.night.crew]});
    };
    this.fishing=new Fishing(this);this.kitchen=new Kitchen(this);this.springs=new Springs(this);
    this.cart=new NutCart(this);
    const story=chapterPlaces(world);
    this.places=[...world.data.items.map(p=>p.kind==='lost'?{...p}:p),...story,...this.fishing.places,this.cart.parked,...this.cart.garden];
    for(const p of this.places)world.places.set(p.id,p);
    this.foes=world.data.enemies.map(e=>{const hp=levelHP[e.kind]*(e.id==='warden'?1.55:1);return {...e,y:world.ground(e.x,e.z),yaw:0,health:hp,max:hp,mode:state.fallen.includes(e.id)?'down':'idle',clock:0,attack:'',phase:1,count:0,struck:false,flash:0,wetUntil:0,markUntil:0,spreadAfter:0,refractAfter:0,awayTime:0,origin:{x:e.x,z:e.z}};});
    this.relay=new Relay(this);this.fireflies=new Fireflies(this);this.sail=new Regatta(this);this.duet=new Duet(this);this.duo=new EchoPlay(this);this.drum=new DrumTrial(this);this.festival=new Festival(this);this.wildlife=new Wildlife(this);
    this.teleport(state.checkpoint);this.hero.stamina=maxStamina(state);
    if(!this.festival.safeFloor(this.hero))this.teleport(this.world.places.get('camp')!);
    for(let i=0;i<3;i++)this.move(0,0);
    this.hero.y=this.world.floor(this.hero.x,this.hero.z,this.hero.y,state.groveBridge);
  }
  teleport(p:Point){this.sleeve.clear();this.cart.leave(true);Object.assign(this.hero,{x:p.x,z:p.z,y:this.world.floor(p.x,p.z,Infinity,this.save.groveBridge),vy:0,mode:'ground'});this.cliff=null;}
  get profile(){return characters[this.character];}
  get ability(){return this.party.current.skillCd;}
  set ability(seconds:number){this.party.current.skillCd=seconds;}
  get bossReady(){return this.drum.encore||this.save.stones.length===3&&founders.every(id=>this.party.state.unlocked.includes(id))&&!this.save.won;}
  targetable(e:Foe){return e.mode!=='down'&&(e.kind!=='boss'||this.bossReady);}
  private changeView(){
    this.sleeve.clear();
    this.busy=null;this.combo=0;this.comboUntil=0;this.waitingAttack=false;this.dancing=false;this.combat.leaveField();
    const h=this.hero;h.clip=h.mode==='ground'?(h.speed>.08?'Run':'Idle'):h.mode==='climb'?'Climb':h.mode==='glide'?'Glide':'Jump';
    this.sound('swap',h,this.profile.name);this.saveParty();
  }
  switchCharacter(id:CharacterId){
    if(this.activity||this.rainStage.active&&!this.rainStage.lesson)return false;
    const previous=this.character;if(!this.party.select(id))return false;
    if(previous!==id){this.changeView();if(!this.rainStage.active)this.relay.begin(previous);this.combat.pass(previous);}return true;
  }
  wear(id:number){
    if(this.activity||this.busy||this.inBattle||this.hero.mode!=='ground'||!canWear(this.save.picnic,id)||this.pending.has('wear'))return false;
    if(id===this.save.picnic.charm)return true;
    this.commit('wear',{type:'wear',id},o=>{if(o.ok)this.sound('chime',this.hero);});
    return true;
  }
  configure(order:CharacterId[]){
    if(this.inBattle||this.activity)return false;
    const previous=this.character;if(!this.party.configure(order))return false;
    if(this.character!==previous)this.changeView();else this.saveParty();
    return true;
  }
  ensureActors: (ids:readonly CharacterId[])=>Promise<void>=async()=>{};
  actorsReady: (ids:readonly CharacterId[])=>boolean=()=>true;
  deskBusy=false;
  // The scene clock can wait for a recorded line. The text-only version and
  // deterministic headless simulation use the ordinary pacing.
  dialogueActive=()=>false;
  async joinFamily(request:{id:LanternId}|{roll:number}|{order:CharacterId[],active:CharacterId}){
    if(this.deskBusy||this.inBattle||this.activity||this.cart.active||this.busy)return null;
    this.deskBusy=true;
    try{
      await this.settle();
      const {revision:expected,members}=this.party.state;
      let change:Change;
      if('order' in request){
        const team=new PartyManager(this.party.state);
        if(!team.configure(request.order)||!team.select(request.active,true))return null;
        change={type:'party',party:team.state,expected};
      }else change='id' in request?{type:'inviteHome',id:request.id,expected,members}:{type:'lanternDraw',roll:request.roll,expected,members};
      // Load the model first. A failed resource request must never spend a ticket.
      const joining='roll' in request?drawCandidate(this.save,request.roll):'id' in request?request.id:null;
      if(joining)await this.ensureActors([joining]);
      const result=await this.journal.change(change);
      if(!result.ok)await this.ensureActors(result.state.party.unlocked);
      this.accept(result.state,true);
      if(!result.ok)return null;
      const id='roll' in request?result.state.lantern.draws.at(-1):'id' in request?request.id:request.active;
      if(id)this.sound('chime',this.hero);
      return id??null;
    }catch{return null;}
    finally{this.deskBusy=false;}
  }
  partySaveFailed=false;
  saveParty(){
    if(this.rainStage.active)return;
    this.partyDirty=true;
    if(!this.partyWork)this.partyWork=this.flushParty().finally(()=>{this.partyWork=null;if(this.partyDirty)this.saveParty();});
  }
  private async flushParty(){
    while(this.partyDirty){
      this.partyDirty=false;
      const snapshot=structuredClone(this.party.state);
      try{
        const o=await this.journal.change({type:'party',expected:snapshot.revision,party:snapshot});
        if(o.ok)this.party.state.revision=o.state.party.revision;
        else {await this.ensureActors(o.state.party.unlocked);this.syncFamily(o.state);this.partyDirty=false;}
        this.accept(o.state);this.partySaveFailed=false;
      }catch{this.partySaveFailed=true;this.sound('note',this.hero,'这次没能保存队伍，稍后会自动重试');return;}
    }
  }
  private syncFamily(s:Progress){
    const prev=this.character;
    const left=this.party.state.order.some(id=>!s.party.order.includes(id));
    this.party.state=structuredClone(s.party);
    // A checkpoint from a second window can carry a newer party revision without switching heroes.
    if(this.character!==prev||this.party.current.hp<=0)this.resetExternalCharacter();
    else if(left)this.combat.clear();
  }
  private resetExternalCharacter(){
    this.busy=null;this.waitingAttack=false;this.combo=0;this.combat.clear();this.hero.clip='Idle';
  }
  timing(a:Act):[number,number]{
    if(a==='Hurt')return [.27,.1];
    if(a==='Evade')return [.42,.1];
    if(a==='Burst')return [this.profile.ultimate.frames/24,this.profile.ultimate.hit/24];
    if(a==='Charged')return [.65,.34];
    const move=a==='Slam'?this.profile.cast:this.profile[comboSlot[a]];return [move.frames/24,move.hit/24];
  }
  sound(type:string,p:Point&{y?:number}=this.hero,label='',value=0){this.signals.push({type,x:p.x,z:p.z,y:p.y??this.world.ground(p.x,p.z),label,value});}
  accept(s:Progress,external=false){if(s.revision<this.save.revision)return;
    const unlock=newCharm(this.save.picnic,s.picnic);
    if(unlock&&!external)this.sound('keepsake',this.hero,unlock.name);
    this.save=s;
    if(external&&!this.rainStage.active&&!this.partyWork&&s.party.revision>this.party.state.revision&&this.actorsReady(s.party.unlocked))this.syncFamily(s);
    for(const f of this.foes)if(s.fallen.includes(f.id)&&!(f.kind==='boss'&&this.drum.encore))f.mode='down';this.onSave(s);}
  commit(key:string,c:Change,done?:(o:Outcome)=>void){
    if(this.pending.has(key))return;
    const h=this.hero;
    if(!c.position&&c.type!=='checkpoint'&&h.mode==='ground'&&!this.world.deep(h.x,h.z)&&(!this.inBattle||c.type==='foe'||c.type==='win'||c.type==='share'))c={...c,position:{x:h.x,z:h.z}};
    const work=this.journal.change(c).then(o=>{this.accept(o.state);if(o.note)this.sound('note',this.hero,o.note);done?.(o);return o;})
      .catch(()=>{
        this.sound('note',this.hero,'这次没能保存，请再试一次');
        done?.({ok:false,note:'写入失败',state:this.save});return undefined;
      }).finally(()=>this.pending.delete(key));
    this.pending.set(key,work);
  }
  async settle(){while(this.pending.size||this.partyWork)await Promise.all([...this.pending.values(),this.partyWork]);}
  checkpointNumber=0;
  private savingSeconds=0;
  // Field trials freeze the exploration clock. Count each first crossing
  // exactly once without rewriting the time column of a legacy journal.
  get playedSeconds(){
    const v=this.save.voyage;
    return this.save.seconds+this.uptime+this.savingSeconds+(numbers(v).frames+(v.pendingDoor?.mark.frames??0))/60;
  }
  checkpoint(force=false){
    if(this.rainStage.active)return;
    if(this.pending.has('time')){
      if(force&&!this.checkpointAgain){this.checkpointAgain=true;void this.pending.get('time')!.then(()=>{this.checkpointAgain=false;this.checkpoint(true);});}
      return;
    }
    if(!force&&this.uptime<14)return;
    this.saveParty();const h=this.hero;const safe=!this.night.active&&h.mode==='ground'&&!this.inBattle&&!this.world.deep(h.x,h.z);
    const pos=safe&&!this.office.active?{x:h.x,z:h.z}:this.save.checkpoint;
    const elapsed=this.uptime,combat=this.combatTime;this.savingSeconds=elapsed;this.uptime=0;this.combatTime=0;
    this.commit('time',{type:'checkpoint',...pos,elapsed,combat},o=>{this.savingSeconds=0;if(o.ok)this.checkpointNumber++;else{this.uptime+=elapsed;this.combatTime+=combat;}});
  }
  start(a:Act){
    this.night.aim(a);
    this.rainStage.aim(a);
    this.busy=a;this.actionAge=0;this.impactDone=false;this.hero.clip=a;
    if(isStrike(a)){
      const target=this.combat.opponents.filter(e=>e.mode!=='down'&&this.targetable(e)&&distance(e,this.hero)<Math.max(3.35,this.profile[comboSlot[a]].reach)&&Math.abs(deltaAngle(this.hero.yaw,facing(e.x-this.hero.x,e.z-this.hero.z)))<1.75).sort((a,b)=>distance(a,this.hero)-distance(b,this.hero))[0];
      if(target)this.hero.yaw=facing(target.x-this.hero.x,target.z-this.hero.z);
    }
    if(!isStar(this.character))this.cast(a);
  }
  private cast(a:Act){
    // A second window may have spent this energy during the wind-up.
    if(isStar(this.character)){
      if(a==='Slam'&&this.ability>0)return;
      if(a==='Burst'&&(this.party.current.burstCd>0||this.party.current.energy<this.profile.cost))return;
    }
    if(a==='Slam'){this.ability=this.profile.cooldown;this.combat.skill();if(!this.night.active&&this.character==='frog'){this.festival.hose();this.cart.water();}this.saveParty();}
    if(a==='Burst'){this.party.current.energy-=this.profile.cost;this.party.current.burstCd=this.profile.burstCooldown;this.combat.burst();this.saveParty();}
  }
  attack(){
    if(this.busy){if(isStrike(this.busy)&&this.actionAge>this.timing(this.busy)[0]*.31)this.waitingAttack=true;return;}
    if(this.hero.mode!=='ground')return;
    if(this.now>this.comboUntil)this.combo=0;
    const a=(['JabL','JabR','Bash'] as Act[])[this.combo];this.combo=(this.combo+1)%3;this.start(a);
  }
  harm(e:Foe,amount:number,knock:number,breaking=false,origin:Point=this.hero,owner:CharacterId=this.character){
    if(this.rainStage.damage(e,amount,owner,knock,origin))return;
    if(this.night.damage(e,amount,owner,knock,origin))return;
    if(!this.targetable(e))return;
    this.cart.interrupt(e);
    if(this.save.picnic.meal===2&&e.mode==='exposed')amount*=1.4;
    if(e.kind==='boss'&&e.phase===3&&e.mode!=='exposed')amount*=.48;
    if(e.kind==='boss'){
      amount=this.drum.limit(amount);
      if(amount<=0)return;
    }
    const broken=breaking&&e.kind==='boss'&&!this.drum.shielded&&e.mode==='tell'&&e.attack==='charge';
    const previous=e.health;e.health=Math.max(0,e.health-amount);e.flash=.19;
    const d=distance(e,origin)||1;
    if(e.kind!=='boss'){
      moveFoe(this,e,(e.x-origin.x)/d*knock,(e.z-origin.z)/d*knock);
      if(knock>.3){e.mode='recover';e.clock=.52;}
    }else if(broken){e.mode='exposed';e.clock=2.65;this.sound('note',e,'蓄力打断 · 核心暴露');}
    this.signals.push({type:'hit',x:e.x,y:e.y,z:e.z,label:'',value:previous-e.health,source:owner,target:e.id});
    if(e.health<=0){e.mode='down';if(e.kind!=='boss')this.sound('vanish',e);
      if(e.kind==='boss'&&this.drum.encore){this.drum.finish();return;}
      this.commit('kill:'+e.id,e.kind==='boss'?{type:'win'}:{type:'foe',id:e.id},o=>{
        if(o.ok&&e.kind==='boss'){this.target='bell';this.sound('victory',e);}
        if(!o.ok&&!o.state.fallen.includes(e.id)){
          e.health=Math.max(1,e.max*.07);e.mode='recover';e.clock=1.8;
        }
      });}
  }
  hitPlayer(amount:number){
    if(this.invincible>0)return;const h=this.hero;
    const damage=this.sleeve.absorb(this.combat.absorb(Math.max(1,Math.round(amount*(100/(100+this.profile.defense))))));
    if(!damage)return;
    h.hp-=damage;this.invincible=.65;this.sound('hurt',h,this.character,damage);
    if(h.hp>0){if(!this.busy&&h.mode==='ground')this.start('Hurt');this.saveParty();return;}
    const fallen=this.profile.name,next=this.party.state.order.find(id=>this.party.state.members[id].hp>0);
    if(next){
      this.party.select(next,true);this.changeView();this.sound('note',h,fallen+'倒下，'+this.profile.name+'接替出场');return;
    }
    this.busy=null;this.waitingAttack=false;this.combo=0;this.pulses=[];this.seeds=[];this.heard=null;this.combat.clear();
    this.party.restore();this.party.select(this.party.state.order[0],true);
    this.teleport(this.world.places.get('camp')!);h.clip='Idle';h.stamina=maxStamina(this.save);this.invincible=2;
    for(const e of this.foes)if(!this.save.fallen.includes(e.id))Object.assign(e,{x:e.origin.x,z:e.origin.z,health:e.max,mode:'idle',phase:1,clock:0,wetUntil:0,markUntil:0,spreadAfter:0,refractAfter:0,awayTime:0});
    this.drum.reset();this.festival.stopRace();this.wildlife.release();this.springs.cancel();this.target=null;this.sound('defeat',h,'全队倒下，已在溪边营地复苏');this.inBattle=false;this.saveParty();this.checkpoint(true);
  }
  emitPulse(reach:number,speed:number,damage:number,push:number,hits=new Set<string>()){
    const h=this.hero;this.pulses.push({x:h.x,y:h.y,z:h.z,source:this.character,reach,speed,damage,push,radius:0,elapsed:0,hits});
  }
  listen(){
    this.heard=this.world.data.items.filter(p=>['chest','fruit','vine'].includes(p.kind)&&
       !(p.id==='chest5'&&!this.save.won)&&this.context(p)&&distance(this.hero,p)<=34)
       .sort((a,b)=>distance(this.hero,a)-distance(this.hero,b))[0]??null;
    this.heardUntil=this.now+8;
    this.sound('listen',this.hero,this.heard?.title??'');
  }
  advanceAction(dt:number){
    if(!this.busy)return;
    const a=this.busy,[duration,contact]=this.timing(a);this.actionAge+=dt;
    if(!this.impactDone&&this.actionAge+1e-8>=contact){
      this.impactDone=true;
      if(isStar(this.character))this.cast(a);
      if(isStrike(a))this.combat.normal(comboSlot[a],false);
      if(a==='Charged')this.combat.normal('finish',true);
    }
    if(this.actionAge+1e-8>=duration){this.busy=null;this.comboUntil=this.now+.52;if(this.waitingAttack){this.waitingAttack=false;this.attack();}}
  }
  resonate(x:number,y:number,z:number,radius:number,hits:Set<string>){
    if(this.night.active||this.rainStage.active)return;
    for(const p of this.world.data.items){
      if((p.kind!=='seal'&&p.kind!=='chime')||hits.has(p.id)||Math.abs(p.y-y)>=2.7||Math.hypot(p.x-x,p.z-z)>radius+(p.kind==='seal'?.55:.3))continue;
      hits.add(p.id);
      if(p.kind==='seal'&&!this.save.rift)this.commit('rift',{type:'rift'},o=>{if(o.ok)this.sound('break',p);});
      if(p.kind==='chime'&&!this.save.chimes.includes(p.id))this.commit(p.id,{type:'chime',id:p.id},o=>{if(o.ok)this.sound('chime',p);});
    }
  }
  rings(dt:number){
    for(const w of this.pulses){
      w.elapsed+=dt;w.radius=Math.min(w.reach,w.elapsed*w.speed);
      for(const e of this.foes)if(e.mode!=='down'&&!w.hits.has(e.id)&&distance(e,w)<=w.radius+(e.kind==='boss'?.8:.28)&&Math.abs(e.y-w.y)<2.8){if(w.damage>0)this.harm(e,w.damage,w.push,true,w);w.hits.add(e.id);}
      this.resonate(w.x,w.y,w.z,w.radius,w.hits);
    }
    this.pulses=this.pulses.filter(w=>w.elapsed<w.reach/w.speed+.17);
    for(const s of this.seeds){s.x+=s.dx*dt;s.z+=s.dz*dt;s.life-=dt;
      if(distance(s,this.hero)<.78&&seedAtHeight(s.y,this.hero.y)){this.hitPlayer(10);s.life=0;}
      else if(s.y<this.world.ground(s.x,s.z)+.15||this.world.nearby(s.x,s.z).some(p=>distance(s,p)<p.c))s.life=0;
    }
    this.seeds=this.seeds.filter(p=>p.life>0);
  }
  context(p:Place){
    if(p.kind==='field'||p.kind==='shop')return this.field?.label(p)??'';
    if(p.kind==='porcelain')return '细看碗底小车站';
    const s=this.save;
    if(p.kind==='orchard'){const stage=this.cart.tree(p);return stage===3?'摘两颗蜜果':stage===1?'看看'+p.title:'';}
    if(p.kind==='share'||p.kind==='stable')return this.cart.context(p);
    if(p.kind==='wish')return p.id==='snow'?'到望雪台拍全家福':p.id==='mother'?'看看树下的家人心愿':'看南湾的归帆邮船';
    if(p.kind==='workshop')return '到'+p.title+'染纸鸢';
    if(p.kind==='instrument')return '弹六色碗琴 · 写一支饭铃曲';
    if(p.kind==='office')return s.mail.word===-1?'盖邮戳，寄回信':'重玩水帘邮局';
    if(p.kind==='mailing')return this.office.folded?'把回信放进水里':'';
    if(p.id==='homePost'&&s.mail.sent)return s.mail.read?'再读一次石鼓的信':'拆开大个子的回信';
    if(p.kind==='dock')return '和果果划碗舟去'+ports[p.id==='dock0'?1:0];
    if(p.kind==='replay')return '在留声台录下脚步';
    if(p.kind==='drum')return '敲响'+p.title;
    if(p.kind==='bell'&&s.supper.dinner)return '和石鼓切磋一场';
    if(p.kind==='stove')return '添柴做一碗汤';
    if(p.kind==='fishing')return '在'+p.title+'钓鱼';
    if(p.kind==='mushroom')return '踏上琴菇 · 飞跃';
    if(p.kind==='lost'||p.kind==='nest')return this.wildlife.context(p);
    const extra=this.festival.context(p);if(extra)return extra;
    if(p.kind==='guide')return '与'+p.title+'交谈';
    if(p.kind==='recruit')return !this.party.state.unlocked.includes(p.id as RecruitId)?'与'+p.title+'交谈':'';
    if(p.kind==='seal'||p.kind==='chime'){
      if(p.kind==='seal'?s.rift:s.chimes.includes(p.id))return '';
      if(this.ability>0)return '战技恢复中 · '+Math.ceil(this.ability)+' 秒';
      return (p.kind==='seal'?'震开裂岩':'敲响'+p.title)+' · '+this.profile.skill;
    }
    if(p.kind==='stone')return s.stones.includes(p.id)?'':'唤醒'+p.title;
    if(p.kind==='chest')return s.opened.includes(p.id)?'':'打开'+p.title;
    if(p.kind==='fruit')return (s.harvest[p.id]||0)>this.clock()?'':'采摘蜜果';
    if(p.kind==='vine')return s.vines.includes(p.id)?'':'采集山藤';
    if(p.kind==='bridge')return s.groveBridge?'':'修复吊桥（山藤 '+s.fiber+'/3）';
    if(p.kind==='camp')return s.picnic.dusk?'休息到天亮 · 恢复全队':'休息到黄昏 · 恢复全队';
    if(p.kind==='bell')return s.won?'聆听山谷钟声':'查看石钟';
    return '';
  }
  interact(){
    const p=this.near;if(!p)return;
    if(p.kind==='field'||p.kind==='shop'){this.field?.use(p);return;}
    if(p.kind==='porcelain'){
      if(inspectBowl(this,undefined))this.sound('porcelain',p);
      return;
    }
    if(!this.busy&&!this.inBattle&&['guide','recruit','stable','table'].includes(p.kind)){
      this.hero.yaw=facing(p.x-this.hero.x,p.z-this.hero.z);
    }
    if(p.kind==='workshop'||p.kind==='wish'){
      if(this.activity||this.drum.encore||this.festival.race||this.hero.mode!=='ground'||this.busy||this.inBattle||this.wildlife.guiding>=0)
        this.sound('note',p,p.kind==='wish'?'忙完手里的事再翻相册。':'等手头的事忙完，站稳了再挑颜色。');
      else this.sound(p.kind,p,p.id);
      return;
    }
    if(p.kind==='instrument'){
      if(this.activity||this.festival.race||this.hero.mode!=='ground'||this.busy||this.inBattle||this.wildlife.guiding>=0)
        this.sound('note',p,'站稳脚，忙完手里的事再弹琴');
      else this.sound('songbook',p);
      return;
    }
    if(p.kind==='orchard'){this.cart.harvest(p);return;}
    if(p.kind==='share'||p.kind==='stable'){this.cart.share(p);return;}
    if(p.kind==='mailing'){
      if(!this.office.launch(p))this.sound('note',p,'先站稳，放下手里的事再送信');
      return;
    }
    if(p.kind==='office'){
      if(!this.office.start(p))this.sound('note',p,'先结束接力或送小獭回家，在柜台前站稳');
      return;
    }
    if(p.kind==='dock'){
      if(!this.sail.start(p))this.sound('note',p,this.wildlife.guiding>=0?'先把这只小獭送回家':'结束战斗或竞速后，在岸边上船');
      return;
    }
    if(p.kind==='replay'){
      if(!this.duo.start(p))this.sound('note',p,'站稳后再录音，先把小獭送到家');
      return;
    }
    if(p.kind==='drum'){this.drum.respond(p,'step');return;}
    if(p.kind==='bell'&&this.save.supper.dinner){this.drum.begin();return;}
    if(p.kind==='stove'){this.kitchen.start(p);if(this.kitchen.active&&this.target===p.id)this.target=null;return;}
    if(p.kind==='fishing'){this.fishing.start(p);if(this.fishing.active&&this.target===p.id)this.target=null;return;}
    if(p.kind==='mushroom'){this.springs.start(p);return;}
    if(this.wildlife.interact(p))return;
    if(this.festival.interact(p))return;
    if(p.kind==='recruit'){
      const id=p.id as RecruitId,q=recruitQuests[id];if(this.party.state.unlocked.includes(id))return;
      if(!recruitReady(id,this.save)){this.sound('dialogue',p,q.title+' · '+q.clue);return;}
      if(this.inBattle){this.sound('note',p,'先击退附近的敌人，再与伙伴会合');return;}
      this.party.recruit(id);this.target=null;this.saveParty();this.checkpoint(true);this.sound('join',p,q.line);return;
    }
    if(p.kind==='seal'||p.kind==='chime'){
      if(this.ability>0){this.sound('note',p,'战技还要 '+Math.ceil(this.ability)+' 秒 · 可以换一位伙伴');return;}
      if(this.hero.mode!=='ground'||this.busy){this.sound('note',p,'落地站稳再放战技');return;}
      this.hero.yaw=facing(p.x-this.hero.x,p.z-this.hero.z);
      this.start('Slam');return;
    }
    if(p.kind==='camp'){
      if(this.inBattle||this.hero.mode!=='ground'||this.pending.has('rest'))return;
      this.party.restore();this.saveParty();this.hero.stamina=maxStamina(this.save);this.checkpoint(true);
      this.commit('rest',{type:'dusk',on:!this.save.picnic.dusk},o=>{
        if(!o.ok)return;
        this.sound('meal',p);this.sound('note',p,o.state.picnic.dusk?'黄昏到了，营地敲碗找晚萤 · 全队恢复':'天亮了，营火还热着 · 全队恢复');
      });
      return;
    }
    if(p.kind==='bell'){this.sound('bell',p);this.sound('note',p,this.save.won?'钟声回荡在整座山谷':'回响石 '+this.save.stones.length+' / 3');return;}
    let c:Change;
    if(p.kind==='fruit')c={type:'fruit',id:p.id,now:this.clock()};
    else if(p.kind==='bridge')c={type:'bridge'};
    else if(p.kind==='stone'||p.kind==='chest'||p.kind==='vine')c={type:p.kind,id:p.id};
    else return;
    this.commit(p.id,c,o=>{if(o.ok){
      this.sound(p.kind==='stone'?'resonate':'collect',p,'',o.state.stones.length);
      if(p.id==='chest0')this.festival.say('没写名字的信','“涨水那天，多亏了你那双大手。今天的饭，也给你留了一份。”',p);
      if(p.kind==='stone'){
        this.hero.stamina=maxStamina(o.state);if(this.target===p.id)this.target=null;
        const line=stoneVoices[p.id];if(line)this.festival.say('那晚的回声',line,p);
      }
    }});
  }
  move(dx:number,dz:number,h:Pick<ReturnType<typeof makeHero>,'x'|'y'|'z'|'mode'>=this.hero){
    let x=clamp(h.x+dx,bounds.x0,bounds.x1),z=clamp(h.z+dz,bounds.z0,bounds.z1);
    const avoid=(p:Point,r:number)=>{
      const ax=x-p.x,az=z-p.z,d=Math.hypot(ax,az);
      if(d>=r)return;
      // A saved checkpoint can coincide with the centre of a new prop.
      if(d<.0001){x=p.x;z=p.z-r;return;}
      x=p.x+ax/d*r;z=p.z+az/d*r;
    };
    // Let the player walk out of a checkpoint inside a newly arrived prop.
    // Resolve these soft obstacles before houses, bridge rails and slopes.
    if(h===this.hero&&h.mode==='ground'&&!this.inBattle&&!this.activity&&!this.festival.race&&!this.cart.active){
      for(const p of this.visitors)if(Math.abs(p.y-h.y)<1.32){
        const span=distance(p,h);
        if(span>.0001)avoid(p,Math.min(span,footprints.guest));
      }
    }
    for(const p of this.world.data.platforms)if(h.y<p.top-.48)avoid(p,p.r+.28);
    for(const p of this.world.nearby(x,z))if(solidAt(p,h.y))avoid(p,p.c+.28);
    if(h===this.hero&&h.mode==='ground'){
      if(!this.cart.active&&this.cart.visitor&&Math.abs(x-this.cart.parked.x)<3&&Math.abs(z-this.cart.parked.z)<4){
        avoid(this.cart.parked,footprints.parked);avoid(shaft,footprints.shaft);
      }
      if(this.festival.stillAtBell&&Math.abs(h.z-bellWait.z)<3)avoid(bellWait,footprints.bell);
      if(this.save.supper.invited&&Math.abs(h.x-dinnerHost.x)<3&&Math.abs(h.z-dinnerHost.z)<3)avoid(dinnerHost,footprints.dinner);
      for(const n of this.festival.inhabitants)if(Math.abs(n.p.y-h.y)<1.85)avoid(n.p,footprints.resident);
      for(const id of ['mouse','egg','aban'] as const)if(!this.party.state.unlocked.includes(id)){
        const p=this.world.places.get(id)!;if(Math.abs(p.y-h.y)<1.85)avoid(p,footprints.friend);
      }
    }
    if(!this.save.rift)avoid(this.world.places.get('rift')!,1.22);
    if(h===this.hero&&this.save.groveBridge){
      const b=this.world.data.bridge,along=Math.abs(x-b.x);
      // Funnel a diagonal entry gently between the rope posts. A deliberate
      // jump can clear the rail, and the rider can always retreat to the bank.
      const entering=along<deckMouth&&along>=deckEnd-.2&&dx*(h.x-b.x)<0&&Math.abs(dx)>Math.abs(dz)*.68;
      if(entering&&h.mode==='ground'&&h.y>b.y-.84&&Math.abs(h.z-b.z)<deckPull){
        const edge=deckHalf-.05+.63*clamp((along-deckEnd)/1.3,0,1);
        z=b.z+clamp(z-b.z,-edge,edge);
      }
      if(along<deckEnd&&Math.abs(h.z-b.z)<deckPull&&
         (h.mode==='ground'&&h.y>b.y-.58||h.mode==='air'&&this.hero.vy<=0&&h.y>=b.y-.23&&h.y<b.y+.34)){
        const span=railLimit+clamp((along-6.72)/.84,0,1)*.29;
        z=b.z+clamp(z-b.z,-span,span);
      }
    }
    if(!this.world.canTraverse(x,z))return;
    const ground=this.world.floor(x,z,h.y,this.save.groveBridge);
    if(h.mode==='ground'&&this.world.deep(x,z)&&ground<waterY(z)-.38){return;}
    h.x=x;h.z=z;
  }
  locomotion(dt:number,input:Controls){
    const h=this.hero,magnitude=Math.min(1,Math.hypot(input.x,input.z));
    const s=Math.sin(this.cameraYaw),c=Math.cos(this.cameraYaw);
    const dx=input.x*c+input.z*s,dz=input.z*c-input.x*s;
    if(h.mode==='climb'&&this.cliff){
      const cliff=this.cliff;
      if(input.press.has('jump')||h.stamina<=0){h.mode='air';h.vy=.6;this.cliff=null;this.move(Math.sin(this.climbYaw)*.35,Math.cos(this.climbYaw)*.35);return;}
      h.y+=input.z*2.9*dt;this.climbYaw+=input.x*dt*.48;
      h.x=cliff.x+Math.sin(this.climbYaw)*climbingRadius(cliff);h.z=cliff.z+Math.cos(this.climbYaw)*climbingRadius(cliff);
      h.yaw=this.climbYaw+Math.PI;h.stamina=Math.max(0,h.stamina-(2.5+7*magnitude)*dt*(this.save.picnic.charm===2?.7:1));h.clip='Climb';h.speed=magnitude;
      if(h.y>=cliff.top-.14){h.x=cliff.x+Math.sin(this.climbYaw)*(cliff.r-.5);h.z=cliff.z+Math.cos(this.climbYaw)*(cliff.r-.5);h.y=cliff.top;h.mode='ground';this.cliff=null;}
      else if(h.y<this.world.ground(h.x,h.z)+.1&&input.z<0){h.mode='ground';this.cliff=null;}
      return;
    }
    if(input.press.has('jump')&&!this.busy){
      const cliff=this.world.data.platforms.find(p=>p.climb&&Math.abs(distance(p,h)-p.r)<1.55&&h.y<p.top-.5);
      if(cliff&&h.stamina>8){this.cliff=cliff;this.climbYaw=facing(h.x-cliff.x,h.z-cliff.z);h.mode='climb';h.vy=0;h.clip='Climb';h.yaw=this.climbYaw+Math.PI;this.sound('note',h,'沿岩壁向上 · 跳跃可松手');return;}
      if(h.mode==='ground'){h.mode='air';h.vy=7.4;this.sound('jump');}
      else if(h.mode==='air'&&h.stamina>5){h.mode='glide';h.vy=Math.min(0,h.vy);this.sound('glide');}
      else if(h.mode==='glide'){h.mode='air';}
    }
    const light=this.save.picnic.meal===0;
    let speed=input.sprint&&h.stamina>2?(light?6.38:5.25):3.15;
    if(h.mode==='glide')speed=5.1;
    h.speed=magnitude;
    if(this.busy==='Evade')this.move(this.dodgeVector.x*7.4*dt,this.dodgeVector.z*7.4*dt);
    else if(!this.busy){
      if(magnitude>.04){h.yaw+=deltaAngle(h.yaw,facing(dx,dz))*Math.min(1,dt*13);this.move(dx*speed*dt,dz*speed*dt);}
      else if(h.mode==='glide'){
        const drift=this.festival.overIsle?.76:2.7;
        this.move(Math.sin(h.yaw)*drift*dt,Math.cos(h.yaw)*drift*dt);
      }
    }else if(this.busy==='Bash'&&this.actionAge<(this.character==='egg'?.5:.32)){
      const egg=this.character==='egg',speed=egg?3.9:this.character==='mouse'?.55:1.95;
      const braced=egg&&this.foes.some(e=>e.mode!=='down'&&Math.abs(e.y-h.y)<2.7&&distance(e,h)<contactGap(e)+.02&&Math.abs(deltaAngle(h.yaw,facing(e.x-h.x,e.z-h.z)))<1.4);
      if(!braced)this.move(Math.sin(h.yaw)*speed*dt,Math.cos(h.yaw)*speed*dt);
    }
    const floor=this.world.floor(h.x,h.z,h.y,this.save.groveBridge);
    if(h.mode==='ground'){
      if(h.y>floor+.54){h.mode='air';h.vy=0;}else h.y=floor;
      h.stamina=clamp(h.stamina+(input.sprint&&magnitude>.15?(light?-4.9:-7):16)*dt,0,maxStamina(this.save));
    }else{
      if(h.mode==='glide'){
        const rising=distance(h,updraft)<updraftRadius;h.vy=this.festival.lift>0?3.55:rising&&h.y<this.world.updraftTop?2.15:-1.25;
        h.stamina=Math.max(0,h.stamina-(this.save.picnic.charm===2?3.4:6.8)*dt);if(h.stamina<=0)h.mode='air';
      }else h.vy=Math.max(-17,h.vy-18.7*dt);
      h.y+=h.vy*dt;
      if(h.y<=floor){h.y=floor;h.vy=0;h.mode='ground';this.sound('land');
        if(this.world.deep(h.x,h.z)&&floor<waterY(h.z)-.38){this.teleport(this.save.checkpoint);this.sound('note',h,'回到岸边 · 可从浅滩、踏石或吊桥渡溪');}}
    }
    if(this.busy||h.mode!=='ground'||magnitude>.08||this.inBattle)this.dancing=false;
    if(!this.busy)h.clip=h.mode==='glide'?'Glide':h.mode==='air'?'Jump':magnitude>.08?'Run':this.dancing?'Groove':'Idle';
  }
  enemies(dt:number){updateEnemies(this,dt);separateActors(this,dt);}
  step(dt:number,input:Controls){
    if(!(dt>0))return;
    // The last rehearsal tick returns the original party, so sample before
    // advancing the stage. Its combat runs on the same fixed clock.
    const rehearsal=!!(this.rainStage.lesson||this.rainStage.fish);
    this.now+=dt;
    if(!rehearsal){this.uptime+=dt;this.cart.visit(dt);}
    this.party.tick(dt);
    if(this.festival.ringing){this.festival.ringTick(input.press.has('use')||input.press.has('bowl'));return;}
    if(this.festival.feast){this.festival.feastTick(input.press.has('use')||input.press.has('bowl'));return;}
    this.echoCooldown=Math.max(0,this.echoCooldown-dt);
    if(this.activity){
      if(this.office.active||this.office.sailing)this.office.tick(dt,input);
      else if(this.sail.active)this.sail.tick(dt,input);
      else if(this.duet.active)this.duet.tick(dt,input);
      else if(this.duo.active)this.duo.tick(dt,input);
      else if(this.fishing.active)this.fishing.tick(dt,input);
      else if(this.kitchen.active)this.kitchen.tick(dt,input);
      else if(this.springs.active)this.springs.tick(dt,input);
      this.festival.walkNeighbors(dt);
      this.wildlife.tick(dt);
      this.checkpoint();return;
    }
    const riding=this.cart.active,inField=!this.night.active&&!this.rainStage.active;
    if(riding||inField&&input.press.has('cart')&&this.cart.start()){
      if(riding)this.cart.drive(dt,input);
      this.dodging=Math.max(0,this.dodging-dt);this.invincible=Math.max(0,this.invincible-dt);
      this.tickField(dt,input,true);
      return;
    }
    const playingMusic=!this.inBattle&&(this.near?.kind==='voice'||this.near?.kind==='score');
    if(inField&&input.press.has('bowl')&&(playingMusic||this.echoCooldown<=1e-6)){
      const answered=answerBeat(this);
      if(answered){this.sleeve.parry();healFriends(this);}
      if(answered&&this.save.picnic.meal===1){this.hero.hp+=12;this.saveParty();this.sound('block',this.hero);}
      if(!answered){
        if(this.inBattle)this.sound('bowl');
        else this.festival.ping();
      }
      if(!playingMusic)this.echoCooldown=this.inBattle||answered?2.5:.7;
    }
    if(this.heard&&(this.now>=this.heardUntil||!this.context(this.heard)))this.heard=null;
    this.dodging=Math.max(0,this.dodging-dt);this.invincible=Math.max(0,this.invincible-dt);
    const eater=this.character;
    if(inField&&input.press.has('eat')&&(this.hero.hp<this.profile.hp||this.hero.stamina<maxStamina(this.save)))this.commit('eat',{type:'eat'},o=>{
      if(!o.ok)return;
      this.hero.stamina=Math.min(maxStamina(this.save),this.hero.stamina+45);
      const member=this.party.state.members[eater];if(member.hp>0)member.hp=Math.min(characters[eater].hp,member.hp+25);this.saveParty();
    });
    const tide=this.save.picnic.charm===1,rollCost=tide?7:12;
    if(input.press.has('dodge')&&this.dodging<=0&&this.hero.mode==='ground'&&this.hero.stamina>=rollCost&&(!this.busy||this.busy==='Hurt')){
      const angle=this.cameraYaw+(Math.hypot(input.x,input.z)>.15?facing(input.x,input.z):Math.PI/2);
      this.dodgeVector={x:Math.sin(angle),z:Math.cos(angle)};this.dodging=tide?.62:.8;this.invincible=.25;this.hero.stamina-=rollCost;this.start('Evade');this.sleeve.evade();this.sound('dodge');
    }
    if(input.press.has('wave')&&this.ability<=0&&!this.busy&&this.hero.mode==='ground'){
      if(this.character==='mouse'&&Math.hypot(input.x,input.z)>.15)this.hero.yaw=this.cameraYaw+facing(input.x,input.z);
      this.start('Slam');
    }
    if(input.press.has('burst')&&!this.busy&&this.hero.mode==='ground'){
      const m=this.party.current;
      if(m.burstCd<=0&&m.energy>=this.profile.cost)this.start('Burst');
      else this.sound('note',this.hero,m.burstCd>0?'爆发冷却中':'命中敌人可积攒回响能量');
    }
    if(input.press.has('charged')&&!this.busy&&this.hero.mode==='ground'&&this.hero.stamina>=13){this.hero.stamina-=13;this.start('Charged');}
    else if(input.press.has('attack'))this.attack();
    const lastX=this.hero.x,lastZ=this.hero.z;
    this.locomotion(dt,input);
    if(this.rainStage.active){
      this.rainStage.lesson?.before(input);
      this.advanceAction(dt);this.combat.tick(dt);this.sleeve.tick();this.rainStage.tick(dt,input);
      if(!rehearsal)this.combatTime+=dt;
      return;
    }
    if(this.night.active){
      this.advanceAction(dt);this.combat.tick(dt);this.relay.tick(dt);this.night.tick(dt,input);
      this.combatTime+=dt;this.checkpoint();return;
    }
    this.festival.moving(dt,lastX,lastZ,Math.hypot(input.x,input.z));this.tickField(dt,input,false);
  }
  private tickField(dt:number,input:Controls,driving:boolean){
    this.advanceAction(dt);this.combat.tick(dt);this.relay.tick(dt);this.rings(dt);this.enemies(dt);this.sleeve.tick();if(this.inBattle)this.combatTime+=dt;
    if(this.cart.active&&this.inBattle){this.cart.leave(true);this.sound('note',this.hero,'前面有动静，守护兽停下了');}
    this.festival.tick(dt);this.wildlife.tick(dt);if(!driving)this.fireflies.tick(dt,input);
    const h=this.hero;
    const priority=(p:Place)=>{
      const d=distance(h,p);
      if(p.kind==='table'&&this.save.supper.invited&&!this.save.supper.dinner)return d-3;
      if(this.wildlife.guiding>=0&&p.id==='nest'+this.wildlife.guiding)return d-3;
      if(p.kind==='camp'&&p.id==='camp')return d+1.15;
      // People stop 1.03 m from the player. At arm's length, looking at
      // them should beat a nearby pickup. Turning away restores the pickup.
      if(p.kind==='guide')return d+(d<=1.52&&Math.abs(deltaAngle(h.yaw,facing(p.x-h.x,p.z-h.z)))<.64?-.21:.24);
      return d;
    };
    this.near=this.cart.active?undefined:this.drum.ready??this.cart.gift??this.places.filter(p=>(!this.inBattle||p.kind==='voice'||p.kind==='chime'||p.kind==='seal')&&Math.abs(p.y-h.y)<2.8&&distance(h,p)<(p.kind==='bell'?5:p.id==='snow'?5.42:2.8)&&this.context(p)).sort((a,b)=>priority(a)-priority(b))[0];
    if(inspectBowl(this,this.near))this.near=tableStop;
    if(this.field&&!driving&&!this.cart.active&&!this.inBattle&&!this.busy&&!this.activity&&h.mode==='ground')this.near=this.field.near(this.near);
    if(!driving&&input.press.has('use')){
      if(this.near)this.interact();
      else if(this.inBattle&&this.world.data.items.some(p=>p.kind==='stone'&&!this.save.stones.includes(p.id)&&distance(p,h)<3.3&&Math.abs(p.y-h.y)<2.8)){
        this.sound('note',h,'让守护者退去，安静下来才能听到回响石');
      }
    }
    const z=this.world.zone(h);this.area=z.id;
    if(!this.save.found.includes(z.id)&&distance(z,h)<15)this.commit('area:'+z.id,{type:'discover',id:z.id},o=>{if(o.ok)this.sound('discover',h,z.name);});
    this.checkpoint();
  }
  objective(){return this.festival.objective();}
  get areaName(){
    const h=this.hero;
    if(Math.abs(h.x+3)<35&&h.z>199&&h.z<263)return '北桥集市';
    if(Math.abs(h.x)<34&&h.z>83&&h.z<124)return '暖汤埠';
    return ZONES.find(z=>z.id===this.area)!.name;}
}
