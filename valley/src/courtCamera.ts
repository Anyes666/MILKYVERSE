import {clamp,type Point} from './world.ts';
type Body=Point&{y:number};
/** The health display occupies the top of the frame. Project the guardian's
 * horns and both feet into the vertical plane of the lens. The camera arm may
 * have already shortened to clear a pillar. Do the fit after that operation.
 * All coordinates, including eye, are in simulation space (north = +Z). */
export function frameCourt(eye:Body,yaw:number,player:Body,drum:Body,desired:number,height:number){
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const angle=(p:Body,offset:number)=>{
    const along=Math.max(.05,(p.x-eye.x)*s+(p.z-eye.z)*c);
    return Math.atan2(p.y+offset-eye.y,along);
  };
  const crown=angle(drum,4.01);
  const floor=Math.min(angle(player,-.36),angle(drum,-.32));
  const margin=height<=590?clamp(65/Math.max(200,height),.145,.24):.14;
  const top=1-2*margin,bottom=.72;
  // Solve atan(top * t) + atan(bottom * t) = span for t = tan(fov/2).
  const span=clamp(crown-floor,.001,Math.PI/2);
  const u=(top+bottom)/Math.tan(span);
  const fov=clamp(2*Math.atan(2/(u+Math.sqrt(u*u+4*top*bottom))),.895,1.075);
  const upper=crown-Math.atan(top*Math.tan(fov/2)),lower=floor+Math.atan(bottom*Math.tan(fov/2));
  return {angle:upper>lower?(upper+lower)*.5:clamp(desired,upper,lower),fov};
}
