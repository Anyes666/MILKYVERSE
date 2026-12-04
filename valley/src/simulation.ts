import {Valley,clamp,distance,deltaAngle,facing,ZONES,waterY} from './world.ts';
import type {Plateau,Place,Point,Spawn} from './world.ts';
import {maxStamina} from './save.ts';
import {bounds,updraft} from './space.ts';
import type {Change,Journal,Outcome,Progress} from './save.ts';
import {PartyManager} from './party.ts';
import {CombatManager} from './combat.ts';
import {chapterPlaces,guideLines,nextRecruit,recruitQuests,recruitReady,type RecruitId} from './story.ts';
import {characters,comboSlot,isStrike,partyOrder,type CharacterId} from './characters.ts';

export type Key='attack'|'charged'|'wave'|'burst'|'jump'|'dodge'|'use'|'eat';
export interface Controls {x:number;z:number;sprint:boolean;press:Set<Key>}
export const neutral=():Controls=>({x:0,z:0,sprint:false,press:new Set()});
export type Clip='Idle'|'Run'|'Jump'|'Glide'|'Climb'|'JabL'|'JabR'|'Bash'|'Slam'|'Evade'|'Hurt'|'Burst'|'Charged'|'Cheer'|'Groove';
type Act='JabL'|'JabR'|'Bash'|'Slam'|'Burst'|'Charged'|'Evade'|'Hurt';
export interface Signal {type:string;x:number;y:number;z:number;label:string;value:number;source?:CharacterId;target?:string}
export interface Foe extends Spawn {y:number;yaw:number;health:number;max:number;mode:'idle'|'pursue'|'tell'|'lunge'|'recover'|'exposed'|'down';clock:number;attack:string;phase:number;count:number;struck:boolean;flash:number;origin:Point;wetUntil:number;markUntil:number;spreadAfter:number;refractAfter:number;awayTime:number}
export interface Pulse extends Point {y:number;radius:number;elapsed:number;hits:Set<string>;source:CharacterId;reach:number;speed:number;damage:number;push:number}
export interface Seed extends Point {y:number;dx:number;dz:number;life:number}
const levelHP={beast:116,wisp:82,boss:820};
function makeHero(party:PartyManager){return {x:0,y:0,z:0,yaw:Math.PI-.38,get hp(){return party.current.hp;},set hp(value:number){party.current.hp=clamp(value,0,characters[party.id].hp);},stamina:100,vy:0,mode:'ground' as 'ground'|'air'|'glide'|'climb',clip:'Idle' as Clip,speed:0};}
export class Adventure {
  world:Valley;save:Progress;journal:Journal;
  party:PartyManager;combat:CombatManager;hero:ReturnType<typeof makeHero>; places:Place[];
  private partyWork:Promise<void>|null=null;private partyDirty=false;private checkpointAgain=false;
  foes:Foe[]; pulses:Pulse[]=[];seeds:Seed[]=[];signals:Signal[]=[];
  now=0;cameraYaw=0;dancing=false;busy:Act|null=null;actionAge=0;dodging=0;invincible=0;combo=0;comboUntil=0;
  get character(){return this.party.id;}
  get cooldowns(){return Object.fromEntries(partyOrder.map(id=>[id,this.party.state.members[id].skillCd]));}
  get shellGuard(){return this.combat.shieldTime;}
  heard:Place|null=null;heardUntil=0;
  waitingAttack=false; impactDone=false; dodgeVector={x:0,z:0};cliff:Plateau|null=null;climbYaw=0;
  target:string|null=null;area='camp';near:Place|undefined;inBattle=false;uptime=0;combatTime=0;
  pending=new Map<string,Promise<Outcome|undefined>>(); clock:()=>number; onSave:(s:Progress)=>void=()=>{};
  constructor(world:Valley,state:Progress,journal:Journal,clock=()=>Date.now()){
    this.world=world;this.save=state;this.journal=journal;this.clock=clock;
    this.party=new PartyManager(state.party);this.hero=makeHero(this.party);this.combat=new CombatManager(this);
    const story=chapterPlaces(world);this.places=[...world.data.items,...story];for(const p of story)world.places.set(p.id,p);
    this.foes=world.data.enemies.map(e=>{const hp=levelHP[e.kind]*(e.id==='warden'?1.55:1);return {...e,y:world.ground(e.x,e.z),yaw:0,health:hp,max:hp,mode:state.fallen.includes(e.id)?'down':'idle',clock:0,attack:'',phase:1,count:0,struck:false,flash:0,wetUntil:0,markUntil:0,spreadAfter:0,refractAfter:0,awayTime:0,origin:{x:e.x,z:e.z}};});
    this.teleport(state.checkpoint);this.hero.stamina=maxStamina(state);
  }
  teleport(p:Point){Object.assign(this.hero,{x:p.x,z:p.z,y:this.world.floor(p.x,p.z,Infinity,this.save.groveBridge),vy:0,mode:'ground'});this.cliff=null;}
  get profile(){return characters[this.character];}
  get ability(){return this.party.current.skillCd;}
  set ability(seconds:number){this.party.current.skillCd=seconds;}
  get bossReady(){return this.save.stones.length===3&&this.party.state.unlocked.length===4&&!this.save.won;}
  targetable(e:Foe){return e.mode!=='down'&&(e.kind!=='boss'||this.bossReady);}
  private changeView(){
    this.busy=null;this.combo=0;this.comboUntil=0;this.waitingAttack=false;this.dancing=false;this.combat.leaveField();
    const h=this.hero;h.clip=h.mode==='ground'?(h.speed>.08?'Run':'Idle'):h.mode==='climb'?'Climb':h.mode==='glide'?'Glide':'Jump';
    this.sound('swap',h,this.profile.name);this.saveParty();
  }
  switchCharacter(id:CharacterId){
    const previous=this.character;if(!this.party.select(id))return false;
    if(previous!==id)this.changeView();return true;
  }
  configure(order:CharacterId[]){
    if(this.inBattle)return false;
    const previous=this.character;if(!this.party.configure(order))return false;
    if(this.character!==previous)this.changeView();else this.saveParty();
    return true;
  }
  saveParty(){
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
        else {this.party.state=structuredClone(o.state.party);this.partyDirty=false;this.resetExternalCharacter();}
        this.accept(o.state);
      }catch{this.sound('note',this.hero,'队伍进度写入失败，下一次自动保存会重试');return;}
    }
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
  accept(s:Progress,external=false){if(s.revision<this.save.revision)return;this.save=s;
    if(external&&!this.partyWork&&s.party.revision>this.party.state.revision){this.party.state=structuredClone(s.party);this.resetExternalCharacter();}
    for(const f of this.foes)if(s.fallen.includes(f.id))f.mode='down';this.onSave(s);}
  commit(key:string,c:Change,done?:(o:Outcome)=>void){
    if(this.pending.has(key))return;
    const h=this.hero;
    if(c.type!=='checkpoint'&&h.mode==='ground'&&!this.world.deep(h.x,h.z)&&(!this.inBattle||c.type==='foe'||c.type==='win'))c={...c,position:{x:h.x,z:h.z}};
    const work=this.journal.change(c).then(o=>{this.accept(o.state);if(o.note)this.sound('note',this.hero,o.note);done?.(o);return o;})
      .catch(()=>{this.sound('note',this.hero,'进度写入失败，请再次交互');return undefined;}).finally(()=>this.pending.delete(key));
    this.pending.set(key,work);
  }
  async settle(){while(this.pending.size||this.partyWork)await Promise.all([...this.pending.values(),this.partyWork]);}
  checkpoint(force=false){
    if(this.pending.has('time')){
      if(force&&!this.checkpointAgain){this.checkpointAgain=true;void this.pending.get('time')!.then(()=>{this.checkpointAgain=false;this.checkpoint(true);});}
      return;
    }
    if(!force&&this.uptime<14)return;
    this.saveParty();const h=this.hero;const safe=h.mode==='ground'&&!this.inBattle&&!this.world.deep(h.x,h.z);
    const pos=safe?{x:h.x,z:h.z}:this.save.checkpoint;
    const elapsed=this.uptime,combat=this.combatTime;this.uptime=0;this.combatTime=0;
    this.commit('time',{type:'checkpoint',...pos,elapsed,combat},o=>{if(!o.ok){this.uptime+=elapsed;this.combatTime+=combat;}});
  }
  start(a:Act){
    this.busy=a;this.actionAge=0;this.impactDone=false;this.hero.clip=a;
    if(isStrike(a)){
      const target=this.foes.filter(e=>e.mode!=='down'&&this.targetable(e)&&distance(e,this.hero)<(this.character==='aban'?12:3.35)&&Math.abs(deltaAngle(this.hero.yaw,facing(e.x-this.hero.x,e.z-this.hero.z)))<1.75).sort((a,b)=>distance(a,this.hero)-distance(b,this.hero))[0];
      if(target)this.hero.yaw=facing(target.x-this.hero.x,target.z-this.hero.z);
    }
    if(a==='Slam'){this.ability=this.profile.cooldown;this.combat.skill();this.saveParty();}
    if(a==='Burst'){this.party.current.energy-=this.profile.cost;this.party.current.burstCd=this.profile.burstCooldown;this.combat.burst();this.saveParty();}
  }
  attack(){
    if(this.busy){if(isStrike(this.busy)&&this.actionAge>this.timing(this.busy)[0]*.31)this.waitingAttack=true;return;}
    if(this.hero.mode!=='ground')return;
    if(this.now>this.comboUntil)this.combo=0;
    const a=(['JabL','JabR','Bash'] as Act[])[this.combo];this.combo=(this.combo+1)%3;this.start(a);
  }
  harm(e:Foe,amount:number,knock:number,breaking=false,origin:Point=this.hero,owner:CharacterId=this.character){
    if(!this.targetable(e))return;
    if(e.kind==='boss'&&e.phase===3&&e.mode!=='exposed')amount*=.48;
    const broken=breaking&&e.kind==='boss'&&e.mode==='tell'&&e.attack==='charge';
    const previous=e.health;e.health=Math.max(0,e.health-amount);e.flash=.19;
    const d=distance(e,origin)||1;
    if(e.kind!=='boss'){
      e.x+=(e.x-origin.x)/d*knock;e.z+=(e.z-origin.z)/d*knock;
      if(knock>.3){e.mode='recover';e.clock=.52;}
    }else if(broken){e.mode='exposed';e.clock=2.65;this.sound('note',e,'蓄力打断 · 核心暴露');}
    this.signals.push({type:'hit',x:e.x,y:e.y,z:e.z,label:'',value:previous-e.health,source:owner,target:e.id});
    if(e.health<=0){e.mode='down';this.sound('vanish',e);
      this.commit('kill:'+e.id,e.kind==='boss'?{type:'win'}:{type:'foe',id:e.id},o=>{if(o.ok&&e.kind==='boss')this.sound('victory',e);});}
  }
  hitPlayer(amount:number){
    if(this.invincible>0)return;const h=this.hero;
    const damage=this.combat.absorb(Math.max(1,Math.round(amount*(100/(100+this.profile.defense)))));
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
    this.sound('defeat',h,'全队倒下，已在溪边营地复苏');this.inBattle=false;this.saveParty();this.checkpoint(true);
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
      if(isStrike(a))this.combat.normal(comboSlot[a],false);
      if(a==='Charged')this.combat.normal('finish',true);
    }
    if(this.actionAge+1e-8>=duration){this.busy=null;this.comboUntil=this.now+.52;if(this.waitingAttack){this.waitingAttack=false;this.attack();}}
  }
  resonate(x:number,y:number,z:number,radius:number,hits:Set<string>){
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
      if(distance(s,this.hero)<.78&&Math.abs(this.hero.y+1-s.y)<1.55){this.hitPlayer(10);s.life=0;}
      else if(s.y<this.world.ground(s.x,s.z)+.15||this.world.nearby(s.x,s.z).some(p=>distance(s,p)<p.c))s.life=0;
    }
    this.seeds=this.seeds.filter(p=>p.life>0);
  }
  context(p:Place){
    const s=this.save;
    if(p.kind==='guide')return '与'+p.title+'交谈';
    if(p.kind==='recruit')return nextRecruit(this.party.state.unlocked)===p.id?'与'+p.title+'交谈':'';
    if(p.kind==='seal')return s.rift?'':'用'+this.profile.skill+'震开裂岩';
    if(p.kind==='chime')return s.chimes.includes(p.id)?'':'用'+this.profile.skill+'敲响'+p.title;
    if(p.kind==='stone')return s.stones.includes(p.id)?'':'唤醒'+p.title;
    if(p.kind==='chest')return s.opened.includes(p.id)?'':'打开'+p.title;
    if(p.kind==='fruit')return (s.harvest[p.id]||0)>this.clock()?'':'采摘蜜果';
    if(p.kind==='vine')return s.vines.includes(p.id)?'':'采集山藤';
    if(p.kind==='bridge')return s.groveBridge?'':'修复吊桥（山藤 '+s.fiber+'/3）';
    if(p.kind==='camp')return '在营火旁休息';
    if(p.kind==='bell')return s.won?'聆听山谷钟声':'查看石钟';
    return '';
  }
  interact(){
    const p=this.near;if(!p)return;
    if(p.kind==='guide'){
      const lines=guideLines[p.id];this.sound('dialogue',p,lines[Math.min(this.party.state.unlocked.length-1,lines.length-1)]);return;
    }
    if(p.kind==='recruit'){
      const id=p.id as RecruitId,q=recruitQuests[id];if(nextRecruit(this.party.state.unlocked)!==id)return;
      if(!recruitReady(id,this.save)){this.sound('dialogue',p,q.title+' · '+q.clue);return;}
      if(this.inBattle){this.sound('note',p,'先击退附近的敌人，再与伙伴会合');return;}
      this.party.recruit(id);this.target=null;this.saveParty();this.sound('join',p,q.line);return;
    }
    if(p.kind==='seal'||p.kind==='chime'){this.sound('note',p,this.context(p));return;}
    if(p.kind==='camp'){if(this.inBattle)return;this.party.restore();this.saveParty();this.hero.stamina=maxStamina(this.save);this.checkpoint(true);this.sound('note',p,'营火恢复了生命与体力');return;}
    if(p.kind==='bell'){this.sound('bell',p);this.sound('note',p,this.save.won?'钟声回荡在整座山谷':'回响石 '+this.save.stones.length+' / 3');return;}
    let c:Change;
    if(p.kind==='fruit')c={type:'fruit',id:p.id,now:this.clock()};
    else if(p.kind==='bridge')c={type:'bridge'};
    else if(p.kind==='stone'||p.kind==='chest'||p.kind==='vine')c={type:p.kind,id:p.id};
    else return;
    this.commit(p.id,c,o=>{if(o.ok){this.sound(p.kind==='stone'?'resonate':'collect',p,'',o.state.stones.length);if(p.kind==='stone'){this.hero.stamina=maxStamina(o.state);if(this.target===p.id)this.target=null;}}});
  }
  move(dx:number,dz:number,h:Pick<ReturnType<typeof makeHero>,'x'|'y'|'z'|'mode'>=this.hero){
    let x=clamp(h.x+dx,bounds.x0,bounds.x1),z=clamp(h.z+dz,bounds.z0,bounds.z1);
    const avoid=(p:Point,r:number)=>{let ax=x-p.x,az=z-p.z;const d=Math.hypot(ax,az);if(d<r){if(d<.0001){ax=0;az=-1;}x=p.x+ax/(d||1)*r;z=p.z+az/(d||1)*r;}};
    for(const p of this.world.data.platforms)if(h.y<p.top-.48)avoid(p,p.r+.28);
    for(const p of this.world.nearby(x,z))if(Math.abs(h.y-p.y)<2.5)avoid(p,p.c+.28);
    if(!this.save.rift)avoid(this.world.places.get('rift')!,1.22);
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
      h.x=cliff.x+Math.sin(this.climbYaw)*(cliff.r+.13);h.z=cliff.z+Math.cos(this.climbYaw)*(cliff.r+.13);
      h.yaw=this.climbYaw+Math.PI;h.stamina=Math.max(0,h.stamina-(2.5+7*magnitude)*dt);h.clip='Climb';h.speed=magnitude;
      if(h.y>=cliff.top-.14){h.x=cliff.x+Math.sin(this.climbYaw)*(cliff.r-.5);h.z=cliff.z+Math.cos(this.climbYaw)*(cliff.r-.5);h.y=cliff.top;h.mode='ground';this.cliff=null;}
      else if(h.y<this.world.ground(h.x,h.z)+.1&&input.z<0){h.mode='ground';this.cliff=null;}
      return;
    }
    if(input.press.has('jump')&&!this.busy){
      const cliff=this.world.data.platforms.find(p=>p.climb&&Math.abs(distance(p,h)-p.r)<1.55&&h.y<p.top-.5);
      if(cliff&&h.stamina>8){this.cliff=cliff;this.climbYaw=facing(h.x-cliff.x,h.z-cliff.z);h.mode='climb';h.vy=0;h.clip='Climb';this.sound('note',h,'沿岩壁向上 · 跳跃可松手');return;}
      if(h.mode==='ground'){h.mode='air';h.vy=7.4;this.sound('jump');}
      else if(h.mode==='air'&&h.stamina>5){h.mode='glide';h.vy=Math.min(0,h.vy);this.sound('glide');}
      else if(h.mode==='glide'){h.mode='air';}
    }
    let speed=input.sprint&&h.stamina>2?5.25:3.15;
    if(h.mode==='glide')speed=5.1;
    h.speed=magnitude;
    if(this.busy==='Evade')this.move(this.dodgeVector.x*7.4*dt,this.dodgeVector.z*7.4*dt);
    else if(!this.busy){
      if(magnitude>.04){h.yaw+=deltaAngle(h.yaw,facing(dx,dz))*Math.min(1,dt*13);this.move(dx*speed*dt,dz*speed*dt);}
      else if(h.mode==='glide')this.move(Math.sin(h.yaw)*2.7*dt,Math.cos(h.yaw)*2.7*dt);
    }else if(this.busy==='Bash'&&this.actionAge<(this.character==='egg'?.5:.32)){
      const egg=this.character==='egg',speed=egg?3.9:this.character==='mouse'?.55:1.95;
      const braced=egg&&this.foes.some(e=>e.mode!=='down'&&Math.abs(e.y-h.y)<2.7&&distance(e,h)<.82&&Math.abs(deltaAngle(h.yaw,facing(e.x-h.x,e.z-h.z)))<1.4);
      if(!braced)this.move(Math.sin(h.yaw)*speed*dt,Math.cos(h.yaw)*speed*dt);
    }
    const floor=this.world.floor(h.x,h.z,h.y,this.save.groveBridge);
    if(h.mode==='ground'){
      if(h.y>floor+.54){h.mode='air';h.vy=0;}else h.y=floor;
      h.stamina=clamp(h.stamina+(input.sprint&&magnitude>.15?-7:16)*dt,0,maxStamina(this.save));
    }else{
      if(h.mode==='glide'){
        const rising=distance(h,updraft)<6.5;h.vy=rising&&h.y<Math.max(...this.world.data.platforms.map(p=>p.top))+3?2.15:-1.25;
        h.stamina=Math.max(0,h.stamina-6.8*dt);if(h.stamina<=0)h.mode='air';
      }else h.vy=Math.max(-17,h.vy-18.7*dt);
      h.y+=h.vy*dt;
      if(h.y<=floor){h.y=floor;h.vy=0;h.mode='ground';this.sound('land');
        if(this.world.deep(h.x,h.z)&&floor<waterY(h.z)-.38){this.teleport(this.save.checkpoint);this.sound('note',h,'回到岸边 · 可从浅滩、踏石或吊桥渡溪');}}
    }
    if(this.busy||h.mode!=='ground'||magnitude>.08||this.inBattle)this.dancing=false;
    if(!this.busy)h.clip=h.mode==='glide'?'Glide':h.mode==='air'?'Jump':magnitude>.08?'Run':this.dancing?'Groove':'Idle';
  }
  enemies(dt:number){
    const h=this.hero;this.inBattle=false;
    for(const e of this.foes){
      if(!this.targetable(e))continue;
      const boss=e.kind==='boss',d=distance(e,h);e.flash=Math.max(0,e.flash-dt);e.y=this.world.ground(e.x,e.z);
      const playerInReach=Math.abs(h.y-e.y)<(boss?3.4:2.9);
      const outside=distance(h,e.origin)>(boss?19:16);
      if(boss)e.awayTime=outside?e.awayTime+dt:0;
      if(outside||(!boss&&Math.abs(h.y-e.y)>7)){
        if(boss&&e.health<e.max&&e.awayTime<4)this.inBattle=true;
        e.mode='idle';const home=distance(e,e.origin);
        if(home>.08){e.x+=(e.origin.x-e.x)/home*dt*2;e.z+=(e.origin.z-e.z)/home*dt*2;}
        if(boss&&e.awayTime>=4)e.health=e.max;continue;
      }
      if(e.mode==='idle'&&(d>(boss?10:7.4)||!playerInReach))continue;
      this.inBattle=true;e.phase=boss?(e.health/e.max>.67?1:e.health/e.max>.34?2:3):1;e.clock-=dt;
      if(e.mode==='recover'||e.mode==='exposed'){if(e.clock<=0)e.mode='pursue';continue;}
      if(e.mode==='tell'){
        if(e.clock<=0){
          e.mode='lunge';e.struck=false;e.clock=e.attack==='charge'?.76:e.attack==='flurry'?.82:.35;
          if(e.attack==='seed'){for(const a of (e.count%3===0?[-.21,0,.21]:[0]))this.seeds.push({x:e.x,z:e.z,y:e.y+1.15,dx:Math.sin(e.yaw+a)*6.2,dz:Math.cos(e.yaw+a)*6.2,life:2.3});this.sound('seed',e);}
          if(e.attack==='quake')this.sound('quake',e);
        }continue;
      }
      if(e.mode==='lunge'){
        if(e.attack==='charge'){e.x+=Math.sin(e.yaw)*(boss?8.4:5.2)*dt;e.z+=Math.cos(e.yaw)*(boss?8.4:5.2)*dt;}
        const range=e.attack==='quake'?4.4:e.attack==='flurry'?3.45:boss?2.9:1.6;
        if(e.attack!=='seed'&&playerInReach&&d<range&&!e.struck){this.hitPlayer(boss?18:9);e.struck=true;}
        if(e.attack==='flurry'&&e.clock>.32&&e.clock<.35)e.struck=false;
        if(e.kind==='wisp'&&d<3.8){const side=e.count%2?1:-1;e.x+=(Math.cos(e.yaw)*side-Math.sin(e.yaw))*.034*dt*60;e.z+=(-Math.sin(e.yaw)*side-Math.cos(e.yaw))*.034*dt*60;}
        if(e.clock<=0){e.mode=boss&&e.phase===3?'exposed':'recover';e.clock=e.mode==='exposed'?2.55:boss?1.2:1.05;}continue;
      }
      e.mode='pursue';e.yaw=facing(h.x-e.x,h.z-e.z);
      const range=e.kind==='wisp'?6.3:boss?(e.phase===2?6.5:3.4):3.15;
      if(d<=range&&playerInReach){
        e.mode='tell';e.count++;
        e.attack=e.kind==='wisp'?'seed':!boss?(e.count%3===0?'swipe':'charge'):e.phase===2?'charge':e.phase===3?'flurry':e.count%2?'swipe':'quake';
        e.clock=boss?(e.attack==='charge'?1.55:1.05):.88;this.sound('tell',e,e.attack);
      }else if(d>.25){
        const speed=boss?1.7:e.kind==='wisp'?2.05:1.85;
        e.x+=(h.x-e.x)/d*dt*speed;e.z+=(h.z-e.z)/d*dt*speed;
      }
    }
  }
  step(dt:number,input:Controls){
    if(!(dt>0))return;this.now+=dt;this.uptime+=dt;
    this.party.tick(dt);
    if(this.heard&&(this.now>=this.heardUntil||!this.context(this.heard)))this.heard=null;
    this.dodging=Math.max(0,this.dodging-dt);this.invincible=Math.max(0,this.invincible-dt);
    const eater=this.character;
    if(input.press.has('eat')&&(this.hero.hp<this.profile.hp||this.hero.stamina<maxStamina(this.save)))this.commit('eat',{type:'eat'},o=>{
      if(!o.ok)return;
      this.hero.stamina=Math.min(maxStamina(this.save),this.hero.stamina+45);
      const member=this.party.state.members[eater];if(member.hp>0)member.hp=Math.min(characters[eater].hp,member.hp+25);this.saveParty();
    });
    if(input.press.has('dodge')&&this.dodging<=0&&this.hero.mode==='ground'&&this.hero.stamina>=12&&(!this.busy||this.busy==='Hurt')){
      const angle=this.cameraYaw+(Math.hypot(input.x,input.z)>.15?facing(input.x,input.z):Math.PI/2);
      this.dodgeVector={x:Math.sin(angle),z:Math.cos(angle)};this.dodging=.8;this.invincible=.25;this.hero.stamina-=12;this.start('Evade');this.sound('dodge');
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
    this.locomotion(dt,input);this.advanceAction(dt);this.combat.tick(dt);this.rings(dt);this.enemies(dt);if(this.inBattle)this.combatTime+=dt;
    const h=this.hero;this.near=this.places.filter(p=>Math.abs(p.y-h.y)<2.8&&distance(h,p)<(p.kind==='bell'?5:2.8)&&this.context(p)).sort((a,b)=>distance(h,a)-distance(h,b))[0];
    if(input.press.has('use'))this.interact();
    const z=this.world.zone(h);this.area=z.id;
    if(!this.save.found.includes(z.id)&&distance(z,h)<15)this.commit('area:'+z.id,{type:'discover',id:z.id},o=>{if(o.ok)this.sound('discover',h,z.name);});
    this.checkpoint();
  }
  objective(){
    if(this.target&&this.target!=='grove')return this.world.places.get(this.target)!;
    const id=nextRecruit(this.party.state.unlocked);
    if(id&&!this.target){
      if(recruitReady(id,this.save))return this.world.places.get(id)!;
      if(id==='mouse')return this.world.places.get('chest0')!;
      if(id==='egg')return this.world.places.get(this.save.rift?'crag':'rift')!;
      const bell=this.world.data.items.find(p=>p.kind==='chime'&&!this.save.chimes.includes(p.id));
      return bell??this.world.places.get('grove')!;
    }
    if(this.target==='grove'||(this.save.stones.includes('crag')&&!this.save.stones.includes('grove'))){
      const chimes=this.world.data.items.filter(p=>p.kind==='chime'&&!this.save.chimes.includes(p.id)).sort((a,b)=>distance(a,this.hero)-distance(b,this.hero));
      return chimes[0]||this.world.places.get('grove')!;
    }
    if(!this.save.stones.includes('crag'))return this.world.places.get(this.save.rift?'crag':'rift')!;
    if(!this.save.stones.includes('grove'))return this.world.places.get('grove')!;
    if(!this.save.stones.includes('wind'))return this.world.places.get('wind')!;
    return this.world.places.get('bell')!;
  }
  get areaName(){return ZONES.find(z=>z.id===this.area)!.name;}
}
