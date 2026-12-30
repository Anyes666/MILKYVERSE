import {starOrder,type StarId} from '../characters.ts';

type StoragePort=Pick<Storage,'getItem'|'setItem'>;
type Mark=1|2;
type Page=Partial<Record<StarId,Mark>>;

function read(source:string|null|undefined){
  const pages:Page={};
  if(source)try{
    const raw=JSON.parse(source);
    for(const id of starOrder)if(raw?.[id]===1||raw?.[id]===2)pages[id]=raw[id];
  }catch{/* Unreadable optional keepsakes do not block the journey. */}
  return pages;
}

// A visit is possible before a lottery draw. Keep a small album of the
// last chosen endings, separate from both the party and the walk journal.
export class OutingBook{
  private slot='';
  private port?:StoragePort;
  private pages:Page={};
  private pending:Page={};
  temporary=false;
  connect(port:StoragePort|undefined,slot:string){
    this.slot='echo-valley.outings.v1.'+slot;
    this.port=port;
    this.pages={};this.pending={};
    this.temporary=!port;
    try{this.pages=read(port?.getItem(this.slot));}catch{this.temporary=true;}
  }
  get count(){return Object.keys(this.pages).length;}
  page(id:StarId){return this.pages[id]??0;}
  record(id:StarId,answer:Mark){
    if(!starOrder.includes(id)||answer!==1&&answer!==2)return;
    this.pending[id]=this.pages[id]=answer;
    if(this.port)try{
      const pages={...read(this.port.getItem(this.slot)),...this.pending};
      this.port.setItem(this.slot,JSON.stringify(pages));
      this.pending={};this.pages=pages;this.temporary=false;
    }catch{this.temporary=true;}
  }
}
