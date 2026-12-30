import {limit,type Activity,type Finish,type Instructions,type Leg,type Meter,type Orders,type Pose,type Sound} from '../base.ts';
import {bearing,Bridge,court,distance,island,pace,reach,width,type Court,type Lamp,type Room,type Site} from './rooms.ts';

const jumpTime=54;
const hub=island-.13;
const dot=(a:Site,b:Site)=>a.x*b.x+a.z*b.z;
const direction=(p:Site,q:Site)=>{
  const d=distance(p,q);return {x:(q.x-p.x)/d,z:(q.z-p.z)/d};
};

// Every light has its own landing disk. To pass to the next room, the
// player has to visit every disk, in some order, and touch the exit disk.
// Sum the projection on each consecutive centre line. At an intermediate
// disk an offset v changes the sum by v·(u_in-u_out), at least
// -reach*|u_in-u_out|. Charge both endpoints independently at each corner.
// This remains conservative across turns, arches, returns, jumps and retries.
export function lowerBound(leg:Leg){
  const {rooms}=court(leg);
  const lengths=rooms.map(({entry,lamps,exit},index)=>{
    function visit(path:Lamp[],left:Lamp[]):number{
      if(left.length)return Math.min(...left.filter(p=>p.needs.every(q=>path.includes(q)))
        .map(p=>visit([...path,p],left.filter(q=>q!==p))));
      let cost=index===0?0:-reach;
      let u:Site|undefined,prev=entry;
      for(const p of [...path,exit]){
        const v=direction(prev,p);
        cost+=distance(prev,p)-(u?reach*distance(u,v):0);
        prev=p;u=v;
      }
      return cost-reach;
    }
    return visit([],lamps);
  });
  return Math.ceil(lengths.reduce((a,b)=>a+b,0)/pace-1e-6);
}

import {discoveries} from './discoveries.ts';

export class Prism implements Activity{
  readonly leg:Leg;
  readonly guide:Instructions;
  readonly court:Court;
  readonly sounds:Sound[]=[];
  readonly visited=new Map<number,number>();
  readonly traces:Bridge[]=[];
  readonly sparks=new Set<number>();
  ticks=0;slot=0;status:Finish='playing';
  x=0;z=0;yaw=0;moving=false;leap=0;
  roomIndex=0;
  source:Lamp;
  preview?:Bridge;
  day=true;hand=true;
  survey=false;
  passed=false;errors=0;relayed=0;
  lastTurn=-100;lastFlip=-100;lastCatch=-100;lastMiss=-100;lastSpark=-100;
  private text='';private until=-1;
  private jam=false;
  private icyX=0;private icyZ=0;
  private credit=0;
  constructor(leg:Leg){
    this.leg=leg;
    this.court=court(leg);
    this.source=this.court.origin;this.visited.set(this.source.id,0);
    this.yaw=bearing(this.source,this.room.lamps[0]);
    this.guide={
      name:'借光',act:'转镜',skill:'翻面',dash:'跳起',
      intro:this.court.subject+'。在镜台转镜（J）选灯，翻面（E）对准高低，沿光阶跑。点空白看全庭。',
      goal:'每庭有一枚粉星，跳起接住其中三枚，留下三星路标。'
    };
  }
  get room():Room{return this.court.rooms[this.roomIndex];}
  get remaining(){return this.room.lamps.filter(p=>!this.visited.has(p.id));}
  get sockets(){
    const list=this.remaining;
    if(!list.length)return [this.room.exit];
    const ordered=list.sort((a,b)=>bearing(this.source,a)-bearing(this.source,b));
    const nearest=ordered.filter(p=>!this.blocked(p)).sort((a,b)=>distance(this.source,a)-distance(this.source,b))[0];
    const i=ordered.indexOf(nearest);
    return ordered.slice(i).concat(ordered.slice(0,i));
  }
  blocked(p:Lamp){return p.needs.find(q=>!this.visited.has(q.id));}
  get target(){return this.preview?.b;}
  get road(){const b=this.target;return b&&this.day===b.day&&!this.blocked(b)?this.preview:undefined;}
  get atLens(){return distance(this,this.source)<=hub+1e-7;}
  get along(){return this.road?.along(this)??0;}
  get height(){const r=this.road;return r?r.height(r.along(this)):this.source.y;}
  get air(){return this.leap?1.71*(1-((this.leap*2/jumpTime)-1)**2):0;}
  get star(){
    const n=this.room.lamps.length;
    return this.room.lamps[(this.leg.choice+this.roomIndex+this.leg.station)%n];
  }
  get prize(){
    const r=this.road;
    return r&&r.b===this.star&&!this.sparks.has(this.roomIndex)?
      r.crest+Math.min(5.65,(r.length-r.crest)*.59):undefined;
  }
  get nearGate(){
    const r=this.road;
    return r&&!this.passed&&r.b.trial!=='plain'&&r.along(this)>r.crest-6.1?r:undefined;
  }
  get relay(){return this.road?.relays[this.relayed];}
  get nearRelay(){
    const q=this.relay;
    return q&&q.s-this.along<=7.2?q:undefined;
  }
  get gateSide(){return this.hand?1:-1;}
  private tell(s:string,life=118){this.text=s;this.until=this.ticks+life;}

  private select(o:Orders){
    const list=this.sockets;
    let next=list[(list.indexOf(this.target!)+1)%list.length];
    // Direction + first turn aims the nearest socket along the stick.
    // Successive taps cycle clockwise, including locked and collinear lamps.
    if(!this.target&&Math.hypot(o.x,o.z)>.12){
      const alignment=(p:Lamp)=>dot(o,direction(this.source,p));
      next=list.sort((a,b)=>alignment(b)-alignment(a)||distance(a,this)-distance(b,this))[0];
    }
    this.preview=new Bridge(this.source,next,this.room);
    this.yaw=bearing(this.source,next);
    this.lastTurn=this.ticks;this.passed=false;this.jam=false;this.relayed=0;
    this.sounds.push('switch');
  }
  private adjust(o:Orders){
    const here=this.atLens;
    if(here&&o.press)this.select(o);
    if(o.cast){
      this.lastFlip=this.ticks;
      if(here)this.day=!this.day;
      else this.hand=!this.hand;
      this.sounds.push('reveal');
    }
    if(here&&(o.press||o.cast)){
      this.hand=this.day;this.passed=false;
      if(this.road)this.sounds.push('gate');
    }
    if(o.evade&&!this.leap){
      this.leap=jumpTime;this.sounds.push('dodge');
    }
  }
  private catchGate(r:Bridge,o:Orders){
    if(this.passed||this.atLens)return;
    const v=r.b.trial,d=r.crest-r.along(this);
    if((v==='shadow'||v==='lift')&&d<=3.65&&(o.press||o.act)&&(v==='shadow'||this.air>.62)){
      this.pass();
      this.tell(v==='lift'?'印章停在半空了':'影子站稳了，带它去下一盏灯');
    }else if(v==='hail'&&d<=3.65&&o.cast){
      this.pass();this.tell('翻过镜面，冰雹折回云里');
    }
  }
  private pass(){
    this.passed=true;this.jam=false;this.lastCatch=this.ticks;
    this.sounds.push('pick');
  }
  private crosses(r:Bridge,p:Site){
    const relay=this.relay;
    if(relay&&r.along(p)>=relay.s-.51){
      if(this.hand!==relay.day){
        if(!this.jam){this.sounds.push('miss');this.jam=true;this.lastMiss=this.ticks;}
        return false;
      }
      this.relayed++;this.lastCatch=this.ticks;this.jam=false;this.sounds.push('gate');
    }
    if(this.passed||r.b.trial==='plain'||r.along(p)<r.crest-.51)return true;
    const trial=r.b.trial;
    const ok=trial==='filter'?this.hand!==r.b.day:
      trial==='fork'?r.side(p)*this.gateSide>.09:
      trial==='jump'||trial==='ice'||trial==='hail'?this.air>.43:false;
    if(ok){this.pass();return true;}
    if(!this.jam){
      this.errors++;this.jam=true;this.lastMiss=this.ticks;this.sounds.push('miss');
    }
    return false;
  }

  private walk(o:Orders){
    const r=this.road,s=o.x*o.x+o.z*o.z;
    this.moving=false;
    if(s<.000001||!Number.isFinite(s)){this.icyX=this.icyZ=0;return;}
    const max=Math.max(1,Math.sqrt(s));
    let u=o.x/max,v=o.z/max;
    if(r){
      // A shallow approach follows the edge rail. The player can still
      // move across the entire stair, turn back or change course on the disk.
      const a=r.along(this),t=r.side(this),along=u*r.ux+v*r.uz;
      const split=r.b.trial==='fork'&&!this.passed&&a>r.crest-8;
      if(!split&&along>.89&&(Math.abs(t)<.37||Math.abs(t)>width-.24||a>r.length-3.7)){
        const d=Math.min(4,Math.max(r.length-a,.1)),m=Math.hypot(d,t);
        u=(d*r.ux-t*r.uz)/m;v=(d*r.uz+t*r.ux)/m;
      }
      if(r.b.trial==='ice'&&a>island&&a<r.length-island&&!this.leap){
        u=.85*this.icyX+.15*u;v=.85*this.icyZ+.15*v;
      }
    }
    this.icyX=u;this.icyZ=v;
    const p={x:this.x+u*pace,z:this.z+v*pace};
    const radius=distance(p,this.source);
    if(radius>hub&&this.atLens&&(!r||r.along(p)<0||Math.abs(r.side(p))>width-.12)){
      p.x=this.source.x+(p.x-this.source.x)*hub/radius;
      p.z=this.source.z+(p.z-this.source.z)*hub/radius;
    }else if(radius>hub&&r){
      const s=r.along(p),side=r.side(p);
      if(Math.abs(side)>width-.12){
        // Stop at the rim if there is no connection; otherwise slide along
        // the rail. Project only from inside the strip, never snap onto it.
        if(Math.abs(r.side(this))>width-.12+1e-7)return;
        const hit=r.at(s,Math.sign(side)*(width-.12));
        p.x=hit.x;p.z=hit.z;
      }
      if(!this.crosses(r,p)){
        const q=r.at(r.along(this),r.side(p));p.x=q.x;p.z=q.z;
      }
      if(s>r.length){
        const q=r.at(r.length,r.side(p));p.x=q.x;p.z=q.z;
      }
    }
    const dx=p.x-this.x,dz=p.z-this.z;
    if(Math.hypot(dx,dz)<1e-8)return;
    this.yaw=Math.atan2(dx,dz);this.moving=true;
    this.x=p.x;this.z=p.z;
  }

  private arrive(r:Bridge){
    const q=r.b;
    this.traces.push(r);this.visited.set(q.id,this.ticks);
    this.source=q;this.preview=undefined;
    this.day=this.hand;this.passed=false;this.jam=false;this.relayed=0;
    this.sounds.push('reveal');
    const rider=this.leg.party[this.slot];
    this.credit+=370+rider.rank*(rider.style==='ember'?5:3);
    if(q===this.room.exit){
      this.tell(discoveries[this.leg.station][this.roomIndex],154);
      if(q===this.court.origin){
        this.status='clear';this.sounds.push('burst');this.moving=false;
      }else this.roomIndex++;
    }else if(this.leg.station===33&&q.name==='小睡袋')this.tell('睡袋放好了，第一盏灯就在旁边');
    else if(this.leg.station===3&&q.name==='左半票')this.tell('旧车票还有一半，去对岸找找');
    else if(this.leg.station===21)this.tell('禁区退了一格 · '+q.name);
    else if(this.leg.station===29)this.tell(q.day?'城里回报接通':'水下回报接通');
    else if(this.leg.station===38)this.tell('冰层融化 · '+q.name);
    else if(q.needs.length)this.tell(q.needs[0].name+'和'+q.name+'接上了');
  }
  step(o:Orders){
    if(this.status!=='playing')return;
    this.ticks++;
    if(o.slot!==undefined&&Number.isInteger(o.slot)&&o.slot>=0&&o.slot<4&&o.slot!==this.slot){
      this.slot=o.slot;this.sounds.push('switch');
    }
    if(this.leap)this.leap--;
    if(o.tap)this.survey=!this.survey;
    if(o.x||o.z||o.evade)this.survey=false;
    this.adjust(o);
    const r=this.road;
    if(r)this.catchGate(r,o);
    this.walk(o);
    if(!r)return;
    const prize=this.prize;
    if(prize!==undefined&&Math.abs(r.along(this)-prize)<.94&&Math.abs(r.side(this))<1.13&&this.air>.64){
      this.sparks.add(this.roomIndex);this.lastSpark=this.ticks;
      this.tell('留下一枚粉星　'+this.sparks.size+' / 4');this.sounds.push('pick');
    }
    if(distance(this,r.b)<=reach)this.arrive(r);
  }

  pose():Pose{
    const ground=this.height;
    const gesture=this.ticks-Math.max(this.lastTurn,this.lastFlip,this.lastCatch);
    const clip=this.leap?'Jump':this.moving?'Run':gesture<28?'Offer':'Idle';
    const age=this.leap?(jumpTime-this.leap)/60:clip==='Offer'?gesture/60:undefined;
    return {slot:this.slot,x:this.x,y:ground+this.air,z:this.z,ground,yaw:this.yaw,clip,age};
  }
  echo():Pose|undefined{
    const r=this.road;
    if(this.status==='clear'||r?.b===this.court.origin&&r.length-r.along(this)<13){
      const p=this.court.origin;
      const side=this.leg.choice===2?-1:1;
      return {slot:this.slot,x:p.x+1.65*side,y:p.y,z:p.z+.78,yaw:-1.84*side,clip:'Offer'};
    }
    if(!r)return;
    const s=r.along(this),d=r.crest-s;
    if(r.b.trial==='shadow'&&!this.passed){
      const k=Math.max(s+1.36,r.crest-.4*Math.max(d,0));
      return {...r.at(k,.62),slot:this.slot,yaw:Math.atan2(r.ux,r.uz),clip:d>3.7&&this.moving?'Run':'Idle'};
    }
    if(this.leg.station!==3&&r.b.trial!=='shadow'&&r.b!==this.court.origin)return;
    const p=r.at(limit(s-1.3,0,r.length),-1.04);
    return {...p,slot:this.slot,yaw:this.yaw,clip:this.moving?'Run':'Idle'};
  }

  hint(){
    const b=this.target,r=this.road,g=this.nearGate;
    if(this.status==='clear')return '最后一束光回到了起点';
    if(this.survey){
      const missing=b&&this.blocked(b);
      if(missing)return '先照'+missing.name+'，才能照'+b.name;
      return this.remaining.some(p=>this.blocked(p))?'沿粉箭头依次点灯，移动退出全景':'转镜（J）选灯，移动退出全景';
    }
    if(!b)return this.sockets.length>1?'转镜（J）选灯，点空白看全庭':'在镜台点转镜（J），借光铺路';
    const missing=this.blocked(b);
    if(missing)return '先照'+missing.name+'，再转镜（J）照'+b.name;
    if(!r)return '翻面（E）换到'+(b.day?'日镜':'月镜')+(b.corner?'，照向出口':b.day?'，照向高处':'，照向低处');
    const s=r.along(this),p=this.prize,relay=this.nearRelay;
    if(relay&&relay.day!==this.hand)return '翻面（E），用'+(relay.day?'日镜接金光':'月镜接蓝光')+'续阶';
    if(p!==undefined&&s>=p-4.15&&s<p+.95)return '粉星在半空，跳起（K）摘下它';
    if(g){
      const now=g.crest-s<=3.47;
      switch(b.trial){
        case 'shadow':return now?'现在转镜（J），把影子接回来':'靠近影子，转镜（J）留住它';
        case 'lift':return this.air>.62&&now?'现在转镜（J），定住印章':'在印台前跳起（K），空中点转镜（J）';
        case 'fork':return '走亮的一半，翻面（E）能换边';
        case 'filter':return this.hand!==b.day?'光门已开，继续向前跑':'翻面（E）和光门同色';
        case 'ice':return now?'现在跳起（K）跨过冰缝':'薄冰打滑，别停在红线前';
        case 'hail':return now?'现在翻面（E）或跳起（K）':'靠近冰雹翻面（E），或跳起（K）';
        default:return now?'现在跳起（K），越过断阶':'红线前跳起（K），越过断阶';
      }
    }
    if(this.atLens&&this.sockets.length>1)return '沿亮阶跑，或再转镜（J）换条路';
    if(b===this.court.origin)return '跟着最后一束光跑回起点';
    return s>r.length-5?'跑进镜台中心的光圈':'沿亮阶跑向'+b.name;
  }
  meter():Meter{
    const n=this.court.lamps.length,k=this.traces.length,clear=this.status==='clear';
    const r=this.road;
    const progress=clear?1:(k+(r?limit(r.along(this)/r.length,0,.99):0))/n;
    const count=this.sparks.size;
    const score=this.credit+count*540-Math.min(this.credit,this.errors*35);
    return {aim:(this.survey?'第'+(this.roomIndex+1)+'庭':this.target?.name??this.source.name)+' · '+k+'/'+n,hint:this.hint(),
      score,progress,stars:!clear?0:count>=3?3:count||!this.errors?2:1,
      flash:!this.survey&&this.ticks<this.until?this.text:undefined};
  }
  probe(){
    return {room:this.roomIndex+1,source:this.source.name,light:this.day?'日':'月',target:this.target?.name,
      connected:!!this.road,trial:this.road?.b.trial,passed:this.passed,stars:this.sparks.size,
      errors:this.errors,landings:this.traces.length,remaining:this.remaining.map(p=>p.name),survey:this.survey};
  }
}
export function create(leg:Leg){return new Prism(leg);}
