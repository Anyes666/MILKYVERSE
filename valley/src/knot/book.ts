import {partyOrder,type CharacterId} from '../characters.ts';
import notes from '../../art/starfall/knot-script.json' with {type:'json'};

export const sleeves=notes;
export type Answer='strike'|'cover';
const bits={strike:1,cover:2};
type Pages=Partial<Record<CharacterId,number>>;
type Disk=Pick<Storage,'getItem'|'setItem'>;

// Keepsakes never award tickets, unlock a member or change any save data.
// OR individual marks so returning from another window cannot erase a page.
export class SleeveBook{
  private pages:Pages={};
  private key='';
  private disk?:Disk;
  temporary=false;
  connect(disk:Disk|undefined,slot:string){
    this.disk=disk;this.key='echo-valley.sleeves.v1.'+slot;
    this.pages={};this.temporary=!disk;this.read();
  }
  private read(){
    let data;
    try{data=this.disk?.getItem(this.key);}catch{this.temporary=true;}
    if(data)try{
      const o=JSON.parse(data);
      for(const id of partyOrder){
        const item=o?.[id];
        if(Number.isInteger(item)&&item>0&&item<4)this.pages[id]=this.mask(id)|item;
      }
    }catch{/* A damaged optional album can be replaced by the next mark. */}
  }
  mask(id:CharacterId){return this.pages[id]??0;}
  saw(id:CharacterId,action:Answer){return (this.mask(id)&bits[action])!==0;}
  get completed(){return partyOrder.filter(id=>this.mask(id)===3).length;}
  refresh(){this.read();}
  mark(id:CharacterId,action:Answer){
    if(this.saw(id,action))return false;
    this.read();
    const before=this.mask(id);
    this.pages[id]=before|bits[action];
    try{this.disk?.setItem(this.key,JSON.stringify(this.pages));}catch{this.temporary=true;}
    return before!==3&&this.mask(id)===3;
  }
}
