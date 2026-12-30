import {readVoyage,voyageEvent,type VoyageEvent,type Voyage} from './voyage/book.ts';
import {readStars,starEvent,type StarEvent,type StarBook} from './starBook.ts';
import {normalizeParty,type PartyState} from './party.ts';
import {readLantern,lanternEvent,type LanternEvent,type LanternState} from './lantern.ts';
import {founders,type CharacterId} from './characters.ts';
import {picnicState,picnicEvent,type Picnic,type PicnicEvent} from './picnic.ts';
import {postProgress,postEvent,type Mail,type MailEvent} from './postmark.ts';
import {knownFriends,herdMember} from './companions.ts';
import {X,Z} from './space.ts';
import {flow,score,freshSupper,readSupper,ritual,type Ritual,type Supper} from './supper.ts';
export interface Progress {
  lantern:LanternState;
  stars:StarBook;
  voyage:Voyage;
  friends:string[];bloom:string[];mail:Mail;
  picnic:Picnic;supper:Supper;party:PartyState; version:1; revision:number; stones:string[]; opened:string[]; vines:string[]; fallen:string[];
  found:string[]; chimes:string[]; groveBridge:boolean; rift:boolean; won:boolean; fruit:number; fiber:number;
  harvest:Record<string,number>; checkpoint:{x:number,z:number}; seconds:number; fighting:number; mapRevision:2;
}
type WorldEvent = VoyageEvent|StarEvent|LanternEvent|Ritual|PicnicEvent|MailEvent
  | {type:'water'|'harvest',id:string,now:number}
  | {type:'share',id:string,atCamp:boolean}
  | {type:'party',expected:number,party:PartyState}
  | {type:'rift'|'bridge'|'win'|'eat'}
  | {type:'stone'|'chest'|'vine'|'foe'|'discover'|'chime',id:string}
  | {type:'fruit',id:string,now:number}
  | {type:'checkpoint',x:number,z:number,elapsed:number,combat:number};
export type Change=WorldEvent&{position?:{x:number,z:number}};
export type Outcome={state:Progress,ok:boolean,note:string};
export const initial=():Progress=>({voyage:readVoyage(),stars:readStars(),lantern:readLantern(),friends:[],bloom:[],mail:postProgress(),picnic:picnicState(),supper:freshSupper(),party:normalizeParty(),version:1,revision:0,stones:[],opened:[],vines:[],fallen:[],found:['camp'],chimes:[],groveBridge:false,rift:false,won:false,fruit:1,fiber:0,harvest:{},checkpoint:{x:3,z:-44},seconds:0,fighting:0,mapRevision:2});
function migrate(old?:Partial<Progress>):Progress{
  const s={...initial(),...old};if(old&&old.mapRevision!==2&&old.checkpoint)s.checkpoint={x:X(old.checkpoint.x),z:Z(old.checkpoint.z)};s.mapRevision=2;
  s.friends=knownFriends(old?.friends,s.fallen);
  s.bloom=knownFriends(old?.bloom,s.friends);
  s.picnic=picnicState(old?.picnic);
  s.mail=postProgress(old?.mail);
  s.supper=readSupper(old?.supper,s.stones,s.won);
  const legacy:CharacterId[]=['frog'];
  if(old&&!old.party){
    if(s.won||s.opened.includes('chest0')||s.stones.length)legacy.push('mouse');
    if(s.won||s.stones.includes('crag'))legacy.push('egg');
    if(s.won||legacy.includes('egg')&&s.stones.includes('grove'))legacy.push('aban');
  }
  s.party=normalizeParty(old?.party,legacy);
  s.lantern=readLantern(old?.lantern,s.party.unlocked);
  s.voyage=readVoyage(old?.voyage);
  s.stars=readStars(old?.stars,s.party.unlocked,s.voyage);
  if(old?.party?.order?.length&&Array.isArray(old.party.order)&&s.party.order.every(id=>old.party?.members?.[id]?.hp===0))s.checkpoint={x:3,z:-44};
  return s;
}
export const maxStamina=(s:Progress)=>100+10*s.stones.length+2*s.supper.memories.length+(s.supper.lookout?6:0)+4*s.picnic.tracks.filter(t=>t>0).length+2*s.mail.best.filter(Boolean).length;
export function applyChange(previous:Progress,c:Change):Outcome{
  return applyPrepared(previous,c,migrate(structuredClone(previous)));
}
function applyPrepared(previous:Progress,c:Change,s:Progress):Outcome{
  const refuse=(note:string)=>({state:migrate(structuredClone(previous)),ok:false,note});
  const add=(arr:string[],id:string)=>{if(arr.includes(id))return false;arr.push(id);return true;};
  let note='';
  switch(c.type){
    case 'voyage':
      if(!voyageEvent(s.voyage,c))return refuse('旅程已更新，请确认当前站和队伍');
      break;
    case 'rainChapter':case 'rainInvite':case 'rainThread':case 'rainClear':case 'catchClear':
      if(!starEvent(s,c))return refuse('小笺已有新记录，请再看一眼');
      break;
    case 'nightReward':case 'inviteHome':case 'lanternDraw':
      if(!lanternEvent(s,c))return refuse('请刷新星灯会后重试');
      break;
    case 'stamp':case 'mail':case 'sendMail':case 'readMail':
      if(!postEvent(s,c))return refuse('');
      break;
    case 'water':
      if(!s.friends.includes(c.id)||!add(s.bloom,c.id))return refuse('');
      note='果核发芽了 · 第一批果子熟了';break;
    case 'harvest': {
      const key='orchard-'+c.id;
      if(!s.bloom.includes(c.id)||!Number.isFinite(c.now)||(s.harvest[key]||0)>c.now)return refuse('');
      s.fruit+=2;s.harvest[key]=c.now+180000;note='守护兽送的蜜果 +2';break;
    }
    case 'share': {
      // In the wild, a successful reply retires the beast and spends a fruit
      // in the SAME transaction. Only a retired visitor may eat at camp.
      if(!herdMember(c.id)||s.friends.includes(c.id)||c.atCamp!==s.fallen.includes(c.id))return refuse('');
      if(s.fruit<1)return refuse('还差一颗蜜果，树旁有熟果');
      s.fruit--;s.friends.push(c.id);add(s.fallen,c.id);
      break;
    }
    case 'party':
      if(c.expected!==s.party.revision)return {ok:false,state:s,note:''};
      s.party=normalizeParty(c.party);s.party.revision=c.expected+1;break;
    case 'rift': if(s.rift)return refuse('裂岩入口已经打开');s.rift=true;note='裂岩震开了';break;
    case 'bridge':
      if(s.groveBridge)return refuse('吊桥已经修好');
      if(s.fiber<3)return refuse('修桥需要三束山藤');s.fiber-=3;s.groveBridge=true;note='吊桥已修复 · 捷径开启';break;
    case 'stone':
      if(!['crag','grove','wind'].includes(c.id))return refuse('未知回响石');
      if(c.id==='crag'&&(!s.rift||!s.fallen.includes('warden')))return refuse('震开裂岩，让守护兽让路');
      if(c.id==='grove'&&s.chimes.length<2)return refuse('用角色技能敲响两处风铃 · '+s.chimes.length+'/2');
      if(c.id==='crag'&&flow(s.supper)<3)return refuse('先让瀑布的水流过三只碗，到达磨坊');
      if(c.id==='grove'&&s.supper.song<score.length)return refuse('在林间谱架听曲，走到碗边敲出回家歌');
      if(c.id==='wind'&&!s.supper.wind)return refuse('从风口起飞，滑翔穿过两道风环');
      if(!add(s.stones,c.id))return refuse('回响已经传至钟庭');
      note=['','远钟浮现一道金纹','远钟开始轻轻震动','三声回响汇合 · 等四位伙伴上山'][s.stones.length];break;
    case 'chest':
      if(c.id==='chest5'&&!s.won)return refuse('守卫还在守护这只木匣');
      if(!add(s.opened,c.id))return refuse('木匣已开启');s.fruit+=2;note=c.id==='chest0'?'找到阿鼠的信 · 蜜果 +2':'打开木匣 · 蜜果 +2';break;
    case 'vine':
      if(!add(s.vines,c.id))return refuse('已经采过山藤');s.fiber++;note='采得山藤 '+s.fiber+' / 3';break;
    case 'fruit':
      if((s.harvest[c.id]||0)>c.now)return refuse('果实正在生长');s.harvest[c.id]=c.now+180000;s.fruit++;note='采得蜜果 +1';break;
    case 'eat':
      if(s.fruit<1)return refuse('背包里没有蜜果');s.fruit--;note='蜜果恢复了体力与生命';break;
    case 'foe':if(!add(s.fallen,c.id))return refuse('');note='守护者已退去';break;
    case 'chime':if(!['chime-east','chime-west'].includes(c.id)||!add(s.chimes,c.id))return refuse('');note=s.chimes.length===2?(s.supper.song===score.length?'两铃和鸣 · 去唤醒苔林石':'两铃和鸣 · 还要接上林间的回家歌'):'风铃回应了 · 还剩一处';break;
    case 'discover':if(!add(s.found,c.id))return refuse('');break;
    case 'win':
      if(s.won||s.stones.length!==3||!founders.every(id=>s.party.unlocked.includes(id)))return refuse('');s.won=true;add(s.fallen,'boss');s.fruit+=3;note='';break;
    case 'checkpoint':
      s.checkpoint={x:c.x,z:c.z};s.seconds+=Math.max(0,c.elapsed);s.fighting+=Math.max(0,c.combat);break;
    case 'catch':case 'cook':case 'rescue':case 'pet':case 'bounce':case 'encore':case 'duet':case 'sail':case 'wear':case 'firefly':case 'echo':case 'dusk':{
      const message=picnicEvent(s,c);if(message===null)return refuse('');
      if(c.type==='dusk')s.bloom=[...s.friends];
      note=message;break;
    }
    default:{
      const message=ritual(s,c);
      if(message===null||message===undefined)return refuse('');
      if(c.type==='invite')s.picnic.dusk=true;
      note=message;break;
    }
  }
  if(c.type!=='voyage'&&c.position&&Number.isFinite(c.position.x)&&Number.isFinite(c.position.z))s.checkpoint={...c.position};
  s.revision++;return {state:s,ok:true,note};
}
export interface Journal { read():Promise<Progress>; change(c:Change):Promise<Outcome> }
export class MemoryJournal implements Journal{
  state:Progress=initial();
  async read(){return structuredClone(this.state);}
  async change(c:Change){const result=applyChange(this.state,c);this.state=result.state;return result;}
}
// Older saves may predate invitations. If a paid history is present, a
// lossy repair must never replace the original, even on an autosave.
export class InvitationHistoryError extends Error {
  constructor(){super('邀约记录无法完整核对，已保留原档');}
}
function readStored(raw?:Progress):Progress{
  const s=migrate(raw),paid=raw?.stars?.draws;
  if(paid!==undefined&&(!Array.isArray(paid)||paid.length!==s.stars.draws.length||
      paid.some((id,i)=>id!==s.stars.draws[i])))throw new InvitationHistoryError();
  return s;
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
    return new Promise<Progress|undefined>((resolve,reject)=>{
      const r=this.db.transaction('adventure').objectStore('adventure').get('main');
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    }).then(readStored);
  }
  async change(c:Change){
    return new Promise<Outcome>((resolve,reject)=>{
      const tx=this.db.transaction('adventure','readwrite'), store=tx.objectStore('adventure'),get=store.get('main');
      let result:Outcome;
      get.onsuccess=()=>{
        try{
          // Recheck inside this writer's transaction. Another tab may have saved since read().
          const raw=get.result??initial();
          result=applyPrepared(raw,c,readStored(structuredClone(raw)));
          if(result.ok)store.put(result.state,'main');
        }catch(e){tx.abort();reject(e);}
      };
      tx.oncomplete=()=>{if(result.ok)this.channel?.postMessage(result.state.revision);resolve(result);};
      tx.onabort=()=>reject(tx.error||new Error('存档事务中断'));tx.onerror=()=>reject(tx.error);
    });
  }
  close(){this.channel?.close();this.db.close();}
}
