import type {Adventure} from '../../simulation.ts';
import type {Place} from '../../world.ts';

// West corner of the outdoor dinner table. The top is Y=1.856. This is an
// interaction target only, never part of the solid world or the travel map.
export const tableStop:Place={id:'porcelain',kind:'porcelain',x:4.989410226,y:1.856,z:-39.600242535,title:'碗底小车站'};
export const tableScale=.134;
export function inspectBowl(g:Adventure,near:Place|undefined){
  if(!g.save.voyage?.pages[1]?.reply)return false;
  const h=g.hero;
  if(Math.abs(h.x-4.18)>.73||Math.abs(h.z+41.03)>.76||Math.abs(h.y-tableStop.y)>1.52)return false;
  if(h.mode!=='ground'||g.busy||g.activity||g.inBattle||g.night.active||g.rainStage.active||
     g.festival.race||g.festival.feast||g.cart.active||g.wildlife.guiding>=0||g.drum.encore||g.deskBusy)return false;
  // Keep the meal prompt and every quest interaction reachable. The cow
  // passes this exact corner on her way home and has the rest of her route.
  if(near&&(near.kind!=='guide'&&near.kind!=='table'||near.kind==='table'&&g.save.supper.invited&&!g.save.supper.dinner))return false;
  const x=(h.x-4.18)/.73,z=(h.z+41.03)/.76;
  return x*x+z*z<=1;
}
