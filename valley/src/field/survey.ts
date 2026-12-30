import type {Valley,Place,Point} from '../world.ts';
import {distance,solidAt} from '../world.ts';
import {streetStops,streetSolids} from '../street/addresses.ts';
import {meetingSites} from '../voyage/meetingSites.ts';
import {paths} from '../walkNotes.ts';
import {characters,partyOrder,type CharacterId} from '../characters.ts';
import {stations} from '../voyage/levels.ts';
import {plays} from '../breeze/route.ts';

export type SiteCategory='story'|'shop'|'lamp'|'rain'|'breeze'|'morning'|'meet'|'bond'|'mist';
export type Site=Place&{category:SiteCategory;index:number;actor?:CharacterId;tag:string};
export type Mark=[number,number];
// Actual human-scale landmarks, in game metres. Each chapter is a walk through four addresses.
// The inn and the table are visited twice. The last kitchen is on the south side of the inn.
export const chapterAddresses:readonly Mark[]=[
  [25,-30],[-21,-24],[-32,9],[16,-10],
  [18,117],[-17,135],[-40,176],[-12,202],
  [162,164],[211,120],[258,94],[289,127],
  [-209,250],[-245,243],[-284,265],[-303,303],
  [-186,42],[-256,36],[-306,24],[-333,62],
  [40,245],[68,263],[104,294],[120,326],
  [-32,33],[-46,52],[-88,66],[-76,100],
  [240,240],[282,245],[320,259],[332,300],
  [-206,153],[-259,158],[-281,183],[-304,205],
  [-59,469],[-119,484],[-175,514],[-114,466],
  [50,470],[83,492],[110,520],[87,535],
  [118,-81],[78,-75],[30,-73],[12,-47]
];
const storyAreas=['溪边营地','暖汤埠','花钟东坡','紫夜关','裁缝山','听星台','水帘林','东岭环线','星灯山','霜冠山麓','玄月湖岸','明天街'];
export const gustAddresses:Mark[]=[[22,96],[-23,254],[-159.25,85.25],[6,202],[142,143],[277,143.5],[-278,301],[16,252],[-14,100]];
const lampAddresses:Mark[]=[[2,-24],[-23,-1],[-47,-18],[35,-36],[49,151],[29,-52]];
const rainAddresses:Mark[]=[[20,-20],[131,166],[2,1],[-12,-46],[-120,64],[-26,213],[39,228],[-138,17],[-213,234],[67,141]];
const guests=['sunny','eve','verna','peach','aster','shiori','mio','milu','serenna','mouse'] as const;
const lampText=['一盏歪灯','漏水的纸船','退回的家书','把桌子搬出去','巡灯夜航','奶花灯摊'];
const lampCast=['ember','brook','gale','moss'] as const;
export const stopsOf=(sites:readonly Site[],category:SiteCategory)=>sites.filter(s=>s.category===category);
export function district(p:Point){
  if(p.z< -63)return p.x>=12&&p.x<150&&p.z>-133?'明天街':'南湾海岸';
  if(p.z>458)return p.x<0?'霜冠山麓':'玄月湖岸';
  if(p.x< -229)return p.z<98?'裁缝山':p.z<222?'星灯山':'紫夜关';
  if(p.x>224)return p.z<208?'花钟东坡':'东岭环线';
  if(p.z>381)return '回响钟庭';
  if(p.z>270)return p.x>24?'听星台':'北岭松径';
  if(p.z>194)return p.x<-75?'奶花苔林':p.x>123?'风口孤台':'苔林北桥';
  if(p.x< -113)return p.z<12?'白花浅坡':p.z<117?'水车磨坊':'蓝瓷窑';
  if(p.x>96)return p.z>76?'风琴驿':'南风草甸';
  if(p.z>132)return p.x<0?'苔色门廊':'金盏草甸';
  if(p.z>71)return '暖汤埠';
  if(p.z>4)return p.x<0?'水帘邮局':'南风草甸';
  return p.x<-40?'飞信花径':'溪边营地';
}
const cached=new WeakMap<Valley,Site[]>();
export function layOut(world:Valley):Site[]{
  const ready=cached.get(world);if(ready)return ready;
  const sites:Site[]=[];
  const occupied=[...world.places.values()].filter(p=>!['fruit','mushroom','vine'].includes(p.kind));
  world.addObstacles(streetSolids(world));
  const add=(s:Site)=>{sites.push(s);occupied.push(s);world.places.set(s.id,s);};
  const fix=(category:SiteCategory,index:number,id:string,t:string,tag:string,p:Point,actor?:CharacterId)=>{
    const {x,z}=p;add({id,title:t,kind:category==='shop'?'shop':'field',x,z,y:world.ground(x,z),tag,category,index,actor});
  };
  streetStops(world).forEach((s,i)=>fix('shop',i,s.id,s.title,'明天街',s));
  meetingSites.forEach((s,i)=>fix('meet',i+1,'meet-'+(i+1),s.name,'两个人的脚印',s));
  function near([x,z]:Mark,clear:number,radius:number){
    // Spiral candidates stay within sight of their authored landmark. Prefer a
    // broad, level approach from the south for dialogue and physical instruments.
    let best:Point|undefined,least=Infinity;
    for(let n=0;n<223;n++){
      const r=n===0?0:radius*Math.sqrt(n/222),a=n*2.399963229728653;
      const u=Math.round((x+Math.sin(a)*r)*4)/4,v=Math.round((z+Math.cos(a)*r)*4)/4;
      if(!world.canTraverse(u,v)||world.deep(u,v))continue;
      const y=world.ground(u,v);
      let gap=10;
      for(const q of world.nearby(u,v))if(solidAt(q,y))gap=Math.min(gap,Math.hypot(u-q.x,v-q.z)-q.c);
      for(const q of world.data.platforms)gap=Math.min(gap,Math.hypot(u-q.x,v-q.z)-q.r);
      for(const s of occupied)gap=Math.min(gap,Math.hypot(u-s.x,v-s.z)-(s.kind==='field'?2.2:.68));
      if(gap<1.2)continue;
      let slope=0;
      for(const [dx,dz] of surround){
        if(!world.canTraverse(u+dx,v+dz)||world.deep(u+dx,v+dz)){slope=99;break;}
        slope=Math.max(slope,Math.abs(y-world.ground(u+dx,v+dz)));
      }
      if(slope>2)continue;
      const cost=r+Math.max(0,clear-gap)*3.7+Math.max(0,slope-.25)*7;
      if(cost<least){best={x:u,z:v};least=cost;}
      if(least<=r)break;
    }
    if(!best)throw new Error('地点不能落在可走地面 '+x+' / '+z);
    return best;
  }
  chapterAddresses.forEach((p,i)=>{
    const s=stations[i];
    // Both approach roads pass through gaps between old rock formations.
    // Retain the surveyed doorways as the surrounding relief is refined.
    const spot=i===13?{x:-246.75,z:239.75}:i===28?{x:237.75,z:245}:near(p,5.4,16);
    fix('story',i+1,'story-'+(i+1),s.place,storyAreas[i>>2],spot,s.lead);
  });
  gustAddresses.forEach((p,i)=>fix('breeze',i+1,'breeze-'+(i+1),plays[i].title,plays[i].site,i===2||i===5?{x:p[0],z:p[1]}:near(p,5,14),plays[i].pair[0]));
  lampAddresses.forEach((p,i)=>fix('lamp',i,'lamp'+i,lampText[i],i<4?'星灯旧事':i===4?'巡灯':'星灯邀约',near(p,2.4,9),lampCast[i]));
  rainAddresses.forEach((p,i)=>fix('rain',i,'rain-'+(i===9?'meadow':guests[i]),i===9?'追雨场':characters[guests[i]].name,i===9?'借招 · 纸鱼':i<5?'借一场晴':'远客来信',near(p,2.8,10),guests[i]));
  for(const [i,k] of ['well','key','train'].entries())
    fix('morning',i,'morning-'+k,['井底的门','一把家门钥匙','头班车'][i],'晨间',near(([[32,-15],[28,-44],[133,-99]] as Mark[])[i],4.5,11));
  fix('meet',0,'meet-0','第一双脚印','两个人的脚印',meetingSites[0],'sunny');
  for(const [i,who] of partyOrder.entries()){
    const base=world.places.get(paths[who].site)!;
    const pos=near([base.x,base.z],2.4,17);
    fix('bond',i,'bond-'+who,characters[who].name+'的心事','同行故事',pos,who);
    // Both addresses share one person. The choice happens by their side.
    fix('mist',i,'mist-'+who,characters[who].name+'的雾窗','雾窗借一笔',pos,who);
  }
  cached.set(world,sites);return sites;
}
const surround:Mark[]=[[1.7,0],[-1.7,0],[0,1.7],[0,-1.7],[1,-2.9],[-1,-2.9]];
export function nearestOf(p:Point,q:readonly Site[]){let best:Site|undefined,d=Infinity;for(const s of q){const e=distance(p,s);if(e<d){best=s;d=e;}}return best;}
