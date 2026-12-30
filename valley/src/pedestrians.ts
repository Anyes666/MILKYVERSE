import type {Adventure} from './simulation.ts';
import type {Point} from './world.ts';
import {distance} from './world.ts';
import {bellWait,dinnerHost} from './homecoming.ts';
import {findTrail} from './trail.ts';

// Walking collisions and both trail displays share the same footprints.
export const footprints={
  guest:.956,parked:1.33,shaft:1.21,bell:1.59,dinner:1.58,resident:1.03,friend:1.12
} as const;
export const shaft={x:6.83,z:-50.45};
const residents=['mouse','egg','aban'] as const;
type Circle=Point&{y:number;radius:number;height:number};

function crosses(path:Point[],p:Circle){
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    if((p.x-a.x-t*dx)**2+(p.z-a.z-t*dz)**2<(p.radius+.07)**2)return true;
  }
  return false;
}

export function walkingTrail(g:Adventure,goal:Point){
  const {world:w,hero:h}=g,flags={bridge:g.save.groveBridge,rift:g.save.rift};
  const base=findTrail(w,h,goal,flags);
  if(base.length<2||h.mode!=='ground')return base;
  const people:Circle[]=[];
  const add=(p:Point,r:number,height=Infinity)=>{
    const y='y' in p&&typeof p.y==='number'?p.y:w.ground(p.x,p.z);
    // The hero may already be brushing a passer-by. Always allow an exit.
    // A guide can be the destination itself. Keep its interaction ring free.
    const radius=Math.min(r+.35,distance(h,p)-.02,distance(goal,p)+1.23);
    if(radius>0)people.push({x:p.x,z:p.z,y,height,radius});
  };
  if(g.save.supper.invited)add(dinnerHost,footprints.dinner);
  if(g.festival.stillAtBell)add(bellWait,footprints.bell);
  if(!g.cart.active&&g.cart.visitor){
    add(g.cart.parked,footprints.parked);
    add(shaft,footprints.shaft);
  }
  for(const n of g.festival.inhabitants)add(n.p,footprints.resident,1.85);
  for(const id of residents)if(!g.party.state.unlocked.includes(id))add(w.places.get(id)!,footprints.friend,1.85);
  for(const p of g.visitors)add(p,footprints.guest,1.32);
  // Most of the valley uses the cached terrain route unchanged.
  if(!people.some(q=>crosses(base,q)))return base;
  const detour=findTrail(w,h,goal,{...flags,visitors:people});
  if(detour.length)return detour;
  // A temporary crowd can fill a narrow doorway. Retry with just the
  // colliders, retaining the original terrain route if the crowd closes it.
  const close=people.map(p=>({...p,radius:Math.max(.01,p.radius-.35)}));
  const tight=findTrail(w,h,goal,{...flags,visitors:close});
  return tight.length?tight:base;
}
