/** Rehearse the rail intercom against the measured MP3 lengths. Simulates
 * the voice bus and decode latency; no Web Audio device is involved. */
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {makeLeg} from '../src/voyage/levels.ts';
import {introParty} from '../src/voyage/base.ts';
import {requirement} from '../src/voyage/book.ts';
import {Dispatch} from '../src/voyage/rail/rules.ts';
import {JourneyVoice} from '../src/voyage/journeyVoice.ts';
import {dispatcher,broadcasts} from '../src/voyage/stationCalls.ts';
import {pilot} from './voyage/rail.ts';
import {rainScript} from '../src/starWords.ts';
import intercom from '../art/starfall/carriage-script.json' with {type:'json'};
import type {StarVoices} from '../src/starDubbing.ts';

const {seen}=rainScript();
const {clips}=JSON.parse(readFileSync('../verification/valley/starfall/voice-check.json','utf8'));
const calls:Readonly<Record<number,readonly string[]>>=intercom;
for(const [stride,lag] of [[1,0],[3,12],[12,34]]){
  for(const choice of [1,2] as const){
    let end=0,current:Dispatch;
    const heard:{tick:number;who:string;text:string;station:number;end:number}[]=[];
    const bus={get speaking(){return current.ticks<end;},say(who:string,text:string){
      const tick=current.ticks,station=current.leg.station;
      assert(!this.speaking,'overlapping speech');
      const key=seen.get(who+'\n'+text);
      assert(key&&clips[key],who+' / '+text);
      end=tick+lag+Math.ceil(clips[key].seconds*60);
      heard.push({tick,who,text,station,end});
    }};
    let visited=0,shortest=Infinity;
    for(let station=1;station<=48;station++){
      const caption={textContent:''},start=heard.length;
      current=new Dispatch(makeLeg(station,'rail',introParty,requirement(station).length?choice:0));
      const voice=new JourneyVoice(bus as unknown as StarVoices,{querySelector:()=>caption} as unknown as HTMLElement);
      const [speaker,words]=calls[station];
      end=0;
      for(let i=0;i<16000&&current.status==='playing';i++){
        current.step(pilot(current));
        if(i%stride)continue;
        const n=heard.length;
        voice.step(current,current.meter());
        if(n!==heard.length&&heard.at(-1)!.text===words){
          assert(current.next,'both inner points must be locked');
          assert.equal(caption.textContent,speaker+'　'+words);visited++;
        }
      }
      assert.equal(current.status,'clear');
      const local=heard.slice(start);
      const line=local.filter(r=>r.text===words);
      assert.equal(line.length,1,JSON.stringify({station,words,local}));
      assert.equal(line[0].who,speaker);
      assert.equal(local[0].who,dispatcher);
      assert.equal(local[0].text,broadcasts[station-1]);
      assert.equal(local.at(-1)!.text,broadcasts[48+station-1]);
      assert(current.ticks>=end,'final line truncated at '+station);
      shortest=Math.min(shortest,current.ticks-end);
    }
    assert.equal(visited,48);
    const counts=new Map<string,number>();
    for(const {text} of heard)counts.set(text,(counts.get(text)||0)+1);
    assert.equal(Math.max(...counts.values()),1,JSON.stringify([...counts].filter(([,n])=>n>1)));
    console.log(JSON.stringify({choice,decisionHz:60/stride,lag,visited,total:heard.length,different:counts.size,shortest}));
  }
}
