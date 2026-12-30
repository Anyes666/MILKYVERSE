import {isCharacter,partyOrder,type CharacterId} from '../characters.ts';
import type {Leg,Rider,Style} from './base.ts';
import {chapters,getLeg,phases,shortest,stations} from './levels.ts';
import {openMeeting,stepsIn} from './meeting.ts';
import {relief} from './companions.ts';
import {gathering} from './toll/score.ts';

export type Reply=0|1|2;
type Learning={rank:number;style:Style;bond:number;reply:Reply};
export type JourneyMark={stars:number;score:number;frames:number;team:CharacterId[];favor?:Leg['favor'];resting?:CharacterId};
export type Door={mark:JourneyMark;from:number;slot:number;starTip?:string};
// A first passage is a story fact. Optional personal records never grant
// a second growth point, a second invitation or another travelling day.
// A choice survives interruption. Only a collected letter grants rewards
// and opens the next station. Older completed visits already have reply.
type Visit={result:JourneyMark[];reply:Reply;pendingReply?:1|2;best?:Partial<Record<number,JourneyMark>>};
export type Voyage={
  revision:number;team:CharacterId[];last:number;lastReply?:number;
  pendingDoor?:Door;
  pages:Partial<Record<number,Visit>>;training:Record<CharacterId,Learning>;
  meetings?:Partial<Record<number,number>>;
};
export type Order=
  |{do:'arrive';station:number}
  |{do:'finish';station:number;index:number;mark:JourneyMark}
  |{do:'improve';station:number;index:number;mark:JourneyMark}
  |{do:'door';door:Door}
  |{do:'collectDoor'}
  |{do:'choose';station:number;answer:1|2}
  |{do:'answer';station:number;answer:1|2}
  |{do:'pair';chapter:number;matched:number}
  |{do:'party';team:CharacterId[]}
  |{do:'rank';id:CharacterId;to:number}
  |{do:'style';id:CharacterId;style:Style}
  |{do:'bond';id:CharacterId;stage:number;answer?:1|2};
export type VoyageEvent={type:'voyage';expected:number;request:Order};
const reply=(a:unknown):Reply=>a===1||a===2?a:0;
function validTeam(t:unknown):t is CharacterId[]{
  return Array.isArray(t)&&t.length===4&&new Set(t).size===4&&Array.from(t).every(s=>typeof s==='string'&&isCharacter(s));
}
const count=(x:unknown,max=Number.MAX_SAFE_INTEGER)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max?x:0;
export const cost=(rank:number)=>rank<20?1+Math.floor(rank/5):0;
export function spent(rank:number){
  let n=0;
  for(let i=0;i<rank;i++)n+=cost(i);
  return n;
}
export function numbers(v:Voyage){
  let legs=0,answers=0,stars=0,frames=0;
  for(const p of Object.values(v.pages)){
    if(!p)continue;
    for(const a of p.result){legs++;stars+=a.stars;frames+=a.frames;}
    if(p.reply)answers++;
  }
  return {legs,answers,stars,frames};
}
export function beats(a:JourneyMark,b:JourneyMark){
  if(a.stars!==b.stars)return a.stars>b.stars;
  return a.score!==b.score?a.score>b.score:a.frames<b.frames;
}
export function bestMark(v:Voyage,n:number,i:number):JourneyMark|undefined{
  const p=v.pages[n];
  return p?.best?.[i]??p?.result[i];
}
export function bestStars(v:Voyage){
  let stars=0;
  for(const page of Object.values(v.pages)){
    if(!page)continue;
    for(let i=0;i<page.result.length;i++)stars+=(page.best?.[i]??page.result[i]).stars;
  }
  return stars;
}
export function credit(v:Voyage){
  const {legs,answers}=numbers(v);
  return 12+legs*2+answers*6;
}
export function balance(v:Voyage){
  return credit(v)-partyOrder.reduce((a,id)=>a+spent(v.training[id].rank),0);
}
export function takenAlong(v:Voyage,id:CharacterId){
  let n=0;
  for(const s of Object.values(v.pages))if(s)for(const score of s.result)if(score.team.includes(id))n++;
  return n;
}
export function companionHint(v:Voyage,id:CharacterId,stage:number){
  const f=v.training[id];
  if(stage<f.bond)return '';
  if(stage>f.bond)return '先听上一段故事';
  if(stage===1&&numbers(v).answers<1&&takenAlong(v,id)<2)return '一起完成两段夜渡，或走完第一站';
  if(stage===2&&f.rank<4)return '培养到第 4 级';
  if(stage===2&&numbers(v).answers<4&&takenAlong(v,id)<8)return '一起走过八段，或完成第一章';
  return '';
}
export function requirement(station:number):number[]{
  if(station<=1)return [];
  if((station-1)%4!==0)return [station-1];
  const chapter=Math.ceil(station/4);
  const phase=phases.findIndex(group=>group.includes(chapter));
  return phase>0?phases[phase-1].map(i=>i*4):[];
}
export function available(v:Voyage,n:number){
  return Number.isInteger(n)&&n>=1&&n<=48&&requirement(n).every(k=>v.pages[k]?.reply);
}
export function frontier(v:Voyage){
  return stations.filter(s=>!v.pages[s.id]?.reply&&available(v,s.id));
}
export function resumeAt(v:Voyage){
  if(v.pendingDoor)return 48;
  const active=frontier(v);
  const last=active.find(s=>s.id===v.last);
  if(last&&v.pages[last.id]?.pendingReply)return last.id;
  const pending=active.find(s=>v.pages[s.id]?.pendingReply);
  if(pending)return pending.id;
  if(last)return last.id;
  return active.find(s=>v.pages[s.id])?.id??active[0]?.id??48;
}
export function latestReply(v:Voyage){
  if(v.lastReply&&v.pages[v.lastReply]?.reply)return v.lastReply;
  if(v.last&&v.pages[v.last]?.reply)return v.last;
  for(let n=48;n>0;n--)if(v.pages[n]?.reply)return n;
  return 0;
}
export function held(v:Voyage,n:number){
  const prior=requirement(n).at(-1);
  const page=prior?v.pages[prior]:undefined;
  if(!prior||!page?.reply)return;
  return {station:prior,choice:page.reply,token:stations[prior-1].forks[page.reply-1].token};
}
export function mission(v:Voyage,n:number,index:number,invite=false):Leg{
  const guest=invite?relief(n,index):undefined;
  const swap=guest&&!v.team.includes(guest);
  const party:Rider[]=v.team.map((lead,i)=>{
    const id=!i&&swap?guest:lead;
    return {id,rank:v.training[id].rank,style:v.training[id].style};
  });
  const leg=getLeg(n,index,party,held(v,n)?.choice??0);
  if(swap)leg.resting=v.team[0];
  if(n===1&&leg.route==='tide'){
    const favor=v.pages[1]?.result[0]?.favor;
    if(favor)leg.favor=favor;
  }
  return leg;
}
// Retry only an unclaimed first passage. A simultaneous team, training,
// keepsake or target change makes the original run ineligible.
export function sameMission(v:Voyage,leg:Leg){
  const {station,index}=leg;
  if(!available(v,station)||v.pages[station]?.result.length!==index||v.pendingDoor)return false;
  const now=mission(v,station,index,!!leg.resting);
  return now.favor===leg.favor&&now.resting===leg.resting&&now.route===leg.route&&now.seed===leg.seed&&now.choice===leg.choice&&
    now.party.every(({id,rank,style},i)=>id===leg.party[i].id&&rank===leg.party[i].rank&&style===leg.party[i].style);
}
export function chapterDone(v:Voyage,chapter:number){return !!v.pages[chapter*4]?.reply;}
export function lockedBy(v:Voyage,n:number){
  const missing=requirement(n).filter(k=>!v.pages[k]?.reply);
  if(!missing.length)return '';
  return '先完成'+missing.map(s=>s%4?'「'+stations[s-1].title+'」':'第'+chapters[s/4-1].number+'章').join('、');
}
function complete(a:JourneyMark,n:number,index:number){
  return !!a&&count(a.frames,60*60*24*60)>=shortest(n,index)&&
    count(a.stars,3)>0&&count(a.score,99999)===a.score&&validTeam(a.team);
}
function record(a:JourneyMark,n:number,index:number){
  const {stars,score,frames,team,resting,favor}=a;
  const mark:JourneyMark={stars,score,frames,team:team.slice()};
  if(resting&&isCharacter(resting)&&!team.includes(resting)&&relief(n,index)===team[0])mark.resting=resting;
  if(n===1&&index===0&&(favor==='soup'||favor==='hand'))mark.favor=favor;
  return mark;
}
function crewOf(v:Voyage,a:JourneyMark,n:number,index:number){
  if(a.resting!==undefined&&(a.resting!==v.team[0]||v.team.includes(a.team[0])||relief(n,index)!==a.team[0]))return false;
  return a.team.every((id,i)=>i===0&&!!a.resting||v.team[i]===id);
}
function readDoor(d:Door){
  if(!d||!complete(d.mark,48,7)||count(d.from,gathering.length-1)!==d.from||count(d.slot,3)!==d.slot)return;
  const {stars,score,frames,team}=d.mark;
  const door:Door={mark:{stars,score,frames,team:[...team]},from:d.from,slot:d.slot};
  if(typeof d.starTip==='string'&&d.starTip.length<=100)door.starTip=d.starTip;
  return door;
}
const fresh=():Learning=>({rank:0,style:'haven',bond:0,reply:0});
export function readVoyage(data?:Partial<Voyage>|null):Voyage{
  const v:Voyage={revision:count(data?.revision),team:validTeam(data?.team)?[...data.team]:['frog','sunny','shiori','milu'],
    last:0,pages:{},training:{} as Voyage['training']};
  if(data?.pages)for(let n=1;n<=48;n++){
    const old=data.pages[n];
    if(!old||!available(v,n)||!Array.isArray(old.result))continue;
    const result:JourneyMark[]=[];
    for(const a of old.result.slice(0,8)){
      if(!complete(a,n,result.length))break;
      result.push(record(a,n,result.length));
    }
    const page:Visit={result,reply:result.length===8?reply(old.reply):0};
    const pending=reply(old.pendingReply);
    if(result.length===8&&!page.reply&&pending)page.pendingReply=pending;
    if(old.best)for(let i=0;i<result.length;i++){
      const a=old.best[i];
      if(!a||!complete(a,n,i)||!beats(a,result[i]))continue;
      (page.best??={})[i]=record(a,n,i);
    }
    v.pages[n]=page;
  }
  if(data?.last&&v.pages[data.last]&&available(v,data.last))v.last=data.last;
  const latest=count(data?.lastReply,48);
  if(latest&&v.pages[latest]?.reply)v.lastReply=latest;
  if(data?.pendingDoor&&v.pages[48]?.result.length===7){
    const door=readDoor(data.pendingDoor);
    if(door)v.pendingDoor=door;
  }
  if(data?.meetings)for(let chapter=1;chapter<=12;chapter++){
    const best=data.meetings[chapter];
    if(openMeeting(v,chapter)&&best!==undefined&&count(best,stepsIn(chapter))===best)(v.meetings??={})[chapter]=best;
  }
  const passed=numbers(v).answers;
  let remaining=credit(v);
  for(const id of partyOrder){
    const old=data?.training?.[id],f=v.training[id]=fresh();
    if(!old)continue;
    const rank=count(old.rank,20);
    if(spent(rank)<=remaining){f.rank=rank;remaining-=spent(rank);}
    f.style=old.style==='ember'?'ember':'haven';
    f.bond=count(old.bond,3);
    if(f.bond>=2&&passed<4){
      const together=takenAlong(v,id);
      if(!passed&&together<2)f.bond=1;
      else if(together<8)f.bond=2;
    }
    if(f.bond>=2){
      f.reply=reply(old.reply);
      if(!f.reply)f.bond=1;
    }
  }
  return v;
}
export function voyageEvent(v:Voyage,e:VoyageEvent){
  if(e.expected!==v.revision||!e.request)return false;
  const r=e.request;
  if(typeof r!=='object'||Array.isArray(r))return false;
  if((r.do==='style'||r.do==='rank'||r.do==='bond')&&(typeof r.id!=='string'||!isCharacter(r.id)))return false;
  if((r.do==='arrive'||r.do==='finish'||r.do==='improve'||r.do==='choose'||r.do==='answer')&&!available(v,r.station))return false;
  switch(r.do){
    case 'arrive':{
      if(v.pages[r.station])return false;
      v.pages[r.station]={result:[],reply:0};v.last=r.station;
      break;
    }
    case 'finish':{
      const p=v.pages[r.station];
      if(!p||v.pendingDoor||r.index!==p.result.length||r.index>=8||!complete(r.mark,r.station,r.index)||
          !crewOf(v,r.mark,r.station,r.index))return false;
      p.result.push(record(r.mark,r.station,r.index));v.last=r.station;
      break;
    }
    case 'door':{
      const door=readDoor(r.door);
      if(!door||v.pendingDoor||v.pages[48]?.result.length!==7||!door.mark.team.every((id,i)=>v.team[i]===id))return false;
      v.pendingDoor=door;v.last=48;
      break;
    }
    case 'collectDoor':{
      const p=v.pages[48];
      if(!v.pendingDoor||!p||p.result.length!==7)return false;
      p.result.push(v.pendingDoor.mark);delete v.pendingDoor;v.last=48;
      break;
    }
    case 'improve':{
      const p=v.pages[r.station];
      if(!p||!Number.isInteger(r.index)||r.index<0||r.index>=p.result.length)return false;
      const top=bestMark(v,r.station,r.index);
      if(!top||!complete(r.mark,r.station,r.index)||!crewOf(v,r.mark,r.station,r.index)||!beats(r.mark,top))return false;
      (p.best??={})[r.index]=record(r.mark,r.station,r.index);
      break;
    }
    case 'choose':
    case 'answer':{
      const p=v.pages[r.station];
      if(!p||p.reply||p.result.length!==8||!reply(r.answer))return false;
      if(r.do==='choose'){
        if(p.pendingReply)return false;
        p.pendingReply=r.answer;
      }else{
        if(p.pendingReply&&p.pendingReply!==r.answer)return false;
        p.reply=r.answer;delete p.pendingReply;v.lastReply=r.station;
      }
      v.last=r.station;
      break;
    }
    case 'pair':{
      if(r.chapter===0||!openMeeting(v,r.chapter)||count(r.matched,stepsIn(r.chapter))!==r.matched||
        r.matched<=(v.meetings?.[r.chapter]??-1))return false;
      (v.meetings??={})[r.chapter]=r.matched;break;
    }
    case 'party':
      if(!validTeam(r.team))return false;
      v.team=r.team.slice();break;
    case 'style':
      if(r.style!=='ember'&&r.style!=='haven')return false;
      v.training[r.id].style=r.style;break;
    case 'rank':{
      const f=v.training[r.id];
      if(count(r.to,20)!==r.to||f.rank===r.to||spent(r.to)>balance(v)+spent(f.rank))return false;
      f.rank=r.to;break;
    }
    case 'bond':{
      const f=v.training[r.id];
      if(f.bond>=3||f.bond!==r.stage||companionHint(v,r.id,r.stage))return false;
      if(r.stage===1){
        if(!reply(r.answer))return false;
        f.reply=reply(r.answer);
      }
      f.bond++;break;
    }
    default:return false;
  }
  v.revision++;
  return true;
}
