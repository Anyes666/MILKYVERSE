import type {Adventure,Foe} from './simulation.ts';
import {characters,type CharacterId} from './characters.ts';
import {skillLevel} from './party.ts';
import {distance,deltaAngle,facing,type Point} from './world.ts';

export type Resonance='扩散回响'|'折光共鸣'|'震荡共鸣';
export type Position=Point&{y:number};
type Element='water'|'wind'|'prism';
export interface Beam {from:Position;to:Position;life:number;color:string}
interface Bubble extends Position {dx:number;dz:number;remaining:number;owner:'frog'}
interface Field extends Position {owner:'mouse'|'aban';remaining:number;next:number;sequence:number}
interface Rush extends Position {mode:'ground';owner:'mouse'|'egg';remaining:number;yaw:number;hits:Set<string>}
const lift=(p:Position,height=.9)=>({x:p.x,y:p.y+height,z:p.z});
export class CombatManager {
  game:Adventure;
  bubbles:Bubble[]=[]; beams:Beam[]=[]; fields:Field[]=[]; rush:Rush|null=null;remnants:Rush[]=[];
  shieldTime=0; shieldHp=0;
  log:{at:number;reaction:Resonance;target:string}[]=[];
  constructor(game:Adventure){this.game=game;}
  enemies(p:Position,range:number){
    return this.game.foes.filter(e=>this.game.targetable(e)&&Math.abs(e.y-p.y)<3&&distance(e,p)<=range)
      .sort((a,b)=>distance(a,p)-distance(b,p));
  }
  aimed(range:number,arc=1.45){
    const h=this.game.hero;
    const targets=this.enemies(h,range);
    const front=targets.find(e=>Math.abs(deltaAngle(h.yaw,facing(e.x-h.x,e.z-h.z)))<arc);
    // Honour an explicit direction at distance. A large body can cross to
    // the other side during the wind-up, before the impact is evaluated.
    if(front)return front;
    return targets.find(e=>distance(h,e)<(e.kind==='boss'?3.5:2.45)&&e.mode!=='idle');
  }
  beam(from:Position,to:Position,color:string,life=.19){
    this.beams.push({from:lift(from),to:lift(to),color,life});
  }
  hit(id:CharacterId,e:Foe,power:number,push=0,skill=false,breaking=false,from:Point=this.game.hero){
    if(!this.game.targetable(e))return false;
    const member=this.game.party.state.members[id],c=characters[id];
    const scale=c.attackPower/100*(skill?1+.09*(skillLevel(member)-1):1);
    this.game.harm(e,Math.round(power*scale),push,breaking,from,id);
    return true;
  }
  gain(id:CharacterId,energy:number,practice=false){
    const m=this.game.party.state.members[id];
    m.energy=Math.min(characters[id].cost,m.energy+energy);
    if(practice)m.mastery=Math.min(10,m.mastery+1);
    this.game.saveParty();
  }
  record(reaction:Resonance,e:Position,id:string){
    this.log.push({at:this.game.now,reaction,target:id});if(this.log.length>48)this.log.shift();
    this.game.sound('reaction',e,reaction);
  }
  element(kind:Element,e:Foe,owner:CharacterId){
    if(!this.game.targetable(e))return;
    const now=this.game.now;
    if(kind==='water')e.wetUntil=now+7;
    if(kind==='prism')e.markUntil=now+8;
    if(e.wetUntil<=now)return;
    if(kind==='wind'&&now>=e.spreadAfter){
      e.spreadAfter=now+1.2;e.wetUntil=0;this.record('扩散回响',e,e.id);
      const around=this.enemies(e,4.8);
      for(const other of around){
        const marked=other.markUntil>now;
        this.hit(owner,other,marked?26:20,.35,true,false,e);
        if(other!==e){other.wetUntil=now+5;other.spreadAfter=now+1.2;}
      }
      this.game.sound('tide',e,'',2);
    }else if((kind==='water'||kind==='prism')&&e.markUntil>now&&now>=e.refractAfter){
      e.refractAfter=now+1.5;e.wetUntil=0;e.markUntil=0;
      this.record('折光共鸣',e,e.id);
      this.hit(owner,e,e.kind==='boss'||e.id==='warden'?49:32,0,true);
      this.chain(e,owner,2,19);
    }
  }
  chain(start:Foe,owner:CharacterId,count:number,power:number){
    let last=start;const seen=new Set([start.id]);
    for(let n=0;n<count;n++){
      const next=this.enemies(last,6.8).find(e=>!seen.has(e.id));if(!next)break;
      this.beam(last,next,'#eccaff',.27);this.hit(owner,next,power,0,true);
      seen.add(next.id);last=next;
    }
  }
  normal(slot:'light'|'follow'|'finish',charged:boolean){
    const g=this.game,h=g.hero,id=g.character,strike=g.profile[slot];
    g.sound('swing',h,id,charged?3:slot==='finish'?2:1);
    const amount=strike.damage*(charged?1.7:1);
    if(id==='aban'){
      const target=this.aimed(strike.reach,1.45);
      if(target)h.yaw=facing(target.x-h.x,target.z-h.z);
      const end=target??{x:h.x+Math.sin(h.yaw)*strike.reach,y:h.y,z:h.z+Math.cos(h.yaw)*strike.reach};
      this.beam(h,end,'#e5c3ff');if(target){this.hit(id,target,amount);this.gain(id,charged?10:7);}
      return;
    }
    let landed=false;
    for(const e of this.enemies(h,Math.max(3.15,strike.reach)+.4)){
      const d=distance(h,e),angle=Math.abs(deltaAngle(h.yaw,facing(e.x-h.x,e.z-h.z)));
      if(d<(e.kind==='boss'?Math.max(3.15,strike.reach):strike.reach)+(charged?.35:0)&&(d<.75||angle<strike.arc)){
        landed=this.hit(id,e,amount,strike.push)||landed;
      }
    }
    if(landed)this.gain(id,charged?10:7);
  }
  skill(){
    const g=this.game,h=g.hero,id=g.character;
    const target=this.aimed(id==='aban'?14:12),yaw=target?facing(target.x-h.x,target.z-h.z):h.yaw;
    if(target&&(id==='aban'||id==='frog'))h.yaw=yaw;
    const end={x:h.x+Math.sin(yaw)*10,y:h.y,z:h.z+Math.cos(yaw)*10};
    g.sound('charge',h,id);
    // Every cast can sound a nearby world seal or chime, including defensive skills.
    g.resonate(h.x,h.y,h.z,3.35,new Set());
    switch(id){
      case 'frog':
        this.bubbles.push({owner:id,x:h.x,y:h.y+.85,z:h.z,dx:Math.sin(yaw),dz:Math.cos(yaw),remaining:13});
        g.sound('tide',h,'',1);break;
      case 'mouse':
        g.listen();this.rush={x:h.x,y:h.y,z:h.z,mode:'ground',owner:id,remaining:.43,yaw:h.yaw,hits:new Set()};g.sound('dash');break;
      case 'egg':
        this.shieldTime=7;this.shieldHp=36+6*skillLevel(g.party.current);g.sound('shellLand');
        if(g.inBattle||this.enemies(h,6).length)this.gain(id,12,true);
        break;
      case 'aban':
        this.beam(h,target??end,'#d4acff',.35);
        if(target){this.element('prism',target,id);this.hit(id,target,14,0,true);this.gain(id,16,true);}
        g.sound('prism',h);break;
    }
  }
  burst(){
    const g=this.game,h=g.hero,id=g.character,c=g.profile;
    g.sound('burst',h,c.burst);const p={x:h.x,y:h.y,z:h.z};
    if(id==='frog'){
      const targets=this.enemies(h,5.9),shielded=this.shieldTime>0&&this.shieldHp>0;
      if(shielded&&targets.length){
        this.record('震荡共鸣',h,targets.map(e=>e.id).join('、'));
        this.shieldTime=0;this.shieldHp=0;
      }
      for(const e of targets){
        if(shielded&&e.kind==='boss'){e.mode='exposed';e.clock=3.2;}
        this.hit(id,e,shielded?85:52,.55,true,true);
        if(e.mode!=='down'&&e.kind!=='boss'){e.mode='recover';e.clock=shielded?2.6:1.8;}
      }
      g.emitPulse(5.9,14,0,0);g.sound('quake',h);
    }else if(id==='egg'){
      this.rush={x:h.x,y:h.y,z:h.z,mode:'ground',owner:id,remaining:.82,yaw:h.yaw,hits:new Set()};g.sound('shellLand',h);
    }else{
      this.fields.push({...p,owner:id,remaining:id==='mouse'?5:4,next:0,sequence:0});
    }
  }
  absorb(damage:number){
    if(this.shieldTime<=0||this.shieldHp<=0)return damage;
    const absorbed=Math.min(this.shieldHp,damage);this.shieldHp-=absorbed;
    if(this.shieldHp<=0)this.shieldTime=0;
    this.game.sound('block',this.game.hero,'',absorbed);
    return damage-absorbed;
  }
  leaveField(){
    if(!this.rush)return;
    const h=this.game.hero;
    Object.assign(this.rush,{x:h.x,y:h.y,z:h.z});this.remnants.push(this.rush);this.rush=null;
  }
  clear(){this.bubbles=[];this.fields=[];this.beams=[];this.rush=null;this.remnants=[];this.shieldTime=0;this.shieldHp=0;}
  private advanceRush(rush:Rush,h:Pick<Adventure['hero'],'x'|'y'|'z'|'mode'>,dt:number){
    const g=this.game;
      const egg=rush.owner==='egg',prev={x:h.x,z:h.z},speed=egg?8.6:11.5;
      g.move(Math.sin(rush.yaw)*speed*dt,Math.cos(rush.yaw)*speed*dt,h);
      h.y=g.world.floor(h.x,h.z,h.y,g.save.groveBridge);
      for(const e of this.enemies(h,egg?2.25:1.7)){
        if(rush.hits.has(e.id))continue;
        if(!egg)this.element('wind',e,rush.owner);
        this.hit(rush.owner,e,egg?66:28,egg?1.4:.72,true,true,prev);
        if(!rush.hits.size&&!egg)this.gain(rush.owner,16,true);
        rush.hits.add(e.id);
      }
      g.resonate(h.x,h.y,h.z,1.55,rush.hits);
      rush.remaining-=dt;if(rush.remaining<=0)g.sound(egg?'shellLand':'dashEnd',h);
  }
  tick(dt:number){
    const g=this.game,h=g.hero;
    this.shieldTime=Math.max(0,this.shieldTime-dt);if(!this.shieldTime)this.shieldHp=0;
    this.beams=this.beams.filter(b=>(b.life-=dt)>0);
    for(const b of this.bubbles){
      const step=15*dt;b.x+=b.dx*step;b.z+=b.dz*step;b.remaining-=step;
      const ground={x:b.x,y:b.y-.85,z:b.z};
      g.resonate(b.x,b.y,b.z,.7,new Set());
      const e=this.enemies(ground,1.35).find(e=>distance(e,b)<(e.kind==='boss'?1.35:.85));
      if(e){
        this.element('water',e,b.owner);this.hit(b.owner,e,28,.24,true,true,b);this.gain(b.owner,16,true);
        g.sound('tide',e,'',2);b.remaining=0;
      }else if(b.y<g.world.ground(b.x,b.z)+.08||g.world.nearby(b.x,b.z).some(p=>Math.abs(b.y-p.y)<2.6&&distance(b,p)<p.c))b.remaining=0;
    }
    this.bubbles=this.bubbles.filter(b=>b.remaining>0);
    if(this.rush){this.advanceRush(this.rush,h,dt);if(this.rush.remaining<=0)this.rush=null;}
    for(const rush of this.remnants)this.advanceRush(rush,rush,dt);
    this.remnants=this.remnants.filter(r=>r.remaining>0);
    for(const field of this.fields){
      field.remaining-=dt;field.next-=dt;if(field.next>0)continue;
      const wind=field.owner==='mouse';field.next+=wind?.82:.9;
      const targets=this.enemies(field,wind?6.5:12);
      const e=targets.length?targets[field.sequence%targets.length]:undefined;field.sequence++;
      if(!e)continue;
      if(wind){
        const angle=field.sequence*2.4,from={x:e.x+Math.sin(angle)*2.5,z:e.z+Math.cos(angle)*2.5,y:e.y};
        this.beam(from,e,'#b5ee98',.27);this.element('wind',e,field.owner);this.hit(field.owner,e,16,.25,true,false,from);
      }else{
        this.beam(field,e,'#c5aaff',.25);this.hit(field.owner,e,19,0,true);this.chain(e,field.owner,2,12);
      }
    }
    this.fields=this.fields.filter(f=>f.remaining>0);
  }
}
