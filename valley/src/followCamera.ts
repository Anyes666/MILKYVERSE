import {clamp,obstacleHeight,type Point,type Valley} from './world.ts';

export function followCamera(world:Valley,pivot:Point&{y:number},yaw:number,pitch:number,zoom:number,bridge:boolean,wide=false){
  // Keep the body inside the shot. At a close obstruction first look down over the
  // shoulder. A foreground branch is already cut away in the canopy shader.
  const minimum=Math.min(wide?6.08:3.65,zoom);
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  let rise=Math.sin(pitch),reach=Math.cos(pitch),length=zoom;
  let stone=false;
  function sweep(){
    for(let a=1.13;a<=zoom+.16;a+=.36){
      const x=pivot.x+dx*reach*a,z=pivot.z+dz*reach*a,y=pivot.y+rise*a;
      const ground=world.floor(x,z,Infinity,bridge);
      const blocked=y<ground+.31||world.nearby(x,z).some(o=>{
        // Wide shots include the full harness. The tree shader has already
        // cleared the line of sight to both ends, so a trunk needn't crop it.
        if(wide&&o.k.startsWith('Tree'))return false;
        if(o.k==='SupperTable'||o.k==='EchoBowl'||o.k==='PostBox'||o.k==='RopePost'||o.k==='DryingRack')return false;
        const top=o.y+obstacleHeight(o);
        const r=o.k==='Tent'?2.12:o.c+(o.k.startsWith('Tree')?.03:o.k==='CragPillar'?.064:.19);
        const hit=y>o.y-.33&&y<top+.06&&Math.hypot(x-o.x,z-o.z)<r;
        if(hit&&o.k==='CragPillar')stone=true;
        return hit;
      });
      if(blocked)return a-.37;
    }
    return zoom;
  }
  length=sweep();
  if(length<minimum){
    let best=length;
    const original=pitch;
    for(let i=1;i<=4;i++){
      const candidate=clamp(original+.18*i,original,1.2);
      if(pitch===candidate)break;
      rise=Math.sin(candidate);reach=Math.cos(candidate);
      const d=sweep();
      if(d>best){pitch=candidate;length=d;best=d;}
      if(best>=minimum)break;
    }
  }
  // At the foot of a very tall wall shortening the arm still leaves the
  // lens in solid rock. Move it nearly overhead without changing input yaw.
  if(stone&&length<minimum){
    for(const candidate of [1.32,1.423,1.517,1.559]){
      if(candidate<=pitch)continue;
      rise=Math.sin(candidate);reach=Math.cos(candidate);
      const d=sweep();
      if(d>length||candidate>1.55){length=d;pitch=candidate;}
      if(length>=minimum)break;
    }
  }
  return {pitch,length:Math.max(minimum,length),steep:stone&&pitch>1.3};
}
