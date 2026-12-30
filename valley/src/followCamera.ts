import {paving} from './workshopWalk.ts';
import {lensFloor} from './riverside.ts';
import {clamp,climbingRadius,deltaAngle,houseLensRadius,obstacleHeight,type Point,type Prop,type Valley} from './world.ts';

// Above the normal arm limit keep the eye outside the terrain and rotate
// the lens itself. The last part of the motion is independent of any
// temporary upward tilt of the arm near a bank or wall.
export const lookLimit=-1.18;
export const armLimit=-.18;
export function skyElevation(base:number,pitch:number){
  if(pitch>=armLimit)return base;
  const u=clamp((armLimit-pitch)/.39,0,1);
  return base+(armLimit-pitch)+(-armLimit-base)*u*u*(3-2*u);
}

// The path bends out over the lake. Raise the pivot arm slightly on the
// walk to the parapet, receding as soon as the player looks up or zooms in.
export function lookoutBlend(x:number,z:number,yaw:number,pitch:number,zoom:number){
  if(z<=428||Math.abs(x-5)>=11||zoom<=4.3||pitch<=-.13||pitch>=.64)return 0;
  const s=(n:number)=>{const t=clamp(n,0,1);return t*t*(3-2*t);};
  return s((z-428)/10)*s((11-Math.abs(x-5))/6)*s((Math.cos(yaw)-.29)/.6)*
    s((pitch+.13)/.19)*s((.64-pitch)/.33)*s((zoom-4.3)/1.8);
}

export function settleLook(pitch:number,seconds:number,idle:number,moving:boolean){
  if(pitch>=armLimit||!moving||idle<.46)return pitch;
  return Math.min(armLimit,pitch+(.04-pitch)*(1-Math.exp(-Math.max(0,seconds)*5.7)));
}

// Pull the target back to the middle of the actor at minimum zoom. Use the
// requested distance, so approaching a wall never changes the framing mode.
export function portraitBlend(zoom:number){
  const t=clamp((5.4-zoom)/2.3,0,1);
  return t*t*(3-2*t);
}

// Keep the eye outside the wall's tangent plane even during a long swipe.
// Use the same climbing radius as locomotion, beyond the ledge's floor pad.
export function climbHeading(yaw:number,outward:number,drag=0){
  const inward=outward+Math.PI;
  const cursor=deltaAngle(inward,yaw);
  const offset=clamp(clamp(cursor,-1.24,1.24)+drag,-1.24,1.24);
  return yaw+offset-cursor;
}
export function climbAnchor(wall:Point&{r:number},outward:number){
  const radius=climbingRadius(wall);
  return {x:wall.x+Math.sin(outward)*radius,z:wall.z+Math.cos(outward)*radius};
}

// A sliced pennant leaves its gold finial hanging in front of the player.
// Hide the whole post if the camera-to-actor line passes through its bounds.
type CameraPoint=Point&{y:number};
export function markerInLens(eye:CameraPoint,focus:CameraPoint,x:number,y:number,z:number,radius:number){
  const vx=focus.x-eye.x,vy=focus.y-eye.y,vz=focus.z-eye.z;
  const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z;
  const u=(vx*dx+vy*dy+vz*dz)/Math.max(.001,vx*vx+vy*vy+vz*vz);
  if(u>.92||u<-.2)return false;
  const t=Math.max(0,u),rg=radius+.36+t*.54;
  return (dx-t*vx)**2+(dy-t*vy)**2+(dz-t*vz)**2<rg*rg;
}

// Camera points are in Babylon space here. The same two posts used by
// locomotion are tested, so an open doorway remains visible from its centre.
export function postInLens(eye:CameraPoint,focus:CameraPoint|null,p:Prop){
  const dx=p.x-eye.x,dz=-p.z-eye.z;
  const high=p.y+obstacleHeight(p)+1.09;
  if(eye.y>p.y-.42&&eye.y<high&&dx*dx+dz*dz<(p.c+.58)**2)return true;
  if(!focus)return false;
  const vx=focus.x-eye.x,vz=focus.z-eye.z;
  const u=(dx*vx+dz*vz)/Math.max(.001,vx*vx+vz*vz);
  if(u<0||u>.925)return false;
  const y=eye.y+(focus.y-eye.y)*u;
  return y>p.y-.42&&y<high&&(dx-u*vx)**2+(dz-u*vz)**2<(p.c+.38)**2;
}

// The poles and canvas extend beyond the walkable collision radius. When
// standing under the fly even a vertical arm starts inside that volume.
// Use the final eye and actor positions in Babylon space, after camera easing.
export type Cutaway={p:Prop,opacity:number};
export function foregroundVisibility(eye:CameraPoint,focus:CameraPoint|null,p:Prop){
  const scale=typeof p.s==='number'?p.s:1;
  const tent=p.k==='Tent';
  // Lanterns hang half a metre to the right of the post. Include both
  // pieces in a vertical capsule whose centre follows the prop rotation.
  const shift=tent?0:.25*scale;
  const dx=p.x+shift*Math.cos(p.a)-eye.x,dy=p.y+1.2*scale-eye.y,dz=-p.z+shift*Math.sin(p.a)-eye.z;
  const vx=focus?focus.x-eye.x:0,vy=focus?focus.y-eye.y:0,vz=focus?focus.z-eye.z:0;
  // Closest points of the sight line and the vertical axis. When looking
  // steeply down the first contact may be the crossbar or the foot.
  const along=vx*dx+vz*dz,span=vx*vx+vz*vz;
  const half=(tent?.38:1)*scale;
  const height=dy+clamp(vy*clamp(along/Math.max(.001,span),0,1)-dy,-half,half);
  const u=clamp((along+vy*height)/Math.max(.001,span+vy*vy),0,1);
  let gap=Math.hypot(dx-u*vx,height-u*vy,dz-u*vz)/scale;
  if(tent){
    // The low guy lines run out to stakes 3.4 m from the centre. Reserve
    // room for the near plane down there without enlarging the whole tent.
    const nearGround=clamp((p.y-eye.y)/scale+1.08,0,1);
    if(nearGround>0)gap=Math.min(gap,Math.hypot(dx,dz)/scale-1.25*nearGround);
  }
  const t=clamp(tent?(gap-2.6)/.88:(gap-.98)/.59,0,1);
  return t*t*(3-2*t);
}

const foreground=new Set(['Tent','SupperTable','EchoBowl','PostBox','RopePost','DryingRack','MemoryArch','FloralGate','SnowLook','SnowLight']);

export function followCamera(world:Valley,pivot:Point&{y:number},yaw:number,pitch:number,zoom:number,bridge:boolean,wide=false){
  // Try to keep the whole character or cart in view by looking down before moving in.
  const preferred=Math.min(wide?6.08:3.65,zoom);
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  let stone=false,terrain=false;
  let hitProp=false;
  function sweep(angle:number){
    hitProp=false;
    const rise=Math.sin(angle),reach=Math.cos(angle);
    function blocked(a:number){
      const x=pivot.x+dx*reach*a,z=pivot.z+dz*reach*a,y=pivot.y+rise*a;
      const floor=world.floor(x,z,Infinity,bridge),ground=lensFloor(world,x,z,floor);
      // Keep the sightline down to the paws above the bank. A camera only
      // 31 cm clear of a steep hill can still hide half the character.
      const bank=wide?0:clamp(((floor+1.05-pivot.y)/a-.16)*2.05,0,1.74)*Math.min(1,a*.34);
      if(y<Math.max(ground,floor+bank)+.31){terrain=true;return true;}
      return world.nearby(x,z).some(o=>{
        // Wide shots include the full harness. The tree shader has already
        // cleared the line of sight to both ends, so a trunk needn't crop it.
        if(wide&&o.k.startsWith('Tree'))return false;
        if(foreground.has(o.k))return false;
        const top=o.y+obstacleHeight(o);
        // Under an overhang protectLens fades out the building. Keep
        // the arm clear of the facade without trapping it under the eaves.
        const r=paving[o.k]&&Math.hypot(pivot.x-o.x,pivot.z-o.z)>4.75?houseLensRadius(y-o.y)+.085:o.c+(o.k.startsWith('Tree')?.03:o.k==='CragPillar'?.064:.19);
        const hit=y>o.y-.33&&y<top+.06&&Math.hypot(x-o.x,z-o.z)<r;
        if(hit){hitProp=true;if(o.k==='CragPillar')stone=true;}
        return hit;
      });
    }
    let clear=0;
    for(let sample=Math.min(.43,zoom);;sample=Math.min(sample+.36,zoom)){
      if(blocked(sample)){
        // Refine the contact within the last interval so a moving wall doesn't change arm length in .36 m steps.
        let contact=sample;
        for(let i=0;i<3;i++){
          const middle=(clear+contact)/2;
          if(blocked(middle))contact=middle;
          else clear=middle;
        }
        return Math.min(zoom,Math.max(.18,clear-.09));
      }
      if(sample===zoom)return zoom;
      clear=sample;
    }
  }
  let length=sweep(pitch);
  const obstructed=length<zoom;
  // On a descent choose the lowest arm clearing a useful stretch of
  // hillside. A fixed angular step otherwise cuts straight to a top view.
  const slope=terrain&&!wide&&!stone;
  const clearArm=(d:number)=>d>=preferred&&(!slope||hitProp||d>=zoom);
  if(!clearArm(length)){
    const original=pitch;
    for(let i=1;i<=(slope&&!stone?8:4);i++){
      const candidate=clamp(original+.18*i,original,1.2);
      if(pitch===candidate)break;
      const d=sweep(candidate);
      if(clearArm(d)||d>length){pitch=candidate;length=d;}
      if(clearArm(d))break;
    }
    if(slope&&!stone&&clearArm(length)){
      let lo=Math.max(original,pitch-.18);
      for(let i=0;i<5;i++){
        const mid=(lo+pitch)/2,d=sweep(mid);
        if(!clearArm(d))lo=mid;
        else{pitch=mid;length=d;}
      }
    }
  }
  // A tall close surface may leave room only for an almost vertical shot.
  if(length<preferred&&(stone||length<2.45)){
    for(const candidate of [1.32,1.423,1.517,1.559]){
      if(candidate<=pitch)continue;
      const d=sweep(candidate);
      if(d>length){length=d;pitch=candidate;}
      if(length>=preferred)break;
    }
  }
  return {pitch,length,steep:pitch>1.3,obstructed};
}
