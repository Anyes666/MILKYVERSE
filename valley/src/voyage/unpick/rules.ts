import {limit,type Activity,type Finish,type Instructions,type Leg,type Meter,type Orders,type Point,type Pose,type Sound} from '../base.ts';
import {locate,pace,patterns,rise,skein,tangent,type Eye,type Line,type Strip} from './skein.ts';

// s never changes on a release, a switch or a layer change. On a travel
// step it advances by at most pace on exactly one line. A junction consumes
// the remainder of the step, even if the next line has already been read.
// Since each pair of strands rejoins at the same eye, minima are additive.
export function lowerBound(leg:Leg):number{
  return skein(leg).reduce((sum,r)=>sum+Math.ceil(Math.min(...r.lines.map(l=>l.length))/pace-1e-8),0);
}

const sideName=(side:number)=>side>0?'右':'左';
const layer=(e:Eye)=>e.high?'上':'下';
const arrow=['↑','↗','→','↘','↓','↙','←','↖'];
export const bearing=(p:{x:number;z:number})=>arrow[(Math.round(Math.atan2(p.x,p.z)*4/Math.PI)+8)%8];
type Rescue={slot:number;at:number;index:number;spot:Point};
type Return={at:number;point:Point;index:number};
export const clearance=1.52;
const promptRange=11;

export class Unpick implements Activity{
  readonly leg:Leg;
  readonly guide:Instructions;
  readonly strips:Strip[];
  readonly pattern;
  readonly count:number;
  readonly pearls:number;
  readonly total:number;
  readonly released:Return[]=[];
  readonly taken:Line[]=[];
  status:Finish='playing';
  sounds:Sound[]=[];
  ticks=0;
  slot=0;
  index=0;
  s=0;
  travelled=0;
  // A missing strand is a real choice at the fork, not an automatic turn.
  strand?:Line;
  lift=0;
  high=false;
  moving=false;
  pulling=false;
  offCourse=false;
  blocked=false;
  private jammed=false;
  strikes=0;
  tangles=0;
  caught=0;
  rescued=0;
  spare=true;
  helper?:Rescue;
  undid=-1;
  opened=-1000;
  pluck=-1000;
  response=-1;
  spark=-1000;
  lastPearl?:Point;
  private message='';
  private until=0;
  private points=0;
  private streak=0;
  private yaw=0;

  constructor(leg:Leg){
    this.leg=leg;
    this.strips=skein(leg);
    this.pattern=patterns[leg.station];
    this.total=this.strips.reduce((n,r)=>n+r.short.length,0);
    this.count=this.strips.filter(s=>s.release).length;
    this.pearls=this.strips.filter(s=>s.short.eye?.loose).length;
    this.strand=this.strips[0].short;
    const first=leg.station===2;
    this.guide={
      name:'松线',act:'拉线',skill:'试绳',dash:first?'':'翻层',
      intro:'按住拉线（J），方向键跟着箭头转。'+
        (first?'岔口点试绳（E），看哪一根跟着抖。':'试绳（E）辨岔口，翻层（K）穿空眼。')+this.pattern.lesson+'。',
      goal:first?'走会抖的近路拿三星。走错也能顺着长线回来。':
        '绕错和碰扣合计至多两次得二星。三星至多一次，再接一颗星珠。双线可走长路接珠，换人能帮忙撑开一只扣眼。'
    };
  }

  get strip(){return this.strips[this.index];}
  get remaining(){return this.strand?this.strand.length-this.s:0;}
  get joint(){
    if(!this.strand)return this.strip;
    const next=this.strips[this.index+1];
    return next?.lines.length===2&&this.remaining<17?next:undefined;
  }
  get eye(){
    const eye=this.strand?.eye;
    return eye&&this.s<=eye.at&&this.index!==this.undid?eye:undefined;
  }
  get direction(){return this.strand?tangent(this.strand,this.s):undefined;}
  get point(){
    const p=this.strand?locate(this.strand,this.s):{...this.strip.start};
    p.y+=rise*this.lift;
    return p;
  }
  get hasSignal(){return !!this.joint&&this.response===this.joint.index;}
  get echoPair(){return this.leg.station===22||this.leg.station===30;}
  // The outside seal, the back of a letter and the two wrist cords
  // answer different levels. Looking through the wrong eye never commits
  // the choice. A player who remembers the route can take it directly.
  get seam():{high:boolean;name:string}|undefined{
    const r=this.joint;
    if(r?.shape!=='岔')return;
    switch(this.leg.station){
      case 14:return {high:true,name:'外圈纸绳'};
      case 18:return {high:false,name:'扣眼背面'};
      case 26:return {high:false,name:'第二行'};
      case 42:return {high:this.released.length%2===0,name:'另一只手'};
      case 46:{
        const n=this.strips.slice(0,r.index).filter(x=>x.shape==='岔').length;
        return {high:n===1,name:['歪砖','矮墙','碗沿'][n]};
      }
    }
  }
  get hidden(){
    const seam=this.seam;
    return !!seam&&this.hasSignal&&Math.abs(this.lift-Number(seam.high))>.17;
  }
  get answered(){return this.hasSignal&&!this.hidden&&this.ticks-this.pluck>=(this.echoPair?19:5);}
  get gentle(){
    return !this.joint&&this.near&&!this.near.loose&&[10,34].includes(this.leg.station);
  }
  get quiet(){return this.leg.station===10?'托起分针':'收住绒毛';}
  get lifting(){return this.lift!==Number(this.high);}
  get score(){return Math.min(99999,this.points);}
  get errors(){return this.strikes+this.tangles;}
  get last(){return this.released.at(-1);}
  get unlocked(){return this.undid===this.index;}
  get near(){
    const e=this.eye;
    return e&&e.at-this.s<=promptRange?e:undefined;
  }
  // The whole shuttle must clear the red bar. A small haven bonus lets a
  // well trained rider turn a little later, never skip the eye or its arc.
  fits(e:Eye){
    const r=this.leg.party[this.slot];
    return Math.abs(Number(e.high)-this.lift)<=.13+(r.style==='haven'?limit(r.rank*.004,0,.07):0);
  }
  private flash(text:string,sound:Sound,steps=63){
    this.message=text;this.until=this.ticks+steps;
    this.sounds.push(sound);
  }
  private gain(amount:number){
    const p=this.leg.party[this.slot];
    this.points+=amount+(p.style==='ember'?p.rank*3:0);
  }
  private swap(slot:number){
    const e=this.near;
    if(this.spare&&e&&!e.loose&&!this.fits(e)){
      this.helper={slot:this.slot,at:this.ticks,index:this.index,spot:locate(this.strand!,e.at)};
      this.undid=this.index;this.opened=this.ticks;this.spare=false;this.rescued++;
      this.blocked=false;
      this.flash('接力撑开扣眼 · 可以直过','gate');
    }
    this.slot=slot;this.sounds.push('switch');
  }
  private probeLine(){
    const joint=this.joint;
    // A second tap replays the same wave. The response stays visible
    // until the choice is made, even while the player stops to look around.
    this.pluck=this.ticks;
    this.response=joint?.index??-1;
    this.sounds.push('cast');
    if(this.gentle&&!this.pulling){
      this.undid=this.index;this.opened=this.ticks;this.blocked=false;
      this.flash(this.quiet+' · 轻轻穿过','gate');
    }else if(!joint&&!this.near)this.flash('线没缠住 · 跟着箭头转','pick',42);
  }
  private choose(x:number){
    const r=this.strip,side=Math.sign(x);
    this.strand=r.lines.find(l=>l.side===side)!;
    if(this.strand!==r.short){
      if(r.shape==='双')this.flash('绕去外侧 · 路上有星珠','pick');
      else{
        this.tangles++;this.streak=0;
        this.flash('缠上了 · 顺这股线绕回去','miss');
      }
    }else{
      this.gain(260);this.flash(r.shape==='双'?'走内线 · 留意扣眼':'拉到真线 · '+this.pattern.object,'gate',44);
    }
  }

  private through(eye:Eye){
    if(this.fits(eye)){
      this.caught+=Number(eye.loose);
      this.gain(eye.loose?440:240);
      this.spark=this.ticks;this.lastPearl=this.point;
      if(eye.loose)this.flash('星珠入梭 · '+this.caught,'pick');
      else this.sounds.push('gate');
    }else if(eye.loose)this.flash('下次翻到星珠那一层','splash',45);
  }
  private arrive(){
    const r=this.strip;
    this.taken.push(this.strand!);
    if(r.release){
      this.spare=true;
      this.released.push({at:this.ticks,index:this.index,point:{...r.end}});
      this.gain(510+Math.min(++this.streak,9)*45);
      this.flash(this.pattern.object+'归位 · '+this.released.length+'/'+this.count,'reveal');
    }else this.gain(160);
    if(this.index===this.strips.length-1){
      this.status='clear';this.moving=false;this.gain(1000);
      return;
    }
    this.index++;this.s=0;
    this.strand=this.strip.lines.length===1?this.strip.short:undefined;
    this.jammed=false;
  }
  step(o:Orders){
    if(this.status!=='playing')return;
    this.ticks++;
    const t=this.ticks;
    if(o.slot!==undefined&&Number.isInteger(o.slot)&&o.slot>=0&&o.slot<4&&o.slot!==this.slot)this.swap(o.slot);
    this.pulling=!!o.act;
    if(o.cast)this.probeLine();
    if(t-this.pluck===19&&this.hasSignal&&this.echoPair)this.sounds.push('reveal');
    const gate=this.strand?.eye;
    const underBar=gate&&!gate.loose&&!this.unlocked&&this.s>gate.at-clearance&&this.s<gate.at+clearance;
    if(o.evade&&this.guide.dash){
      this.high=!this.high;
      this.sounds.push('dodge');
    }
    // Buffer a flip under the lintel. Changing height there would allow a
    // character to clip through the solid half of the gate after first contact.
    const above=underBar?gate.high:this.high;
    this.lift=limit(this.lift+(above?1:-1)/18);
    if(this.blocked&&(!this.eye||this.fits(this.eye)))this.blocked=false;
    this.moving=this.offCourse=false;
    const mag=Math.hypot(o.x,o.z);
    if(!this.pulling||!(mag>.11&&Number.isFinite(mag))){
      if(!this.strand&&this.pulling&&!this.hasSignal)this.probeLine();
      return;
    }
    const x=o.x/mag,z=o.z/mag;
    if(!this.strand){
      // Up at the split means inspect, never silently take a default side.
      if(Math.abs(x)<.76)return;
      this.choose(x);
    }
    const line=this.strand!,u=tangent(line,this.s);
    const dot=x*u.x+z*u.z;
    if(dot<.16){
      this.offCourse=true;
      return;
    }
    const paceNow=pace*limit((dot+.14)/.60)*limit(mag*1.46);
    let ds=Math.min(paceNow,line.length-this.s);
    const eye=this.eye;
    if(eye&&!eye.loose&&this.s+ds>=eye.at-clearance&&!this.fits(eye)){
      ds=limit(eye.at-clearance-this.s,0,ds);
      this.blocked=true;
      if(!this.jammed){
        this.jammed=true;this.strikes++;this.streak=0;
        this.flash('卡住了 · 翻到'+layer(eye)+'层','miss');
      }
    }
    this.moving=ds>0;this.yaw=u.yaw;
    const prior=this.s;
    this.s+=ds;this.travelled+=ds;
    if(eye&&prior<eye.at&&this.s>=eye.at)this.through(eye);
    if(this.s>=line.length)this.arrive();
  }

  pose():Pose{
    const p=this.point;
    return {...p,slot:this.slot,yaw:this.yaw,scale:.92,y:p.y+.14,
      clip:this.status==='clear'?'Greet':this.lifting?'Glide':this.pulling?'Drive':'Idle'};
  }
  echo():Pose|undefined{
    const h=this.helper;
    if(!h||this.ticks-h.at>125||h.index!==this.index)return;
    const {x,y,z}=h.spot;
    return {x:x+1.85,y:y+.5,z,slot:h.slot,clip:'Offer',yaw:-Math.PI/2,scale:.88};
  }
  private hint(){
    if(this.status==='clear')return this.leg.clue;
    const e=this.near;
    if(e){
      const aim=layer(e)+'层';
      if(!this.fits(e)&&this.gentle)return '翻到'+aim+'，或停下试绳'+this.quiet;
      if(this.blocked)return '翻层（K）到'+aim+(this.spare?'，或换人撑开':'');
      if(this.fits(e))return '保持'+aim+(e.loose?'接星珠':'穿空眼');
      return '翻层（K）到'+aim+(e.loose?'接星珠':this.spare?'，或换人撑开':'穿空眼');
    }
    const r=this.joint;
    if(r&&(!this.strand||this.remaining<9)){
      if(this.hidden)return '翻到'+(this.seam!.high?'上层':'下层')+'，看'+this.seam!.name+'的回应';
      if(this.answered){
        if(r.shape==='双')return sideName(r.hand)+'线近，另一边能接星珠';
        if(this.leg.station===30)return '避开广播，拉'+sideName(r.hand)+'边的猫爪线';
        if(this.leg.station===22)return sideName(r.hand)+'边响两声，拉那边';
        if(this.leg.station===25)return sideName(r.hand)+'边连着收件人';
        return sideName(r.hand)+'线跟着抖 · 左右选线';
      }
      if(this.hasSignal)return this.echoPair?'看第二声波纹':'看哪根线在抖';
      return r.shape==='双'?'试绳（E）找近路，外侧有星珠':'试绳（E）后向左或右拉线';
    }
    if(!this.travelled)return '按住拉线（J），沿 '+bearing(this.direction!)+' 推方向';
    if(this.offCourse)return '绳子转弯了 · 顺着 '+bearing(this.direction!)+' 拉线';
    if(!this.moving)return '按住拉线（J），方向跟着箭头转';
    if(this.strip.shape==='环'||this.strip.shape==='盘')return '跟着箭头绕回，别跳到另一股线';
    if(this.strand!==this.strip.short)return this.strip.shape==='双'?'外线 · 留意星珠所在的层':'绕过这一弯就能接回真线';
    return this.pattern.lesson;
  }
  meter():Meter{
    const done=this.status==='clear';
    const dist=this.strips.slice(0,this.index).reduce((n,r)=>n+r.short.length,0)+
      (this.strand?this.strip.short.length*this.s/this.strand.length:0);
    const gold=this.leg.station===2?!this.errors:this.errors<=1&&this.caught>0;
    return {aim:'松线 · '+this.pattern.object+'　结 '+this.released.length+'/'+this.count,
      hint:this.hint(),progress:done?1:limit(dist/this.total),score:this.score,
      flash:this.ticks<this.until?this.message:undefined,stars:!done?0:gold?3:this.errors<=2?2:1};
  }
  probe(){
    return {strip:this.index,shape:this.strip.shape,side:this.strand?.side,metres:+this.s.toFixed(2),
      pulled:+this.travelled.toFixed(2),heading:this.direction&&bearing(this.direction),
      layer:this.high?'上':'下',blocked:this.blocked,eye:this.near&&layer(this.near),
      response:this.answered?this.joint?.hand:undefined,errors:this.errors,pearls:this.caught,
      released:this.released.length,relays:this.rescued};
  }
}
export const create=(leg:Leg)=>new Unpick(leg);
