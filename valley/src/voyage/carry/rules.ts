import {limit,type Activity,type Finish,type Instructions,type Leg,type Meter,type Orders,type Pose,type Sound} from '../base.ts';
import {Road,shift,stride,type Door,type Lane,type Grip,type Obstacle} from './road.ts';

const tasks:Record<Obstacle,string>={
  弯:'转弯',坡:'斜坡',栏:'矮栏',风:'风口',岔:'双路',巷:'窄巷',塌:'塌边',
  剪:'剪口',街:'街牌',裂:'断桥',座:'长椅',家:'家门'
};
export const action:Record<Grip,string>={free:'直行',lift:'托高',brace:'扶稳',turn:'转牌'};
const sound:Record<Grip,Sound>={free:'pick',lift:'dodge',brace:'gate',turn:'reveal'};
const round=(x:number)=>Math.round(x*100)/100;
const middle=(a:number,b:number)=>(a+b)*.5;

export class Carry implements Activity {
  readonly leg:Leg;
  readonly guide:Instructions;
  readonly road:Road;
  ticks=0;
  status:Finish='playing';
  sounds:Sound[]=[];
  slot=0;
  partner=1;
  distance=0;
  speed=0;
  x:number;
  tail:number;
  vx=0;
  rearV=0;
  lift=0;
  stretch=0;
  brace=0;
  swing=0;
  turn=0;
  heading=0;
  following=0;
  next=0;
  lane?:Lane;
  stop:''|'head'|'rear'|'grip'|'pickup'='';
  drop?:{x:number;z:number};
  drops=0;
  rescued=0;
  chain=0;
  best=0;
  centres=0;
  high=0;
  score=0;
  lastAt=-200;
  lastX=0;
  lastGold=false;
  pressed=false;
  raised=false;
  turning=false;
  private lost=false;
  private error=0;
  private note='';
  private until=0;
  private rollSpeed=0;

  constructor(leg:Leg){
    this.leg=leg;
    this.road=new Road(leg);
    const {plan}=this.road;
    this.tail=this.x=this.road.centre(0);
    const first=leg.station===1,last=leg.station===47;
    this.guide={
      name:'合抬',act:'扶稳',skill:first?'':'托高',dash:last?'转牌':'',
      intro:plan.lesson+'前推走，左右转。'+(first?'蓝坡按住扶稳（J），等后手也走过。':
        '青色按住扶稳（J），金色按住托高（E），等后手通过。')+(last?'到家按住转牌（K）。':''),
      goal:'两人都贴着中间的花纹走，收下同心。二星收 '+this.silver+' 枚，三星收 '+this.goal+' 枚'+
        (first?'，别洒汤。':'，选两次金路，失手不超两次。')
    };
  }
  get lostSign(){return this.lost;}
  get goal(){return Math.ceil(this.road.doors.length*.63);}
  get silver(){return Math.ceil(this.road.doors.length*.32);}
  get z(){return this.distance/1000;}
  get length(){return this.road.plan.between+this.stretch;}
  get rearZ(){return this.z-this.length;}
  get door():Door|undefined{return this.road.doors[this.next];}
  get target():Lane|undefined{
    const d=this.door;
    if(!d||this.lane)return this.lane;
    const [a,b]=d.lanes;
    if(!b)return a;
    if(this.stop==='grip')return Math.abs(this.x-a.x)<=a.room?a:b;
    if(this.raised)return a;
    if(this.pressed)return b;
    return Math.abs(this.x-a.x)<=Math.abs(this.x-b.x)?a:b;
  }
  get tolerance(){
    const ally=this.leg.party[this.partner];
    return (this.leg.station===1?.94:.77)+(ally.style==='haven'?Math.min(.16,ally.rank*.01):0);
  }
  get gust(){
    const d=this.door;
    if(!d||d.kind!=='风')return 0;
    const strength=limit((this.z-d.from+8)/5)*limit((d.to-this.rearZ+1)/2);
    return d.side*strength*(.029+.007*Math.sin(this.ticks*.063))*(1-.94*this.brace);
  }
  get object(){
    const x=middle(this.x,this.tail),z=middle(this.z,this.rearZ);
    const y=middle(this.road.floor(this.x,this.z),this.road.floor(this.tail,this.rearZ));
    const dx=this.x-this.tail,dy=this.road.floor(this.x,this.z)-this.road.floor(this.tail,this.rearZ);
    const bob=Math.sin(this.distance*.0063)*.025*(1-this.brace)*limit(this.speed/stride);
    return {x,z,y:y+.89+.78*this.lift-.15*this.brace+bob,
      yaw:Math.atan2(dx,this.length),pitch:Math.atan2(dy,Math.hypot(dx,this.length)),
      roll:this.swing};
  }
  private say(text:string,effect:Sound,duration=55){
    this.note=text;this.until=this.ticks+duration;this.sounds.push(effect);
  }
  private swap(slot:number){
    if(slot===this.slot||!Number.isInteger(slot)||!this.leg.party[slot])return;
    this.partner=this.slot;this.slot=slot;
    this.sounds.push('switch');
  }
  private handle(o:Orders){
    if(o.slot!==undefined)this.swap(o.slot);
    const raised=this.leg.station!==1&&(o.skill||o.cast);
    const pressed=!raised&&(o.act||o.press);
    const turning=this.door?.kind==='家'&&(o.dash||o.evade);
    if(raised&&!this.raised)this.sounds.push('dodge');
    if(turning&&!this.turning&&this.turn<1)this.sounds.push('switch');
    this.raised=raised;this.pressed=pressed;this.turning=turning;
    this.lift=limit(this.lift+(raised?.067:-.08));
    this.brace=limit(this.brace+(pressed?.1:-.12));
    // At the floating shears the rear carrier steps back to pull the yarn
    // taut. Keep the thread under tension until both ends are through.
    const stretch=this.door?.kind==='剪'&&(raised||!!this.lane)&&this.door.from-this.z<9;
    this.stretch=limit(this.stretch+(stretch?.044:-.025),0,.72);
    if(turning)this.turn=limit(this.turn+.027);
  }
  ready(g:Grip){
    return g==='free'||(g==='lift'?this.lift>=.74:g==='brace'?this.brace>=.65:this.turn===1);
  }
  // Intersect the straight loaded litter with both lips of the opening.
  // Its lateral coordinate is affine along the poles, so checking the two
  // ends of the clipped segment also checks the bowl, beam or lantern.
  private deviation(d:Door,l:Lane,z:number,x=this.x,tail=this.tail){
    const f=limit((z-d.to)/this.length),r=limit((z-d.from)/this.length);
    const head=x-l.x;
    const entry=shift(d,z-r*this.length),exit=shift(d,z-f*this.length);
    return Math.max(Math.abs(head+f*(tail-x)-exit),Math.abs(head+r*(tail-x)-entry));
  }
  private steer(o:Orders){
    const x=this.x,tail=this.tail;
    const vx=limit(o.x*1.41,-1,1)*(.084-.012*this.brace)+this.gust;
    let u=this.road.edge(x+vx,this.z);
    // The rear carrier cuts the inside of the turn. Bracing shortens the
    // lateral lag, but never moves the party past the longitudinal limit.
    const gain=.043+.114*this.brace;
    const d=this.door,l=this.lane;
    const bend=d?.slant&&l?shift(d,this.z)-shift(d,this.rearZ):0;
    const bias=bend*(.59+.29*this.brace);
    let v=this.road.edge(tail+limit((u-bias-tail)*gain,-.119,.119),this.rearZ);
    u=limit(u,v-1.93,v+1.93);
    if(d&&l&&this.deviation(d,l,this.z,u,v)>l.room){
      // Slide against the jamb, keeping motion which straightens the
      // poles available even while the player pushes into the wall.
      if(this.deviation(d,l,this.z,x,v)<=l.room)u=x;
      else if(this.deviation(d,l,this.z,u,tail)<=l.room)v=tail;
      else{u=x;v=tail;}
    }
    this.x=u;this.tail=v;
    this.vx=u-x;this.rearV=v-tail;
    this.heading+=(Math.atan2(this.vx,.081)-this.heading)*.21;
    this.following+=(Math.atan2(this.rearV,.081)-this.following)*.21;
    const slope=d&&(d.kind==='塌'||d.kind==='坡')?
      d.side*limit((this.z-d.from+3)/3)*limit((d.to-this.rearZ+1)/2)*.26:0;
    const goal=(-this.vx*2.1+this.gust*5+slope)*(1-this.brace*.89);
    this.rollSpeed=(this.rollSpeed+(goal-this.swing)*.048)*(.89-.1*this.brace);
    this.swing=limit(this.swing+this.rollSpeed,-.41,.41);
  }
  private lose(d:Door){
    if(this.lost||this.drop||this.pressed||this.raised)return;
    this.lost=true;this.chain=0;this.drops++;this.rollSpeed=.075*d.side;
    const target=this.target!;
    const centre=target.x+shift(d,d.from);
    const x=limit(this.x,centre-target.room*.43,centre+target.room*.43);
    this.drop={x,z:d.from-.22};
    this.say(this.leg.station===1?'汤珠洒了！':'碰歪了，接住那点光',this.leg.station===1?'splash':'miss');
  }
  private collect(l:Lane,d:Door){
    const centre=this.error<=this.tolerance&&!this.lost;
    const gold=d.kind==='岔'&&l.grip==='lift';
    const front=this.leg.party[this.slot];
    if(centre)this.centres++;
    if(gold)this.high++;
    this.chain=centre?this.chain+1:0;
    this.best=Math.max(this.best,this.chain);
    this.lastAt=this.ticks;this.lastGold=centre;this.lastX=l.x;
    this.score+=160+(centre?135:0)+Math.min(7,this.chain)*25+(gold?170:0)+(front.style==='ember'?front.rank:0);
    this.next++;this.lane=undefined;this.lost=false;this.error=0;
    const text=d.kind==='家'?'站牌朝家了':gold?'金路 · 同行 '+this.high:
      centre?(this.chain>=2?'同心 × '+this.chain:'两人同心'):this.leg.station===5?'晒干一块砖':'后手也过来了';
    this.say(text,centre?sound[l.grip]:'switch',44);
  }
  private travel(o:Orders){
    const d=this.door;
    this.stop='';
    const go=limit((o.z-.07)/.54);
    const step=Math.round(go*(stride-8*this.brace));
    const proposed=Math.min(this.distance+step,this.road.finish);
    this.speed=0;
    if(this.drop){
      if(this.pressed&&Math.abs(this.x-this.drop.x)<1.1){
        this.drop=undefined;this.rescued++;
        this.say(this.leg.station===1?'汤珠回到碗里了':'接回来了','pick',48);
      }else{this.stop='pickup';return;}
    }
    if(d&&proposed>=d.from*1000){
      const l=this.lane??d.lanes.find(p=>Math.abs(p.x+shift(d,d.from)-this.x)<=p.room);
      if(!l)this.stop='head';
      else if(!this.ready(l.grip)||d.kind==='剪'&&this.stretch<.49)this.stop='grip';
      else if(this.deviation(d,l,proposed/1000)>l.room)this.stop='rear';
      if(!l||this.stop){
        if(!this.lane&&step>0&&d.kind!=='家'){
          this.lose(d);
          if(this.drop)this.stop='pickup';
        }
        return;
      }
      this.lane=l;
      this.error=Math.max(this.error,this.deviation(d,l,proposed/1000));
      if(proposed/1000-this.length>d.to)this.collect(l,d);
    }
    if(proposed===this.road.finish&&Math.max(Math.abs(this.x-this.road.berth),Math.abs(this.tail-this.road.berth))>1.24){
      this.stop='head';return;
    }
    this.speed=proposed-this.distance;
    this.distance=proposed;
    if(this.distance===this.road.finish&&this.next===this.road.doors.length){
      this.status='clear';this.score+=1250;this.sounds.push('reveal');
    }
  }
  step(o:Orders){
    if(this.status!=='playing')return;
    this.ticks++;this.handle(o);this.steer(o);this.travel(o);
  }
  private actor(rear:boolean):Pose{
    const x=rear?this.tail:this.x,z=rear?this.rearZ:this.z;
    const ground=this.road.floor(x,z),moving=this.speed!==0||Math.abs(rear?this.rearV:this.vx)>.001;
    const d=this.door;
    const crossing=d&&(d.kind==='栏'||d.kind==='座'||d.kind==='剪'||d.kind==='岔'&&this.target?.grip==='lift')?
      limit(Math.min(z-d.from+.96,d.to+.96-z)/.96):0;
    const h=crossing*(d?.kind==='座'?.83:.5)*(this.lane?1:this.lift);
    return {x,y:ground+h,z,yaw:rear?this.following:this.heading,slot:rear?this.partner:this.slot,
      clip:h>.18?'Jump':moving?'Run':'Idle',ground,solid:rear};
  }
  pose(){return this.actor(false);}
  echo(){return this.actor(true);}
  get guideX(){
    const d=this.door,l=this.target;
    if(this.drop)return this.drop.x;
    if(!d||!l)return this.road.berth;
    return l.x+shift(d,this.z);
  }
  get direction(){
    const dx=this.guideX-this.x;
    return Math.abs(dx)<(this.drop?.84:this.tolerance*.78)?'':dx<0?'向左':'向右';
  }
  hint(){
    const d=this.door,l=this.target;
    if(!d||!l)return this.direction+'送到'+this.road.plan.landing+'前，等后手跟上';
    const dir=this.direction;
    if(this.drop)return (dir?dir+'靠近，':'')+'按扶稳捡回'+(this.leg.station===1?'汤珠':'亮光');
    if(this.stop==='rear')return (dir||'左右调整')+'，让后手回到花纹中间';
    if(d.slant&&this.lane)return (dir||'沿着斜线')+'慢慢拐，等后手出巷';
    if(this.stop==='grip'||this.lane){
      if(l.grip==='turn')return this.turn<1?'按住转牌，朝向家门':'站牌朝家，向前走';
      if(l.grip==='free')return '先直走，等后手出弯再转';
      return '按住'+action[l.grip]+'，等后手也走过';
    }
    if(d.kind==='街'&&this.stop==='head')return '这是倒影，'+dir+'找真岸';
    if(d.kind==='街'&&!this.lost)return '看正立街牌，扶稳穿过真岸';
    if(d.kind==='岔'&&!this.pressed&&!this.raised)return '金路托高多得分，青路扶稳更宽';
    if(d.kind==='家')return this.turn===1?(dir?dir+'，':'')+'站牌朝家了，往前走':'往中间走，按住转牌朝向家门';
    if(this.stop==='head')return (dir||'左右移动')+'对准花纹，再向前推';
    if(!this.distance)return '向前推赶路，左右对准花纹';
    const steer=dir?dir+' · ':'';
    if(d.kind==='风')return steer+'按住扶稳挡风';
    if(d.kind==='裂')return steer+'托高架桥，别急着放手';
    if(d.kind==='剪')return steer+'按住托高，拉开线团';
    if(d.kind==='巷')return steer+'走巷子正中，照顾后手';
    return steer+(l.grip==='free'?'穿过中间的花纹':'按住'+action[l.grip]+'过'+tasks[d.kind]);
  }
  meter():Meter{
    const first=this.leg.station===1;
    const full=this.centres>=this.goal&&(first?this.drops===0:this.high>=2&&this.drops<=2);
    const stars=this.status==='clear'?(full?3:this.centres>=this.silver?2:1):0;
    const hearts=this.centres>=this.goal?this.centres+'✓':this.centres+'/'+this.goal;
    const aim=this.road.plan.cargo+' 同心'+hearts+(first?'':' 金'+Math.min(2,this.high)+'/2');
    return {aim,hint:this.hint(),progress:this.distance/this.road.finish,score:this.score,stars,
      flash:this.ticks<this.until?this.note:undefined,
      starTip:stars>0&&stars<3?this.guide.goal:undefined};
  }
  probe(){
    return {x:round(this.x),tail:round(this.tail),z:this.z,rearZ:round(this.rearZ),kind:this.door?.kind,
      action:this.target?.grip,target:this.target&&round(this.target.x),stop:this.stop,drop:this.drop,
      lift:round(this.lift),brace:round(this.brace),swing:round(this.swing),turn:round(this.turn),partner:this.partner,
      passed:this.next,centres:this.centres,high:this.high,drops:this.drops,rescued:this.rescued};
  }
}

export function create(leg:Leg){return new Carry(leg);}

// The leading pair of boots starts at z=0. The landing is at a fixed
// world coordinate. No turn, handover or recovery can advance that pair.
export function lowerBound(leg:Leg){
  return Math.ceil(new Road(leg).finish/stride);
}

