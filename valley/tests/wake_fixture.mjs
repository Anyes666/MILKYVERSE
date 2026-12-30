import assert from 'node:assert/strict';
import {initial} from '../src/save.ts';
import {stations,shortest} from '../src/voyage/levels.ts';
import {readVoyage,voyageEvent} from '../src/voyage/book.ts';
import {rainScript} from '../src/starWords.ts';
import {characters} from '../src/characters.ts';
import inn from '../art/starfall/shore-script.json' with {type:'json'};
import ways from '../art/starfall/wake-script.json' with {type:'json'};
import songs from '../art/starfall/under-script.json' with {type:'json'};

const script=rainScript();
export function prepare(side=1,through=48,partial=0){
  const save=initial(),v=save.voyage;
  const send=request=>assert(voyageEvent(v,{type:'voyage',expected:v.revision,request}),JSON.stringify(request));
  const table={};
  for(let n=1;n<=through;n++){
    send({do:'arrive',station:n});
    table[n]=[];
    for(let i=0;i<(n===through&&partial?partial:8);i++){
      const mark={stars:2,score:380,frames:shortest(n,i),team:v.team};
      if(n===1&&i===0)mark.favor=side===1?'soup':'hand';
      send({do:'finish',index:i,station:n,mark});
      const candidates=[...inn,...ways].filter(row=>row.station===n&&row.after===i+1&&
        (!row.favor||row.favor===v.pages[1].result[0].favor));
      const loom=stations[n-1].sequence[i]==='loom';
      assert.equal(candidates.length,loom?0:1);
      const chosen=loom?songs[n-1]:candidates[0];
      const second=chosen.from&&v.pages[chosen.from].reply===2;
      const text=second?chosen.other:chosen.text;
      const who=chosen.who||characters[chosen.actor].name;
      const prev=chosen.from,token=prev?stations[prev-1].forks[v.pages[prev].reply-1].token:'';
      table[n].push({text,who,token,after:i+1,cue:script.seen.get(who+'\n'+text)});
    }
    if(n===through&&partial)break;
    send({do:'answer',station:n,answer:side});
  }
  assert.deepEqual(readVoyage(v).pages,v.pages);
  return {save,table};
}
if(import.meta.main)console.log(JSON.stringify(prepare(...process.argv.slice(2).map(Number))));
