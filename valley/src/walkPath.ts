import {bounds} from './space.ts';
import {clamp,deckEnd,deckHalf,deltaAngle,railLimit,solidAt,type Valley,type Point,waterY} from './world.ts';
import {lensFloor} from './riverside.ts';

export type GroundPoint=Point&{y:number};
type Guide=GroundPoint&{yaw:number};
const {hypot,abs,atan2,cos,sin,min,max}=Math;
export function standBeside(w:Valley,x:number,z:number,y:number,bridge:boolean,rift:boolean,people:readonly Point[]):number|undefined{
  if(x<bounds.x0+.45||x>bounds.x1-.45||z<bounds.z0+.45||z>bounds.z1-.45)return;
  const b=w.data.bridge;
  if(bridge&&abs(x-b.x)<deckEnd+.24&&abs(z-b.z)<deckHalf+.28&&abs(z-b.z)>railLimit-.22)return;
  const seal=rift?null:w.places.get('rift');
  if(seal&&(x-seal.x)**2+(z-seal.z)**2<2.94)return;
  const ground=w.ground(x,z),elev=w.floor(x,z,y,bridge);
  if(!Number.isFinite(elev)||abs(elev-y)>1.42)return;
  if((w.deep(x,z)&&elev<waterY(z)-.061)||lensFloor(w,x,z,ground)>elev+.116)return;
  for(const p of w.nearby(x,z)){
    if((x-p.x)**2+(z-p.z)**2<(p.c+.493)**2&&solidAt(p,elev))return;
  }
  for(const p of people)if((x-p.x)**2+(z-p.z)**2<1.615)return;
  return elev;
}

export class WalkPath {
  point?:Guide;
  private side=1;
  private practising=false;
  private blocked=0;
  private lead?:GroundPoint;
  private lane=0;
  private marks:GroundPoint[]=[];
  private stopped=0;
  private pace=0;
  private aim?:GroundPoint;
  private checkIn=0;
  private world:Valley;
  private bridge=false;
  private rift=false;
  private people:readonly Point[]=[];
  constructor(world:Valley){this.world=world}
  reset(){
    this.point=this.lead=this.aim=undefined;this.marks.length=0;this.stopped=0;
    this.checkIn=0;this.pace=0;this.blocked=0;
  }
  private floor(x:number,z:number,y:number){
    return standBeside(this.world,x,z,y,this.bridge,this.rift,this.people);
  }
  private laneFree(from:GroundPoint,x:number,z:number,relaxed=false){
    const len=hypot(x-from.x,z-from.z),n=max(1,Math.ceil(len/.211)),step=len/n;
    let y=from.y;
    for(let i=1;i<=n;i++){
      const u=from.x+(x-from.x)*i/n,v=from.z+(z-from.z)*i/n;
      // The hero may be using a narrower gap than a walking pair can.
      if(relaxed&&len-i*step>.4&&step*i<.38)continue;
      const b=this.floor(u,v,y);
      if(b===undefined||abs(y-b)>.086+step*1.12+(relaxed?.37:0))return;
      y=b;
    }
    return {x,z,y};
  }
  private position(h:Guide,from?:GroundPoint){
    const fx=sin(this.lane),fz=cos(this.lane);
    const b=this.world.data.bridge;
    const narrow=this.bridge&&abs(h.x-b.x)<deckEnd+1.6&&abs(h.z-b.z)<deckHalf;
    const standing=this.stopped>.35;
    const beside=this.practising?1.54:standing?1.815:1.574,behind=this.practising?-.37:standing?.174:.81;
    const aim=(side:number,back:number)=>{
      const x=h.x+side*fz-back*fx,z=h.z-side*fx-back*fz;
      const target=this.laneFree(from??h,x,z,!from);
      if(target&&abs(target.y-h.y)<(from?1.34:1.06))return target;
    };
    if(!narrow){
      for(const spread of [beside,1.26]){
        const right=aim(this.side*spread,behind);if(right)return right;
        const left=aim(-this.side*spread,behind);
        if(left&&(!from||hypot(from.x-left.x,from.z-left.z)<2.68)){
          this.side*=-1;return left;
        }
      }
    }
    // Follow the same corner rather than cutting through a tree. Drop
    // down to single file before the railings or stepping stones.
    for(let i=this.marks.length-1;i>=0;i--){
      const p=this.marks[i],d=hypot(p.x-h.x,p.z-h.z);
      if(d<1.83)continue;
      if(!from&&d>3)break;
      const z=narrow?clamp(p.z,b.z-.42,b.z+.42):p.z;
      const spot=this.laneFree(from??h,p.x,z,!from);
      if(spot)return spot;
    }
    for(const back of [1.94,1.47,-1.75]){
      const spot=aim(0,back);
      if(spot)return spot;
    }
  }
  walk(h:Guide,dt:number,bridge:boolean,rift:boolean,people:readonly Point[],practice=false){
    // A neutral evade travels to the right. Leave that lane open in the lesson.
    if(this.practising!==practice){this.reset();this.practising=practice;this.side=practice?-1:1;}
    this.people=people;this.bridge=bridge;this.rift=rift;
    const last=this.lead;
    const dx=last?h.x-last.x:0,dz=last?h.z-last.z:0,d=hypot(dx,dz);
    if(d>2.51||last&&abs(h.y-last.y)>2.41)this.reset();
    dt=clamp(dt,0,.096);
    if(!this.lead)this.lane=h.yaw;
    else if(d>.001){
      const turn=deltaAngle(this.lane,atan2(dx,dz));
      this.lane+=clamp(turn,-dt*8.2,dt*8.2);
    }
    this.stopped=d>.001?0:this.stopped+dt;
    const tail=this.marks.at(-1);
    if(!tail||hypot(tail.x-h.x,tail.z-h.z)>.177){
      this.marks.push({x:h.x,z:h.z,y:h.y});if(this.marks.length>46)this.marks.shift();
    }
    this.lead??={x:h.x,y:h.y,z:h.z};
    this.lead.x=h.x;this.lead.y=h.y;this.lead.z=h.z;
    if(!this.point){
      const result=this.position(h);
      if(result)this.point={...result,yaw:h.yaw};
      return this.point;
    }
    const p=this.point;
    this.checkIn-=dt;
    const span=hypot(h.x-p.x,h.z-p.z);
    if(span>7.25||this.blocked>1.12&&span>3.74){
      this.reset();return;
    }
    if(dt<=0)return p;
    if(!this.aim||this.checkIn<=0||span<1.14){
      this.aim=this.position(h,p);
      this.checkIn=.073;
    }
    const goal=this.aim;
    let moved=false;
    if(goal){
      const x=goal.x-p.x,z=goal.z-p.z,len=hypot(x,z);
      if(len>.051){
        let u=x/len,v=z/len;
        if(span<1.265){
          const push=2.23*(1.265-span)/max(.22,span);
          u+=(p.x-h.x)*push;v+=(p.z-h.z)*push;
          const r=max(1,hypot(u,v));u/=r;v/=r;
        }
        const target=min(9.311,max(1.02,len*6.86+max(0,span-2.21)*1.47));
        this.pace+=(target-this.pace)*(1-Math.exp(-dt*14));
        const step=min(len,this.pace*dt);
        let next=this.laneFree(p,p.x+u*step,p.z+v*step);
        if(!next)next=this.laneFree(p,p.x+step*x/len,p.z+step*z/len);
        if(next){
          const heading=atan2(next.x-p.x,next.z-p.z);
          p.yaw+=clamp(deltaAngle(p.yaw,heading),-dt*10.5,dt*10.5);
          p.x=next.x;p.z=next.z;p.y=next.y;moved=true;
        }else this.aim=undefined;
      }
    }
    if(!moved){
      this.pace*=Math.exp(-dt*15);
      if(this.stopped>.15){
        const heading=atan2(h.x-p.x,h.z-p.z);
        p.yaw+=clamp(deltaAngle(p.yaw,heading),-dt*4.2,dt*4.2);
      }
    }
    this.blocked=moved?0:this.blocked+dt;
    if(this.floor(p.x,p.z,p.y)===undefined&&this.blocked>.36){this.reset();return;}
    return p;
  }
}
