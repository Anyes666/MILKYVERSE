import data from '../art/party-moves.json' with {type:'json'};

export const partyOrder=['frog','mouse','egg','aban'] as const;
export type CharacterId=typeof partyOrder[number];
export type ComboSlot='light'|'follow'|'finish';
export interface Timing {clip:string;frames:number;hit:number;second?:number}
export interface Strike extends Timing {damage:number;reach:number;arc:number;push:number}
export interface Character {
  name:string;role:string;attack:string;skill:string;description:string;color:string;
  hp:number;attackPower:number;defense:number;cost:number;burstCooldown:number;burst:string;ultimate:Timing;
  cooldown:number;scale:number;walk:string;dance:string;
  light:Strike;follow:Strike;finish:Strike;cast:Timing;
}
export const characters:Record<CharacterId,Character>=data;
export const isCharacter=(id:string|null):id is CharacterId=>partyOrder.includes(id as CharacterId);
declare const __PARTY_ASSET_VERSIONS__:Record<string,string>;
function assetUrl(file:string){
  const digest=typeof __PARTY_ASSET_VERSIONS__==='undefined'?undefined:__PARTY_ASSET_VERSIONS__[file];
  return 'assets/'+file+(digest?'?v='+digest:'');
}
export const characterModel=(id:CharacterId)=>assetUrl('party-'+id+'.glb');
export const portrait=(id:CharacterId)=>assetUrl('portrait-'+id+'.webp');
export const comboSlot={JabL:'light',JabR:'follow',Bash:'finish'} as const;
export const isStrike=(name:string):name is keyof typeof comboSlot=>Object.hasOwn(comboSlot,name);
export function clipName(id:CharacterId,slot:string){
  const c=characters[id];
  if(isStrike(slot))return c[comboSlot[slot]].clip;
  if(slot==='Burst')return c.ultimate.clip;
  if(slot==='Charged')return c.finish.clip;
  if(slot==='Slam')return c.cast.clip;
  if(slot==='Run')return c.walk;
  if(slot==='Groove')return c.dance;
  return slot;
}
