import notes from '../../art/starfall/street-script.json' with {type:'json'};
import type {StarId} from '../characters.ts';
import type {Voyage,Reply} from '../voyage/book.ts';

export type Side=1|2;
export type Speech={who:string;text:string};
export type Address=(typeof notes.acts)[number]&{id:StarId};
export const addresses=notes.acts as Address[];
export const arrival=notes.first,lantern=notes.end;
export const interval=5.6;
export const endX=interval*addresses.length;
export const byStation=(station:number)=>addresses.find(row=>row.station===station);
export const numberOf=(a:Address)=>addresses.indexOf(a);
export const where=(i:number)=>i*interval;
export const nearest=(x:number)=>Math.max(0,Math.min(addresses.length,Math.round(x/interval)));
export type Neighbours=Reply[];
export type StoryPage=Pick<Voyage,'pages'>;

// No second copy of the player's choices. A pending reply has not been mailed yet.
export function streetOf(v?:StoryPage):Neighbours{
  return addresses.map(a=>{
    const reply=v?.pages[a.station]?.reply;
    return reply===1||reply===2?reply:0;
  });
}
export const houses=(s:Neighbours)=>s.filter(x=>x===1||x===2).length;
export function welcome(s:Neighbours,start:number){
  const first=s.findIndex(Boolean);
  const index=addresses.findIndex(a=>a.station===start);
  return index!==-1&&s[index]?index:Math.max(0,first);
}
export function visit(a:Address,side:Side):Speech{return {who:a.who,text:a.lines[2+side]};}
export function describe(a:Address,side:Reply):Speech{return {who:a.who,text:a.lines[side]};}
export function nameOf(i:number){return addresses[i]?.title??'街尾星灯车';}

export const deed:Record<StarId,[string,string,string]>={
  sunny:['勺子压到水面下','兜起阳光','晒干长凳'],
  eve:['按住凭条的纸角','合上花册','用炭笔拓印'],
  verna:['按下黄铜钥匙','带动钟绳','合握转锁'],
  peach:['提起针尖的线','绕过木扣','锁三针'],
  aster:['踩平刹车踏板','推到窗边','挪向副官'],
  shiori:['抬起信箱盖','合拢红心','递进车票'],
  mio:['拉下交班手柄','送去可可','拨慢报站铃'],
  milu:['拽一下灯绳','裹好被子','打开小门'],
  serenna:['擦去一片霜','推开窗扇','拉出木椅']
};
export const silhouette:Record<StarId,number>={
  sunny:0xf9bc52,eve:0xc87b92,verna:0x7c557f,peach:0xf58b76,aster:0x3c83bf,
  shiori:0x505885,mio:0x3e937f,milu:0x94b774,serenna:0x7daed4
};
