import type {StarId} from '../characters.ts';
import {plays,type Choice} from './route.ts';
import type {Result} from './game.ts';

type Port=Pick<Storage,'getItem'|'setItem'>;
type Mark={stars:number;score:number};
type Album=Record<string,Mark>;
const index=(n:number,pick:Choice)=>2*n+pick-3;
const valid=(m:Mark)=>m&&Number.isInteger(m.stars)&&m.stars>0&&m.stars<=3&&Number.isInteger(m.score)&&m.score>=0&&m.score<10000;
function recover(s?:string|null){
  const result:Album={};
  if(s)try{
    const obj=JSON.parse(s);
    for(let i=0;i<plays.length*2;i++){
      const row=obj?.[i];
      if(valid(row))result[i]={stars:row.stars,score:row.score};
    }
  }catch{/* A torn page must never prevent a new performance. */}
  return result;
}
function collect(album:Album,key:string,m:Mark){
  const a=album[key];
  album[key]={stars:Math.max(a?.stars??0,m.stars),score:Math.max(a?.score??0,m.score)};
}

// Keeps a separate record for both destinations. A replay may beat either
// personal best independently. Merge on write, including after a quota error.
export class BreezeBook{
  private key='';
  private store?:Port;
  private album:Album={};
  temporary=true;
  connect(storage:Port|undefined,slot:string){
    this.key='echo-valley.gust.v1.'+slot;
    this.store=storage;
    this.album={};this.temporary=!storage;
    try{this.album=recover(storage?.getItem(this.key));}catch{this.temporary=true;}
  }
  get count(){return Object.keys(this.album).length;}
  together(id:StarId){
    return plays.reduce((g,p,i)=>g+(p.pair.includes(id)?
      Number(!!this.best(i+1,1))+Number(!!this.best(i+1,2)):0),0);
  }
  get stars(){return Object.values(this.album).reduce((n,a)=>n+a.stars,0);}
  best(n:number,c:Choice){return this.album[index(n,c)] as Mark|undefined;}
  record(n:number,r:Result){
    if(!Number.isInteger(n)||!plays[n-1]||(r?.choice!==1&&r?.choice!==2)||!valid(r))return;
    collect(this.album,String(index(n,r.choice)),r);
    if(!this.store)return;
    try{
      const merged=recover(this.store.getItem(this.key));
      for(const [i,p] of Object.entries(this.album))collect(merged,i,p);
      this.store.setItem(this.key,JSON.stringify(merged));
      this.album=merged;this.temporary=false;
    }catch{this.temporary=true;}
  }
}
