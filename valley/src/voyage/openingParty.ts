import {characterModel} from '../characters.ts';
import {loadLanes} from '../landfall.ts';
import type {Rider} from './base.ts';

export async function modelBytes(url:string,signal:AbortSignal){
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error('角色模型读取失败 '+url);
  return new Uint8Array(await response.arrayBuffer());
}

// The two speaking frogs need independent animation, expressions and scarves.
// Only the source of the opening double can cross the scene boundary, once.
let crossing:{url:string;bytes:Uint8Array;until:number}|undefined;
let expiry:number|undefined;
export function openingDouble(){
  const url=characterModel('frog'),stop=new AbortController();
  const source=modelBytes(url,stop.signal);
  let readers=2,bytes:Uint8Array|undefined;
  return {
    async read(signal:AbortSignal){
      const leave=()=>{if(!--readers)stop.abort();};
      signal.addEventListener('abort',leave,{once:true});
      try{
        bytes=await source;
        if(!signal.aborted)return bytes.slice();
      }
      finally{signal.removeEventListener('abort',leave);}
    },
    keep(){
      if(!bytes||bytes.length>8*1024*1024)return;
      crossing={url,bytes,until:Date.now()+120000};
      clearTimeout(expiry);
      expiry=window.setTimeout(()=>{crossing=undefined;},120000);
    }
  };
}

// The first step already accepts all four slots. Start transfers together
// at boarding, retain the two import lanes and await every actor before play.
export async function openingParty(party:readonly Rider[],stop:AbortController,load:(i:number,bytes:Uint8Array)=>Promise<void>){
  const warm=crossing;
  crossing=undefined;clearTimeout(expiry);
  const {signal}=stop;
  const files=party.map(({id})=>{
    const url=characterModel(id);
    return warm?.url===url&&Date.now()<warm.until?Promise.resolve(warm.bytes):modelBytes(url,signal);
  });
  try{
    await Promise.all([Promise.all(files),loadLanes(files.length,async i=>{
      const data=await files[i];
      if(!signal.aborted)await load(i,data);
    },()=>!signal.aborted)]);
  }finally{stop.abort();}
}
