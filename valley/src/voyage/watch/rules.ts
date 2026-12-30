import {characters} from '../../characters.ts';
import {limit,type Activity,type Finish,type Instructions,type Leg,type Meter,type Orders,type Pose,type Sound} from '../base.ts';
import {caption,crossings,distance,handReach,lane,pace,road,rulesOfRoad,sparks,weather,type Crossing,type Spot} from './route.ts';
import {advanceFoe,gold,reaches,spawn,type Foe} from './threats.ts';
import {around,cast,strike,talent,tint} from './moves.ts';
import {fireLimit,forwardReach,opening,pickupRadius,Pursuit,starFire,starTeam} from './pursuit.ts';

type Place=Spot&{y?:number};
type Event=Place&{kind:'cut'|'spark'|'wave'|'ribbon'|'return'|'ash'|'aid';at:number;color:number;size:number;source?:Place;yaw:number};
type Action={clip:string;frame:number;end:number;hit:number;step?:0|1|2};
type Memory={pose:Pose;strike:boolean;reach:boolean};
const honey=0xffd463,mint=0x76ffdd;

export function create(leg:Leg){return new Watch(leg);}
export class Watch implements Activity {
  readonly leg:Leg;
  readonly guide:Instructions;
  readonly stations:Crossing[];
  readonly embers:Spot[];
  kindled=0;
  fire=0;
  pursuit?:Pursuit;
  private quiet=0;
  returning=-1;
  wideReturn=false;
  fired=0;turned=0;missed=0;
  readonly count:number;
  readonly capacity:number;
  readonly lead={x:0,z:0,yaw:0};
  readonly light:Spot;
  slot=0;ticks=0;status:Finish='playing';
  sounds:Sound[]=[];
  events:Event[]=[];
  foes:Foe[]=[];
  hp:number;coat=0;ward=0;thorns=0;
  canopy=0;miracles=0;
  blades=0;swords=0;swordSlot=0;flower=0;
  cat?:{target:Foe;left:number;next:number;slot:number};
  cool=[0,0,0,0];relay=0;
  rescued=0;defeated=0;counters=0;links=0;relights=0;
  distance=0;index=0;moving=false;walking=false;
  private cycle=0;
  private combo=0;
  private queue=0;
  private action?:Action;
  private rushLeft=0;
  private rushSpeed=0;
  dodge=0;safe=0;
  private history:Memory[]=[];
  private trace:Memory[]=[];
  private message='';private until=0;
  private spark=false;
  private heldAttack=false;
  constructor(leg:Leg){
    this.leg=leg;
    this.stations=crossings(leg);
    this.embers=sparks(leg,this.stations);
    this.count=this.stations.reduce((n,s)=>n+s.guests.length,0);
    this.light={x:road(leg,0),z:0};
    this.lead.x=this.light.x+1.69;this.lead.z=.61;
    this.capacity=this.hp=100+leg.party.reduce((n,r)=>n+(r.style==='haven'?Math.ceil(r.rank*.55):0),0);
    const intro=leg.chapter===1?'带蓝碗前进，按住连击迎敌，靠近青灯接人。换人留下回声。':'按住连击迎敌，靠近青灯接人。换人留回声。';
    const tip=leg.chapter===1?'':leg.chapter===9?'金圈闪身可借米露的盾。':rulesOfRoad[leg.chapter]+'。';
    this.guide={name:'守夜',intro:intro+'遇袭时点连击放金火，或在碗边等金圈闪身。'+tip,
      act:'连击',skill:'战技',dash:'闪身',goal:'不灭灯，反击或联携共2次，或拾火12点。'};
  }
  get rider(){return this.leg.party[this.slot];}
  get current(){return this.stations[this.index];}
  // A call for help must already be reachable if the player leaves the
  // lantern's escort radius and it stops. This also holds at the far bank.
  get guests(){return this.current?.guests.filter(g=>!g.aboard&&g.z-this.light.z<=forwardReach)??[];}
  get waiting(){return !!this.current&&this.light.z>=this.current.stop;}
  get weather(){return weather(this.leg,this.index,this.stations.length);}
  get knotted(){return this.weather===5&&this.foes.some(f=>f.kind==='snare'&&f.tell);}
  get together(){return Math.abs(this.lead.x-this.light.x)<=4.5;}
  get returnPoint(){
    const a=this.ticks/60*3.86;
    return {x:this.light.x+1.23*Math.sin(a),y:.96,z:this.light.z+1.23*Math.cos(a)};
  }
  get guarding(){
    const p=this.pursuit;
    if(!p)return;
    if(distance(this.lead,this.light)<=p.radius)return this.lead;
    const echo=this.weather===11&&this.echo();
    if(echo&&distance(echo,this.light)<=p.radius)return echo;
  }
  get canFire(){return this.fire>0&&!!this.pursuit&&!this.pursuit.gold(this.light);}
  get canPass(){return !!this.pursuit&&this.weather===8&&!this.relay;}
  get needTeam(){return Math.max(0,starTeam-this.counters-this.links);}
  get needFire(){return Math.max(0,starFire-this.kindled);}
  get qualified(){return !this.relights&&this.hp>0&&(!this.needTeam||!this.needFire);}
  get fetchable(){
    const p=this.pursuit;
    if(!p||this.fire||p.left<=p.window+12)return;
    const time=p.left-p.window;
    // Show a collection cue only for a spark that can still be reached
    // before the attack turns gold, with time left to press the button.
    for(let i=0;i<4&&i<this.embers.length;i++){
      const e=this.embers[i];
      if(e.z-this.light.z>forwardReach+pickupRadius)break;
      if(distance(e,this.lead)<pickupRadius+.1*(time-12))return e;
    }
  }
  get canCounter(){
    return (!!this.pursuit?.gold(this.light)&&!!this.guarding)||this.foes.some(f=>this.counterable(f));
  }
  counterable(f:Foe){
    return !!f.tell&&gold(f.tell)&&
      (reaches(f.tell,this.lead)||distance(f,this.lead)<=2.8||distance(this.light,this.lead)<=2.8);
  }
  // The lamp responds to the *drawn* area of danger, including a charge
  // aimed at a passenger across the road. A distant harmless ring is not a cue.
  threatens(f:Foe){
    const s=f.tell;
    return !!s&&f.life>0&&(reaches(s,this.light)||reaches(s,this.lead)||this.guests.some(g=>reaches(s,g)));
  }
  get fear(){
    if(this.rider.id!=='milu'||!this.hp)return 0;
    if(this.pursuit?.gold(this.light))return 3;
    let near=0,warning=!!this.pursuit;
    for(const f of this.foes){
      if(this.threatens(f)){
        if(gold(f.tell!))return 3;
        warning=true;
      }
      if(f.life>0&&distance(f,this.lead)<=8.6)near++;
    }
    return warning||near>=2||this.hp<=this.capacity*.5?2:near||this.hp<this.capacity?1:0;
  }
  get readyLamp(){
    return this.rider.id==='milu'&&!this.cool[this.slot]&&this.hp>0;
  }
  // At the mountain rescue the light reaches both banks. Later chapters
  // retain the stronger guard even if the party has changed since then.
  get wideLamp(){return this.leg.station>=35;}
  get lampRadius(){return this.wideLamp?6:3.6;}
  private sound(s:Sound){if(!this.sounds.includes(s))this.sounds.push(s);}
  cheer(text:string){this.message=text;this.until=this.ticks+66;}
  burst(kind:Event['kind'],p:Place,size:number,color:number,source?:Place,yaw=0){
    this.events.push({kind,x:p.x,y:p.y,z:p.z,at:this.ticks,size,color,yaw,source:source&&{x:source.x,y:source.y,z:source.z}});
  }
  aim(target:Spot){this.lead.yaw=Math.atan2(target.x-this.lead.x,target.z-this.lead.z);}
  recharge(n:number){
    for(let i=0;i<4;i++)if(i!==this.slot)this.cool[i]=Math.max(0,this.cool[i]-n);
  }
  shield(n:number,frames=360){this.ward=Math.max(this.ward,frames);this.coat=Math.min(80,this.coat+n);}
  heal(n:number){
    this.hp=Math.min(this.capacity,this.hp+n);
    this.burst('aid',this.light,1.1,mint);
  }
  rush(frames:number,yaw:number,speed:number){
    this.lead.yaw=yaw;this.rushLeft=frames;this.rushSpeed=speed;
    this.safe=Math.max(this.safe,frames+5);
  }
  hit(f:Foe,damage:number,slot:number,breaks=false){
    if(f.life<=0)return;
    const rider=this.leg.party[slot];
    if(f.seal>=0&&slot!==f.seal){
      damage+=48;this.cool[f.seal]=Math.max(0,this.cool[f.seal]-108);
      f.seal=-1;this.cheer('亲启 · 橙墨绽开');this.burst('wave',f,2.2,0xff9752);
    }
    if(breaks){
      if(f.armor)f.armor--;
      if(!f.armor){f.tell=undefined;f.stagger=Math.max(f.stagger,22);}
    }
    const power=1+rider.rank*(rider.style==='ember'?.012:.004);
    const amount=Math.round(damage*power*(f.armor?.53:f.mark?1.35:1));
    f.life=Math.max(0,f.life-amount);f.shiver=8;
    this.burst('spark',f,breaks?.97:.65,tint(rider.id),undefined,this.lead.yaw);
    this.sound('hit');
    if(f.life===0){
      this.defeated++;f.tell=undefined;
      this.burst('ash',f,1.4,0xffad79);
      if(this.weather===9&&distance(this.lead,this.light)<=2.8)this.heal(7);
    }
  }
  private harm(f:Foe){
    const loss=Math.max(0,f.damage-this.coat);
    this.coat=Math.max(0,this.coat-f.damage);
    if(this.thorns>0){this.hit(f,38,this.slot,true);this.cheer('守护反击');}
    if(!loss){this.burst('wave',this.light,1.6,mint);this.sound('gate');return;}
    this.hp=Math.max(0,this.hp-loss);
    this.burst('spark',this.light,1.5,0xff6956);
    this.sound('miss');
    if(!this.hp){
      this.action=undefined;this.rushLeft=0;this.queue=0;this.moving=false;
      this.cheer('灯芯熄了 · 回到蓝碗旁');
    }
  }
  private switchTo(slot:number){
    if(!Number.isInteger(slot)||slot===this.slot||slot<0||slot>=4||this.relay)return;
    this.trace=this.history;this.history=[];
    this.slot=slot;this.relay=42;this.cycle=0;this.combo=0;
    this.action=undefined;this.queue=0;this.rushLeft=0;
    this.cheer(characters[this.rider.id].name+' · '+talent[this.rider.id]);
    if(this.weather===8){
      for(const f of this.foes)if(f.tell?.line){
        f.tell=undefined;f.stagger=52;
        this.burst('ribbon',f,.24,mint,this.light);
        this.cheer('转线 · 截住冲锋');
      }
    }
    this.sound('switch');
    this.burst('wave',this.lead,1.55,tint(this.rider.id));
  }
  private evade(input:Orders){
    let n=0;
    for(const f of this.foes)if(this.counterable(f)){
      n++;f.armor=0;f.ice=0;f.stagger=74;f.tell=undefined;
      this.hit(f,77,this.slot,true);
      this.burst('ribbon',f,.28,honey,this.lead);
    }
    this.dodge=56;this.sound('dodge');
    if(n){
      this.counters+=n;this.cheer('迎击 · 灯火回流');this.heal(9);
      if(this.leg.chapter===9){
        this.shield(this.wideLamp?14:8);
        this.burst('wave',this.light,2.6,honey);
        this.cheer('迎击 · 米露帮忙撑盾');
      }
      this.burst('wave',this.lead,3.3,honey);this.sound('burst');
      this.action={clip:'Bash',frame:0,end:19,hit:-1};this.safe=36;
    }else{
      const yaw=Math.hypot(input.x,input.z)>.1?Math.atan2(input.x,input.z):this.lead.yaw+Math.PI;
      this.rush(12,yaw,.24);this.action={clip:'Evade',frame:0,end:15,hit:-1};
    }
  }
  private shelter(){
    // A fresh press may interrupt a combo. Commit shield and cooldown together
    // on the last gold frame, before incoming damage, never on a queued hold.
    this.queue=0;
    this.cool[this.slot]=Math.round(characters.milu.cooldown*60);
    this.action={clip:'Burst',frame:0,end:characters.milu.ultimate.frames,hit:-1};
    this.spark=true;this.miracles++;this.counters++;this.canopy=60;
    this.shield(this.wideLamp?80:64);this.heal(18);
    for(const f of this.foes){
      if(!this.threatens(f)&&distance(f,this.light)>this.lampRadius)continue;
      this.burst('ribbon',f,.17,honey,this.light);
      this.hit(f,36,this.slot,true);
    }
    this.burst('wave',this.light,this.lampRadius,honey);
    this.sound('burst');this.cheer(this.wideLamp?'米露 · 金网护住两岸':'米露 · 橡果灯大盾');
  }
  // Resolve the visible frame before movement. A fresh press spends one
  // stored spark. Holding a combo after a fight never spends it for you.
  private intercept(input:Orders,guard:Spot|undefined,swapped:boolean,canopy:boolean){
    const p=this.pursuit;
    if(!p)return false;
    const turn=guard&&input.evade&&!this.dodge&&p.gold(this.light);
    const transfer=swapped&&this.weather===8;
    if(!canopy&&!turn&&!transfer&&!(input.press&&this.canFire))return false;
    this.pursuit=undefined;
    this.burst('ash',p,1.34,honey);
    this.burst('ribbon',p,.31,honey,canopy?this.light:turn?guard:this.lead);
    this.burst('wave',p,1.49,mint);
    if(canopy){this.turned++;return true;} // shelter already awards the counter
    this.counters++;
    this.rushLeft=0;this.queue=0;this.aim(p);
    if(turn||transfer){
      this.turned++;this.returning=this.slot;
      this.wideReturn=!!turn&&p.close(this.light);
      if(turn){this.dodge=56;this.safe=36;this.sound('dodge');}
      this.action={clip:'Bash',frame:0,end:19,hit:-1};
      this.burst('wave',this.light,p.radius,honey);this.heal(9);
      this.sound('gate');
      if(this.leg.chapter===9)this.shield(this.wideLamp?14:8);
      const label=transfer?'换轨':guard!==this.lead?'回声护灯':'闪身反击';
      if(this.wideReturn){
        this.burst('wave',this.light,1.94,0xffffef);this.sound('reveal');
        this.cheer('贴碗迎击 · 回敬整队');
      }else this.cheer(label+' · 回敬下一波');
    }else{
      this.fired++;this.fire--;
      this.action={clip:'JabR',frame:0,end:16,hit:-1};
      this.shield(12,600);this.burst('return',p,1.1,honey);
      this.sound('reveal');this.cheer('金火拦下'+p.name+' · 补盾');
    }
    return true;
  }
  private openWater(){
    const p=this.pursuit;
    if(p){
      if(!p.step(this.light))return;
      this.pursuit=undefined;this.missed++;
      // A glancing blow can take the ward but cannot put out the last
      // light. Only the original battles can force a relight.
      const damage=3+this.leg.level;
      const blocked=this.coat>=damage;
      const loss=Math.min(this.hp-1,Math.max(0,damage-this.coat));
      this.coat=Math.max(0,this.coat-damage);this.hp-=loss;
      this.burst('spark',p,1.21,loss?0xff634f:mint);
      this.burst('wave',this.light,p.radius,loss?0xff634f:mint);
      this.sound(loss?'miss':'splash');
      this.cheer(loss?p.name+'擦过 · 灯火 −'+loss:blocked?'护盾挡住了'+p.name:'守住了最后一点火');
      return;
    }
    if(this.active||!this.current||!this.index){this.quiet=0;return;}
    // One opportunity per gap, with a short release between the last
    // strike and the next decision. Short crossings remain clear.
    if(!this.moving||++this.quiet!==(this.leg.chapter===1?40:21))return;
    const total=opening(this.leg,this.current,this.index,this.light);
    if(!total)return;
    this.pursuit=new Pursuit(this.leg,this.light,this.weather,this.index,total);
    this.sound('splash');
  }
  private reply(){
    if(this.returning<0||!this.foes.length)return;
    // Let the front rank enter the scene before hitting it. Attribute the
    // returned blow to the rider who caught it, even after another switch.
    const front=this.foes.find(f=>f.life>0);
    if(front&&front.age<12)return;
    if(front){
      const armor=front.armor,source=this.returnPoint;
      this.burst('spark',source,.87,honey);
      for(const f of this.foes)if(f.life>0&&(f===front||this.wideReturn)){
        this.burst('ribbon',f,.34,honey,source);
        this.burst('wave',f,1.78,honey);
        this.hit(f,this.wideReturn?40:29,this.returning,true);
      }
      const hit=armor?front.armor?'削甲':'破甲':'命中';
      this.cheer((this.wideReturn?'灯火齐发':'灯火回击')+' · '+hit);
    }
    this.returning=-1;this.wideReturn=false;
  }
  private hands(input:Orders){
    if(input.cast)this.queue=24;
    if(input.evade&&!this.dodge){this.evade(input);return;}
    const c=characters[this.rider.id];
    if(!this.action){
      if((input.skill||this.queue)&&!this.cool[this.slot]){
        const focus=around(this.foes,this.lead,8.6)[0];
        if(focus)this.aim(focus);
        this.action={clip:'Slam',frame:0,end:c.cast.frames,hit:c.cast.hit};
        this.queue=0;
        this.sound('cast');this.cheer(c.skill+' · '+talent[this.rider.id]);
        this.burst('wave',this.lead,.86,tint(this.rider.id));
      }else if(input.act||input.press){
        const part=this.cycle as 0|1|2,m=[c.light,c.follow,c.finish][part];
        const target=around(this.foes,this.lead,Math.min(7.45,m.reach+.67))[0];
        if(target||input.press){
          if(target)this.aim(target);
          this.action={clip:['JabL','JabR','Bash'][part],frame:0,end:m.frames,hit:m.hit,step:part};
          this.combo=67;this.cycle=(this.cycle+1)%3;
        }
      }
    }
    const a=this.action;
    if(!a)return;
    a.frame++;
    if(a.frame===a.hit){
      if(a.step===undefined){
        this.cool[this.slot]=Math.round(c.cooldown*60);
        cast(this);
      }else strike(this,a.step);
      this.spark=true;
    }
    if(a.frame>=a.end)this.action=undefined;
  }
  private replay(){
    const memory=this.trace[0];
    if(memory?.strike){
      const p=memory.pose;
      const target=around(this.foes,p,4.9)[0];
      this.burst('cut',p,1.6,mint,undefined,p.yaw);
      if(target){
        this.links++;this.hit(target,21,p.slot,true);
        this.burst('ribbon',target,.14,mint,p);this.sound('reveal');
        if(this.ticks>=this.until)this.cheer('回声联携');
      }
    }
    if(this.cat&&--this.cat.next<=0){
      const f=this.cat.target.life>0?this.cat.target:around(this.foes,this.light,8)[0];
      if(f){
        this.burst('ribbon',f,.24,0x858fff,{x:f.x+(this.cat.left%2?1.6:-1.6),z:f.z+1.2});
        this.hit(f,19,this.cat.slot,true);
      }
      this.cat.next=23;if(!--this.cat.left)this.cat=undefined;
    }
  }
  private move(input:Orders){
    const p=this.lead,length=Math.hypot(input.x,input.z);
    this.walking=length>.12;
    if(this.rushLeft){
      this.rushLeft--;
      p.x+=Math.sin(p.yaw)*this.rushSpeed;p.z+=Math.cos(p.yaw)*this.rushSpeed;
    }else if(this.walking){
      const speed=(this.action?.074:.118)/Math.max(1,length);
      p.x+=input.x*speed;p.z+=input.z*speed;
      if(!this.action)p.yaw=Math.atan2(input.x,input.z);
    }
    this.bounds(p);
  }
  private bounds(p:Spot){
    p.x=limit(p.x,-lane,lane);p.z=limit(p.z,this.light.z-2.65,this.light.z+forwardReach);
  }
  private gather(input:Orders,intercepted:boolean){
    const echo=this.echo();
    // A missed spark behind the party must not hide the next one's hitbox.
    for(let i=0;i<4&&i<this.embers.length;i++){
      const e=this.embers[i];
      if(e.z-this.light.z>=12)break;
      if(distance(e,this.lead)<pickupRadius||echo&&distance(e,echo)<pickupRadius){
        this.embers.splice(i,1);this.kindled++;this.fire=Math.min(fireLimit,this.fire+1);this.sound('pick');
        this.burst('return',e,.67,honey,this.light);
        if(this.weather===3){
          for(let i=0;i<4;i++)this.cool[i]=Math.max(0,this.cool[i]-46);
          for(const f of this.foes)f.ice=Math.max(f.ice,34);
        }
        if(this.weather===10){
          for(const f of this.foes)if(f.armor){
            f.armor--;this.burst('wave',f,1.21,honey);this.cheer('金火融霜');
          }
        }
        if(this.kindled%3===0){
          this.shield(6);this.recharge(42);
          if(!intercepted)this.cheer('三点金火 · 补盾回技');
        }else if(!intercepted&&(this.index===0||!this.foes.length))this.cheer('拾到金火 · 已备 '+this.fire+' / '+fireLimit);
        break;
      }
    }
    for(const g of this.guests){
      const self=(input.act||input.press)&&distance(g,this.lead)<=handReach;
      const borrowed=this.weather===11&&echo&&this.trace[0].reach&&distance(g,echo)<=handReach;
      if(!self&&!borrowed)continue;
      g.aboard=true;this.rescued++;
      this.burst('return',g,1.1,mint,this.light);
      this.sound('pick');this.heal(14);
      this.cheer(g.name+(self?' · 接到了':' · 回声接到了'));
    }
  }
  private attacks(){
    for(const f of this.foes){
      if(f.life<=0)continue;
      this.bounds(f);
      if(f.scorch>0&&--f.scorch%30===0){
        this.burst('wave',f,1.25,0xff7955);this.hit(f,14,this.leg.party.findIndex(r=>r.id==='ember'));
        if(!f.life)continue;
      }
      const s=advanceFoe(f,this.leg,this.light,this.lead,this.moving);
      if(!s)continue;
      this.burst(s.line?'ribbon':'wave',s,s.line?.46:s.radius,0xff6757,s.from);
      if(reaches(s,this.light)||(!this.safe&&reaches(s,this.lead)))this.harm(f);
      if(!this.hp)break;
    }
    this.foes=this.foes.filter(f=>f.life>0);
  }
  private active=false;
  private follow(input:Orders){
    const section=this.current;
    if(this.active&&!this.foes.length&&section.guests.every(g=>g.aboard)){
      this.active=false;this.index++;
    }
    const gate=this.current;
    if(gate&&!this.active&&this.light.z>=gate.at){
      this.active=true;
      this.foes=gate.attack.map(({kind,side},i)=>spawn(this.leg,this.light,kind,side,i,
        gate.last&&this.leg.station%4===0&&i===0));
      const first=this.foes[0];
      switch(this.weather){
        case 2:for(const f of this.foes)f.wet=240;break;
        case 4:if(this.index%2===1)first.armor++;break;
        case 6:
          if(this.index%2===0){
            first.z=this.light.z-1.1;first.x=first.side*3.4;
            this.cheer('车尾有伏兵');
          }
          break;
        case 7:first.seal=this.slot;break;
        case 10:first.armor++;break;
      }
    }
    // Distance is an integer count of wheel advances. At most one advance
    // per simulated step, never on an empty input or behind a blocked gate.
    const riding=this.walking&&(input.z>0||this.lead.z>this.light.z-.85);
    const defending=!!this.foes.length&&(input.act||input.skill||input.evade||input.cast||input.press);
    this.moving=this.together&&!this.waiting&&!this.knotted&&(riding||defending);
    if(!this.moving)return;
    this.distance++;
    this.light.z=this.distance*pace;this.light.x=road(this.leg,this.light.z);
    this.bounds(this.lead);
    if(this.distance>=this.leg.span&&!this.current){
      this.status='clear';this.moving=false;
      this.burst('wave',this.light,4,honey);this.sound('gate');
    }
  }
  step(input:Orders){
    if(this.status!=='playing')return;
    this.ticks++;
    this.heldAttack=input.act;
    this.events=this.events.filter(e=>this.ticks-e.at<=(e.kind==='return'?58:32));
    if(this.relay)this.relay--;if(this.dodge)this.dodge--;if(this.safe)this.safe--;
    if(this.queue)this.queue--;if(this.combo&&!--this.combo)this.cycle=0;
    if(this.canopy)this.canopy--;
    if(this.thorns)this.thorns--;if(this.ward&&!--this.ward)this.coat=0;
    if(this.blades&&!--this.blades)this.swords=0;if(this.flower)this.flower--;
    for(let i=0;i<4;i++)if(this.cool[i])this.cool[i]--;
    const guard=this.guarding,previous=this.slot;
    if(this.trace.length)this.trace.shift();
    if(input.slot!==undefined)this.switchTo(input.slot);
    // Use the same positions the player saw, even when steering out of a ring.
    const protect=input.cast&&this.readyLamp&&this.fear===3;
    this.spark=false;
    if(protect)this.shelter();
    const stopped=this.intercept(input,guard,previous!==this.slot,protect);
    this.move(input);
    if(this.hp<=0){
      if((input.act||input.press)&&distance(this.light,this.lead)<=handReach){
        this.relights++;this.heal(Math.ceil(this.capacity*.75));this.shield(25);
        for(const f of this.foes){f.stagger=85;f.tell=undefined;}
        this.cheer('灯又亮了');this.sound('reveal');
      }
      return;
    }
    this.gather(input,stopped);if(!protect&&!stopped)this.hands(input);this.replay();this.reply();this.attacks();
    if(this.hp>0){
      this.follow(input);
      while(this.embers[0]&&this.light.z-this.embers[0].z>3)this.embers.shift();
      this.openWater();
    }
    this.history.push({pose:this.pose(),strike:this.spark,reach:input.act||input.press});
    if(this.history.length>108)this.history.shift();
  }
  pose():Pose{
    const p=this.lead,a=this.action;
    return {x:p.x,y:0,z:p.z,slot:this.slot,yaw:p.yaw,scale:1.22,
      clip:a?.clip??(this.walking?'Run':'Idle'),age:a?a.frame/60:undefined};
  }
  echo(){return this.trace[0]?.pose;}
  private hint(){
    if(!this.hp)return '回到蓝碗旁，按连击重新点灯';
    if(this.readyLamp&&this.fear===3)return '三颗橡果亮了！点战技撑开金网';
    if(this.pursuit){
      if(this.pursuit.gold(this.light)){
        if(this.canPass)return '换人转线，或在金圈内闪身';
        if(this.dodge)return '闪身恢复中 · 守在碗边';
        if(!this.guarding)return '快回金圈里点闪身！';
        if(this.pursuit.close(this.light))return '贴碗了！闪身反击整队';
        if(this.turned&&this.guarding===this.lead)return '闪身护灯，等它贴碗再闪能反击整队';
        return this.guarding===this.lead?'金圈亮了！点闪身护灯':'回声在圈内！点闪身护灯';
      }
      if(this.canPass)return '换人转线，或回碗边等金圈闪身';
      if(this.canFire&&this.heldAttack)return '松开再点连击放金火，或等金圈闪身';
      if(this.turned&&this.guarding)return this.canFire?'点连击放金火，或等它贴碗再闪身':'金圈闪身，等它贴碗再闪可反击整队';
      if(this.canFire)return '点连击放金火，或回碗边等金圈闪身';
      if(this.fetchable)return '拾火后点连击，或回碗边等金圈闪身';
      return this.guarding?'守在圈内，等圈变金再点闪身':'回到蓝碗边，等圈变金再点闪身';
    }
    if(this.canCounter&&!this.dodge)return '金圈亮了！按闪身反击';
    const g=this.guests[0];
    if(g)return (g.x<this.lead.x?'左':'右')+'侧 · 靠近'+g.name+'按连击';
    if(!this.together)return '靠近蓝碗，陪它向前走';
    if(this.readyLamp&&this.foes.some(f=>this.threatens(f)))return '现在开盾，或等圈变金再点战技';
    if(this.foes.some(f=>f.tell&&gold(f.tell)))return this.dodge?'闪身恢复中，离开金圈':'靠近蓝碗或金圈，闪身反击';
    if(this.knotted)return '截住收线人，解开灯绳';
    if(this.weather===8&&this.foes.some(f=>f.tell?.line)&&!this.relay)return '换人转线，打断冲锋';
    if(this.foes.some(f=>f.armor))return this.weather===10?'拾金火融霜或三击破甲':'战技或第三击震碎铁甲';
    if(this.foes.some(f=>f.seal>=0))return '换人再打，拆开回信';
    if(this.foes.length)return this.index<2?'靠近按住连击，金圈时闪身':'迎上去连击 · 换人可留回声';
    if(this.returning>=0)return this.wideReturn?'向前带路，灯火会反击整队':'继续向前，灯火会回击下一波追兵';
    if(this.index===0)return this.leg.chapter===9?'向前走 · 金圈闪身能借米露的盾':'向前带路，碰到金火就能收下';
    if(this.embers[0]&&this.embers[0].z-this.light.z<8)return this.index%2?
      '沿途拾金火，集三点补盾回技':rulesOfRoad[this.weather];
    return this.current?'沿灯轨向前走 · '+talent[this.rider.id]:'送蓝碗到灯门下';
  }
  meter():Meter{
    const stars=this.relights?1:this.qualified?3:2;
    const bonus=this.leg.party.reduce((n,r)=>n+(r.style==='ember'?r.rank:0),0);
    const score=this.defeated*130+this.rescued*280+this.links*40+this.counters*170+bonus*this.index+this.kindled*45;
    return {progress:this.distance/this.leg.span,aim:caption(this.leg)+' '+this.rescued+'/'+this.count,
      hint:this.hint(),score:limit(score-this.relights*220,0,99999),stars:this.status==='clear'?stars:0,
      health:this.hp/this.capacity,power:1-this.cool[this.slot]/Math.round(characters[this.rider.id].cooldown*60),
      flash:this.ticks<this.until?this.message:undefined};
  }
  probe(){
    const p=this.pursuit;
    return {position:{...this.lead},light:{...this.light},hp:this.hp,shield:this.coat,cool:[...this.cool],
      fear:this.fear,miracles:this.miracles,canopy:this.canopy,
      fire:this.fire,kindled:this.kindled,needTeam:this.needTeam,needFire:this.needFire,qualified:this.qualified,
      pursuit:p&&{name:p.name,x:p.x,y:p.y,z:p.z,left:p.left,radius:p.radius,gold:p.gold(this.light),close:p.close(this.light),
        guarding:!!this.guarding,canFire:this.canFire,canPass:this.canPass},
      fired:this.fired,turned:this.turned,missed:this.missed,returning:this.returning,wideReturn:this.wideReturn,
      distance:this.distance,steps:this.ticks,encounter:this.index,walking:this.moving,relights:this.relights,
      foes:this.foes.map(f=>({kind:f.kind,x:f.x,z:f.z,life:f.life,warning:f.tell?.time,guard:f.armor})),
      nearby:this.guests.map(g=>({...g})),rescued:this.rescued,counters:this.counters,links:this.links};
  }
}
