import {obstacleHeight,solidAt,type Place,type Valley} from '../world.ts';

// A fixed instrument and its viewpoint turn about the same vertical axis.
// Never move the landmark, the trigger or the hit regions. Prefer the
// original light, but leave room beside both shoulders for a wide viewport.
export function deskYaw(world:Valley,site:Place,range:number,rise:number){
  let best=0,least=Infinity;
  for(let i=0;i<24;i++){
    const yaw=(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12;
    const dx=Math.sin(yaw),dz=-Math.cos(yaw);
    let cost=Math.abs(yaw)*.15;
    for(let j=1;j<=6;j++){
      const t=j/6,x=site.x+dx*range*t,z=site.z+dz*range*t,y=site.y+2.55+rise*t;
      cost+=Math.max(0,world.ground(x,z)+1.2-y)*12;
      for(const p of world.nearby(x,z)){
        if(!solidAt(p,y-.35))continue;
        const gap=Math.hypot(x-p.x,z-p.z)-p.c;
        cost+=Math.max(0,1.85-gap)*(p.k.startsWith('Tree')?.26:4);
      }
      if(cost>=least)break;
    }
    if(cost<least){best=yaw;least=cost;}
    if(!cost)break;
  }
  return best;
}

// A moving viewpoint crosses roofs as well as hills. The solids of the
// ridge villages and the new districts share the same world coordinates.
// Feather their approach outside the ordinary six metre collision cells.
// Only the background lens rises. Player controls, projection and timings
// in the foreground all stay in local path coordinates.
export function roofLift(world:Valley){
  const roofs=world.frontierProps().filter(p=>p.k==='RidgeHouse');
  for(const cell of world.buckets.values())for(const p of cell)if(p.k==='Ward')roofs.push(p);
  const rows=roofs.map(p=>({
    x:p.x,z:p.z,y:p.y+obstacleHeight(p)+.9,r:p.c+(p.k==='Ward'?1:.3)
  }));
  return (x:number,z:number,eyeHeight:number)=>{
    let lift=0;
    for(const p of rows){
      const dx=p.x-x,dz=p.z-z,span=p.r+14;
      if(Math.abs(dx)>span||Math.abs(dz)>span)continue;
      const d=Math.hypot(dx,dz)-p.r;
      if(d>=14)continue;
      const u=Math.max(0,d)/14;
      const weight=1-u*u*(3-2*u);
      lift=Math.max(lift,(p.y-eyeHeight)*weight);
    }
    return lift;
  };
}
