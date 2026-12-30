import type {StarId} from '../../characters.ts';
import {distance,type Valley} from '../../world.ts';
import {paths} from '../../walkNotes.ts';

// Metres relative to each interaction site. Grounded in the walkable game
// surface. The bench at the north pier is on the upper bank, clear of the ramp.
export type Ground={x:number;y:number;z:number;yaw:number};
type Cast=[number,number,number];
const sites:Record<StarId,[Cast,Cast]>={
  sunny:[[-3.26,-1.32,.25],[-1.52,-1.66,.16]],
  eve:[[.76,-.81,-.57],[2.31,-1.12,-.59]],
  verna:[[1.52,-.11,.36],[3.06,.17,.32]],
  peach:[[3.50,1.34,.24],[1.97,1.74,.32]],
  aster:[[-.99,.65,.16],[.83,.75,.11]],
  shiori:[[3.7,-.56,-1.46],[3.94,1.37,1.96]],
  mio:[[-2.68,.54,-1.19],[-2.37,-1.32,-1.39]],
  milu:[[-1.39,-2.43,.24],[.44,-2.52,.05]],
  serenna:[[-1.13,-1.36,-.22],[.29,-2.44,-.43]]
};
export function porch(w:Valley,id:StarId,bridge:boolean){
  const anchor=w.places.get(paths[id].site)!;
  function stand([u,v,yaw]:Cast):Ground{
    const x=anchor.x+u,z=anchor.z+v;
    return {x,y:w.floor(x,z,anchor.y,bridge),z,yaw};
  }
  return {actor:stand(sites[id][0]),item:stand(sites[id][1]),anchor};
}

// The object responds to an approach. A nearby, answered scene may be
// revisited, but standing still or opening the map cannot loop a voice.
export class Recognition{
  private id?:StarId;
  private answer=0;
  private fired=false;
  private elapsed=0;
  private warm=0;
  mark(id:StarId,answer:1|2){
    this.reset();this.id=id;this.answer=answer;this.fired=true;this.elapsed=9;
  }
  get age(){return this.fired?this.elapsed:-1;}
  reset(){this.id=undefined;this.fired=false;this.warm=this.elapsed=0;}
  step(id:StarId,answer:number,user:{x:number;y:number;z:number},place:Ground,dt:number,canStart:boolean){
    if(this.id!==id||this.answer!==answer||distance(user,place)>14){
      this.reset();this.id=id;this.answer=answer;
    }
    if(!answer)return false;
    if(this.fired){this.elapsed+=dt;return false;}
    if(!canStart||distance(user,place)>2.63||Math.abs(user.y-place.y)>1.36){this.warm=0;return false;}
    this.warm+=Math.min(.12,dt);
    if(this.warm<.46)return false;
    this.fired=true;
    return true;
  }
}
