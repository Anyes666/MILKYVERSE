import {limit,type Activity,type Finish,type Instructions,type Leg,type Meter,type Orders,type Pose,type Sound} from '../base.ts';
import {makeMap,dist,pace,reach,type Crossing,type Fork,type Hand,type Pin,type Site,type TrailMap} from './map.ts';

export const seals=['月牙','双叶','四芒星'];
const perils=['倒走的脚印','逆雨','长针','夜影','飞剪','禁区星光','退件印','反向车灯','飞石','冰棱','旧指令','冰雹'];
export function hazardAt(chapter:number,index:number){
  const type=chapter===12?[12,3,5,6,8,9,10][index%7]:chapter;
  const counter=[2,5,8,9].includes(type)?'skim':[3,6,10].includes(type)?'jump':'both';
  return {type,counter,name:perils[type-1]};
}
export function drift(h:Site,index:number,ticks:number,chapter:number){
  const t=ticks/60*(1+chapter*.055)+index*2.29,{type}=hazardAt(chapter,index);
  const u=Math.sin(t),v=Math.cos(t);
  let dx=0,dz=0;
  switch(type){
    case 1:dx=u*1.4;dz=Math.sin(t*.56)*1.7;break;
    case 2:dx=Math.cos(t*.66)*2.31;dz=u*.55;break;
    case 3:dx=u*2.15;dz=v*2.15;break;
    case 4:dx=u*3.7;dz=Math.cos(2*t)*1.1;break;
    case 5:dx=2.72*u;dz=v*.65;break;
    case 6:dx=2.38*Math.sin(t*.73);dz=1.6*Math.cos(t*1.46);break;
    case 7:dx=1.48*u;dz=2.1*Math.cos(t*.5);break;
    case 8:dx=3.79*Math.sin(t*1.31);break;
    case 9:dx=v*.87;dz=2.5*u;break;
    case 10:dx=1.97*Math.sin(t*.44);dz=.92*v;break;
    case 11:dx=2.2*u*v;dz=2.5*v;break;
    default:dx=1.9*u;dz=2.3*v;break;
  }
  return {x:h.x+dx,z:h.z+dz};
}

type Relay={fork:Fork;mine:Crossing;theirs:Crossing;echoProgress:number;returning:number;caught?:number};

export class Trail implements Activity {
  readonly leg:Leg;
  readonly guide:Instructions;
  readonly map:TrailMap;
  readonly found=new Set<number>();
  readonly leaves=new Set<number>();
  readonly sounds:Sound[]=[];
  ticks=0;slot=0;status:Finish='playing';
  x=0;z=0;yaw=0;row=0;steps=0;
  jump=0;skim=false;moving=false;scan=0;touch=0;stumble=0;errors=0;
  private replay:Pose[]=[];
  private write=0;
  hold?:Pose;
  imprint?:Pose;
  relay?:Relay;
  firstHand?:Hand;
  get handover():Leg['favor']{return this.firstHand===0?'soup':this.firstHand===1?'hand':undefined;}
  private greeting?:Pose;
  private lens=-1;
  get rider(){return this.leg.party[this.slot].id;}
  get fork(){return this.map.forks.find(f=>f.print.row===this.row);}
  get hand():Hand|undefined{
    const p=this.fork?.print;
    if(p&&this.imprint)return this.imprint.x<=p.x?0:1;
  }
  get delivery(){return this.relay?.caught===undefined?this.relay?.mine:undefined;}
  get knowsSign(){return this.rider==='mouse'||this.lens===this.row;}
  get reading(){return this.target().action==='r'&&!this.scan&&!this.knowsSign;}
  get letter(){
    if(this.rider!=='shiori'||this.delivery||this.row===0||dist(this,this.target())<=8)return;
    let nearest:Site|undefined,d=36;
    for(const [i,p] of this.map.leaves.entries())if(!this.leaves.has(i)&&dist(p,this)<d){
      nearest=p;d=dist(p,this);
    }
    if(!nearest)return;
    // Don't point through a cottage. When the note isn't in a straight
    // line, use the nearer clear entrance to its existing flower path.
    const clear=(p:Site)=>{
      const length=dist(this,p);
      for(let i=.25;i<length;i+=.32){
        if(!this.map.clear(this.x+(p.x-this.x)*i/length,this.z+(p.z-this.z)*i/length))return false;
      }
      return true;
    };
    if(clear(nearest))return {goal:nearest,via:nearest};
    const via=this.map.roads.filter(r=>r.stroll&&(r.from===nearest||r.to===nearest))
      .map(r=>r.from===nearest?r.to:r.from).filter(clear).sort((a,b)=>dist(this,a)-dist(this,b))[0];
    if(via)return {goal:nearest,via};
  }
  // The first print determines the deputy's post, independently of the
  // active rider and the later story choice of where to put the chair.
  post?:'shore'|'water';
  get guardedSeat(){
    return this.post?this.map.rows[6][this.post==='shore'?0:1]:undefined;
  }
  private danger=-1;
  private message='';private until=0;
  private signMiss=0;
  private gliding=0;
  private approach=0;
  private tally=0;
  constructor(leg:Leg){
    this.leg=leg;this.map=makeMap(leg);
    this.guide={
      name:'寻迹',act:'跳起',skill:'唤影',dash:'滑步',
      intro:leg.station===1?'用方向键或摇杆沿汤珠找到蓝碗。踩左边金印接汤，踩右边蓝印牵手，点唤影（E）让影子去另一边。':
        leg.station===24?'走进任一蓝圈点唤影。先守近岸，就滑步去深水抬椅。先托椅背，就回岸接人。成排的红爪印是小满守的路。':
        leg.chapter===6?leg.clue+'。走进蓝圈，在副官的爪印上点唤影。高处跳起，低处按住滑步。':
        this.map.forks.length&&this.map.finale?leg.clue+'。双蓝印先在一端唤影，再去对面。遇双色印，选边唤影，金路跳起，蓝路滑步。':
        this.map.forks.length?leg.clue+'。双色手印任选一边唤影（E），金路跳起，蓝路滑步，另一边交给影子。':
        leg.clue+'。蓝手印用唤影，高处跳起，低处按住滑步。'+(this.map.finale?'在双印的任一端唤影，再去另一端。':'岔路上认准路牌的图案。'),
      goal:'找齐岔路旁的三枚粉色花笺可得三星。'
    };
    this.approach=dist(this,this.target());
  }
  private tell(msg:string,time=114){this.message=msg;this.until=this.ticks+time;}
  open():Pin[]{
    const job=this.delivery;
    return job?[job]:(this.map.rows[this.row]??[]).filter(p=>!this.found.has(p.id));
  }
  target(){
    const list=this.open();
    return (list.length===2&&dist(this,list[1])<dist(this,list[0])?list[1]:list[0])??this.map.marks.at(-1)!;
  }
  get air(){return 1.64*(1-((this.jump-25)/25)**2);}
  get wading(){return Math.abs(this.x-this.map.bank(this.z))<2.7||
    this.map.forks.some(f=>dist(this,f.lanes[1])<reach);}
  wantsEcho(p:Pin){return p.action==='e'||p.action==='b'&&this.map.finale&&this.open().length===2;}
  pose():Pose{
    const {x,z,slot,yaw}=this,ground=this.map.floor(x,z);
    const slide=this.gliding>0&&this.gliding<25;
    const clip=this.jump?'Jump':slide?'Evade':this.touch?'Offer':this.moving?'Run':'Idle';
    const age=this.jump?(50-this.jump)/60:slide?this.gliding/60:this.touch?(27-this.touch)/60:undefined;
    return {x,y:ground+this.air,z,slot,yaw,ground,clip,age};
  }
  echo():Pose|undefined{
    if(this.greeting)return this.greeting;
    if(this.hold&&this.relay){
      const {theirs:q,echoProgress:t,returning:u,fork}=this.relay;
      if(u>0){
        const dx=fork.exit.x+(q.side?1.62:-1.62)-q.x,dz=fork.exit.z-.28-q.z;
        const x=q.x+dx*u,z=q.z+dz*u,ground=this.map.floor(x,z);
        return {x,z,y:ground,ground,slot:this.hold.slot,
          yaw:u===1?Math.atan2(fork.exit.x-x,.28):Math.atan2(dx,dz),
          clip:u===1?'Offer':this.moving?'Run':'Idle',age:u===1 ? .47 : undefined};
      }
      const {x:a,z:b,slot}=this.hold;
      const x=a+(q.x-a)*t,z=b+(q.z-b)*t,ground=this.map.floor(x,z);
      const lift=q.action==='j'&&t>.76?Math.sin((t-.76)/.24*Math.PI)*1.36:0;
      const yaw=t===1?Math.atan2(this.x-x,this.z-z):Math.atan2(q.x-a,q.z-b);
      const clip=t===1?'Offer':t===0?'Idle':!this.moving?'Idle':t<.76?'Run':q.action==='j'?'Jump':'Evade';
      return {x,z,ground,y:ground+lift,slot,yaw,clip,age:t===1 ? .47 : undefined};
    }
    if(this.hold)return this.hold;
    if(this.found.size===0&&!this.scan)return;
    if(this.replay.length<33)return;
    const v=this.replay[this.write];
    if(!v||dist(this,v)<1.18)return;
    return {...v,clip:this.moving?v.clip:'Idle'};
  }
  private stumbleOnce(){
    const rider=this.leg.party[this.slot];
    this.stumble=52-(rider.style==='haven'?rider.rank:0);
    this.errors++;this.sounds.push('miss');
  }
  private countPassengers(p:Pin,hold:boolean){
    if(p.row===0&&hold){
      this.post=p===this.map.rows[0][0]?'shore':'water';
      // Only the unguarded approach gets the moving star. Leave both
      // seats and their crossing intact, including the reverse visit.
      const from=this.map.rows[5][0],to=this.map.rows[6][this.post==='shore'?1:0];
      this.map.hazards[this.map.seatHazard]={x:(from.x+to.x)/2,z:(from.z+to.z)/2};
      this.tell(this.post==='shore'?'副官守岸。滑步进深水，抬稳椅子。':'倒影已托住椅背。回近岸接小晚。');
    }else if(p.row===0){
      if(this.post==='shore'&&!this.skim){
        this.stumbleOnce();
        this.tell('椅脚打滑，小满已接稳。下次滑步入圈。');
      }else this.tell(this.post==='shore'?'座椅已抬稳。跳起扶住椅背。':'小晚已归队。跳起扶住椅背。');
    }else if(p.row===4)this.tell('星柚修订座号 · 推车人，小晚。',162);
    else if(p.row===5)this.tell('副官已清空'+this.guardedSeat!.name+'。循红爪印走。',165);
    else if(p.row===6)this.tell(hold?'这一端已固定。走到对面扶稳另一端。':'座椅已固定。队尾还有一个名字。');
    else if(p.row===7)this.tell('全员到齐 · 小晚已入座。');
  }
  private assign(fork:Fork,foot:Pose){
    const side=foot.x<=fork.print.x?0:1;
    const mine=fork.lanes[side],theirs=fork.lanes[1-side];
    this.relay={fork,mine,theirs,echoProgress:0,returning:0};
    this.hold=foot;
    this.approach=dist(this,mine)+dist(mine,fork.exit);
    this.tell('你'+mine.name+'，影子去'+theirs.name+'。',152);
  }
  private pass(job:Crossing,d:number){
    const relay=this.relay!,foot=this.hold!;
    // Leave an actual footprint behind while the two roads separate.
    // The reflection follows the lead's progress, never elapsed time.
    const approach=dist(foot,job);
    // If the player follows their reflection by mistake, let it reach
    // its own circle in front of them instead of waiting at the print.
    const forward=(this.z-foot.z-9)/(job.z-foot.z-reach-9);
    relay.echoProgress=Math.max(relay.echoProgress,limit(forward),limit((approach-d-9)/(approach-reach-9)));
    if(d>reach)return;
    if(job.action==='j'?this.air<.65:!this.skim||!this.moving)return;
    relay.caught=this.ticks;relay.echoProgress=1;
    if(job.cargo==='soup'||job.cargo==='hand')this.firstHand=job.side;
    this.touch=27;this.sounds.push(job.side?'splash':'gate');
    // The first handoff coincides with the companions' spoken exchange.
    // Keep its reply by the new objective and the subtitle line free.
    if(this.leg.station!==1||this.row!==2)this.tell(job.answer,190);
  }
  private collect(p:Pin){
    const fork=this.fork;
    const hold=this.wantsEcho(p);
    if(this.leg.station===1&&p.row===7)this.greeting=this.echo();
    this.relay=undefined;
    this.found.add(p.id);
    if(hold){
      this.hold=this.imprint;
      this.imprint=undefined;
      this.touch=27;this.sounds.push('cast');
      this.tell('回声留在这头，去接另一端。');
    }else{
      this.sounds.push(this.hold?'gate':'pick');
      if(this.hold)this.tell('接上了，脚印又往前去了。',78);
      this.hold=undefined;
    }
    const {rank,style}=this.leg.party[this.slot];
    this.tally+=360+rank*(style==='ember'?6:3);
    this.signMiss=0;
    if(!this.open().length)this.row++;
    this.approach=dist(this,this.target());
    if(fork&&this.hold)this.assign(fork,this.hold);
    if(this.leg.station===1&&p.row===0)this.tell('一勺汤，一只手。你想接哪边？',174);
    if(this.leg.station===1&&p.row===5)this.tell(this.firstHand?'你牵过的手，正攥着井绳。':'你接住的汤，还在冒热气。',176);
    if(this.row===this.map.rows.length){
      this.status='clear';this.sounds.push('burst');this.touch=27;this.moving=false;
      this.tell(this.leg.station===1?'井沿上，一只小手接住了汤勺。':this.leg.token+'上的脚印完整了。');
    }
    if(this.leg.station===24)this.countPassengers(p,hold);
    else if(this.leg.station===21&&p.row===6)this.tell('副官红印已核对。禁令适用于星柚本人。');
    else if(this.leg.station===22&&p.row===2)this.tell('旧口令已撤销。副官可以松爪了。');
    else if(this.leg.station===23&&p.row===4&&this.row===5)this.tell('两条路，一个座号。漏记了推车的人。');
  }
  step(input:Orders){
    if(this.status!=='playing')return;
    this.ticks++;
    if(input.slot!==undefined&&Number.isInteger(input.slot)&&input.slot>=0&&input.slot<4&&this.slot!==input.slot){
      this.slot=input.slot;this.sounds.push('switch');
    }
    if(this.jump)this.jump--;if(this.touch)this.touch--;
    if(this.stumble)this.stumble--;if(this.scan)this.scan--;
    if(input.press&&!this.jump){this.jump=50;this.sounds.push('dodge');}
    this.skim=input.dash&&!this.jump;
    const length=Math.hypot(input.x,input.z);
    const speed=pace*(this.stumble?.59:1)*(this.wading&&!this.skim&&!this.jump?.67:1);
    const gain=speed/Math.max(1,length);
    const nx=limit(this.x+input.x*gain,this.map.lo,this.map.hi),nz=limit(this.z+input.z*gain,-6,this.map.end);
    const ox=this.x,oz=this.z;
    if(this.map.clear(nx,nz)){this.x=nx;this.z=nz;}
    else if(this.map.clear(nx,this.z))this.x=nx;
    else if(this.map.clear(this.x,nz))this.z=nz;
    this.moving=this.x!==ox||this.z!==oz;
    this.gliding=this.skim&&this.moving?this.gliding+1:0;
    if(this.moving){
      this.yaw=Math.atan2(this.x-ox,this.z-oz);this.steps+=Math.hypot(this.x-ox,this.z-oz);
      this.replay[this.write]=this.pose();this.write=(this.write+1)%33;
    }
    const p=this.target(),d=dist(p,this);
    // If the player has just overshot a print, cast can still bring back
    // the step actually made INSIDE it. Never create a distant footprint.
    if(this.wantsEcho(p)&&d<=reach&&this.air<.29){
      const ground=this.map.floor(this.x,this.z);
      this.imprint={...this.pose(),y:ground,ground,clip:'Idle',age:undefined};
    }else if(this.imprint&&(dist(this.imprint,this)>2.4||dist(this.imprint,p)>reach))this.imprint=undefined;
    // While the parcel is still out, both prints stay live. Recasting on
    // the other half changes jobs without another pin, score or time credit.
    if(input.cast&&this.delivery&&this.relay&&dist(this,this.relay.fork.print)<=reach&&this.air<.29){
      const ground=this.map.floor(this.x,this.z);
      this.assign(this.relay.fork,{...this.pose(),y:ground,ground,clip:'Idle',age:undefined});
      this.touch=27;this.sounds.push('cast');return;
    }
    if(input.cast&&!this.imprint){
      this.scan=225;this.sounds.push('reveal');
      if(p.action==='r'&&this.rider==='aban'){
        this.lens=this.row;this.tell('阿斑照出了真印，沿亮线走。');
      }else this.tell(p.action==='r'?'看清了，找'+seals[p.sigil]+'印。':this.fork&&this.leg.station===1?'跟着水光走，踩上手印再唤影。':'水光往'+p.name+'去了。',80);
    }
    if(this.danger>=0&&dist(this,this.map.hazards[this.danger])>5.5)this.danger=-1;
    if(!this.stumble){
      for(let i=0;i<this.map.hazards.length;i++){
        const h=this.map.hazards[i];
        if(this.danger===i||Math.abs(this.z-h.z)>4||dist(this,drift(h,i,this.ticks,this.leg.chapter))>1.46)continue;
        const {counter,name}=hazardAt(this.leg.chapter,i);
        if((counter!=='skim'&&this.air>=.67)||(counter!=='jump'&&this.skim))continue;
        this.stumbleOnce();this.danger=i;
        this.tell('碰到'+name+'了，下次'+(counter==='jump'?'跳起来':counter==='skim'?'从下方滑过':'跳起或滑步')+'。',98);break;
      }
    }
    for(let i=0;i<this.map.leaves.length;i++){
      if(!this.leaves.has(i)&&dist(this,this.map.leaves[i])<1.9){
        this.leaves.add(i);this.sounds.push('reveal');
        this.tell(this.leaves.size===1?this.map.book.discovery:'花笺  '+this.leaves.size+' / 3',166);
      }
    }
    if(p.action==='r'&&this.rider!=='mouse')for(const q of this.map.falseSigns){
      if(q.row===this.row&&this.signMiss!==q.id&&dist(this,q)<=reach){
        this.signMiss=q.id;this.errors++;this.scan=240;this.sounds.push('miss');
        this.tell('这里是'+seals[q.sigil]+'。去找'+seals[p.sigil]+'。');break;
      }
    }
    if(this.delivery){this.pass(this.delivery,d);return;}
    if(this.relay){
      const length=dist(this.relay.mine,p);
      this.relay.returning=Math.max(this.relay.returning,limit((length-d-3)/(length-6)));
    }
    if(this.wantsEcho(p)){
      if(input.cast&&this.imprint)this.collect(p);
      return;
    }
    if(d>reach||this.leg.station===1&&p.row===7&&d>.94)return;
    if(p.action==='j'&&this.air<.65)return;
    if(p.action==='k'&&(!this.skim||!this.moving))return;
    this.collect(p);
  }
  meter():Meter{
    const p=this.target(),d=dist(this,p),n=this.map.marks.length;
    const soon=d<=reach;
    const aim=p.name+'  '+this.found.size+'/'+n;
    let hint='沿金色脚印走近'+p.name;
    if(this.leg.station===1&&this.row===0)hint='向前走，沿汤珠靠近蓝碗';
    else if(this.fork){
      const [a,b]=this.fork.lanes,side=this.hand;
      hint=side===undefined&&this.leg.station===1&&d>8?'沿汤珠走到双色手印':
        side===undefined&&this.leg.station===1&&d>reach?'走进左边金印接汤，或右边蓝印牵手':
        side===undefined?'左金'+a.name+'，右蓝'+b.name+'。踩印唤影（E）':
        soon?'点唤影（E），你'+this.fork.lanes[side].name+'，影子'+this.fork.lanes[1-side].name:
          '点唤影（E），借刚才的'+(side?'蓝':'金')+'印去'+this.fork.lanes[side].name;
    }
    else if(this.delivery&&this.relay){
      const {mine,theirs,fork}=this.relay;
      hint=mine.side?(soon?'按住滑步（K）挪一步'+mine.name:'沿蓝路，按住滑步（K）'+mine.name):
        (soon?'现在跳起（J）'+mine.name:'沿金路，到圈里跳起（J）'+mine.name);
      if(dist(this,fork.print)<=reach&&(this.x<=fork.print.x?0:1)!==mine.side)
        hint='想换边？点唤影（E）改去'+theirs.name;
      else if(dist(this,theirs)<=reach+1)hint='这边有影子。去'+(mine.side?'蓝圈滑步':'金圈跳起')+mine.name;
    }
    else if(this.wantsEcho(p)){
      const print=this.leg.chapter===6?'爪印':'手印';
      hint=this.imprint?(soon?'就在这里，点唤影（E）':'点唤影（E），回到刚踩过的'+print):
        this.leg.chapter===6?'走进爪印蓝圈，点唤影（E）':'走进蓝手印，再点唤影（E）';
    }
    else if(p.action==='j')hint=soon?'现在跳起，够到上方的光':'靠近金圈，再跳起（J）';
    else if(p.action==='k')hint='按住滑步（K）穿过低处的光';
    else if(p.action==='r')hint=this.rider==='mouse'?'阿鼠认得路，跟着'+seals[p.sigil]+'印走':
      this.knowsSign?'阿斑照亮了'+seals[p.sigil]+'印，沿亮线走':
      this.rider==='aban'?'点唤影（E），阿斑能照亮真印':'认准'+seals[p.sigil]+'印，找不到就点唤影';
    else if(p.action==='b')hint=this.open().length===2?'两处脚印，先走哪边都行':'另一头的脚印还在发亮';
    else if(this.relay){
      if(this.leg.station===1&&this.row===2&&this.relay.caught&&this.ticks-this.relay.caught<190)hint=this.relay.mine.answer;
      else hint=this.leg.station===1&&this.row===7?'走近井沿，把两道碗印合起来':'两边都接到了，去'+p.name;
    }
    else if(this.wading)hint='按住滑步（K），踩着水面走';
    else if(this.hold)hint='回声守住了那头，去'+p.name;
    if(this.leg.station===24){
      if(this.row===0){
        if(this.post)hint=this.post==='shore'?'按住滑步（K）进深水，稳住椅子':'椅背已托住，回近岸接小晚';
        else hint=this.imprint?'点唤影（E）'+(p===this.map.rows[0][0]?'守岸，再去抬椅':'托椅，再去接人'):'任选蓝圈点唤影（E）守岸或托椅';
      }else if(this.row===6){
        if(!this.wantsEcho(p))hint='走到'+p.name+'，固定座椅另一端';
        else if(!this.imprint)hint='小满守'+this.guardedSeat!.name+'，任选一侧唤影（E）';
      }else if(this.row===7&&!this.imprint)hint='到队尾点唤影（E），给小晚点名';
    }
    if(d>8){
      const i=this.map.hazards.findIndex((h,i)=>dist(h,this)<10&&dist(this,drift(h,i,this.ticks,this.leg.chapter))<7.6);
      if(i!==-1){
        const {counter,name}=hazardAt(this.leg.chapter,i);
        hint=name+'靠近了，'+(counter==='jump'?'跳起越过红圈':counter==='skim'?'按住滑步穿过':'绕开或跳起');
      }else if(this.letter)hint='栞发现了花笺，跟着粉光走';
      else if(this.map.leaves.some((q,j)=>!this.leaves.has(j)&&dist(this,q)<10))hint='附近有粉色花笺，靠近就能拾取';
    }
    const clear=this.status==='clear';
    if(clear&&this.greeting)hint='井边的两只碗叠在一起了';
    const remaining=d+(this.delivery&&this.relay?dist(this.delivery,this.relay.fork.exit):0);
    return {
      aim,hint,progress:clear?1:(this.found.size+limit(1-remaining/Math.max(.01,this.approach),0,.99))/n,
      score:Math.max(0,this.tally+this.leaves.size*480-this.errors*45),
      stars:!clear?0:this.leaves.size===3?3:this.leaves.size>=1||!this.errors?2:1,
      flash:this.ticks<this.until?this.message:undefined
    };
  }
  probe(){
    const p=this.target();
    return {x:this.x,z:this.z,air:this.air,mark:p.name,action:p.action,xGoal:p.x,zGoal:p.z,echo:!!this.hold,
      post:this.post,guardedSeat:this.guardedSeat?.name,
      hand:this.hand,firstHand:this.firstHand,job:this.relay?.mine.name,otherJob:this.relay?.theirs.name,
      handedOver:this.relay?.caught,sign:p.action==='r'&&this.knowsSign,
      touched:this.found.size,leaves:this.leaves.size,steps:this.steps,errors:this.errors};
  }
}
export function create(leg:Leg){return new Trail(leg);}

