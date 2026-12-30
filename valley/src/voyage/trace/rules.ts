import {limit,type Activity,type Finish,type Instructions,type Leg,type Meter,type Orders,type Pose,type Sound} from '../base.ts';
import {bridges,floorAt,forks,glyph,inner,mid,other,outer,reach,speed,type Bank,type Bridge,type Mark} from './bridges.ts';

type Stamp={steps:Pose[];x:number;plate:number};
type Holding='echo'|'self';
export type Arch={kind:Mark['path'];bank:Bank;z:number;open:number};
const sealNames={pair:'同踏',take:'接火',send:'送火',match:'同纹',other:'异纹'};
const low=2.18,high=5.64;
const jump=49;
const flowerTime=90,flightTime=25;
const cueLength=91;
const hasFire=(b:Bridge)=>b.marks.some(m=>m.seal==='take'||m.seal==='send'||m.path==='lift'||m.path==='rain');
function atPose(p:Pose,b:Bridge,turned:boolean):Pose{
  if(!turned)return p;
  return {...p,x:-p.x,z:b.end-p.z,yaw:p.yaw+Math.PI};
}

export function create(leg:Leg){return new Trace(leg);}

export class Trace implements Activity {
  readonly leg:Leg;
  readonly guide:Instructions;
  readonly rooms:Bridge[];
  readonly count:number;
  slot=0;
  ticks=0;
  status:Finish='playing';
  sounds:Sound[]=[];
  room=0;
  replay=false;
  beat=0;
  completed=0;
  x=0;z=0;yaw=0;
  moving=false;
  frames:Pose[]=[];
  stamps:Stamp[]=[];
  // A replay uses the distance the second player advanced as its clock.
  // It never outruns that player, even when they stop for a conversation.
  along=0;
  private origin=0;
  private swing=0;
  private leap=0;
  private gesture='Knock';
  private toast='';
  private until=0;
  private assist=0;
  private warned=false;
  private bumped=false;
  private bonus=0;
  private forgiven=0;
  private readonly hasClock:boolean;
  private readonly hasFox:boolean;
  private lastFoot=-Infinity;
  private foxStart=-Infinity;
  duets=0;
  errors=0;
  carrier:Holding='echo';
  transit?:{tick:number;from:number};

  constructor(leg:Leg){
    this.leg=leg;
    this.hasClock=leg.party.some(r=>r.id==='eve');
    this.hasFox=leg.party.some(r=>r.id==='ember');
    this.rooms=bridges(leg);
    this.count=this.rooms.reduce((n,b)=>n+2*b.marks.length,0);
    this.guide={name:'借影',act:'敲碗',skill:'递灯',dash:'跃过',
      intro:'踩青圈敲碗，留下脚步，再走金桥与影子同踏。影子会等你，接火、送火时按递灯。',
      goal:'换人同踏至少'+this.rooms.length+'次，碰障碍和认错星月合计不超过两次。'};
    this.arrive();
  }
  get bridge(){return this.rooms[this.room];}
  get turned(){return this.replay&&this.bridge.reverse;}
  get bank():Bank{return this.replay&&!this.turned?other(this.bridge.bank):this.bridge.bank;}
  get index(){return this.turned?this.bridge.marks.length-1-this.beat:this.beat;}
  get mark(){return this.bridge.marks[this.index];}
  get targetZ(){return (this.beat+1)*this.bridge.pitch;}
  get fire(){return this.replay&&hasFire(this.bridge);}
  get needPass(){
    return this.replay&&((this.mark.seal==='take'&&this.carrier!=='self')||
      (this.mark.seal==='send'&&this.carrier!=='echo'));
  }
  get litBank(){return this.carrier==='self'?this.bank:other(this.bank);}
  get leader(){return this.leg.party[this.slot].id;}
  // Closing time belongs to this footprint, not to whoever is on stage.
  get clock(){
    const elapsed=this.ticks-this.lastFoot;
    return elapsed>0&&elapsed<=flowerTime&&!this.near()?(flowerTime+1-elapsed)/flowerTime:0;
  }
  get foxScale(){
    const elapsed=this.ticks-this.foxStart;
    return limit(Math.min(elapsed+1,jump+flightTime-elapsed)/8);
  }
  get fox(){return this.foxScale>0;}
  get foxReady(){
    if(!this.replay||!this.hasFox||this.leap)return false;
    const a=this.arch(),gap=a.z-.44-this.z;
    return (a.kind==='rain'||a.kind==='lift')&&gap>=0&&gap<=2.2&&(this.blocked(a)||this.needPass);
  }
  get flight(){
    const to=Number(this.carrier==='self');
    if(!this.transit)return to;
    return this.transit.from+(to-this.transit.from)*limit((this.ticks-this.transit.tick)/flightTime);
  }
  get helping(){return this.assist>this.ticks||this.warned;}
  get raise(){return this.leap?1.49*Math.sin(Math.PI*this.leap/jump):0;}
  get flash(){return this.ticks<this.until?this.toast:undefined;}
  height(x:number,z:number){return floorAt(this.bridge,x,z,this.turned);}
  // A star and crescent can change places. The recorded choice matters
  // even when both symbols happen to sit at equal distances from the tide.
  rune(x:number,index=this.index){
    const first=glyph(x);
    return !this.bridge.marks[index].flip||!this.replay?first:first==='星'?'月':'星';
  }
  reply(index=this.index){
    const m=this.bridge.marks[index];
    if(!this.replay||!forks(m.seal))return;
    const old=glyph(this.stamps[index].x);
    return m.seal==='match'?old:old==='月'?'星':'月';
  }
  plates(beat=this.beat){
    const b=this.bridge;
    const index=this.turned?b.marks.length-1-beat:beat;
    const m=b.marks[index],side=this.bank,z=(beat+1)*b.pitch;
    const xs=forks(m.seal)?[low,high]:[this.replay?m.gold:m.ink];
    const wanted=this.reply(index);
    return xs.map(abs=>{
      const x=abs*side,shape=forks(m.seal)?this.rune(x,index):undefined;
      return {x,z,y:this.height(x,z),shape,valid:!wanted||wanted===shape};
    });
  }
  near(){
    return this.plates().find(p=>Math.hypot(p.x-this.x,p.z-this.z)<=reach);
  }
  arch(beat=this.beat):Arch{
    const b=this.bridge,index=this.turned?b.marks.length-1-beat:beat;
    const m=b.marks[index],z=(beat+.52)*b.pitch;
    const kind=this.replay||m.path==='hurdle'?m.path:'open';
    const bank=kind==='rain'?m.wet:this.bank;
    const open=kind==='fork'?this.plates(beat).find(p=>p.valid)!.x:0;
    return {kind,bank,z,open};
  }
  blocked(a=this.arch()){
    if(a.kind==='rain')return a.bank===this.litBank;
    if(a.kind==='lift')return this.carrier!=='echo';
    if(a.kind==='fork')return Math.abs(this.x-a.open)>1.36;
    return a.kind==='hurdle'&&this.raise<.61;
  }
  private obstacle(a:Arch){
    switch(a.kind){
      case 'rain':return '雨会熄灯，按递灯送到干的一岸';
      case 'lift':return '把灯递给影子，压起前面的桥';
      case 'hurdle':return '贴近红槛，向前走并按跃过';
      case 'fork':return a.open<this.bank*mid?'影子开了左门，从左边穿过':'影子开了右门，从右边穿过';
      default:return '';
    }
  }
  private say(text:string,sound:Sound){
    this.toast=text;this.until=this.ticks+cueLength;
    this.sounds.push(sound);
  }
  private mistake(){
    const rider=this.leg.party[this.slot];
    this.errors++;
    if(rider.style==='haven'&&this.forgiven<Math.floor(rider.rank/5))this.forgiven++;
  }
  private pass(to:Holding){
    if(to===this.carrier)return;
    this.transit={tick:this.ticks,from:this.flight};
    this.carrier=to;
    this.gesture='Offer';this.swing=22;
  }
  private arrive(){
    this.x=this.bank*mid;this.z=0;this.moving=false;this.yaw=0;
    this.swing=0;this.leap=0;this.along=0;this.origin=0;
    this.beat=0;this.assist=0;this.warned=false;this.bumped=false;
    this.transit=undefined;
    this.carrier=this.replay&&this.mark.seal!=='take'?'self':'echo';
    this.frames=this.replay?[]:[this.pose()];
  }
  pose():Pose{
    const ground=this.height(this.x,this.z);
    const p:Pose={x:this.x,y:ground+this.raise,z:this.z,ground,slot:this.slot,yaw:this.yaw,clip:this.moving?'Run':'Idle'};
    if(this.leap){p.clip='Jump';p.age=(jump-this.leap)/60;}
    else if(this.swing){p.clip=this.gesture;p.age=(22-this.swing)/60;}
    return p;
  }
  echo():Pose|undefined{
    if(!this.replay)return;
    const n=this.stamps.length;
    // Entering from the far bank, the echo is still at yesterday's final
    // stroke. Then walk each actual recorded strip in the opposite order.
    const strip=this.stamps[this.turned?Math.min(n-1,this.index+1):this.index].steps;
    const t=this.turned?(this.beat?1-this.along:1):this.along;
    const p=atPose(strip[Math.round(t*(strip.length-1))],this.bridge,this.turned);
    if(this.swing&&p.clip!=='Jump')return {...p,clip:this.gesture,age:(22-this.swing)/60};
    if(this.along===1||!this.moving&&p.clip!=='Jump')return {...p,clip:'Idle',age:undefined};
    return p;
  }
  // A stopped player cannot fill a tape. A long detour retains both ends
  // and thins only the interior samples. A new strip starts at each beat.
  private record(){
    if(this.frames.length>=8192){
      const end=this.frames.at(-1)!;
      this.frames=this.frames.filter((_,i)=>!(i%2));
      this.frames.push(end);
    }
    this.frames.push(this.pose());
  }
  private move(o:Orders){
    const x=limit(o.x,-1,1),z=limit(o.z,-1,1);
    const v=speed/Math.max(1,Math.hypot(x,z));
    if(Math.hypot(x,z)>.03)this.yaw=Math.atan2(x,z);
    const oldX=this.x,oldZ=this.z;
    this.x=this.bank*limit(this.bank*(oldX+x*v),inner,outer);
    const lo=Math.max(0,this.targetZ-this.bridge.pitch-reach);
    this.z=limit(oldZ+z*v,lo,this.targetZ+.72);
    const a=this.arch(),edge=a.z-.44;
    // The opened half of a split door stays solid at its two jambs.
    // Walking diagonally must not allow a sidestep through the closed leaf.
    if(a.kind==='fork'&&oldZ>edge&&oldZ<=a.z+.44){
      this.x=limit(this.x,a.open-1.36,a.open+1.36);
    }
    if(a.kind==='fork'&&oldZ>a.z+.44&&this.z<=a.z+.44&&this.blocked(a))this.z=oldZ;
    if(this.z>edge&&oldZ<=edge&&this.blocked(a)){
      this.z=edge;
      if(!this.bumped){
        this.bumped=true;
        if(a.kind==='hurdle'&&!this.leap||a.kind==='fork')this.mistake();
        this.say(this.obstacle(a),'miss');
      }
    }
    this.moving=Math.hypot(this.x-oldX,this.z-oldZ)>.0001;
    if(this.replay){
      const u=(this.z-this.origin)/(this.targetZ-reach-this.origin);
      this.along=Math.max(this.along,limit(u));
      // Only a real, grounded visit to the correct gold seal can be kept.
      // Backtracking past its leading edge or choosing the other rune cancels it.
      if(this.hasClock){
        const p=this.near();
        if(this.z<this.targetZ-reach||p&&!p.valid)this.lastFoot=-Infinity;
        else if(p&&!this.leap)this.lastFoot=this.ticks;
      }
    }else if(this.moving||this.leap||o.slot!==undefined)this.record();
  }
  private strike(){
    const here=this.near();
    const p=here??(this.clock&&this.leader==='eve'?this.plates().find(v=>v.valid):undefined);
    if(!p){
      if(this.clock){this.sounds.push('pick');return;}
      this.assist=this.ticks+160;
      this.say(this.replay?'先走进金圈':'先走进青圈','pick');return;
    }
    if(this.raise>.09||!here&&this.leap){this.say('落地再敲碗','pick');return;}
    if(!p.valid){
      if(!this.warned)this.mistake();
      this.warned=true;this.say('试试另一边的'+this.reply()+'纹','miss');return;
    }
    if(this.needPass){this.say(this.mark.seal==='take'?'先按递灯接过火种':'先按递灯交给影子','pick');return;}
    this.gesture='Knock';this.swing=22;
    const m=this.mark;
    if(this.replay){
      const shadow=this.echo()!;
      // The partner must physically be at the recorded seal. In particular,
      // an approach to a fork on the current bank never opens the far one.
      if(Math.abs(shadow.z-this.targetZ)>reach+1e-7||Math.abs(shadow.x+this.bank*Math.abs(this.stamps[this.index].x))>.001)return;
      if(shadow.slot!==this.slot)this.duets++;
      const rider=this.leg.party[this.slot];
      this.bonus+=rider.rank*(rider.style==='ember'?5:2);
      this.say(!here?'花钟留住了这一步':m.seal==='take'?'灯到手了':m.seal==='send'?'影子接住了':sealNames[m.seal]+' · 合上了','gate');
    }else{
      this.record();
      this.stamps.push({steps:this.frames,x:this.x,plate:p.x});
      this.frames=[this.pose()];
      this.say(p.shape?'记下了'+p.shape+'纹':'留下一步','pick');
    }
    this.completed++;this.beat++;this.origin=this.z;this.along=0;
    this.lastFoot=this.foxStart=-Infinity;
    this.warned=false;this.bumped=false;this.assist=0;
    if(this.beat<this.bridge.marks.length)return;
    if(!this.replay){
      this.replay=true;
      this.arrive();
      this.say(this.turned?'桥转过来了 · 从末步接起':'脚步回来了 · 换走金桥','reveal');
    }else if(this.room+1<this.rooms.length){
      this.room++;this.replay=false;this.stamps=[];this.arrive();
      this.say(this.bridge.name+' · 再留一段脚步','reveal');
    }else{
      this.status='clear';this.beat--;this.along=1;this.moving=false;
      this.say(this.leg.token+' · 接住了','burst');
    }
  }
  step(o:Orders){
    if(this.status!=='playing')return;
    this.ticks++;
    if(o.slot!==undefined&&Number.isInteger(o.slot)&&o.slot>=0&&o.slot<4&&o.slot!==this.slot){
      this.slot=o.slot;this.sounds.push('switch');
    }
    if(this.leap)this.leap--;
    if(this.swing)this.swing--;
    if(o.evade&&!this.leap){
      if(!o.cast&&o.z>.03&&this.leader==='ember'&&this.foxReady){
        this.foxStart=this.ticks;
        if(this.blocked())this.pass(this.carrier==='self'?'echo':'self');
        this.say('纸狐接住了火光','pick');
      }
      this.leap=jump;this.sounds.push('dodge');
    }
    if(o.cast){
      this.foxStart=-Infinity;
      this.assist=this.ticks+180;
      if(this.fire){
        this.pass(this.carrier==='self'?'echo':'self');
        this.say(this.carrier==='self'?'灯在我手上':'灯在影子手上','cast');
      }else this.say(this.replay?'照见了要踩的纹样':'照亮了下一步','cast');
    }
    this.move(o);
    // A jump may stall or turn around. Only hand back the flame after
    // crossing the physical obstacle. A manual pass always takes priority.
    if(this.ticks-this.foxStart===jump&&this.z>this.arch().z-.44&&this.needPass){
      this.pass(this.mark.seal==='take'?'self':'echo');
      this.say(this.carrier==='self'?'纸狐把灯送回来了':'纸狐把灯递给了影子','gate');
    }
    if(o.press)this.strike();
  }
  hint(){
    if(this.status==='clear')return '两边的脚步接上了';
    const a=this.arch(),seal=this.mark.seal;
    if(this.clock){
      if(this.leader!=='eve')return '花钟还亮着，换伊芙琳补敲';
      if(this.leap)return '等落地再敲碗补拍';
      return this.needPass?'先递灯，再敲碗补拍':'花钟还亮着，敲碗补拍';
    }
    if(this.foxReady){
      if(this.leader==='ember')return '向前按跃过，让纸狐接灯';
      return this.blocked(a)?'按递灯，或换绯灯向前跃过':'换绯灯向前跃过，纸狐落地递灯';
    }
    if(this.fox&&this.leap)return '继续向前，纸狐会把灯送到';
    if(a.z-.44>=this.z&&this.blocked(a))return this.obstacle(a);
    if(this.needPass)return seal==='take'?'按递灯接过火种，再到金圈敲碗':'递灯给影子，再到金圈敲碗';
    if(this.near()?.valid)return this.replay?'影子已踩住，敲碗回应':'敲碗记下脚步';
    if(!this.replay)return forks(seal)?'任选星或月，进青圈敲碗':'沿青桥走进亮圈，敲碗留步';
    if(forks(seal))return '影子踩'+glyph(this.stamps[this.index].x)+'，你踩'+(seal==='match'?'相同':'另一')+'纹再敲碗';
    if(seal==='take')return '带灯到近岸金圈敲碗';
    if(seal==='send')return '影子拿好灯了，到远侧金圈敲碗';
    return '走进金圈，和影子一起敲碗';
  }
  get slips(){return this.errors-this.forgiven;}
  meter():Meter{
    const n=this.rooms.length;
    const slips=this.slips;
    return {progress:this.completed/this.count,
      aim:(this.room+1)+'/'+n+' '+this.bridge.name+' · '+(this.replay?sealNames[this.mark.seal]:'留步'),
      hint:this.hint(),score:Math.max(0,this.completed*180+this.duets*80+this.bonus-slips*50),
      stars:this.status!=='clear'?0:slips<=2&&this.duets>=n?3:slips<=n+2?2:1,flash:this.flash};
  }
  probe(){
    return {room:this.room,beat:this.beat,replay:this.replay,turned:this.turned,seal:this.mark.seal,bank:this.bank,
      arch:this.arch(),plates:this.plates(),lit:this.fire?this.litBank:0,errors:this.errors,duets:this.duets,
      clock:this.clock,fox:this.fox,foxReady:this.foxReady};
  }
}
