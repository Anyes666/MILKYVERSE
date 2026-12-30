import type {Adventure} from './simulation.ts';
import {deckEnd,solidAt,waterY} from './world.ts';
import {traversableBounds as bounds} from './space.ts';

// Samples along the harness, from rear corners through the wheels, shoulders
// and snout. A driver is never moved until the whole turn has been accepted.
const sections=[[-.42,.88],[.31,.91],[1.18,.72],[2.01,.73],[2.66,.51]] as const;
export function cartFits(g:Adventure,x:number,z:number,heading:number){
  const w=g.world,dx=Math.sin(heading),dz=Math.cos(heading),s=g.save;
  const y=w.floor(x,z,g.hero.y,s.groveBridge);
  if(Math.abs(y-g.hero.y)>.32)return false;
  let last=y;
  for(const [ahead,r] of sections){
    const u=x+dx*ahead,v=z+dz*ahead;
    if(!w.canTraverse(u,v)||!w.canTraverse(u-r,v)||!w.canTraverse(u+r,v)||!w.canTraverse(u,v-r)||!w.canTraverse(u,v+r))return false;
    if(u<bounds.x0+r||u>bounds.x1-r||v<bounds.z0+r||v>bounds.z1-r)return false;
    const floor=w.floor(u,v,y,s.groveBridge);
    if(Math.abs(floor-last)>.41||Math.abs(floor-y)>.94)return false;
    last=floor;
    if(w.deep(u,v)&&floor<waterY(v)-.16)return false;
    const b=w.data.bridge;
    if(s.groveBridge&&Math.abs(u-b.x)<deckEnd&&Math.abs(v-b.z)<2.32&&Math.abs(v-b.z)>1.35-r)return false;
    for(const q of w.nearby(u,v))if(solidAt(q,floor)&&Math.hypot(u-q.x,v-q.z)<q.c+r)return false;
    for(const q of w.data.platforms)if(y<q.top-.48&&Math.hypot(u-q.x,v-q.z)<q.r+r)return false;
    const near=(q:{x:number,z:number},gap:number)=>Math.hypot(u-q.x,v-q.z)<r+gap;
    if(!s.rift&&near(w.places.get('rift')!,.94)||s.supper.invited&&near({x:6.05,z:-36.32},1.25))return false;
    for(const n of g.festival.inhabitants)if(near(n.p,.63))return false;
    for(const id of ['mouse','egg','aban'] as const)if(!g.party.state.unlocked.includes(id)&&near(w.places.get(id)!,.69))return false;
  }
  return true;
}
export function cartHeading(g:Adventure){
  for(let i=0;i<=12;i++)for(const sign of [1,-1]){
    const angle=g.cameraYaw+i*sign*Math.PI/12;
    if(cartFits(g,g.hero.x,g.hero.z,angle))return angle;
  }
  return undefined;
}
