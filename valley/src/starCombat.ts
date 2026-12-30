import {characters,type CharacterId,type StarId,type ComboSlot} from './characters.ts';
import type {CombatManager,Position} from './combat.ts';
import type {Foe} from './simulation.ts';
import {maxStamina} from './save.ts';
import {skillLevel} from './party.ts';
import {deltaAngle,distance,facing} from './world.ts';

export const vernaSkillArc=1.25;
export const mioSkillArc=1.3,serennaSkillArc=1.14,trackHalfWidth=2.2;
export const bursts={
  sunny:{radius:5.4,period:1,count:4,power:15},
  eve:{radius:6,period:1,count:4,power:14},
  verna:{radius:5.8,period:.4,count:3,power:28},
  peach:{radius:5.4,period:1,count:3,power:20},
  aster:{radius:12,period:.65,count:5,power:17},
  shiori:{radius:12,period:.7,count:3,power:25},
  mio:{radius:9,period:.8,count:3,power:27},
  milu:{radius:6,period:1,count:4,power:13},
  serenna:{radius:6,period:.9,count:4,power:19}
};
type Cue=ComboSlot|'charged'|'skill'|'burst'|'bounce'|'rain'|'orbit'|'echo'|'heal'|'weave'|'thorn'|'pounce'
  |'ink'|'kite'|'train'|'acorn'|'winter';
interface Zone {owner:StarId;beat:number;next:number}
interface Drop {from:Position;seen:Set<string>;next:number}
interface Hunt {prey:Foe;remaining:number;next:number}
const point=({x,y,z}:Position)=>({x,y,z});
const direction=(h:Position,e:Position)=>facing(e.x-h.x,e.z-h.z);
const within=(h:Position&{yaw:number},e:Position,arc:number)=>
  distance(h,e)<.75||Math.abs(deltaAngle(h.yaw,direction(h,e)))<=arc;

// All deadlines use the simulation clock. A cast and CombatManager.tick can
// share a frame, so the cast frame must not count towards the next beat.
export class StarCombat {
  private combat:CombatManager;
  private drop:Drop|null=null;
  private flowers?:WeakSet<Foe>;
  private healAfter=0;
  private bladeCount=0;
  private bladeUntil=0;
  private bladeAfter=0;
  private wovenUntil=0;
  private knots=new WeakMap<Foe,number>();
  private hunt:Hunt|null=null;
  private letter:{target:Foe;until:number;passed:boolean}|null=null;
  private ice=new WeakMap<Foe,{until:number;wet:boolean}>();
  private wingsUntil=0;
  private lightUntil=0;
  miracle=0;
  zones:Zone[]=[];
  constructor(combat:CombatManager){this.combat=combat;}
  clear(){
    this.zones=[];this.drop=null;this.flowers=undefined;this.healAfter=0;
    this.bladeCount=this.bladeUntil=this.bladeAfter=0;
    this.hunt=null;this.clearShield();this.knots=new WeakMap();
    this.letter=null;this.ice=new WeakMap();this.wingsUntil=0;
  }
  private present(id:StarId){
    const {order,members}=this.combat.game.party.state;
    return order.includes(id)&&members[id].hp>0;
  }
  private cue(source:StarId,label:Cue,p:Position,value:number,target?:Foe){
    const g=this.combat.game;
    g.signals.push({...point(p),type:'star',source,label,value,target:target?.id,yaw:g.hero.yaw});
  }
  // A new prism mark replaces the old owner's healing right. A water hit
  // from any ally can trigger it, even after Eve hands over the field.
  mark(e:Foe,owner:CharacterId){
    if(owner==='eve')(this.flowers??=new WeakSet()).add(e);
    else this.flowers?.delete(e);
  }
  hasFlower(e:Foe){
    return !!this.flowers?.has(e)&&e.markUntil>this.combat.game.now&&this.present('eve');
  }
  refract(e:Foe){
    const g=this.combat.game,h=g.hero;
    if(!this.flowers?.delete(e)||!this.present('eve')||g.now+1e-8<this.healAfter||h.hp<=0||h.hp>=g.profile.hp)return;
    this.healAfter=g.now+.6;h.hp+=9;g.saveParty();this.cue('eve','heal',h,1.45);
  }
  get swords(){
    return this.bladeCount&&this.combat.game.now<this.bladeUntil&&this.present('verna')?this.bladeCount:0;
  }
  answer(e:Foe){
    const c=this.combat,g=c.game;
    // The short lockout keeps one sweeping attack from spending all blades.
    if(!this.swords||g.now+1e-8<this.bladeAfter||!g.targetable(e))return;
    this.bladeCount--;this.bladeAfter=g.now+.3;
    this.cue('verna','echo',e,1.3,e);
    c.hit('verna',e,e.wetUntil>g.now||e.markUntil>g.now?16:10,0,true);
  }
  get woven(){
    const c=this.combat;
    return c.game.now<this.wovenUntil&&c.shieldTime>0&&c.shieldHp>0&&this.present('peach');
  }
  clearShield(){this.wovenUntil=this.lightUntil=this.miracle=0;}
  bound(e:Foe){
    return e.mode==='recover'&&this.combat.game.now<(this.knots.get(e)??0);
  }
  private weave(repair:boolean){
    const c=this.combat,g=c.game;
    const hp=repair?Math.min(36,c.shieldHp+8):21+4*skillLevel(g.party.state.members.peach);
    c.shieldHp=Math.max(c.shieldHp,hp);c.shieldTime=Math.max(c.shieldTime,6);
    this.wovenUntil=g.now+6;
  }
  counter(absorbed:number){
    const c=this.combat,h=c.game.hero,range=4.5;
    this.cue('peach','thorn',h,range);
    for(const e of c.enemies(h,range))c.hit('peach',e,Math.min(18,6+absorbed),0,true);
  }
  hunted(e:Foe){
    return this.hunt?.prey===e&&this.combat.game.targetable(e)&&this.present('aster');
  }
  private pounce(power:number){
    const c=this.combat,h=c.game.hero,targets=c.enemies(h,bursts.aster.radius);
    const prey=targets.find(e=>this.hunted(e))??targets[0];
    if(!prey)return;
    if(this.hunt)this.hunt.prey=prey;
    c.beam(h,prey,characters.aster.color,.22);this.cue('aster','pounce',prey,1.7,prey);
    for(const e of c.enemies(prey,1.7))c.hit('aster',e,e===prey?power:power*.5,0,true);
  }
  sealed(e:Foe){
    return this.letter?.target===e&&this.combat.game.now<this.letter.until&&this.present('shiori');
  }
  pass(previous:CharacterId){
    if(this.letter&&previous==='shiori')this.letter.passed=true;
  }
  onDamage(e:Foe,id:CharacterId){
    const c=this.combat,g=c.game;
    // Knockback normally sets a short recovery. It cannot shorten ice or silk.
    if(e.mode==='recover')e.clock=Math.max(e.clock,(this.ice.get(e)?.until??0)-g.now,(this.knots.get(e)??0)-g.now);
    if(!this.letter?.passed||id==='shiori'||id!==g.character||!this.sealed(e))return;
    // Consume before the splash: a lethal opening hit still earns the reply.
    this.letter=null;
    this.cue('shiori','ink',e,3.5,e);
    for(const t of c.enemies(e,3.5))c.hit('shiori',t,27,0,true,false,e);
    c.gain(id,9);
  }
  get wings(){return this.combat.game.now<this.wingsUntil&&this.present('serenna');}
  frozen(e:Foe){
    return e.mode==='recover'&&this.combat.game.now<(this.ice.get(e)?.until??0);
  }
  private freeze(e:Foe){
    if(e.kind==='boss'||e.mode==='down'||e.mode==='exposed')return;
    const now=this.combat.game.now,wet=e.wetUntil>now,duration=wet?2.8:1.4;
    const prior=this.ice.get(e);
    e.clock=e.mode==='recover'?Math.max(e.clock,duration):duration;
    e.mode='recover';
    if(!prior||prior.until<now+duration)this.ice.set(e,{until:now+duration,wet});
  }
  thawDelay(e:Foe){
    const frost=this.ice.get(e);
    if(!frost||frost.wet||!this.frozen(e))return;
    // Water before or after the scepter grants the same single extension.
    frost.wet=true;frost.until+=1.4;
    e.clock=Math.max(e.clock,frost.until-this.combat.game.now);
  }
  get lit(){
    const c=this.combat;
    return this.lightUntil>c.game.now&&c.shieldHp>0&&c.shieldTime>0&&this.present('milu');
  }
  private protect(party:boolean){
    const c=this.combat,g=c.game,{order,members}=g.party.state;
    const living=order.filter(id=>members[id].hp>0);
    // The worst wound matters most, but several hurt allies also brighten
    // the lamp. Downed and benched characters contribute neither healing nor power.
    const wounds=living.map(id=>Math.max(0,1-members[id].hp/characters[id].hp));
    const average=wounds.reduce((sum,w)=>sum+w,0)/Math.max(1,wounds.length);
    const wounded=.65*Math.max(0,...wounds)+.35*average;
    const nearby=c.enemies(g.hero,5).length;
    this.miracle=Math.min(3,nearby)*.15+wounded*.55;
    const level=skillLevel(members.milu);
    const guard=party?Math.min(44,c.shieldHp+6+Math.round(6*this.miracle)):18+4*level+Math.round(24*this.miracle);
    c.shieldHp=Math.max(c.shieldHp,guard);c.shieldTime=Math.max(c.shieldTime,6);
    this.lightUntil=g.now+6;
    const heal=party?4+Math.round(4*this.miracle):6+Math.round(10*this.miracle);
    let changed=false;
    for(const id of living){
      if(!party&&id!==g.character)continue;
      if(members[id].hp>=characters[id].hp)continue;
      members[id].hp=Math.min(characters[id].hp,members[id].hp+heal);
      changed=true;
    }
    if(changed){g.saveParty();this.cue('milu','heal',g.hero,1.45);}
  }
  normal(id:StarId,slot:ComboSlot,charged:boolean,amount:number){
    const c=this.combat,h=c.game.hero,s=characters[id][slot],reach=s.reach+(charged?.35:0);
    const label=charged?'charged':slot;
    let landed=false;
    if(id==='verna'||id==='aster'||id==='mio'){
      this.cue(id,label,h,reach);
      for(const e of c.enemies(h,Math.max(3.15,reach))){
        if(e.kind!=='boss'&&distance(h,e)>reach||!within(h,e,charged?Math.PI:s.arc))continue;
        const hp=e.health;c.normalHit(id,e,amount,s.push);
        if(e.health<hp)landed=true;
      }
    }else{
      const e=c.aimed(reach,s.arc);
      if(e)h.yaw=direction(h,e);
      this.cue(id,label,h,reach,e);
      c.beam(h,e??{x:h.x+Math.sin(h.yaw)*reach,y:h.y,z:h.z+Math.cos(h.yaw)*reach},characters[id].color,.2);
      if(!e)return;
      const hp=e.health;c.normalHit(id,e,amount,s.push);
      landed=e.health<hp;
      if(landed&&slot==='finish'&&(id==='sunny'||id==='eve'))c.element(id==='sunny'?'water':'prism',e,id);
    }
    if(landed)c.gain(id,charged?10:7);
  }
  private strike(id:StarId,e:Foe,power:number,breaking=false){
    const c=this.combat,hp=e.health;
    if(id==='sunny')c.element('water',e,id);
    if(id==='eve')c.element('prism',e,id);
    c.hit(id,e,power,0,true,breaking);
    return e.health<hp;
  }
  skill(id:StarId,target?:Foe){
    const c=this.combat,g=c.game,h=g.hero;
    if(id==='milu'){
      this.protect(false);this.cue(id,'skill',h,5);
      let landed=false;
      for(const e of c.enemies(h,5))if(this.strike(id,e,15+9*this.miracle,true))landed=true;
      if(!landed)return;
    }else if(id==='verna'||id==='mio'||id==='serenna'){
      const range=id==='mio'?5.4:id==='serenna'?8:4.6;
      const arc=id==='mio'?mioSkillArc:id==='serenna'?serennaSkillArc:vernaSkillArc,foe=c.aimed(range,arc);
      const aim=foe&&(id==='verna'||within(h,foe,arc))?foe:undefined;
      if(aim)h.yaw=direction(h,aim);
      this.cue(id,'skill',h,range,aim);
      let landed=false;
      for(const e of c.enemies(h,range)){
        if(!within(h,e,arc))continue;
        const hp=e.health;
        c.hit(id,e,id==='mio'?26:id==='serenna'?24:22,id==='mio'?1.35:0,true,true);
        if(e.health>=hp)continue;
        landed=true;
        if(id==='serenna')this.freeze(e);
      }
      if(!landed)return;
      if(id==='verna'){this.bladeCount=3;this.bladeUntil=g.now+6;this.bladeAfter=0;}
      if(id==='mio'){
        const {order,members}=g.party.state;
        for(const who of order)if(who!==id&&members[who].hp>0)members[who].skillCd=Math.max(0,members[who].skillCd-2);
      }
    }else{
      const radius=id==='eve'?3.3:id==='peach'?3.6:1.2;
      if(target)h.yaw=direction(h,target);
      this.cue(id,'skill',target??h,radius,target);
      if(id==='peach')this.weave(false);
      if(!target)return;
      c.beam(h,target,characters[id].color,.32);
      if(id==='sunny'){
        if(!this.strike(id,target,25,true))return;
        this.drop={from:point(target),seen:new Set([target.id]),next:g.now+.2};
      }else if(id==='shiori'){
        if(!this.strike(id,target,24,true))return;
        this.letter=target.mode==='down'?null:{target,until:g.now+7,passed:false};
      }else if(id==='aster'){
        if(!this.strike(id,target,19,true))return;
        this.hunt={prey:target,remaining:3,next:g.now+1};
      }else{
        let landed=false;
        for(const e of c.enemies(target,radius)){
          if(!this.strike(id,e,id==='peach'?18:21,true))continue;
          landed=true;
          if(id==='peach'&&e.kind!=='boss'&&e.mode!=='down'&&e.mode!=='exposed'){
            e.clock=e.mode==='recover'?Math.max(e.clock,1.6):1.6;e.mode='recover';
            this.knots.set(e,g.now+1.6);
          }
        }
        if(!landed)return;
      }
    }
    c.gain(id,16,true);
  }
  private bounce(d:Drop){
    const c=this.combat,e=c.enemies(d.from,6).find(t=>!d.seen.has(t.id));
    if(!e){this.drop=null;return;}
    c.beam(d.from,e,characters.sunny.color,.24);this.cue('sunny','bounce',e,1.2,e);
    this.strike('sunny',e,14);d.seen.add(e.id);
    if(d.seen.size===3)this.drop=null;
    else{d.from=point(e);d.next+=.2;}
  }
  burst(id:StarId){
    const g=this.combat.game,z={owner:id,beat:0,next:g.now};
    if(id==='serenna')this.wingsUntil=g.now+6;
    this.cue(id,'burst',g.hero,bursts[id].radius);
    this.zones.push(z);this.pulse(z);
  }
  private pulse(z:Zone){
    const c=this.combat,g=c.game,h=g.hero,id=z.owner,{radius,power,period}=bursts[id];
    z.beat++;z.next+=period;
    if(id==='aster')return this.pounce(power);
    if(id==='shiori'){
      const targets=c.enemies(h,radius),e=targets.find(t=>this.sealed(t))??targets[0];
      if(!e)return;
      this.cue(id,'kite',e,2.4,e);c.beam(h,e,characters[id].color,.26);
      for(const t of c.enemies(e,2.4))this.strike(id,t,power);
      return;
    }
    if(id==='mio'){
      const x=Math.sin(h.yaw),z=Math.cos(h.yaw);
      this.cue(id,'train',h,radius);
      for(const e of c.enemies(h,Math.hypot(radius,trackHalfWidth))){
        const dx=e.x-h.x,dz=e.z-h.z,along=dx*x+dz*z;
        if(along>=0&&along<=radius&&Math.abs(dx*z-dz*x)<=trackHalfWidth)this.strike(id,e,power,true);
      }
      return;
    }
    if(id==='sunny')this.cue(id,'rain',h,radius);
    else if(id==='eve')this.cue(id,'orbit',h,radius);
    else if(id==='peach')this.cue(id,'weave',h,radius);
    else if(id==='milu'){this.protect(true);this.cue(id,'acorn',h,radius);}
    else if(id==='serenna')this.cue(id,'winter',h,radius);
    else if(z.beat>1)this.cue(id,'echo',h,radius);
    let landed=false;
    for(const e of c.enemies(h,radius))if(this.strike(id,e,power,id==='verna'))landed=true;
    if(id==='sunny'&&landed)h.stamina=Math.min(maxStamina(g.save),h.stamina+5);
    if(id==='peach'&&landed)this.weave(true);
  }
  tick(){
    const now=this.combat.game.now+1e-8;
    if(this.flowers&&!this.present('eve'))this.flowers=undefined;
    if(this.bladeCount&&!this.swords)this.bladeCount=0;
    if(this.wovenUntil&&!this.woven)this.wovenUntil=0;
    if(this.wingsUntil&&!this.wings)this.wingsUntil=0;
    if(this.lightUntil&&!this.lit)this.lightUntil=this.miracle=0;
    if(this.letter&&(!this.sealed(this.letter.target)||!this.combat.game.targetable(this.letter.target)))this.letter=null;
    if(this.hunt){
      if(!this.present('aster'))this.hunt=null;
      else if(this.hunt.next<=now){
        this.pounce(10);this.hunt.next+=1;
        if(!--this.hunt.remaining)this.hunt=null;
      }
    }
    if(this.drop){
      if(!this.present('sunny'))this.drop=null;
      else if(this.drop.next<=now)this.bounce(this.drop);
    }
    for(let i=this.zones.length-1;i>=0;i--){
      const z=this.zones[i];
      if(!this.present(z.owner)){this.zones.splice(i,1);continue;}
      if(z.next<=now)this.pulse(z);
      if(z.beat===bursts[z.owner].count)this.zones.splice(i,1);
    }
  }
}
