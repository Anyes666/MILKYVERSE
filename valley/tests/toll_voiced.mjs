import assert from 'node:assert/strict';
import {initial} from '../src/save.ts';
import {mission,numbers,voyageEvent} from '../src/voyage/book.ts';
import {rainScript,voiceActor} from '../src/starWords.ts';
import {gathering} from '../src/voyage/toll/score.ts';

const choice=Number(process.argv[2]);
assert(choice===1||choice===2);
const save=initial(),v=save.voyage;
function apply(request){
  assert(voyageEvent(v,{type:'voyage',expected:v.revision,request}));
  save.revision++;
}
// Only the final leg is played. These prior marks are synthetic.
for(let station=1;station<=48;station++){
  apply({do:'arrive',station});
  for(let index=0;index<(station===48?7:8);index++){
    apply({do:'finish',station,index,mark:{team:v.team,stars:1,frames:mission(v,station,index).span,score:100}});
  }
  if(station<48)apply({do:'answer',station,answer:choice});
}
const leg=mission(v,48,7);
assert.equal(leg.choice,choice);
assert.equal(leg.route,'toll');
assert.equal(numbers(v).legs,383);
const {seen,cues}=rainScript();
const lines=gathering.map(([who,text],i)=>{
  const cue=seen.get(who+'\n'+text),actor=voiceActor(who);
  assert.equal(cues[cue].actor,actor);
  assert.equal(cues[cue].text,text);
  return {number:i+1,who,text,actor,cue};
});
assert.equal(new Set(lines.map(l=>l.cue)).size,22);
console.log(JSON.stringify({save,leg,lines}));
