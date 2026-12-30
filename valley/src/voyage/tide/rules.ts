import {limit,type Finish,type Instructions,type Leg,type Orders,type Pose,type Sound} from '../base.ts';
import {anchors,bank,buildChart,center,current,maxStep,shoalRadius,type Mark} from './course.ts';

export const backStroke=12,sunStroke=24,sunWidth=2.4,sunAhead=16,sunBehind=9;
const pearlRadius=1.95,eddyRadius=1.98;
type Catch=Mark&{item:'pearl'|'lamp'};

export class Ferry{
  readonly leg:Leg;
  readonly chart:ReturnType<typeof buildChart>;
  readonly guide:Instructions;
  sounds:Sound[]=[];
  status:Finish='playing';
  slot=0;ticks=0;
  index=0;x:number;z=0;vx=0;vz=0;heading=0;
  deck=0;rescued=0;pearls=0;bumps=0;bonus=0;
  gust=0;slow=0;immune=0;shield=0;cool=0;dash=0;rest=0;
  snag=false;fetched=false;
  flash='';fade=0;
  pickup?:Mark&{at:number;passenger:boolean};
  pulling=0;warming=0;
  tow?:Catch&{at:number};
  sunrise?:number;
  constructor(leg:Leg){
    this.leg=leg;
    this.chart=buildChart(leg);
    this.x=center(0,this.chart.phase);
    this.guide={
      name:'渡灯',act:'划接',skill:'定风',dash:'冲浪',
      intro:'按住划接前行，左右转舵，贴近金圈接灯救人。'+(this.favor?this.favor==='hand'?
        '你牵过的那只手在右边招呼。穿蓝手印，护航和蓝珠一起拿。':
        '你端来的汤还热着。跟左边的金色热气走，护航和蓝珠一起拿。':
        '遇到双圈任选其一。定风能抗涡并拉远接应距离。'),
      goal:'捞到半数蓝珠，避开暗礁与红涡，平安抵岸。'
    };
  }
  get reach(){return this.chart.reaches[this.index];}
  get favor(){return this.leg.station===1?this.leg.favor:undefined;}
  favored(x:number){
    const r=this.reach;
    return r.kind==='fork'&&!!this.favor&&(x<r.x)===(this.favor==='soup');
  }
  get captain(){return this.leg.party[this.slot].id;}
  get missed():Catch|undefined{
    if(this.captain!=='brook')return;
    const r=this.reach,p=r.pearl;
    if(p&&!this.fetched&&this.z>=p.z){
      const d=Math.hypot(this.x-p.x,this.z-p.z);
      if(d>pearlRadius&&d<=8)return {...p,item:'pearl'};
    }
    // The bow stops level with a missed lantern. Forks, guests and the
    // landing still require the ordinary hand-off in their own gold ring.
    if(r.kind==='lamp'&&this.snag){
      const d=Math.abs(r.x-this.x);
      if(d>this.range&&d<=7)return {x:r.x,z:r.z,item:'lamp'};
    }
  }
  get facingEddy(){
    const e=this.reach.eddy;
    return !!e&&this.captain==='sunny'&&this.sunrise===undefined&&e.z>=this.z&&
      e.z-this.z<=sunAhead&&Math.abs(e.x-this.x)<=sunWidth;
  }
  get onSunpath(){
    const e=this.reach.eddy;
    return !!e&&this.sunrise!==undefined&&this.z>=e.z-sunAhead&&this.z<=e.z+sunBehind&&Math.abs(e.x-this.x)<=sunWidth;
  }
  get range(){return (this.shield?4.2:2.55)+(this.leg.party[this.slot].style==='haven'?this.leg.party[this.slot].rank*.035:0);}
  get targets(){return anchors(this.reach,this.ticks);}
  get nearest(){return this.targets.reduce((a,b)=>Math.abs(this.x-a)<=Math.abs(this.x-b)?a:b);}
  get pearlGoal(){return Math.ceil(this.chart.reaches.filter(r=>r.pearl).length/2);}
  get distance(){return Math.hypot(this.x-this.nearest,this.reach.z-this.z);}
  get flow(){return current(this.reach,this.z);}
  get heave(){return .08+.043*Math.sin(.084*this.ticks)+.018*Math.sin(this.ticks*.145);}
  announce(text:string,sound:Sound){
    this.sounds.push(sound);this.flash=text;this.fade=65;
  }
  impact(side:number,reef:boolean){
    if(this.immune||this.shield)return;
    this.immune=90;this.slow=40;this.bumps++;this.vx=side*.105;
    this.announce(reef?'碰礁了，沿岛侧划过去':'卷进涡心，冲浪脱身','splash');
  }
  step(input:Orders){
    if(this.status!=='playing')return;
    this.ticks++;
    if(this.fade>0)this.fade--;
    if(this.dash>0)this.dash--;
    if(this.rest>0)this.rest--;
    if(this.shield>0)this.shield--;
    if(this.cool>0)this.cool--;
    if(this.immune>0)this.immune--;
    if(this.slow>0)this.slow--;
    const s=input.slot;
    if(s!=null&&Number.isInteger(s)&&s>=0&&s<4&&s!==this.slot){
      this.slot=s;this.pulling=this.warming=0;this.sounds.push('switch');
    }
    const rider=this.leg.party[this.slot];
    if(input.cast&&!this.cool){
      this.shield=155+(rider.style==='haven'?2*rider.rank:0);
      this.cool=405;this.slow=0;this.announce('风平了，可以隔水接应','cast');
    }
    if(input.evade&&!this.rest){
      this.dash=50;this.rest=151;this.slow=0;this.immune=Math.max(this.immune,50);
      this.sounds.push('dodge');
    }
    const r=this.reach;
    const lateral=limit(input.x,-1,1);
    this.warming=this.facingEddy&&input.act&&input.z>=-.28&&Math.abs(lateral)<.18?this.warming+1:0;
    if(this.warming===sunStroke){
      this.sunrise=this.ticks;this.warming=0;
      this.announce('晴铃晒平了红涡，换人也能走晴路','reveal');
    }
    const flow=this.shield||this.dash||this.onSunpath?0:this.flow;
    const offset=this.x-center(this.z,this.chart.phase);
    const eddy=r.eddy;
    this.gust=r.wind*flow;
    if(eddy&&flow&&this.sunrise===undefined){
      const dx=this.x-eddy.x,dz=this.z-eddy.z,d=Math.hypot(dx,dz);
      this.gust+=limit(1-d/5.5)*(-dx+dz)*1.45;
      if(d<eddyRadius)this.impact(dx<0?-1:1,false);
    }
    const throttle=input.z<-.28?0:input.act||this.dash?1:limit(input.z);
    const against=r.backwash?flow*limit((offset*r.backwash+1)*.45):0;
    const speed=maxStep*throttle*(1-against*.36)*(this.slow?.37:1);
    // Velocities in metres per tick. A full load increases inertia. There is
    // no elapsed-time gate: the only source of northing is this capped step.
    this.vz=limit(this.vz+(speed-this.vz)*(this.dash?.35:throttle?.085:.14),0,maxStep);
    this.vx+=(lateral*(this.dash?.215:.149)+this.gust/60-this.vx)*(this.dash?.23:.126-this.deck*.008);
    const z=Math.min(r.z,this.z+this.vz);
    let x=this.x+this.vx;
    const mid=center(z,this.chart.phase);
    if(Math.abs(x-mid)>bank){
      x=mid+Math.sign(x-mid)*bank;this.vx*=.33;
    }
    // A fork remains solid behind the pickup until the stern is clear.
    // Resolve along the approach side, even if a dash enters on the tip.
    for(const island of [this.chart.reaches[this.index-1]?.shoal,r.shoal]){
      if(!island)continue;
      const width=shoalRadius(z-island.z);
      if(Math.abs(x-island.x)>=width)continue;
      const side=Math.sign(this.x-island.x)||Math.sign(lateral)||1;
      x=island.x+width*side;
      this.vx=side*.04;this.impact(side,true);
    }
    this.x=x;this.z=z;
    this.heading+=(Math.atan2(this.vx,Math.max(.09,this.vz))-this.heading)*.17;
    if(z===r.z)this.vz=0;
    this.snag=z===r.z;
    const missed=this.missed;
    this.pulling=missed&&input.act&&input.z<-.28?this.pulling+1:0;
    const haul=this.pulling===backStroke?missed:undefined;
    if(haul){
      this.pulling=0;this.tow={...haul,at:this.ticks};
    }
    if(!this.fetched&&r.pearl&&(haul?.item==='pearl'||Math.hypot(x-r.pearl.x,z-r.pearl.z)<=pearlRadius)){
      this.pearls++;this.fetched=true;this.cool=Math.max(0,this.cool-115);
      this.pulling=0;
      this.announce(haul?'泠汐从船尾捞回了蓝珠':'蓝珠 · 定风更快恢复','pick');
    }
    if(!input.act&&!input.press)return;
    const target=this.nearest;
    if(r.kind==='home'){
      if(z<r.z||Math.abs(target-x)>this.range)return;
    }else if(this.distance>this.range&&haul?.item!=='lamp')return;
    this.bonus+=rider.style==='ember'?rider.rank*3:0;
    this.pickup={x:target,z:r.z,at:this.ticks,passenger:r.kind==='passenger'};
    if(r.kind==='home'){
      this.status='clear';
      this.announce('到岸了，大家都在','burst');
      return;
    }
    if(r.kind==='passenger'){
      this.deck++;this.rescued++;
      this.announce('拉上船了！','gate');
    }else if(r.kind==='fork'){
      const safe=target<r.x;
      const extra=this.favored(target);
      if(safe||extra)this.shield=Math.max(this.shield,180);
      if(!safe||extra)this.pearls++;
      const delivered=this.deck?'送达 '+this.deck+' 位 · ':'';
      this.announce(extra?(safe?'汤还热着 · 护航和蓝珠':'小手拉稳了 · 护航和蓝珠'):
        delivered+(safe?'借风护航':'蓝珠入袋'),'reveal');this.deck=0;
    }else this.announce((haul?'泠汐从船尾捞回了':'接到')+this.chart.cargo,'pick');
    this.index++;this.snag=false;this.fetched=false;
    this.sunrise=undefined;this.pulling=this.warming=0;
  }
  pose():Pose{
    const y=this.heave+.44;
    const look=this.tow&&this.captain==='brook'?limit(1-(this.ticks-this.tow.at-22)/14):0;
    return {x:this.x,y,z:this.z,ground:y,slot:this.slot,yaw:this.heading+Math.PI*Math.max(look,this.pulling/backStroke),clip:'Drive'};
  }
  meter(){
    const r=this.reach,clear=this.status==='clear';
    const n=this.chart.reaches.length;
    const side=this.nearest>this.x?'向右':'向左';
    const todo=r.kind==='home'?'靠岸':r.kind==='passenger'?'救人':r.kind==='fork'?'二选一':'接灯';
    const aim=todo+' '+Math.min(n,this.index+1)+'/'+n+' 珠'+this.pearls+'/'+this.pearlGoal;
    const missed=this.missed;
    let hint=this.ticks<200?'按住划接前行，左右转舵进金圈':'蓝珠加快定风，红涡会把船卷偏';
    if(clear)hint='灯火与乘客都已到岸';
    else if(missed)hint='按住↓和划接，船尾回捞'+(missed.item==='lamp'?'单灯':'蓝珠');
    else if(this.snag)hint=Math.abs(this.nearest-this.x)<=this.range?'按划接，'+todo:side+'划，靠近金圈按划接';
    else if(this.facingEddy&&r.eddy){
      const late=r.eddy.z-this.z<eddyRadius+(sunStroke-this.warming-1)*maxStep;
      hint=late&&!this.shield&&!this.dash?'离涡太近，用定风或冲浪避开':'松开左右，按住划接直行，晒平红涡';
    }
    else if(this.onSunpath)hint='沿金光划，晴路上没有风和逆流';
    else if(this.captain==='sunny'&&r.eddy&&this.sunrise===undefined&&r.eddy.z-this.z>6&&r.eddy.z-this.z<23)
      hint='对准红涡，按住划接直行能开晴路';
    else if(this.captain==='brook'&&r.pearl&&!this.fetched&&r.pearl.z>this.z&&r.pearl.z-this.z<14)
      hint='错过蓝珠？刚划过时按住↓和划接';
    else if(r.kind==='fork'&&this.favor)hint=this.favor==='soup'?'往左跟热气，护航和蓝珠都能拿':'往右跟手印，护航和蓝珠都能拿';
    else if(r.z-this.z<16)hint=(Math.abs(this.x-this.nearest)>this.range?side+'转舵，':'')+'按住划接'+(r.kind==='fork'?'进任一金圈':todo);
    else if(this.slow)hint='按冲浪脱身，再往金圈划';
    else if(this.shield)hint='定风中，接应范围扩大';
    else if(r.kind==='fork')hint='左边护航，右边送蓝珠，任选一路';
    else if(r.backwash&&this.flow>.4)hint=(r.backwash>0?'右':'左')+'侧逆流，换边或冲浪';
    else if(Math.abs(this.gust)>1)hint='风往'+(this.gust>0?'右':'左')+'吹，反向扶舵或按定风';
    const stars:0|1|2|3=!clear?0:this.bumps===0&&this.pearls>=this.pearlGoal?3:this.bumps<=2||this.pearls>=this.pearlGoal?2:1;
    return {aim,hint,progress:clear?1:Math.min(.999,this.z/this.chart.finish),stars,
      score:Math.max(0,(this.index+Number(clear))*210+this.rescued*190+this.pearls*170+this.bonus-this.bumps*95),
      power:1-this.cool/405,flash:this.fade?this.flash:undefined};
  }
  probe(){
    return {x:this.x,z:this.z,kind:this.reach.kind,targets:this.targets,goalZ:this.reach.z,range:this.range,
      favor:this.favor,rescue:this.rescued,aboard:this.deck,pearls:this.pearls,bumps:this.bumps,remaining:this.chart.finish-this.z,
      missed:this.missed?.item,pulling:this.pulling,warming:this.warming,sunlit:this.sunrise!==undefined,onSunpath:this.onSunpath};
  }
}
export const create=(leg:Leg)=>new Ferry(leg);
