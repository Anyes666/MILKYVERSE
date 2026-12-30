import {rest,type Orders} from '../../src/voyage/base.ts';
import {distance,type Spot} from '../../src/voyage/watch/route.ts';
import type {Watch} from '../../src/voyage/watch/rules.ts';

// The driver, like a keyboard, remembers the previous button state. Holding
// attack or skill does not emit a fresh press on every frame.
const buttons=new WeakMap<Watch,{tick:number;order:Orders}>();
export function pilot(w:Watch):Orders{
  const last=buttons.get(w);
  if(last?.tick===w.ticks)return {...last.order};
  const input=choose(w);
  const before=last&&last.tick===w.ticks-1?last.order:rest();
  input.press=input.act&&!before.act;input.cast=input.skill&&!before.skill;
  input.evade=input.dash&&!before.dash;
  buttons.set(w,{tick:w.ticks,order:{...input}});
  return input;
}
// Use the same positions, warning colour and skill meter as the player.
function choose(w:Watch):Orders{
  const input=rest();
  function seek(p:Spot,stop:number){
    const d=distance(p,w.lead);
    if(d<=stop)return;
    input.x=(p.x-w.lead.x)/d;
    input.z=(p.z-w.lead.z)/d;
  }
  if(!w.hp){seek(w.light,.8);input.act=true;return input;}
  const guest=w.guests[0];
  const foes=[...w.foes].sort((a,b)=>distance(w.lead,a)-distance(w.lead,b));
  const f=foes[0];
  if(f){
    input.act=true;
    if(w.canCounter&&!w.dodge)input.dash=true;
    else if(!w.relay&&w.cool[w.slot]>115&&w.ticks%54===0){
      input.slot=(w.slot+1)%4;
    }else if(!w.cool[w.slot]&&distance(f,w.lead)<4.1)input.skill=true;
    seek(f,1.08);
  }else if(guest){
    input.act=true;
    seek(guest,.71);
  }else{
    seek({x:w.light.x,z:w.light.z+6.7},.2);
  }
  return input;
}
