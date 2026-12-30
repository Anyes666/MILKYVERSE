import type {LanternId} from './characters.ts';
import type {SkyLook} from './starClock.ts';
import {clamp} from './world.ts';

// Coordinates in the same X east, Z north, Y altitude system as the valley.
type Anchor=readonly [x:number,z:number,y:number];
type Gate=readonly [side:number,lift:number];
export type PostCourse={
  name:string;via:string;writer:LanternId;sky:Exclude<SkyLook,'journey'>;
  speed:number;ink:string;title:string;letter:string;
  path:readonly Anchor[];gates:readonly Gate[];
};
export const postCourses:readonly PostCourse[]=[
  {name:'溪上初晴',via:'营地 · 水帘邮局 · 磨坊',writer:'gale',sky:'sun',speed:10.8,ink:'#82ecdc',title:'空信封',
   letter:'小蛙，你把信纸落在桌上啦。可我飞过磨坊时，风把麦香装了进去。飞过河滩，又听见大家在喊我的名字。这封信先不补了，我想原样寄回来。',
   path:[[-1,-55,16],[1,-12,22],[6,22,28],[-26,55,32],[-82,65,28],[-133,65,25],[-162,82,26],[-177,130,25],[-181,178,25],[-165,236,24]],
   gates:[[0,0],[3.55,0],[-3.48,0],[-3.48,1.7],[0,2],[3.9,.5],[1,-1.7],[-2.6,-1.65],[-4,.73],[0,1.9],[3.7,.32],[0,0]]},
  {name:'借一寸晚霞',via:'钟庭 · 金叶坡 · 苔林',writer:'ember',sky:'dusk',speed:12.8,ink:'#ffd98d',title:'晚霞打了个结',
   letter:'今天剪灯纸，最后一张偏偏短了一寸。你让逐羽捎来的红绸正好够。我把多余的线头打了个结，风一吹，小小的晚霞就追着孩子们跑。',
   path:[[0,415,68],[-48,391,57],[-104,360,46],[-158,305,33],[-181,254,24],[-153,200,26],[-95,161,25],[-47,132,26],[16,107,24]],
   gates:[[-1,0],[-4.2,1.45],[1.6,-1.75],[4.25,-1.3],[2.6,2.05],[-2.11,1.6],[-3.9,-1.7],[3.46,.4],[.2,2.04],[-3.2,.7],[1.5,-1.94],[3.91,.79]]},
  {name:'星灯入夜',via:'汤铺 · 风口悬台 · 谷钟',writer:'luna',sky:'stars',speed:14.9,ink:'#c6c7ff',title:'信上的第九颗星',
   letter:'纸鸢从风口拐弯，谷钟刚好响了一下。我在信纸上描完八颗星，才发现多了一颗。那是你在下面踮着脚，把歪灯举过头顶了。',
   path:[[7,90,25],[57,110,25.5],[115,138,30],[154,185,33],[161,233,33],[151,273,35],[113,306,37],[64,342,41],[19,383,58],[5,423,73]],
   gates:[[2.7,-1.1],[-2.5,1.72],[3.8,1.3],[-3.66,-1.83],[0,2.04],[4.19,-.66],[-2.7,-2.02],[-4.18,1.53],[3.9,.83],[1.2,-2.08],[-3.9,.07],[.2,2.11]]}
];
type Sample={x:number;z:number;y:number};
type Waypoint=Sample&{dist:number};
export const gateSize=2.08,centreSize=.81,airWidth=5.27,airHeight=2.83,stampGoal=8;
export const windSpan=3.5;
export function makePath(course:PostCourse){
  const list:Waypoint[]=[];
  const knots=course.path;
  // Interpolate the control points, then reparameterize by arc length.
  // Gate spacing is in metres, even in the bends over the waterfall.
  function add(x:number,z:number,y:number){
    const p=list.at(-1);
    list.push({x,z,y,dist:p?p.dist+Math.hypot(x-p.x,z-p.z,y-p.y):0});
  }
  for(let i=0;i<knots.length-1;i++){
    const a=knots[Math.max(0,i-1)],b=knots[i],c=knots[i+1],d=knots[Math.min(knots.length-1,i+2)];
    for(let k=0;k<96;k++){
      const u=k/96;
      const cubic=(j:number)=>b[j]+.5*u*(c[j]-a[j]+u*(2*a[j]-5*b[j]+4*c[j]-d[j]+u*(3*(b[j]-c[j])+d[j]-a[j])));
      add(cubic(0),cubic(1),cubic(2));
    }
  }
  add(...knots.at(-1)!);
  const length=list.at(-1)!.dist;
  function at(dist:number):Sample{
    let lo=0,hi=list.length-1;
    while(lo+1<hi){
      const mid=(lo+hi)>>>1;
      if(list[mid].dist<dist)lo=mid;else hi=mid;
    }
    const left=list[lo],right=list[hi],r=(dist-left.dist)/(right.dist-left.dist);
    return {x:left.x+r*(right.x-left.x),y:left.y+r*(right.y-left.y),z:left.z+r*(right.z-left.z)};
  }
  function frame(s:number,side=0,lift=0){
    const p=at(s),b=at(s+4),a=at(s-4);
    const heading=Math.atan2(b.x-a.x,b.z-a.z),dx=Math.sin(heading),dz=Math.cos(heading);
    return {x:p.x+dz*side,z:p.z-dx*side,y:p.y+lift,heading,dx,dz,grade:(b.y-a.y)/8};
  }
  const start=course.speed*2.76;
  const gates=course.gates.map(([side,lift],i)=>{
    const dist=start+i*(length-start-course.speed*1.45)/(course.gates.length-1);
    return {id:i,side,lift,dist,...frame(dist,side,lift)};
  });
  return {length,gates,at,frame};
}
export const flights=postCourses.map(makePath);
export type SkyInput={dx:number;dy:number;target?:{side:number;lift:number}};
export type PostHit={id:number;kind:'miss'|'centre'|'stamp';points:number;side:number;lift:number;d:number;boost:boolean;time:number};
export const skyRest:SkyInput={dx:0,dy:0};
export class MailFlight{
  course:number;
  time=0;
  station=0;
  side=0;
  lift=0;
  vx=0;
  vy=0;
  charge=0;
  gust=0;
  stamps=0;
  centres=0;
  streak=0;
  longest=0;
  score=0;
  boosts=0;
  events:PostHit[]=[];
  constructor(course:number){
    if(!Number.isInteger(course)||!postCourses[course])throw new RangeError('未知邮路');
    this.course=course;
  }
  get path(){return flights[this.course];}
  get card(){return postCourses[this.course];}
  get next(){return this.path.gates[this.events.length];}
  get complete(){return this.station>=this.path.length;}
  get reward(){return this.complete&&this.stamps>=stampGoal;}
  get radius(){return gateSize+(this.gust>0?.94:0);}
  accelerate(){
    if(this.gust>0||this.charge<3||this.complete)return false;
    this.gust=windSpan;this.charge=0;this.boosts++;return true;
  }
  step(input:SkyInput){
    if(this.complete)return;
    const dt=1/60;
    this.time+=dt;
    const aim=input.target;
    const steer=(value:number)=>Number.isFinite(value)?clamp(value,-1,1):0;
    const dx=aim?steer((aim.side-this.side)*1.32):steer(input.dx);
    const dy=aim?steer((aim.lift-this.lift)*1.97):steer(input.dy);
    this.vx+=(dx*8.25-this.vx)*.211;
    this.vy+=(dy*5.16-this.vy)*.211;
    const side=this.side+this.vx*dt,lift=this.lift+this.vy*dt;
    this.side=clamp(side,-airWidth,airWidth);this.lift=clamp(lift,-airHeight,airHeight);
    if(side!==this.side)this.vx=0;if(lift!==this.lift)this.vy=0;
    const boost=this.gust>0,gate=this.next;
    this.station=Math.min(this.path.length,this.station+dt*this.card.speed*(boost?1.28:1));
    if(gate&&this.station>=gate.dist){
      const d=Math.hypot(this.side-gate.side,this.lift-gate.lift);
      const hit=d<=this.radius,centre=d<=centreSize;
      let points=0;
      if(hit){
        this.stamps++;this.streak++;if(centre)this.centres++;
        this.charge=Math.min(3,this.charge+1);
        this.longest=Math.max(this.longest,this.streak);
        points=(centre?180:100)+Math.min(6,this.streak-1)*15+(boost?75:0);
        this.score+=points;
      }else this.streak=0;
      this.events.push({id:gate.id,kind:centre?'centre':hit?'stamp':'miss',points,
        side:this.side,lift:this.lift,d,boost,time:this.time});
    }
    this.gust=Math.max(0,this.gust-dt);
  }
}

// Yaw follows the next section of the bend. The kite keeps a stable horizon
// reference even on the descent from the bell. Air controls are screen-relative.
export function airLens(run:MailFlight){
  const {path,station:s,side,lift}=run;
  const kite=path.frame(s,side,lift);
  const trail=path.at(s-3),ahead=path.at(s+10);
  const heading=Math.atan2(ahead.x-trail.x,ahead.z-trail.z);
  const dx=Math.sin(heading),dz=Math.cos(heading);
  const grade=(ahead.y-trail.y)/Math.max(1,Math.hypot(ahead.x-trail.x,ahead.z-trail.z));
  const back=9.55,reach=12;
  const a=path.frame(s,side*.66,lift*.69),b=path.frame(s,side*.42,lift*.45);
  return {kite,heading,
    eye:{x:a.x-dx*back,z:a.z-dz*back,y:a.y+3.15-back*grade},
    aim:{x:b.x+dx*reach,z:b.z+dz*reach,y:b.y+.44+reach*grade}};
}

export type AirRecord={best:number;stamps:number;centres:number};
export function airRecord(value:unknown):AirRecord{
  const data=value as Partial<AirRecord>|undefined;
  const valid=(n:unknown,top:number)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=top?n:0;
  const stamps=valid(data?.stamps,12);
  const best=valid(data?.best,4140);
  if(best<stamps*100||best>stamps*345)return {best:0,stamps:0,centres:0};
  return {best,stamps,centres:Math.min(stamps,valid(data?.centres,12))};
}
export function recordFlight(record:AirRecord,run:MailFlight):AirRecord{
  if(!run.complete)return record;
  return {best:Math.max(record.best,run.score),stamps:Math.max(record.stamps,run.stamps),centres:Math.max(record.centres,run.centres)};
}
