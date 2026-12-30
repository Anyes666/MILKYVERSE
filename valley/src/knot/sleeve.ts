import type {Adventure,Foe} from '../simulation.ts';
import type {CharacterId} from '../characters.ts';
import {maxStamina} from '../save.ts';
import {distance} from '../world.ts';
import {SleeveBook,sleeves,type Answer} from './book.ts';
import {craft,pursue,recover,strength} from './craft.ts';

type Pair={actor:CharacterId;leader:CharacterId;at:number};
type Offer=Pair&{expires:number};
export type Response=Pair&{kind:Answer;due:number;end:number;target?:Foe;landed:boolean;gained:boolean};
export const gap=7.5;
const windowLength=3.8;
const eps=1e-7;
export function traceTime(action:Response,now:number){
  return now<action.due?.44*(now-action.at)/(action.due-action.at):
    .44+.56*(now-action.due)/(action.end-action.due);
}

// Simulation owns the timing. A mesh arriving late or temporarily leaving
// the camera does not change the hand-off or run combat in a render callback.
export class Sleeve{
  readonly book=new SleeveBook();
  private g:Adventure;
  private offer?:Offer;
  private hitAt=-Infinity;
  private road?:{next:number;hitAt:number};
  private next=0;
  private protection?:{actor:CharacterId;ends:number;hp:number};
  response?:Response;
  walking:()=>CharacterId|undefined=()=>undefined;
  rehearsal?:{actor:CharacterId;answer:(kind:Answer)=>void};
  constructor(g:Adventure){this.g=g;}
  get partner(){
    const g=this.g,id=this.rehearsal?.actor??this.walking();
    if(!id||id===g.character||!g.party.state.unlocked.includes(id)||g.party.state.members[id].hp<=0||
       g.party.current.hp<=0||g.night.active||g.activity||g.festival.race||g.cart.active||
       g.wildlife.guiding>=0||g.rainStage.active!==!!this.rehearsal)return;
    return id;
  }
  get available(){
    const a=this.offer;
    return a&&this.matches(a)&&this.g.now+eps<a.expires?a:undefined;
  }
  get guard(){
    const p=this.protection;
    return p&&this.g.now+eps<p.ends&&p.hp>0&&p.actor===this.partner?p:undefined;
  }
  get cooling(){return Math.max(0,this.next-this.g.now);}
  get status(){
    const a=this.response,p=this.guard,o=this.available;
    return {actor:this.partner,ready:o?o.expires-this.g.now:0,wait:this.cooling,guard:p?.hp,
      action:a?.kind,progress:a&&traceTime(a,this.g.now),applied:a?.landed,story:a?.gained,
      target:a?.target?.id,completed:this.book.completed};
  }
  private matches(a:Pair){return this.g.character===a.leader&&a.actor===this.partner;}
  clear(){
    this.offer=this.response=this.protection=undefined;
  }
  setPractice(rehearsal?:Sleeve['rehearsal']){
    this.clear();
    if(rehearsal&&!this.rehearsal)this.road={next:this.next,hitAt:this.hitAt};
    this.rehearsal=rehearsal;
    if(rehearsal){this.next=0;this.hitAt=-Infinity;}
    else if(this.road){this.next=this.road.next;this.hitAt=this.road.hitAt;this.road=undefined;}
  }
  private prepare(){
    const g=this.g,actor=this.partner;
    if(!actor||this.response||this.cooling>eps||g.hero.mode!=='ground'||g.rainStage.dawn>0)return;
    this.offer={actor,leader:g.character,at:g.now,expires:g.now+windowLength};
  }
  parry(){this.prepare();}
  normal(id:CharacterId,foe:Foe){
    const g=this.g;
    // One sweep may hit many enemies. Only one can invite a response.
    if(id!==g.character||g.now-this.hitAt<eps||!this.partner||!g.targetable(foe)||
       !g.combat.opponents.includes(foe))return;
    this.hitAt=g.now;
    if(!this.available)this.prepare();
    else this.choose('strike',foe);
  }
  evade(){this.choose('cover');}
  private choose(kind:Answer,target?:Foe){
    const a=this.available,g=this.g;
    if(!a||g.now-a.at<.10-eps||this.response||g.hero.mode!=='ground')return;
    this.offer=undefined;
    const due=g.now+(kind==='strike'?.33:.20);
    this.response={actor:a.actor,leader:a.leader,kind,target,at:g.now,due,end:due+.52,landed:false,gained:false};
  }
  private present(e:Foe){
    const g=this.g;
    return g.targetable(e)&&g.combat.opponents.includes(e)&&e.mode!=='idle'&&
      distance(e,g.hero)<=14&&Math.abs(e.y-g.hero.y)<3.5&&g.combat.inSight(e,true);
  }
  private land(a:Response){
    const {actor,kind,target}=a,g=this.g;
    if(kind==='strike'){
      if(!target||!this.present(target)||!pursue(g,actor,target))return false;
    }else{
      this.protection={actor,ends:g.now+4.5,hp:strength(g,actor)};
      g.hero.stamina=Math.min(maxStamina(g.save),g.hero.stamina+(craft[actor].stamina??0));
      recover(g,actor);
    }
    a.landed=true;
    this.next=g.now+(this.rehearsal?1:gap);
    const p=target??g.hero;
    a.gained=this.book.mark(actor,kind);
    g.signals.push({x:p.x,y:p.y,z:p.z,type:'sleeve',source:actor,label:sleeves[actor][kind].title,
      value:kind==='cover'?this.protection!.hp:0,target:target?.id});
    this.rehearsal?.answer(kind);
    return true;
  }
  absorb(damage:number){
    const p=this.guard;
    if(!p||damage<=0)return damage;
    const n=Math.min(damage,p.hp);
    p.hp-=n;this.g.sound('block',this.g.hero,sleeves[p.actor].cover.title,n);
    return damage-n;
  }
  tick(){
    const g=this.g,a=this.response;
    if(!g.inBattle){
      this.offer=this.protection=undefined;
      if(!a?.landed||!this.matches(a)||g.now+eps>=a.end)this.response=undefined;
      return;
    }
    if(this.offer&&!this.available)this.offer=undefined;
    if(this.protection&&!this.guard)this.protection=undefined;
    if(!a)return;
    if(!this.matches(a)||g.now+eps>=a.end){this.response=undefined;return;}
    if(!a.landed&&g.now+eps>=a.due&&!this.land(a))this.response=undefined;
  }
}
