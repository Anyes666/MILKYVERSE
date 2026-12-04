import {deltaAngle} from './world.ts';

type Pose={x:number;y:number;z:number;yaw:number};
export class RenderPose<T extends Pose>{
 private last:Pose={x:0,y:0,z:0,yaw:0};
 private ready=false;
 private output?:T;
 capture(actual:T){
   const p=this.last;p.x=actual.x;p.y=actual.y;p.z=actual.z;p.yaw=actual.yaw;this.ready=true;
 }
 sample(actual:T,t:number):T{
   if(!this.ready||t>=1)return actual;
   const a=this.last,dx=actual.x-a.x,dy=actual.y-a.y,dz=actual.z-a.z;
   if(dx*dx+dy*dy+dz*dz>16)return actual;
   const v=this.output??(this.output={...actual});Object.assign(v,actual);
   v.x=a.x+t*dx;v.y=a.y+t*dy;v.z=a.z+t*dz;v.yaw=a.yaw+t*deltaAngle(a.yaw,actual.yaw);return v;
 }
}
