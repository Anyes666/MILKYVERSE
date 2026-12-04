import {normalizeParty,type PartyState} from './party.ts';
import {partyOrder,type CharacterId} from './characters.ts';
import {X,Z} from './space.ts';
export interface Progress {
  party:PartyState; version:1; revision:number; stones:string[]; opened:string[]; vines:string[]; fallen:string[];
  found:string[]; chimes:string[]; groveBridge:boolean; rift:boolean; won:boolean; fruit:number; fiber:number;
  harvest:Record<string,number>; checkpoint:{x:number,z:number}; seconds:number; fighting:number; mapRevision:2;
}
type WorldEvent =
  | {type:'party',expected:number,party:PartyState}
  | {type:'rift'|'bridge'|'win'|'eat'}
  | {type:'stone'|'chest'|'vine'|'foe'|'discover'|'chime',id:string}
  | {type:'fruit',id:string,now:number}
  | {type:'checkpoint',x:number,z:number,elapsed:number,combat:number};
export type Change=WorldEvent&{position?:{x:number,z:number}};
export type Outcome={state:Progress,ok:boolean,note:string};
export const initial=():Progress=>({party:normalizeParty(),version:1,revision:0,stones:[],opened:[],vines:[],fallen:[],found:['camp'],chimes:[],groveBridge:false,rift:false,won:false,fruit:1,fiber:0,harvest:{},checkpoint:{x:3,z:-44},seconds:0,fighting:0,mapRevision:2});
function migrate(old?:Partial<Progress>):Progress{
  const s={...initial(),...old};if(old&&old.mapRevision!==2&&old.checkpoint)s.checkpoint={x:X(old.checkpoint.x),z:Z(old.checkpoint.z)};s.mapRevision=2;
  const legacy:CharacterId[]=['frog'];
  if(old&&!old.party){
    if(s.won||s.opened.includes('chest0')||s.stones.length)legacy.push('mouse');
    if(s.won||s.stones.includes('crag'))legacy.push('egg');
    if(s.won||legacy.includes('egg')&&s.stones.includes('grove'))legacy.push('aban');
  }
  s.party=normalizeParty(old?.party,legacy);
  if(old?.party?.order?.length&&Array.isArray(old.party.order)&&s.party.order.every(id=>old.party?.members?.[id]?.hp===0))s.checkpoint={x:3,z:-44};
  return s;
}
export const maxStamina=(s:Progress)=>100+10*s.stones.length;
export function applyChange(previous:Progress,c:Change):Outcome{
  const s=migrate(structuredClone(previous));
  const refuse=(note:string)=>({state:previous,ok:false,note});
  const add=(arr:string[],id:string)=>{if(arr.includes(id))return false;arr.push(id);return true;};
  let note='';
  switch(c.type){
    case 'party':
      if(c.expected!==s.party.revision)return {ok:false,state:s,note:''};
      s.party=normalizeParty(c.party);s.party.revision=c.expected+1;break;
    case 'rift': if(s.rift)return refuse('裂岩入口已经打开');s.rift=true;note='裂岩震开了';break;
    case 'bridge':
      if(s.groveBridge)return refuse('吊桥已经修好');
      if(s.fiber<3)return refuse('修桥需要三束山藤');s.fiber-=3;s.groveBridge=true;note='吊桥已修复 · 捷径开启';break;
    case 'stone':
      if(!['crag','grove','wind'].includes(c.id))return refuse('未知回响石');
      if(c.id==='crag'&&(!s.rift||!s.fallen.includes('warden')))return refuse('先震开裂岩，击退守护兽');
      if(c.id==='grove'&&s.chimes.length<2)return refuse('用角色技能敲响两处风铃 · '+s.chimes.length+'/2');
      if(!add(s.stones,c.id))return refuse('回响已经传至钟庭');
      note=['','远钟浮现一道金纹','远钟开始轻轻震动','三声回响汇合 · 钟庭开启'][s.stones.length];break;
    case 'chest':
      if(c.id==='chest5'&&!s.won)return refuse('守卫还在守护这只木匣');
      if(!add(s.opened,c.id))return refuse('木匣已开启');s.fruit+=2;note='打开木匣 · 蜜果 +2';break;
    case 'vine':
      if(!add(s.vines,c.id))return refuse('已经采过山藤');s.fiber++;note='采得山藤 '+s.fiber+' / 3';break;
    case 'fruit':
      if((s.harvest[c.id]||0)>c.now)return refuse('果实正在生长');s.harvest[c.id]=c.now+180000;s.fruit++;note='采得蜜果 +1';break;
    case 'eat':
      if(s.fruit<1)return refuse('背包里没有蜜果');s.fruit--;note='蜜果恢复了体力与生命';break;
    case 'foe':if(!add(s.fallen,c.id))return refuse('');note='守护者已退去';break;
    case 'chime':if(!['chime-east','chime-west'].includes(c.id)||!add(s.chimes,c.id))return refuse('');note=s.chimes.length===2?'两铃和鸣 · 苔林回响石苏醒':'风铃回应了 · 还剩一处';break;
    case 'discover':if(!add(s.found,c.id))return refuse('');break;
    case 'win':
      if(s.won||s.stones.length!==3||s.party.unlocked.length!==partyOrder.length)return refuse('');s.won=true;add(s.fallen,'boss');s.fruit+=3;note='石钟长鸣 · 回响谷重获安宁';break;
    case 'checkpoint':
      s.checkpoint={x:c.x,z:c.z};s.seconds+=Math.max(0,c.elapsed);s.fighting+=Math.max(0,c.combat);break;
  }
  if(c.position&&Number.isFinite(c.position.x)&&Number.isFinite(c.position.z))s.checkpoint={...c.position};
  s.revision++;return {state:s,ok:true,note};
}
export interface Journal { read():Promise<Progress>; change(c:Change):Promise<Outcome> }
export class MemoryJournal implements Journal{
  state:Progress=initial();
  async read(){return structuredClone(this.state);}
  async change(c:Change){const result=applyChange(this.state,c);this.state=result.state;return result;}
}
export class LocalJournal implements Journal{
  db:IDBDatabase; channel:BroadcastChannel|null;
  constructor(db:IDBDatabase){this.db=db;this.channel=typeof BroadcastChannel==='undefined'?null:new BroadcastChannel(db.name);}
  static async open(name='milkwa.echo-valley.v1'){
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{
      const req=indexedDB.open(name,1);
      req.onupgradeneeded=()=>req.result.createObjectStore('adventure');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      req.onblocked=()=>reject(new Error('存档正由另一个旧版本页面使用'));
    });
    return new LocalJournal(db);
  }
  async read(){
    return new Promise<Progress>((resolve,reject)=>{
      const r=this.db.transaction('adventure').objectStore('adventure').get('main');
      r.onsuccess=()=>resolve(migrate(r.result));r.onerror=()=>reject(r.error);
    });
  }
  async change(c:Change){
    return new Promise<Outcome>((resolve,reject)=>{
      const tx=this.db.transaction('adventure','readwrite'), store=tx.objectStore('adventure'),get=store.get('main');
      let result:Outcome;
      get.onsuccess=()=>{result=applyChange(get.result||initial(),c);if(result.ok)store.put(result.state,'main');};
      tx.oncomplete=()=>{if(result.ok)this.channel?.postMessage(result.state.revision);resolve(result);};
      tx.onabort=()=>reject(tx.error||new Error('存档事务中断'));tx.onerror=()=>reject(tx.error);
    });
  }
  close(){this.channel?.close();this.db.close();}
}
