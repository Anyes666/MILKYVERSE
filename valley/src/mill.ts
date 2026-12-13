import type {Point} from './world.ts';

export const millSides=[
  {x:0,z:1},{x:1,z:0},{x:0,z:-1},{x:-1,z:0}
] as const;
export type MillSide=0|1|2|3;
export const millPadDistance=2.04;

export function millPad(bowl:Point,side:MillSide):Point{
  const step=millSides[side];
  // Put the player's feet beside the raised trough so the arrow stays visible.
  const shoulder=.79;
  return {x:bowl.x+step.x*millPadDistance+step.z*shoulder,
    z:bowl.z+step.z*millPadDistance-step.x*shoulder};
}

/** Leave a small neutral zone between neighbouring handles and inside the rim. */
export function millSide(bowl:Point,player:Point):MillSide|undefined{
  const dx=player.x-bowl.x,dz=player.z-bowl.z,r=Math.hypot(dx,dz);
  if(r<1.25||r>=2.8||Math.min(Math.abs(dx),Math.abs(dz))*1.32>Math.max(Math.abs(dx),Math.abs(dz)))return;
  return Math.abs(dx)>Math.abs(dz)?dx>=0?1:3:dz>=0?0:2;
}
