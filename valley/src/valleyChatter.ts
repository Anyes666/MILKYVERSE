import script from '../art/night-script.json' with {type:'json'};
import {isStar,type CharacterId} from './characters.ts';
import {callouts} from './starWords.ts';
import {rainCast} from './starTales.ts';
import type {Weather} from './weather.ts';

export function greeting(id:CharacterId){
  return isStar(id)?rainCast[id].intro:script.weather[id].hello;
}

export function records(id:CharacterId){
  const a=script.weather[id],b=callouts[id];
  return [
    {key:'hello',title:'第一次见面',text:greeting(id),pose:'Greet'},
    {key:'rest',title:'歇一歇',text:a.rest,pose:'Idle'},
    {key:'rain',title:'下雨了',text:a.rain,pose:'Offer'},
    {key:'snow',title:'初雪',text:a.snow,pose:'Greet'},
    {key:'dusk',title:'入夜以后',text:a.dusk,pose:'Idle'},
    {key:'swap',title:'换我上场',text:b.swap,pose:'Greet'},
    {key:'cast',title:'战技',text:b.cast,pose:'Slam'},
    {key:'burst',title:'爆发',text:b.burst,pose:'Burst'},
    {key:'win',title:'胜利',text:b.win,pose:'Groove'}
  ] as const;
}

export type Topic='rain'|'snow'|'dusk'|'rest';

// Count natural time in the valley. Staying in a menu or a photo preview never advances an aside.
export class ValleyChatter{
  private quiet=0;
  private idle=0;
  private age=0;
  private next=0;
  private said=new Set<string>();
  private last?:CharacterId;
  step(id:CharacterId,dt:number,available:boolean,still:boolean,weather:Weather,dusk:boolean){
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=Math.min(dt,.25);
    if(!available||id!==this.last){
      this.quiet=0;this.idle=0;this.last=id;
      return;
    }
    this.quiet+=dt;this.age+=dt;
    this.idle=still?this.idle+dt:0;
    if(this.quiet<2.7||this.age<this.next)return;
    const can=(key:Topic)=>!this.said.has(id+'/'+key);
    let topic:Topic;
    if((weather==='rain'||weather==='snow')&&can(weather))topic=weather;
    else if(dusk&&can('dusk'))topic='dusk';
    else if(this.idle>11&&can('rest'))topic='rest';
    else return;
    this.said.add(id+'/'+topic);
    this.next=this.age+34;
    return script.weather[id][topic];
  }
}
