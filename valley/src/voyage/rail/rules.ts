import type {Activity,Finish,Instructions,Leg,Meter,Orders,Sound,Tap} from '../base.ts';
import {limit} from '../base.ts';
import {ferryX,flip,forkX,islandY,length,metre,platform,pointsX,slowKey,timetable,trackY} from './chart.ts';
import type {Bit,Run} from './chart.ts';

export type Train={
  side:Bit;speed:number;at:number;fork:number;pickup:number;points:number;
  lane:Bit;exit:Bit; // waiting passenger, and lane after the flyover
  first:Bit;second:Bit; // visible switch settings
  branch:Bit|null;spur:Bit|null; // latched at the crossings, unchanged until backing up
  aboard:boolean;docked:boolean;back:boolean;hold:boolean;
  switched:number;picked:number;arrived:number;
};
type Pair=[Train,Train];
export const inner=(car:Train)=>car.branch===car.lane&&(!car.back||car.aboard);
export const locked=(car:Train)=>car.docked||car.spur!==null&&!car.back;
export const target=(car:Train,run:Run)=>run.berth-car.exit as Bit;
export const aligned=(car:Train,run:Run)=>inner(car)?car.second===target(car,run):car.first===car.lane;
export const crossing=(car:Train)=>inner(car)?car.points:car.fork;
export const helpKey={u:1-slowKey.u,v:slowKey.v};
export function proximity(car:Train){
  return locked(car)?Infinity:Math.abs(crossing(car)-car.at)/car.speed;
}
function depart(run:Run,side:Bit,previous?:Train):Train{
  const express=run.express===side;
  const lane=side?run.east:run.west;
  const exit=run.bridge[side]?flip(lane):lane;
  return {
    side,at:0,speed:express?6:5,fork:(express?20:29)*metre,pickup:(express?35:43)*metre,
    points:(express?56:64)*metre,lane,exit,
    first:previous?.first??flip(lane),second:previous?.second??flip(run.berth-exit as Bit),
    aboard:false,docked:false,back:false,hold:false,
    branch:null,spur:null,switched:-500,picked:-500,arrived:-500,
  };
}
function pair(run:Run,previous?:Pair):Pair{
  return [depart(run,0,previous?.[0]),depart(run,1,previous?.[1])];
}
const handover='两车进站时可预扳下一班外岔。';
export const guide:Instructions={
  name:'水下调度',act:'',skill:'',dash:'',stick:false,
  intro:'点圆岔换轨，金车接人、蓝车拾忆，再驶向同一座亮灯站台。A、D 扳左右岔，J 扳最近的岔，E 缓行。'+handover,
  goal:'全程不折返拿三星。先接人和水滴，再沿亮轨看内岔通向哪座站台。',
};

export class Dispatch implements Activity {
  leg:Leg;
  guide:Instructions;
  ticks=0;slot=0;status:Finish='playing';sounds:Sound[]=[];
  runs:Run[];index=0;cars:Pair;
  next?:{run:Run;cars:Pair};
  misses=0;changes=0;merit=0;perfect=0;clean=true;
  assisted=false;
  slow=0;cool=0;notice='';until=0;started=0;
  private horizontal=0;private vertical=0;
  constructor(leg:Leg){
    this.leg=leg;
    this.runs=timetable(leg);
    this.cars=pair(this.run);
    const link=this.runs.some(r=>r.link);
    this.guide=leg.chapter===1?{...guide}:{...guide,
      intro:'点圆岔或用 A、D 扳左右岔，金车接人，蓝车拾忆，沿亮轨同站会合。'+
        (link?'链环两端一起转，E 缓行解联。':'E 缓行。')+'K 问路，J 扳最近的岔。'+handover,
      goal:'不折返、不问路拿三星。问路逐步报方向，最高二星。'+(link?'等快车过链环再改慢车。':'')};
    if(leg.party.some(r=>r.id==='mio'))this.guide.goal+='澪上场能预报内岔通往哪座站台。';
  }
  get run(){return this.runs[this.index]}
  get guided(){return this.leg.chapter===1||this.assisted}
  get overshot(){return this.cars.some(c=>c.spur!==null&&c.spur!==target(c,this.run))}
  get switches(){return this.next?.cars??this.cars}
  get prepared(){return !!this.next&&this.next.cars.every(car=>car.first===car.lane)}
  get expressReady(){
    const fast=this.next?.cars[this.next.run.express];
    return !!fast&&this.linked&&fast.first===fast.lane;
  }
  get link(){
    if(this.slow)return 0;
    if(this.next)return this.next.run.link===1?1:0;
    return this.cars.some(c=>locked(c)||this.run.link===1&&inner(c))?0:this.run.link;
  }
  get linked(){return !!this.link}
  get bonus(){return this.leg.party[this.slot]}
  get urgent(){return proximity(this.cars[0])<=proximity(this.cars[1])?this.cars[0]:this.cars[1]}
  get charge(){return 1-this.cool/390}
  pose(){return undefined}
  private say(message:string,duration=82){
    this.notice=message;
    this.until=this.ticks+duration;
  }
  private brake(){
    if(this.cool)return;
    const linked=this.linked;
    this.slow=150+(this.bonus.style==='haven'?this.bonus.rank*3:0)+(this.bonus.id==='mio'?36:0);
    this.cool=390;
    this.sounds.push('cast');
    this.say(linked?'已解联 · 分别扳岔':'缓行 · 看清灯再扳');
  }
  private ask(){
    if(this.guided)return;
    this.assisted=true;
    this.say('已问路 · 本段最高二星');
  }
  private turn(car:Train,second=inner(car)){
    if(locked(car)||(second?this.next:inner(car)))return;
    const key=second?'second':'first';
    car[key]=flip(car[key]);
    car.switched=this.ticks;
    this.changes++;
    if(this.link===(second?2:1)){
      const other=this.switches[flip(car.side)];
      other[key]=flip(other[key]);
      other.switched=this.ticks;
    }
    this.sounds.push('switch');
    if(this.prepared||this.expressReady)this.sounds.push('pick');
  }
  private tap({u,v}:Tap){
    if(Math.abs(u-slowKey.u)<.084&&Math.abs(v-slowKey.v)<.067){this.brake();return}
    if(Math.abs(u-helpKey.u)<.084&&Math.abs(v-helpKey.v)<.067){this.ask();return}
    const car=this.switches[u<.5?0:1];
    const x=ferryX(car.side,u);
    if(Math.abs(x-forkX)<.079&&Math.abs(v-islandY[1])<.105)this.turn(car,false);
    else if(Math.abs(x-pointsX)<.074&&Math.abs(v-trackY[car.exit])<.106)this.turn(car,true);
  }
  private orders(input:Orders){
    if(input.slot!=null&&this.leg.party[input.slot]&&this.slot!==input.slot){
      this.slot=input.slot;
      this.sounds.push('switch');
    }
    if(input.cast)this.brake();
    if(input.evade)this.ask();
    if(input.tap)this.tap(input.tap);
    const x=Math.abs(input.x)>.5?Math.sign(input.x):0;
    const z=Math.abs(input.z)>.5?Math.sign(input.z):0;
    if(x&&x!==this.horizontal)this.turn(this.switches[x<0?0:1]);
    else if(input.press||z&&z!==this.vertical){
      const car=this.next?this.next.cars[this.next.run.express]:this.urgent;
      if(input.press||(inner(car)?car.second:car.first)!==(z>0?0:1))this.turn(car);
    }
    this.horizontal=x;
    this.vertical=z;
  }
  private reverse(car:Train){
    car.back=true;
    this.misses++;
    this.clean=false;
    this.say((car.side?'右':'左')+'车折返 · 现在扳岔',95);
    this.sounds.push('miss');
  }
  private move(car:Train){
    if(car.docked)return;
    if(car.back){
      car.at=Math.max(car.at-car.speed,crossing(car));
      if(car.at===crossing(car)){
        if(car.aboard)car.spur=null;
        else car.branch=null;
        car.back=false;
        car.hold=true;
      }
      return;
    }
    if(car.hold){
      if(!aligned(car,this.run))return;
      car.hold=false;
    }
    car.at=Math.min(length,car.at+car.speed);
    if(car.branch===null&&car.at>=car.fork){
      // The instructor holds the first two cars at red for new dispatchers.
      if(this.index===0&&this.leg.chapter===1&&car.first!==car.lane){
        car.hold=true;car.at=car.fork;return;
      }
      car.branch=car.first;
    }
    if(!car.aboard&&car.at>=car.pickup){
      if(car.branch!==car.lane){this.reverse(car);return}
      car.aboard=true;car.picked=this.ticks;
      this.sounds.push('pick');
    }
    if(car.spur===null&&car.at>=car.points)car.spur=car.second;
    if(car.spur!==null&&car.at>=length-5*metre&&car.spur!==target(car,this.run)){
      this.reverse(car);return;
    }
    if(car.at===length){
      car.docked=true;car.arrived=this.ticks;
      this.sounds.push('gate');
    }
  }
  step(input:Orders){
    if(this.status!=='playing')return;
    this.ticks++;
    if(this.cool)this.cool--;
    if(this.slow)this.slow--;
    this.orders(input);
    if(this.slow&&this.ticks%2)return;
    this.move(this.cars[0]);
    this.move(this.cars[1]);
    // Only a correct, latched pair can release the outer points. Prepare the
    // actual following trains in the depot without touching the moving pair.
    const following=this.runs[this.index+1];
    if(!this.next&&following&&this.cars.every(locked)&&!this.overshot){
      this.next={run:following,cars:pair(following,this.cars)};
    }
    if(!this.cars.every(car=>car.docked))return;
    const rider=this.bonus;
    this.merit+=400+(this.clean?200:0)+(rider.style==='ember'?rider.rank*4:0);
    if(this.clean)this.perfect++;
    this.sounds.push('reveal');
    if(!this.next){
      this.status='clear';
      this.say('全员到站');
      return;
    }
    this.say(this.clean?'准点会合 · '+this.run.person+'到站':'接回来了 · '+this.run.person+'到站',55);
    this.index++;
    this.clean=true;
    this.started=this.ticks;
    this.cars=this.next.cars;
    this.next=undefined;
  }
  hint(){
    const car=this.urgent;
    const key=car.side?'右':'左';
    if(locked(car)){
      if(this.overshot)return '错过站台 · 等车折返再扳岔';
      if(!this.next)return '末班车进站';
      if(this.prepared)return '下一班外岔已接通';
      if(this.expressReady)return '快车已接通 · 过岔后再扳慢车';
      if(this.linked)return '下一班外岔联动 · 先对准快车';
      return '两车进站 · 可先扳下一班的外岔';
    }
    const rescue=car.back||car.hold||car.branch!==null&&car.branch!==car.lane;
    // Announce the job at the next crossing even when its switch is already
    // right. Comparing the lit path with the ticket is the player's decision.
    if(!this.guided&&!rescue){
      const job=inner(car)?(this.run.bridge[car.side]?'过桥':'内岔')+' · 去'+platform[this.run.berth]+'站台':
        car.side===this.run.human?'接人 · '+this.run.person:'拾忆 · '+this.run.memory;
      return key+'车'+job+(this.linked&&this.run.link===(inner(car)?2:1)?' · 联动':'');
    }
    if(!aligned(car,this.run)){
      const direction=inner(car)?target(car,this.run):car.lane;
      return key+'车'+(inner(car)?'进站':car.side===this.run.human?'接人':'拾忆')+' · '+(direction?'向下':'向上')+'扳岔（'+(car.side?'D':'A')+'）';
    }
    if(rescue)return key+'车已接通 · 等车沿新轨驶出';
    const other=this.cars[flip(car.side)];
    if(!locked(other)&&!aligned(other,this.run)){
      if(!this.slow&&this.run.link===(inner(car)?2:1)&&inner(car)===inner(other))return '让快车先过，或点右下解联';
      return (other.side?'右':'左')+'车需要换轨 · 点圆岔';
    }
    return this.run.bridge.some(Boolean)?'沿跨线桥看终点 · 两车停在同一层':'已接通 · 注意下一道岔';
  }
  meter():Meter{
    const n=this.runs.length,clear=this.status==='clear';
    const loads=this.cars.reduce((a,c)=>a+Number(c.aboard)+Number(c.docked),0);
    return {
      progress:limit((this.index+loads/4)/n),aim:'第 '+(this.index+1)+'/'+n+' 班 · '+platform[this.run.berth]+'站台',
      hint:clear?'接班完成，欢迎回家':this.hint(),score:this.merit+(clear?0:loads*80),
      stars:!clear?0:!this.misses&&!this.assisted?3:this.misses<=Math.ceil(n/2)?2:1,
      power:this.charge,flash:this.ticks<this.until?this.notice:undefined,
    };
  }
  probe(){
    return {wave:this.index+1,total:this.runs.length,run:this.run,cars:this.cars.map(c=>({...c})),
      next:this.next&&{run:this.next.run,first:this.next.cars.map(c=>c.first),prepared:this.prepared,linked:this.linked},
      slow:this.slow,changes:this.changes,misses:this.misses,perfect:this.perfect,assisted:this.assisted};
  }
}
export function create(leg:Leg){return new Dispatch(leg)}
