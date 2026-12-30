import type {CharacterId} from '../characters.ts';
import {addresses,nearest,houses,where,endX,type Neighbours,type Speech,visit,lantern,arrival} from './book.ts';
import {Hand,mounted} from './hand.ts';

export type WalkMode='roam'|'welcome'|'call'|'window'|'shop'|'return';
export type StationPose={x:number;z:number;dx:number;dz:number;yaw:number};
export const atStreet=(x:number):StationPose=>({x,z:2.38,dx:0,dz:0,yaw:Math.PI});
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi));

/** A short visit borrows the player's appearance, never their inventory.
 *  Coordinates here use the local model space of the street, Z towards the
 *  camera, with the same heading convention as the valley controller. */
export class Walk{
  readonly neighbours:Neighbours;
  readonly roster:CharacterId[];
  readonly count:number;
  readonly player:StationPose;
  readonly visited=new Set<number>();
  mode:WalkMode='roam';
  focus=0;
  actor:CharacterId;
  index=0;
  hand?:Hand;
  march?:number;
  door=0;
  time=0;
  trail=0;
  dusk=0;
  far=false;
  revision=0;
  constructor(state:Neighbours,crew:CharacterId[],start:number){
    this.neighbours=state.slice();
    this.count=houses(state);this.roster=Array.from(new Set(crew));
    if(!this.roster.length)this.roster.push('frog');
    this.actor=this.roster[0];
    const first=state[start]||start===addresses.length&&this.complete?start:Math.max(0,state.findIndex(Boolean));
    this.focus=first;this.player=atStreet(where(first));
  }
  get complete(){return this.count===addresses.length;}
  get choice(){return this.neighbours[this.focus]??0;}
  get place(){return addresses[this.focus];}
  get inside(){return this.mode!=='roam';}
  get local(){return Math.abs(this.player.x-where(this.focus))<=2.04;}
  get calling(){return this.local&&!!(this.choice||this.complete&&!this.place);}
  get sign(){return !this.place?(this.complete?'看看最后一盏灯':'还有没亮的窗'):!this.choice?
    '等第 '+this.place.station+' 站的回信':'拜访'+this.place.who;}
  get phrase():Speech|undefined{
    if(this.mode==='shop'&&this.choice&&this.place)return visit(this.place,this.choice);
    if(this.mode==='window')return lantern[this.index];
    if(this.mode==='welcome')return arrival[this.index];
  }
  get canChange(){return this.mode==='roam'&&!this.marchActive;}
  get marchActive(){return this.march!==undefined;}
  get status(){
    const p=this.player;
    return {mode:this.mode,focus:this.focus,actor:this.actor,side:this.choice,trail:this.trail,door:this.door,go:this.march,
      count:this.count,local:this.local,x:p.x,z:p.z,heading:p.yaw,moving:!!(p.dx||p.dz),index:this.index,phrase:this.phrase,
      visited:[...this.visited],time:this.time,revision:this.revision,night:this.dusk,far:this.far};
  }
  private enter(to:WalkMode){
    this.march=undefined;this.player.dx=this.player.dz=0;
    this.revision++;this.mode=to;this.index=0;
  }
  intro(){
    if(this.inside)return false;
    this.enter('welcome');return true;
  }
  knock(){
    if(this.inside||!this.calling)return false;
    this.visited.add(this.focus);
    this.enter(this.place?'shop':'window');return true;
  }
  exhibit(hand:Hand){
    if(this.mode!=='shop'||hand.id!==this.place?.id)return false;
    this.hand=hand;this.enter('call');return true;
  }
  next(){
    if(this.mode==='window'||this.mode==='welcome'){
      this.revision++;this.index++;
      if(!this.phrase)this.enter(this.mode==='window'?'return':'roam');
    }else if(this.mode==='shop'||this.mode==='return')this.leave();
  }
  leave(){
    this.hand=undefined;this.enter('roam');
  }
  to(i:number){
    if(this.inside||!Number.isInteger(i)||i<0||i>addresses.length)return false;
    this.march=i;return true;
  }
  skip(i:number){
    if(!this.to(i))return false;
    Object.assign(this.player,atStreet(where(i)));
    this.focus=i;this.march=undefined;this.revision++;return true;
  }
  cancel(){this.march=undefined;this.player.dx=this.player.dz=0;}
  move(x:number,z:number,fast:boolean,dt:number){
    if(!(dt>0)||!Number.isFinite(dt+x+z)||this.inside)return;
    const p=this.player;
    const limit=Math.min(.1,dt);
    let length=Math.hypot(x,z);
    if(length>.075)this.march=undefined;
    else if(this.march!==undefined){
      x=where(this.march)-p.x;z=2.38-p.z;
      length=Math.hypot(x,z);
      fast=true;
    }else length=x=z=0;
    const speed=fast?5.43:3.22;
    const len=this.march!==undefined?Math.min(speed*limit,length):speed*limit*Math.min(1,length);
    const dx=length?x/length*len:0,dz=length?z/length*len:0;
    const toX=clamp(p.x+dx,-2.37,endX+2.37),toZ=clamp(p.z+dz,1.60,4.58);
    p.dx=toX-p.x;p.dz=toZ-p.z;p.x=toX;p.z=toZ;
    const delta=Math.hypot(p.dx,p.dz);
    if(delta>1e-5){this.trail+=delta;p.yaw=Math.atan2(p.dx,-p.dz);}
    this.focus=nearest(p.x);
    if(this.march!==undefined&&length<=len+.004){
      this.march=undefined;p.yaw=Math.PI;
    }
  }
  step(t:number,still:boolean){
    if(!(t>0)||!Number.isFinite(t))return;
    this.time+=t;
    this.hand?.step(t,still);
    const stop=this.mode==='return'||this.mode==='window'&&this.index>=2;
    this.door=clamp(this.door+(stop?1:-1)*(still?1:t*1.08),0,1);
  }
  appearance(i:number,age:number){
    if(i===addresses.length)return {age,side:0 as const,slide:0,
      lift:this.complete?1:0,settle:this.door};
    if(i===this.focus&&this.hand)return this.hand.value;
    return mounted(this.neighbours[i]??0,age);
  }
}
