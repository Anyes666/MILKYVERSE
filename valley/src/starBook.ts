import {isStar,starOrder,rainOrder,nightOrder,type StarId,type CharacterId} from './characters.ts';
import {PartyManager,type PartyState} from './party.ts';
import type {Progress} from './save.ts';
import type {Voyage} from './voyage/book.ts';

export const houseStories=[...rainOrder,'dawn'] as const;
export const allEpisodes=[...houseStories,...nightOrder] as const;
export type Episode=typeof allEpisodes[number];
export type Branch=1|2;
export const invitees=['eve','verna','peach','aster',...nightOrder] as const;
export type Guest=typeof invitees[number];
export type Drop=Guest|'silk'|'gold';
export type StarBook={
  revision:number;
  choices:Partial<Record<Episode,Branch>>;
  draws:Drop[];
  clears:Record<StarId,number>;
  together?:StarId[]; // finished two-person stories; no currency, no rank
  best:Record<StarId,number>;
  prizes:number;
  recent:string[];
  threads:StarId[];
  trail:StarId|null;
};
export const threadCost=6;
export const drawLimit=10;
export const chance=.08;
export const silkChance=.20;
export const isGuest=(v:unknown):v is Guest=>invitees.includes(v as Guest);
const count=(v:unknown,max=1e7)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0?Math.min(v,max):0;
const scores=(v?:Record<StarId,number>,max=1e6)=>Object.fromEntries(starOrder.map(id=>[id,count(v?.[id],max)])) as Record<StarId,number>;
const token=(v:unknown):v is string=>typeof v==='string'&&/^[a-zA-Z0-9_-]{6,64}$/.test(v);
// A first reply is a permanent, validated fact, not a consumable grant.
// Recompute from the same journal snapshot as the draw history on every read.
export const postReward=(n:number)=>n%4===0?3:1;
export function postPasses(v?:Voyage){
  if(!v)return 0;
  let total=0;
  for(let n=1;n<=48;n++){
    const page=v.pages[n];
    if(page?.result.length===8&&(page.reply===1||page.reply===2))total+=postReward(n);
  }
  return total;
}
export function readStars(raw?:Partial<StarBook>|null,unlocked:CharacterId[]=[],v?:Voyage):StarBook{
  const choices:StarBook['choices']={};
  for(const id of allEpisodes){
    const pick=raw?.choices?.[id];
    if((pick===1||pick===2)&&unlocked.includes('sunny')&&(id==='sunny'||choices.sunny))choices[id]=pick;
  }
  const clears=scores(raw?.clears),best=scores(raw?.best,4000);
  for(const id of starOrder)if(!clears[id])best[id]=0;
  const completed=starOrder.filter(id=>clears[id]);
  if(!completed.length||!rainOrder.every(id=>choices[id]))delete choices.dawn;
  const maxPrizes=completed.reduce((sum,id)=>sum+5+(clears[id]-1)*3,0);
  const prizes=Math.max(completed.length*5,count(raw?.prizes,maxPrizes));
  const recent=Array.isArray(raw?.recent)?raw.recent.filter(token).slice(-20):[];
  const draws:Drop[]=[];
  // Rebuild the paid history in order. A truncated or edited save must
  // never create a repeatable ticket refund or bypass a guaranteed guest.
  const paid=choices.sunny?allEpisodes.reduce((n,id)=>n+(choices[id]?reward(id):0),prizes+postPasses(v)):0;
  let misses=0,hits=0;
  if(Array.isArray(raw?.draws))for(const entry of raw.draws.slice(0,Math.min(paid,drawLimit*invitees.length))){
    if(hits===invitees.length)break;
    if(isGuest(entry)&&unlocked.includes(entry)&&!draws.includes(entry)){
      draws.push(entry);misses=0;hits++;
    }else if((entry==='gold'||entry==='silk')&&misses<drawLimit-1){
      draws.push(entry);misses++;
    }
  }
  const available=draws.reduce((n,card)=>n+threadDrop(card),0)+starOrder.reduce((n,id)=>n+clears[id]*2,0);
  const threads=starOrder.filter(id=>Array.isArray(raw?.threads)&&raw.threads.includes(id)).slice(0,Math.floor(available/threadCost));
  const trail=raw?.trail&&threads.includes(raw.trail)?raw.trail:null;
  const together=starOrder.filter(id=>Array.isArray(raw?.together)&&raw.together.includes(id));
  return {revision:count(raw?.revision,Number.MAX_SAFE_INTEGER),choices,draws,clears,best,prizes,recent,threads,trail,
    ...(together.length?{together}:{})};
}

export const reward=(id:Episode)=>id==='sunny'?10:3;
export const chapterReward=(book:StarBook)=>allEpisodes.reduce((sum,id)=>sum+(book.choices[id]?reward(id):0),0);
export const passes=(book:StarBook,v?:Voyage)=>Math.max(0,chapterReward(book)+postPasses(v)+book.prizes-book.draws.length);
export const threadDrop=(card:Drop)=>card==='gold'?3:card==='silk'?1:0;
export const threadBalance=(book:StarBook)=>Math.max(0,book.draws.reduce((n,c)=>n+threadDrop(c),0)+
  starOrder.reduce((n,id)=>n+book.clears[id]*2,0)-threadCost*book.threads.length);
export const rainComplete=(book:StarBook)=>starOrder.some(id=>book.clears[id]>0);
export const missingGuests=(s:Progress)=>invitees.filter(id=>!s.party.unlocked.includes(id));
export const canRead=(b:StarBook,id:Episode)=>id==='sunny'||!!b.choices.sunny&&
  (id!=='dawn'||rainComplete(b)&&rainOrder.every(key=>b.choices[key]));
export function remaining(b:StarBook){
  let left=drawLimit;
  for(let i=b.draws.length-1;i>=0&&!isGuest(b.draws[i]);i--)left--;
  return Math.max(left,1);
}
export const rainWins=(score:number)=>score>=3000?3:score>=2400?2:1;
export const rainPasses=(book:StarBook,id:StarId,score:number)=>book.clears[id]?rainWins(score):5;
export type StarChoice={type:'rainChapter';id:Episode;branch:Branch};
export type Invite={type:'rainInvite';focus:Guest;rolls:number[]};
export type Weave={type:'rainThread';id:StarId|null};
export type FinishTrial={type:'rainClear';id:StarId;score:number;token:string};
export type StarRequest=StarChoice|Invite|Weave;
export type StarEvent={type:'catchClear';id:StarId}|FinishTrial|(StarRequest&{expected:number;partyRevision:number;members?:PartyState['members']});

// The first guest always matches the wish. Within one tenfold invitation,
// additional guests are chosen uniformly among those still waiting.
function fill(s:Progress,c:Invite,team:PartyManager){
  const b=s.stars;
  const pool=missingGuests(s);
  if(!b.choices.sunny||!pool.includes(c.focus)||!Array.isArray(c.rolls)||
    ![1,drawLimit].includes(c.rolls.length)||passes(b,s.voyage)<c.rolls.length||
    Array.from(c.rolls).some(v=>!Number.isFinite(v)||v<0||v>=1))return false;
  for(const r of c.rolls){
    if(!pool.length)break;
    const forced=remaining(b)===1;
    if(forced||r<chance){
      const index=pool.includes(c.focus)?pool.indexOf(c.focus):Math.min(pool.length-1,Math.floor((forced?r:r/chance)*pool.length));
      const guest=pool.splice(index,1)[0];
      if(!team.recruit(guest))return false;
      b.draws.push(guest);
    }else b.draws.push(r<chance+silkChance?'gold':'silk');
  }
  return true;
}
export function starEvent(s:Progress,c:StarEvent){
  const b=s.stars;
  if(c.type==='catchClear'){
    if(!isStar(c.id)||b.together?.includes(c.id))return false;
    b.together=starOrder.filter(id=>id===c.id||b.together?.includes(id));
  }else if(c.type==='rainClear'){
    if(!isStar(c.id)||!token(c.token)||b.recent.includes(c.token)||!Number.isSafeInteger(c.score)||c.score<=0||c.score>4000)return false;
    b.prizes+=rainPasses(b,c.id,c.score);
    b.clears[c.id]++;
    b.best[c.id]=Math.max(c.score,b.best[c.id]);
    b.recent=[...b.recent,c.token].slice(-20);
  }else{
    if(b.revision!==c.expected||s.party.revision!==c.partyRevision)return false;
    if(c.type==='rainThread'){
      if(c.id!==null){
        if(!isStar(c.id))return false;
        if(!b.threads.includes(c.id)){
          if(threadBalance(b)<threadCost)return false;
          b.threads=starOrder.filter(id=>id===c.id||b.threads.includes(id));
        }
      }
      b.trail=c.id;
    }else{
      const team=new PartyManager({...s.party,members:c.members??s.party.members});
      const before=team.state.unlocked.length;
      if(c.type==='rainChapter'){
        if(!allEpisodes.includes(c.id)||!canRead(b,c.id)||(c.branch!==1&&c.branch!==2))return false;
        if(c.id==='sunny')team.recruit('sunny');
        b.choices[c.id]=c.branch;
      }else if(!fill(s,c,team))return false;
      if(team.state.unlocked.length!==before){
        s.party=team.state;
        s.party.revision++;
      }
    }
  }
  b.revision++;
  return true;
}
