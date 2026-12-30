import {characters,isCharacter,partyOrder,type CharacterId} from './characters.ts';

export interface CharacterRuntime {
  hp:number; energy:number; skillCd:number; burstCd:number; mastery:number;
}
export interface PartyState {
  revision:number; unlocked:CharacterId[]; order:CharacterId[]; active:CharacterId;
  members:Record<CharacterId,CharacterRuntime>;
}
const numberIn=(v:unknown,defaultValue:number,max:number)=>
  typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,v)):defaultValue;
export const skillLevel=(m:CharacterRuntime)=>1+Math.min(2,Math.floor(m.mastery/5));
export const swapDelay=.6;
export function normalizeParty(raw?:Partial<PartyState>|null,legacy:CharacterId[]=['frog']):PartyState {
  const ids=(list:unknown):CharacterId[]=>Array.isArray(list)?[...new Set(list.filter(id=>typeof id==='string'&&isCharacter(id)))]:[];
  const unlocked=partyOrder.filter(id=>id==='frog'||ids(raw?raw.unlocked:legacy).includes(id));
  let order=ids(raw?raw.order:unlocked).filter(id=>unlocked.includes(id)).slice(0,4);
  if(!order.length)order=['frog'];
  const members={} as PartyState['members'];
  for(const id of partyOrder){
    const p=characters[id],m=raw?.members?.[id];
    members[id]={hp:numberIn(m?.hp,p.hp,p.hp),energy:numberIn(m?.energy,0,p.cost),
      skillCd:numberIn(m?.skillCd,0,p.cooldown),burstCd:numberIn(m?.burstCd,0,p.burstCooldown),
      mastery:Math.floor(numberIn(m?.mastery,0,10))};
  }
  let active=raw?.active&&order.includes(raw.active)&&members[raw.active].hp>0?raw.active:order.find(id=>members[id].hp>0);
  if(!active){active=order[0];for(const id of order)members[id].hp=characters[id].hp;}
  return {revision:Math.floor(numberIn(raw?.revision,0,Number.MAX_SAFE_INTEGER)),unlocked,order,active,members};
}
export class PartyManager {
  state:PartyState; switchCd=0;
  constructor(initial:PartyState){this.state=normalizeParty(initial);}
  get id(){return this.state.active;}
  get current(){return this.state.members[this.id];}
  tick(dt:number){
    this.switchCd=Math.max(0,this.switchCd-dt);
    for(const m of Object.values(this.state.members)){
      m.skillCd=Math.max(0,m.skillCd-dt);m.burstCd=Math.max(0,m.burstCd-dt);
    }
  }
  select(id:CharacterId,automatic=false){
    if(!this.state.order.includes(id)||this.state.members[id].hp<=0)return false;
    if(id===this.id)return true;
    if(!automatic&&this.switchCd>1e-6)return false;
    this.state.active=id;this.switchCd=swapDelay;return true;
  }
  configure(order:CharacterId[]){
    if(!order.length||order.length>4||new Set(order).size!==order.length||order.some(id=>!this.state.unlocked.includes(id)))return false;
    const living=order.find(id=>this.state.members[id].hp>0);
    if(!living)return false;
    this.state.order=[...order];
    if(!order.includes(this.id))this.select(living,true);
    return true;
  }
  recruit(id:CharacterId){
    if(this.state.unlocked.includes(id))return false;
    // The collection keeps its gallery order before and after a reload.
    // Pull history and the user's four combat slots keep their own order.
    this.state.unlocked=partyOrder.filter(who=>who===id||this.state.unlocked.includes(who));
    if(this.state.order.length<4)this.state.order.push(id);
    return true;
  }
  restore(){
    for(const id of this.state.unlocked)this.state.members[id].hp=characters[id].hp;
  }
}

