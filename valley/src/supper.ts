/** Persistent facts. Timers, particles and the current flight stay in the simulation. */
import type {MillSide} from './mill.ts';

export const score=[0,2,1,0] as const;
export const voices=['水','叶','风'] as const;
export const directions=['北','东','南','西'];
export const outlets=[1,0,3] as const;
// A recording belongs to a place, never to its order of discovery.
export const stoneVoices:Record<string,string>={
  crag:'水声里有个大嗓门。“都坐到蓝碗里来！我托着，一点儿也不沉。”',
  grove:'四个孩子在碗沿上敲回家歌。岸上有人答了一声，接着，瓷片哗啦一响。',
  wind:'风送来一遍又一遍的警钟。“别往桥上去！水还没退！”'
};
export const keepsakes=[
  ['一小截红绳','阿鼠','这是桥上的结。涨水那天我剪开邮袋，拿绳子把咱们四个拴在一起。'],
  ['抹着果酱的石片','果果','桌子摇晃，他每回都掰一小块自己的鼓边来垫桌腿。'],
  ['裂开的木哨','呼呼','我朝水里吹了三声。山顶回了一声，接着就听见大脚丫啪嗒啪嗒跑下来了。'],
  ['退回的邀请函','阿鼠','收件人，山顶那位。退件原因，手太大，伸不进信箱。'],
  ['一个瓷耳朵','奶蛋','你看，碗的把手。那晚我紧紧抱住它，以为自己坐在船里。'],
  ['晒歪的围裙','哞哞','一整幅帐篷布才够他穿。给他做饭？一直是他给我们做饭。'],
  ['最小的一双筷子','奶蛙','他说，筷子再短也够给你夹最后一颗丸子。啊……我那时只有这么高。'],
  ['铜补丁的拓片','阿斑','补了五针。四个小手印，最底下还有一只很大的。']
] as const;
export interface Supper {
  spouts:[number,number,number]; song:number; heard:boolean; wind:boolean;
  memories:number[]; rest:string[]; best:number; parcel:'none'|'carrying'|'served';
  lookout:boolean; invited:boolean; dinner:boolean; intro:boolean; mistakes:number;
}
export type Ritual =
 | {type:'orient',index:number,water?:boolean,side?:MillSide}
 | {type:'note',voice:number}
 | {type:'readMusic'|'flight'|'serve'|'parcel'|'lookout'|'invite'|'dinner'|'intro'}
 | {type:'memory',index:number}
 | {type:'record',seconds:number}
 | {type:'rest',id:string};
export const freshSupper=():Supper=>({spouts:[0,3,1],song:0,heard:false,wind:false,memories:[],rest:[],best:0,parcel:'none',lookout:false,invited:false,dinner:false,intro:false,mistakes:0});
export function readSupper(raw:Partial<Supper>|undefined,stones:string[],won:boolean){
  const a=freshSupper();
  if(Array.isArray(raw?.spouts))for(const i of [0,1,2]){
    const v=raw.spouts[i];
    if(Number.isInteger(v)&&v>=0&&v<4)a.spouts[i]=v;
  }
  if(stones.includes('crag'))a.spouts=[...outlets];
  a.heard=!!raw?.heard||stones.includes('grove');
  a.song=stones.includes('grove')?score.length:a.heard&&Number.isInteger(raw?.song)?Math.max(0,Math.min(score.length,raw!.song!)):0;
  a.wind=!!raw?.wind||stones.includes('wind');
  if(Array.isArray(raw?.memories))a.memories=[...new Set(raw.memories.filter(i=>Number.isInteger(i)&&i>=0&&i<keepsakes.length))];
  if(Array.isArray(raw?.rest))a.rest=[...new Set(raw.rest.filter(id=>typeof id==='string'&&/^shelter[0-7]$/.test(id)))];
  a.best=Number.isFinite(raw?.best)&&raw!.best!>0?raw!.best!:0;
  a.mistakes=Number.isSafeInteger(raw?.mistakes)?Math.max(0,raw!.mistakes!):0;
  a.parcel=raw?.parcel==='carrying'||raw?.parcel==='served'?raw.parcel:'none';
  a.lookout=!!raw?.lookout;a.invited=won&&!!raw?.invited;a.dinner=a.invited&&!!raw?.dinner;
  a.intro=!!raw?.intro||stones.length>0;
  return a;
}
export function flow(a:Supper){
  const i=outlets.findIndex((v,i)=>a.spouts[i]!==v);
  return i<0?3:i;
}
export function tableSetting(a:Supper){
  return (a.parcel==='served'?1:0)+(a.best>0?1:0)+Number(a.lookout)+a.memories.length;
}
export function ritual(s:{supper:Supper,won:boolean,fruit:number,fiber:number,groveBridge:boolean},c:Ritual):string|null{
  const a=s.supper;
  switch(c.type){
    case 'intro': if(a.intro)return null;a.intro=true;return '';
    case 'orient':{
      const i=c.index,wet=flow(a);
      if(!Number.isInteger(i)||i<0||i>=outlets.length||i<wet)return null;
      if(c.water&&i!==wet)return null;
      if(c.side!==undefined&&(!Number.isInteger(c.side)||c.side<0||c.side>=directions.length))return null;
      const next=c.water?outlets[i]:c.side??(a.spouts[i]+1)%directions.length;
      if(next===a.spouts[i])return null;
      a.spouts[i]=next;
      const n=flow(a);
      if(n===outlets.length)return '水流进了磨坊，水轮转起来了！';
      if(n>wet)return '流水接上了 · '+n+'/3';
      if(i>wet)return '第 '+(i+1)+' 只碗已转向'+directions[next]+'，等上游来水';
      return '水流朝'+directions[next]+'洒出。沿铜槽找下一处接水口';
    }
    case 'readMusic': if(a.heard)return null;a.heard=true;return '';
    case 'note':{
      if(!a.heard||a.song===score.length||!Number.isInteger(c.voice)||c.voice<0||c.voice>=voices.length)return null;
      if(c.voice===score[a.song]){
        a.song++;
        return a.song===score.length?'林子唱完了这首回家歌':'接上了 · '+a.song+' / 4';
      }
      // A stray water note is also a valid pickup for the next attempt.
      a.song=c.voice===score[0]?1:0;a.mistakes++;
      return a.song?'水声又起头了，下一拍是风':'走调啦。从水纹碗再试一次';
    }
    case 'flight': if(a.wind)return null;a.wind=true;return '两道风环全亮了 · 到孤台唤醒回响石';
    case 'memory':
      if(!Number.isInteger(c.index)||c.index<0||c.index>=keepsakes.length||a.memories.includes(c.index))return null;
      a.memories.push(c.index);return '';
    case 'record':
      if(!Number.isFinite(c.seconds)||c.seconds<=0||a.best>0&&c.seconds>=a.best)return null;
      if(!a.best)s.fruit+=2;
      a.best=c.seconds;return '飞信新纪录 · '+a.best.toFixed(2)+' 秒';
    case 'rest':if(!/^shelter[0-7]$/.test(c.id)||a.rest.includes(c.id))return null;a.rest.push(c.id);return '汤摊点了灯 · 可在地图上随时回访';
    case 'lookout':if(a.lookout)return null;a.lookout=true;return '';
    case 'parcel':if(a.parcel!=='none')return null;a.parcel='carrying';return '接到了热汤 · 送到断桥任一端';
    case 'serve':
      if(a.parcel!=='carrying')return null;
      a.parcel='served';s.fruit+=2;
      if(!s.groveBridge)s.fiber+=3;
      return '桥工喝上热汤了 · '+(s.groveBridge?'蜜果 +2':'得到山藤 3 束和蜜果 2 颗');
    case 'invite': if(!s.won||a.invited)return null;a.invited=true;return '';
    case 'dinner':if(!s.won||!a.invited||a.dinner)return null;a.dinner=true;return '';
  }
}
