import {isGuest,type Guest,type Drop} from '../starBook.ts';
import type {StarId} from '../characters.ts';

/**
 * Display preferences only. Never trust a cached roll as a source of items.
 * The journal owns the complete sequence and the party. This cache merely
 * identifies its final batch; a stale entry cannot point into another run.
 */
export class Mailbox{
  private store?:Storage;
  private key='';
  private wish?:Guest;
  private receipt='';
  connect(store:Storage|undefined,slot:string){
    this.store=store;this.key='echo-valley.letter.'+slot+'.';
    const id=this.load('wish');
    this.wish=isGuest(id)?id:undefined;
    this.receipt=this.load('last');
  }
  private load(item:string){
    try{return this.store?.getItem(this.key+item)??'';}catch{return '';}
  }
  private write(item:string,v:string){
    try{this.store?.setItem(this.key+item,v);}catch{/* Memory-only play. */}
  }
  focus(available:readonly Guest[],explicit?:StarId){
    if(explicit&&isGuest(explicit)&&available.includes(explicit))return explicit;
    if(this.wish&&available.includes(this.wish))return this.wish;
    return available[0]??'eve';
  }
  choose(id:Guest){
    this.wish=id;this.write('wish',id);
  }
  posted(history:readonly Drop[],from:number){
    const count=history.length-from;
    if(!Number.isInteger(from)||from<0||count<1||count>10)return;
    this.receipt=JSON.stringify({from,history});
    this.write('last',this.receipt);
  }
  latest(history:readonly Drop[]){
    const match=(raw:string)=>{
      if(!raw||raw.length>2048)return;
      try{
        const {from,history:items}=JSON.parse(raw);
        if(!Number.isSafeInteger(from)||from<0||history.length<=from||history.length-from>10)return;
        if(!Array.isArray(items)||items.length!==history.length||history.some((v,i)=>v!==items[i]))return;
        return history.slice(from);
      }catch{return;}
    };
    return match(this.receipt)??match(this.load('last'));
  }
}
