import {canWear} from './charms.ts';
import {fishKinds,type Species} from './fishing.ts';
export const diners=[
  {title:'野菌清汤',price:'灶上有野菌',effect:'疾跑更快，少耗三成体力',temp:[.37,.68,.44]},
  {title:'蜜果热露',price:'一颗蜜果',effect:'接住鼓点恢复 12 点生命',temp:[.50,.36,.62]},
  {title:'河鲜浓汤',price:'一尾鱼',effect:'招架或破防后，进攻伤害增加四成',temp:[.54,.79,.38]}
] as const;
export const otters=['小糯','芝麻','卷卷'];
export const flights=['蘑菇林上空','飞过双桥路','直上钟庭坡'];
export interface Picnic {
  charm:number;dusk:boolean;tracks:number[];flies:number[];
  voyages:number[];lamps:number[];perfect:number[];rowing:number[];
  fish:number;catches:number[];largest:number[];soups:number[];meal:number;
  rescued:number[];pet:number;jumps:number[];encore:number;duets:number;
}
export type PicnicEvent=
 | {type:'catch',species:Species,weight:number}
 | {type:'cook',dish:number,stars:number}
 | {type:'rescue'|'pet',id:number}
 | {type:'bounce',route:number,stars:number}
 | {type:'encore',time:number}
 | {type:'echo',stage:number,seconds:number}
 | {type:'dusk',on:boolean}
 | {type:'wear',id:number}
 | {type:'firefly',id:number}
 | {type:'sail',port:number,lamps:number,seconds:number,perfect:number}
 | {type:'duet',points:number};

const three=(data:unknown,cap=999999)=>[0,1,2].map(i=>Array.isArray(data)&&Number.isSafeInteger(data[i])&&data[i]>0?Math.min(cap,data[i]):0);
const valid=(id:number)=>Number.isInteger(id)&&id>=0&&id<3;
export function picnicState(raw?:Partial<Picnic>):Picnic{
  const flies=Array.isArray(raw?.flies)?[...new Set(raw.flies.filter(valid))]:[];
  const rescued=Array.isArray(raw?.rescued)?[...new Set(raw.rescued.filter(valid))]:[];
  const catches=three(raw?.catches),soups=three(raw?.soups,3);
  const tracks=[0,1,2].map(i=>{
    const t=raw?.tracks?.[i];
    return typeof t==='number'&&Number.isFinite(t)&&t>0?t:0;
  });
  const voyages=three(raw?.voyages).slice(0,2);
  const lamps=three(raw?.lamps,14).slice(0,2).map((n,i)=>voyages[i]?n:0);
  const perfect=three(raw?.perfect,14).slice(0,2).map((n,i)=>Math.min(n,lamps[i]));
  const rowing=voyages.map((n,i)=>{
    const seconds=raw?.rowing?.[i];
    return n&&seconds&&Number.isFinite(seconds)&&seconds>0?seconds:0;
  });
  const p:Picnic={charm:0,dusk:raw?.dusk===true,flies,tracks,voyages,lamps,perfect,rowing,fish:Math.min(three([raw?.fish])[0],catches.reduce((a,b)=>a+b,0)),catches,largest:three(raw?.largest),
    soups,meal:soups[raw?.meal??-1]?raw!.meal!:-1,rescued,
    pet:rescued.includes(raw?.pet??-1)?raw!.pet!:-1,jumps:three(raw?.jumps,3),
    encore:Number.isFinite(raw?.encore)&&raw!.encore!>0?raw!.encore!:0,
    duets:three([raw?.duets],100)[0]};
  if(typeof raw?.charm==='number'&&canWear(p,raw.charm))p.charm=raw.charm;
  return p;
}
export function dishAvailable(s:{picnic:Picnic,fruit:number},i:number){
  return i===0||i===1&&s.fruit>0||i===2&&s.picnic.fish>0;
}
export function picnicEvent(s:{picnic:Picnic,fruit:number,won:boolean},c:PicnicEvent):string|null{
  const p=s.picnic;
  switch(c.type){
    case 'catch':{
      const i=c.species,range=fishKinds[i];
      if(!valid(i)||!Number.isInteger(c.weight)||c.weight<range.min||c.weight>range.max)return null;
      p.fish++;p.catches[i]++;p.largest[i]=Math.max(p.largest[i],c.weight);return '';
    }
    case 'cook':
      if(!valid(c.dish)||!Number.isInteger(c.stars)||c.stars<1||c.stars>3||!dishAvailable(s,c.dish))return null;
      if(c.dish===1)s.fruit--;
      if(c.dish===2)p.fish--;
      p.soups[c.dish]=Math.max(p.soups[c.dish],c.stars);
      p.meal=c.dish;return '';
    case 'rescue':
      if(!valid(c.id)||p.rescued.includes(c.id))return null;
      p.rescued.push(c.id);p.pet=c.id;s.fruit+=2;return '';
    case 'pet':
      if(c.id!==-1&&!p.rescued.includes(c.id))return null;
      p.pet=c.id;return c.id===-1?'小獭回窝休息了':otters[c.id]+'跟上来了';
    case 'bounce':
      if(!valid(c.route)||!Number.isInteger(c.stars)||c.stars>3||c.stars<=p.jumps[c.route])return null;
      if(!p.jumps[c.route])s.fruit++;
      p.jumps[c.route]=c.stars;return flights[c.route]+' · '+c.stars+' 枚风铃';
    case 'encore':
      if(!s.won||!Number.isFinite(c.time)||c.time<=0||p.encore>0&&c.time>=p.encore)return null;
      p.encore=c.time;return '切磋新纪录 · '+p.encore.toFixed(1)+' 秒';
    case 'dusk':
      if(typeof c.on!=='boolean'||c.on===p.dusk)return null;
      p.dusk=c.on;return '';
    case 'echo':{
      const old=p.tracks[c.stage];
      if(!valid(c.stage)||!Number.isFinite(c.seconds)||c.seconds<=0||old>0&&c.seconds>=old)return null;
      if(!old)s.fruit+=2;
      p.tracks[c.stage]=c.seconds;
      return '脚步合拍 · '+c.seconds.toFixed(1)+' 秒'+(!old?' · 体力上限 +4　蜜果 +2':' · 新纪录');
    }
    case 'wear':
      if(!canWear(p,c.id)||p.charm===c.id)return null;
      p.charm=c.id;return '';
    case 'firefly':
      if(!p.dusk||!valid(c.id)||p.flies.includes(c.id))return null;
      p.flies.push(c.id);s.fruit++;return '';
    case 'sail':{
      const {lamps,perfect,seconds,port:i}=c;
      if((i!==0&&i!==1)||!Number.isInteger(lamps)||lamps<0||lamps>14||
         !Number.isInteger(perfect)||perfect<0||perfect>lamps||!Number.isFinite(seconds)||seconds<=0)return null;
      const reward=lamps>=8&&p.lamps[i]<8;
      p.voyages[i]++;
      p.lamps[i]=Math.max(lamps,p.lamps[i]);
      p.perfect[i]=Math.max(perfect,p.perfect[i]);
      p.rowing[i]=p.rowing[i]?Math.min(seconds,p.rowing[i]):seconds;
      if(reward)s.fruit+=2;
      return reward?'集齐八盏花灯 · 蜜果 +2':'';
    }
    case 'duet':
      if(!Number.isInteger(c.points)||c.points<=p.duets||c.points>100)return null;
      if(!p.duets)s.fruit++;
      p.duets=c.points;return '';
  }
}
