import {rest,type Orders} from '../../src/voyage/base.ts';
import type {Loom} from '../../src/voyage/loom/rules.ts';

// Remember the pair before fog rolls in. No peeking at a covered seal.
const memory=new WeakMap<Loom,{landed:number;left:boolean}>();
export function pilot(game:Loom):Orders{
  const input=rest();
  if(game.status!=='playing'||game.armed!==undefined)return input;
  if(!game.covered&&memory.get(game)?.landed!==game.landed){
    const {moon,lamps,gates}=game.ripple;
    let left=lamps[0]===moon;
    for(let i=0;i<=game.knot;i++)if(gates[i].cross)left=!left;
    if(game.target.different)left=!left;
    memory.set(game,{landed:game.landed,left});
  }
  const recall=memory.get(game);
  if(recall?.landed===game.landed&&game.target.distance-game.travel<=18){
    input.tap={u:recall.left?.23:.77,v:game.mid?.62:.86};
  }
  return input;
}
