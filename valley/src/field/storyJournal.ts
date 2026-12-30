import type {CharacterId} from '../characters.ts';
import type {Activity,Leg} from '../voyage/base.ts';
import {sameMission,type JourneyMark,type Order,type Voyage} from '../voyage/book.ts';
import {endMeter} from '../voyage/report.ts';
import type {FieldContext} from './live.ts';

// Fill vacant seats from this journal, keeping the order the player brought
// to the site. Neither substitutes nor invited leaders join the walking party.
export function riders(v:Voyage,order:readonly CharacterId[]){
  return [...new Set([...order,...v.team])].slice(0,4);
}

export function arrival(a:Activity){
  const {stars,score,starTip}=endMeter(a);
  const mark:JourneyMark={stars,score,frames:a.ticks,team:a.leg.party.map(x=>x.id),
    resting:a.leg.resting,favor:a.handover};
  return {mark,starTip};
}

export type Written='ok'|'conflict'|'error';
export async function writeStory(ctx:FieldContext,request:Order,expected:number,leg?:Leg):Promise<Written>{
  const g=ctx.ui.sim;
  if(g.deskBusy)return 'error';
  g.deskBusy=true;
  try{
    await g.settle();
    let out=await g.journal.change({type:'voyage',request,expected});
    // An unrelated story may have advanced in a second window. Only a
    // first passage with identical actors, training and route can be rebased.
    if(!out.ok&&leg&&(request.do==='finish'||request.do==='door')&&
       out.state.voyage.revision>expected&&sameMission(out.state.voyage,leg)){
      out=await g.journal.change({type:'voyage',request,expected:out.state.voyage.revision});
    }
    if(out.state.party.revision>g.party.state.revision){
      g.accept(out.state);
      try{
        await g.ensureActors(out.state.party.unlocked);
        g.accept(out.state,true);
      }catch{
        if(!ctx.signal.aborted)ctx.ui.note('进度已同步，队伍模型暂时没能载入。');
      }
    }else g.accept(out.state,true);
    return out.ok?'ok':'conflict';
  }catch(error){
    console.warn('同行存档',error);
    return 'error';
  }finally{g.deskBusy=false;}
}
