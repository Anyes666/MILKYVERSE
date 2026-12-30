import {characters,isLantern,isStar,type CharacterId,type ComboSlot,type LanternId} from './characters.ts';
import type {CombatManager,Position} from './combat.ts';
import type {Foe} from './simulation.ts';
import {deltaAngle,distance,facing} from './world.ts';
import {skillLevel} from './party.ts';

export const lanternAnswers={
  ember:'连灯',volt:'连灯',aban:'连灯',
  brook:'春潮',moss:'春潮',frog:'春潮',
  gale:'凝风',frost:'凝风',mouse:'凝风',
  dune:'护月',luna:'护月',egg:'护月',
  sunny:'凝风',eve:'春潮',verna:'连灯',peach:'护月',aster:'连灯',
  shiori:'连灯',mio:'凝风',milu:'春潮',serenna:'护月'
} as const;
export type LanternReaction=typeof lanternAnswers[CharacterId];
const canRelay=(id:CharacterId)=>isLantern(id)||isStar(id);

// The first beat is immediate; subsequent beats belong to the caster even
// after a swap. Both the visuals and damage use the same position and radius.
const bursts={
  ember:{count:3,period:.46,radius:4,power:27},
  brook:{count:4,period:.78,radius:5,power:16},
  gale:{count:6,period:.48,radius:9,power:16},
  moss:{count:4,period:1,radius:5,power:14},
  volt:{count:5,period:.62,radius:10,power:18},
  frost:{count:2,period:1.25,radius:4.5,power:36},
  dune:{count:3,period:.65,radius:5.3,power:26},
  luna:{count:5,period:.9,radius:10,power:15}
};
interface Zone extends Position {owner:LanternId;beat:number;next:number}
const point=(p:Position)=>({x:p.x,y:p.y,z:p.z});
const end=(p:Position&{yaw:number},r:number)=>({x:p.x+r*Math.sin(p.yaw),y:p.y,z:p.z+r*Math.cos(p.yaw)});
const angle=(h:Position&{yaw:number},e:Foe)=>Math.abs(deltaAngle(h.yaw,facing(e.x-h.x,e.z-h.z)));
const windowSeconds=4;

export class LanternCombat {
  private combat:CombatManager;
  private source:CharacterId|null=null;
  private armedUntil=0;
  private exchange:{from:CharacterId;to:CharacterId;until:number;live:boolean;caught?:boolean}|null=null;
  private parry?:{from:CharacterId;until:number};
  private moonUntil=0;
  zones:Zone[]=[];
  constructor(combat:CombatManager){this.combat=combat;}
  clear(){this.zones=[];this.source=null;this.exchange=null;this.parry=undefined;this.moonUntil=0;}
  get moon(){return this.moonUntil>this.combat.game.now;}
  dropMoon(){this.moonUntil=0;}
  armCatch(){
    const g=this.combat.game;
    this.exchange=null;
    this.parry={from:g.character,until:g.now+windowSeconds};
  }
  // A successful bowl parry gives one shared four-second window. A swap
  // doesn't refresh it. An ordinary skill relay keeps its original timing.
  get catchBeat(){
    const g=this.combat.game,p=this.parry,x=this.exchange;
    if(p?.from===g.character&&p.until>g.now+1e-8)return {from:p.from,swapped:false,left:p.until-g.now};
    if(x?.caught&&x.live&&x.to===g.character&&x.until>g.now+1e-8)return {from:x.from,swapped:true,left:x.until-g.now};
  }
  get ready(){
    const g=this.combat.game;
    return this.source===g.character&&g.now<this.armedUntil?this.source:null;
  }
  get pending(){
    const g=this.combat.game,x=this.exchange;
    return x?.live&&x.to===g.character&&g.now+(x.caught?1e-8:0)<x.until?lanternAnswers[x.to]:null;
  }
  arm(id:CharacterId){
    const g=this.combat.game,x=this.exchange;
    if(id===g.character){
      if(!canRelay(id)&&!g.party.state.order.some(canRelay))return;
      this.source=id;this.armedUntil=g.now+windowSeconds;
    }else if(x&&x.from===id&&x.to===g.character&&g.now<x.until){
      // A bubble or courier dash may only arrive after the hand-off.
      x.live=true;
    }
  }
  pass(from:CharacterId){
    const g=this.combat.game,to=g.character;
    const beat=this.parry;
    this.exchange=from!==to&&beat?.from===from&&g.now+1e-8<beat.until?
      {from,to,until:beat.until,live:true,caught:true}:
      from!==to&&(canRelay(from)||canRelay(to))?
      {from,to,until:g.now+windowSeconds,live:this.source===from&&g.now<this.armedUntil}:null;
    this.parry=undefined;this.source=null;
  }
  answer(target:Foe){
    const reaction=this.pending;if(!reaction)return;
    const beat=this.catchBeat;
    this.exchange=null;
    const c=this.combat,g=c.game,id=g.character;
    c.record(reaction,target,target.id);
    if(beat?.swapped)g.signals.push({...point(target),type:'catch',label:reaction,source:beat.from,target:target.id,value:beat.left});
    if(reaction==='连灯'){
      for(const e of c.enemies(target,3.8))c.hit(id,e,20,.2,true,false,target);
    }else if(reaction==='凝风'){
      for(const e of c.enemies(target,4)){
        c.hit(id,e,11,0,true,false,target);this.stop(e,1.55);
      }
    }else if(reaction==='春潮'){
      this.heal(6,'party');
    }else this.shield(18,4);
  }
  private stop(e:Foe,seconds:number){
    if(e.kind==='boss'||e.mode==='down')return;
    e.clock=e.mode==='recover'?Math.max(e.clock,seconds):seconds;e.mode='recover';
  }
  private shield(hp:number,time:number){
    const c=this.combat;
    this.moonUntil=Math.max(this.moonUntil,c.game.now+time);
    c.shieldHp=Math.max(c.shieldHp,hp);c.shieldTime=Math.max(c.shieldTime,time);
    c.game.sound('shellLand');
  }
  private heal(points:number,who:'party'|'worst'|'active'){
    const g=this.combat.game,{order,members}=g.party.state;
    const hurt=order.filter(id=>members[id].hp>0&&members[id].hp<characters[id].hp);
    if(!hurt.length)return;
    const missing=(id:CharacterId)=>characters[id].hp-members[id].hp;
    const recipients=who==='party'?hurt:who==='worst'?[hurt.sort((a,b)=>missing(b)-missing(a))[0]]:hurt.filter(id=>id===g.character);
    if(!recipients.length)return;
    for(const id of recipients)members[id].hp+=Math.min(points,missing(id));
    g.saveParty();this.flare('moss',g.hero,1.35);
  }
  private flare(id:LanternId,p:Position,radius:number){
    this.combat.game.signals.push({...point(p),type:'lantern',value:radius,source:id,label:''});
  }
  normal(id:LanternId,slot:ComboSlot,charged:boolean,amount:number){
    const c=this.combat,g=c.game,h=g.hero,s=characters[id][slot],color=characters[id].color;
    const last=slot==='finish',melee=id==='dune'||id==='brook',reach=s.reach+(charged?.35:0);
    const primary=c.aimed(reach,melee?s.arc:1.45);
    if(primary&&!melee)h.yaw=facing(primary.x-h.x,primary.z-h.z);
    if(!melee)c.beam(h,primary??end(h,reach),color,.2);
    if(melee&&last)this.flare(id,h,reach);
    const targets=melee||id==='gale'||id==='frost'&&last?
      c.enemies(h,Math.max(3.15,reach)).filter(e=>{
        const d=distance(h,e),a=angle(h,e);
        if(d>reach&&e.kind!=='boss')return false;
        if(id==='gale')return a<Math.PI/2&&Math.sin(a)*d<.72;
        return d<.75||a<s.arc;
      }):primary?[primary]:[];
    let landed=false;
    for(const e of targets){
      if(!melee&&e!==primary)c.beam(h,e,color,.16);
      if(!c.normalHit(id,e,amount,s.push))continue;
      landed=true;
      if(!last)continue;
      if(id==='brook')c.element('water',e,id);
      if(id==='ember'){
        this.flare(id,e,2.4);
        for(const other of c.enemies(e,2.4))if(other!==e)c.hit(id,other,amount*.55);
      }
      if(id==='moss'||id==='volt')c.chain(e,id,id==='volt'&&e.wetUntil>g.now?2:1,amount*.5,color);
      if(id==='luna'){
        const next=c.enemies(h,reach).find(other=>other!==e);
        if(next){c.beam(h,next,color,.32);c.hit(id,next,amount*.65);}
      }
    }
    if(landed)c.gain(id,charged?10:7);
  }
  skill(id:LanternId,target?:Foe){
    const c=this.combat,g=c.game,h=g.hero,color=characters[id].color;
    if(target)h.yaw=facing(target.x-h.x,target.z-h.z);
    const center=point(target??end(h,6));
    let success=false;
    const strike=(e:Foe,power:number,push=0,origin:Position=h)=>{
      const hp=e.health;
      // A reaction can defeat the target before the direct hit lands.
      if(id==='brook')c.element('water',e,id);
      if(id==='gale')c.element('wind',e,id);
      if(id==='luna')c.element('prism',e,id);
      c.hit(id,e,power,push,true,true,origin);
      if(e.health<hp)success=true;
    };
    if(id==='brook'||id==='dune'){
      const tide=id==='brook',range=tide?7:4;
      this.flare(id,h,range);
      if(!tide){this.shield(20+4*skillLevel(g.party.current),5);success=g.inBattle;}
      for(const e of c.enemies(h,range)){
        if(tide&&angle(h,e)>1.32)continue;
        strike(e,tide?26:19,tide?-Math.min(2.8,Math.max(0,distance(h,e)-1.7)):.72);
      }
    }else{
      c.beam(h,center,color,.36);
      const radius=id==='gale'?4.8:id==='ember'?3.4:id==='frost'?3:1.1;
      this.flare(id,center,radius);
      if(!target)return;
      if(id==='gale'||id==='ember'||id==='frost'){
        for(const e of c.enemies(center,radius)){
          const pull=Math.min(3,Math.max(0,distance(e,center)-.85));
          strike(e,id==='gale'?21:id==='ember'?33:23,id==='gale'?-pull:0,center);
          if(id==='frost')this.stop(e,e.wetUntil>g.now?2.4:1.35);
        }
      }else{
        strike(target,id==='luna'?21:26);
        if(id==='volt')c.chain(target,id,3,16,color);
        if(id==='moss'&&success)this.heal(15,'worst');
      }
    }
    if(success)c.gain(id,16,true);
  }
  burst(id:LanternId){
    const c=this.combat,h=c.game.hero;
    const p=id==='ember'||id==='frost'?c.aimed(12)??h:h;
    const zone={...point(p),owner:id,beat:0,next:0};
    this.zones.push(zone);this.pulse(zone);
  }
  tick(dt:number){
    if(!this.zones.length)return;
    const h=this.combat.game.hero;
    for(const z of this.zones){
      if(z.owner==='brook'||z.owner==='luna'){z.x=h.x;z.y=h.y;z.z=h.z;}
      z.next-=dt;
      if(z.next<=1e-8)this.pulse(z);
    }
    this.zones=this.zones.filter(z=>z.beat<bursts[z.owner].count);
  }
  private pulse(z:Zone){
    const id=z.owner,c=this.combat,g=c.game;
    const {radius,power,period}=bursts[id],color=characters[id].color;
    const targets=c.enemies(z,radius);
    z.next+=period;
    if(id==='gale'||id==='volt'||id==='luna'){
      if(targets.length){
        const e=(id==='volt'&&targets.find(t=>t.wetUntil>g.now))||targets[z.beat%targets.length];
        const from=id==='luna'?z:{x:e.x+Math.sin(z.beat*2.4),y:e.y+3,z:e.z+Math.cos(z.beat*2.4)};
        c.beam(from,e,color,.3);this.flare(id,e,1.15);
        if(id==='gale')c.element('wind',e,id);
        c.hit(id,e,power,0,true,false,from);
        if(id==='volt')c.chain(e,id,1,8,color);
        if(id==='luna'&&g.character!==id)c.gain(g.character,4);
      }
    }else{
      this.flare(id,z,radius);
      if(id==='moss'&&distance(g.hero,z)<=radius&&Math.abs(g.hero.y-z.y)<3)this.heal(5,'active');
      for(const e of targets){
        if(id==='brook')c.element('water',e,id);
        c.hit(id,e,power,id==='dune'?.4:0,true,id==='dune',z);
        if(id==='frost'&&z.beat===0)this.stop(e,1.5);
      }
    }
    z.beat++;
  }
}
