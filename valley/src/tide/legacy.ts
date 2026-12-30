import {solidAt,type Valley,type Point} from '../world.ts';
import type {Adventure} from '../simulation.ts';
import type {PartyState} from '../party.ts';
import {isCharacter} from '../characters.ts';
import type {Site} from '../field/survey.ts';

type Ticket={slot:number;site:string;x:number;y:number;z:number};
type Page={payload:string;phase:'enter'|'playing'|'return';at:number};
type NativeSite={takePierSite?:(slot:number)=>string|null;stagePierParty?:(slot:number,value:string)=>boolean};
type Lineup=Pick<PartyState,'order'|'active'|'unlocked'>;
export type Visit={entry?:Ticket;leave:(lineup?:Lineup)=>void};

// No currency, battle stats, recruitment flags or edit capability cross the
// boundary. Only a valid, committed roster can become a read-only reference.
export function partyReference(lineup?:Lineup){
  if(!lineup)return;
  const {order,active,unlocked}=lineup;
  if(!Array.isArray(order)||!Array.isArray(unlocked)||order.length<1||order.length>4||
    new Set(order).size!==order.length||!order.includes(active)||
    !order.every(id=>isCharacter(id)&&unlocked.includes(id)))return;
  return {order:[...order],active};
}

// The query only identifies the host and journal. Coordinates come from the
// calling Activity or the tab that just left Unity, never a bookmark or URL.
export function takeVisit(query:URLSearchParams,slot:number,native:boolean):Visit|undefined{
  if(query.has('trial')||query.toString()!=='journey='+slot+'&legacy=1'||![1,2,3].includes(slot))return;
  const key='milk.tide.link.'+slot;
  try{
    const page:Page|null=native?null:JSON.parse(sessionStorage.getItem(key)??'null');
    if(!native&&(!page||!['enter','playing'].includes(page.phase)||
      (page.phase==='enter'&&!(Math.abs(Date.now()-page.at)<600000))))return;
    const payload=native?(window.EchoDisplay as NativeSite|undefined)?.takePierSite?.(slot):page?.payload;
    if(!payload||payload.length>512)return;
    const resume=payload==='resume'&&native;
    const site:Ticket|undefined=resume?undefined:JSON.parse(payload);
    if(!resume&&(!site||site.slot!==slot||typeof site.site!=='string'||
       ![site.x,site.y,site.z].every(Number.isFinite)))return;
    const entry=page?.phase==='playing'?undefined:site;
    if(page)sessionStorage.setItem(key,JSON.stringify({...page,phase:'playing'}));
    return {entry,leave(lineup){
      const party=partyReference(lineup);
      if(native){
        const bridge=window.EchoDisplay as NativeSite|undefined;
        if(party&&bridge?.stagePierParty&&!bridge.stagePierParty(slot,JSON.stringify(party)))throw Error('party staging');
        location.replace('./return-to-pier?journey='+slot);return;
      }
      const active:Page|null=JSON.parse(sessionStorage.getItem(key)??'null');
      if(active?.phase!=='playing'||active.payload!==payload)throw Error('stale visit');
      sessionStorage.setItem(key,JSON.stringify({phase:'return',payload,party,at:Date.now()}));
      try{location.replace('tide/?road=west&journey='+slot);}
      catch(e){sessionStorage.setItem(key,JSON.stringify(active));throw e;}
    }};
  }catch{return;}
}

function clear(world:Valley,p:Point,sim:Adventure){
  if(!world.canTraverse(p.x,p.z)||!sim.festival.safeFloor(p))return false;
  const y=world.floor(p.x,p.z,Infinity,sim.save.groveBridge);
  return world.nearby(p.x,p.z).every(q=>!solidAt(q,y)||Math.hypot(p.x-q.x,p.z-q.z)>=q.c+.29);
}

// Unity and the old world have slightly different wall footprints. Keep
// the entry point when possible, otherwise find a clear approach inside
// the same interaction radius. The original return point never changes.
export function arrive(sim:Adventure,sites:readonly Site[],entry:Ticket){
  const {world}=sim,camp=entry.site==='camp';
  const anchor=camp?world.places.get('camp'):sites.find(s=>s.id===entry.site);
  const target=camp?world.places.get('table'):anchor;
  if(!anchor||!target||Math.hypot(entry.x-anchor.x,entry.z-anchor.z,entry.y-anchor.y)>(camp?4:3.16))return;
  const suitable=(p:Point)=>Math.hypot(p.x-target.x,p.z-target.z)<(camp?2.75:3.151)&&
    Math.abs(world.floor(p.x,p.z,Infinity,sim.save.groveBridge)-target.y)<2.8&&clear(world,p,sim);
  let approach:Point|undefined=suitable(entry)?entry:undefined;
  for(let i=0;i<96&&!approach;i++){
    const a=i*Math.PI/8,r=[1.85,2.4,1.3,.65,2.7,0][Math.floor(i/16)];
    const p={x:target.x+r*Math.sin(a),z:target.z-r*Math.cos(a)};
    if(suitable(p))approach=p;
  }
  if(!approach)return;
  sim.teleport(approach);
  sim.hero.yaw=Math.atan2(target.x-approach.x,target.z-approach.z);
  return target;
}

export function homeButton(hud:HTMLElement,leave:()=>void){
  const button=document.createElement('button');
  button.id='returnToTide';button.type='button';button.textContent='保存并返回主世界';
  button.style.cssText='pointer-events:auto;position:absolute;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);height:clamp(36px,5vh,48px);padding:0 15px;border:1px solid #ffdf99;border-radius:21px;background:#102b40ea;color:#fff4da;font:600 clamp(12px,1.25vw,16px)/1.2 sans-serif;white-space:nowrap;box-shadow:0 2px 8px #071a2b6b';
  button.onclick=leave;
  hud.append(button);
  return button;
}
