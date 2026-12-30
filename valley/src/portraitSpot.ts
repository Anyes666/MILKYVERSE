import type {Point,Valley} from './world.ts';
import {solidAt,waterY,riverX} from './world.ts';
import {bounds} from './space.ts';
import {followCamera} from './followCamera.ts';

type Position=Point&{y:number};
export type PortraitSpot=Position&{yaw:number};

// Place a visitor beside the lead actor. Neither actor's authoritative
// coordinates nor the camera heading used by the adventure are changed.
export function portraitSpot(w:Valley,h:Position,yaw:number,bridge:boolean,busy:Point[]=[]){
  let best=Infinity,chosen:PortraitSpot|undefined;
  for(const distance of [2.12,1.94,2.34]){
    for(const delta of [0,.29,-.29,.62,-.62,1.03,-1.03,1.45,-1.45,1.95,-1.95,2.62,-2.62,Math.PI]){
      const a=yaw+delta,s=Math.sin(a),c=Math.cos(a);
      for(const side of [1,-1]){
        const x=h.x+side*c*distance,z=h.z-side*s*distance;
        if(x<bounds.x0+.67||x>bounds.x1-.67||z<bounds.z0+.67||z>bounds.z1-.67)continue;
        const y=w.floor(x,z,h.y+.12,bridge);
        if(Math.abs(y-h.y)>.42||Math.abs(x-riverX(z))<3.67&&y<waterY(z)+.034)continue;
        if(busy.some(p=>(p.x-x)**2+(p.z-z)**2<2.11))continue;
        let ok=true,tilt=0;
        for(const [u,v] of [[.344,0],[-.344,0],[0,.344],[0,-.344]]){
          tilt=Math.max(tilt,Math.abs(y-w.floor(x+u,z+v,h.y+.12,bridge)));
        }
        if(tilt>.115)continue;
        const mid={x:(h.x+x)/2,z:(h.z+z)/2,y:(h.y+y)/2+.946};
        for(const k of [.45,.76,1]){
          const u=h.x+k*(x-h.x),v=h.z+k*(z-h.z);
          if(w.nearby(u,v).some(o=>solidAt(o,y)&&(o.x-u)**2+(o.z-v)**2<(o.c+.624)**2)){
            ok=false;break;
          }
        }
        if(!ok)continue;
        const angle=followCamera(w,mid,a+Math.PI,.216,5.78,bridge);
        const pen=Math.max(0,5.78-angle.length)*1.55+Math.max(0,angle.pitch-.33)*3.4;
        const score=pen+Math.abs(y-h.y)*.682+tilt+Math.abs(distance-2.12)*.7+Math.abs(delta)*.515;
        if(score<best){
          chosen={x,y,z,yaw:a};best=score;
          if(best<.014)return chosen;
        }
      }
    }
  }
  return chosen;
}
