import {initial} from '../src/save.ts';
import {rainScript} from '../src/starWords.ts';
import {readVoyage, voyageEvent} from '../src/voyage/book.ts';
import {shortest} from '../src/voyage/levels.ts';
import {addresses,arrival,lantern,streetOf} from '../src/street/book.ts';
import {track} from '../src/street/hand.ts';

// This fixture stops at station 8 before writing a choice, leaving the last
// part of the crossing to the regular browser controls. All tests use QA slots.
const save=initial(),v=save.voyage;
const send=request=>{
  if(!voyageEvent(v,{type:'voyage',expected:v.revision,request}))throw Error(JSON.stringify(request));
};
for(let i=1;i<=8;i++){
  send({do:'arrive',station:i});
  for(let j=0;j<8;j++){
    const mark={stars:1,score:0,frames:shortest(i,j),team:v.team};
    send({do:'finish',station:i,index:j,mark});
  }
  if(i<8)send({do:'answer',station:i,answer:2});
}
if(streetOf(readVoyage(v)).some(Boolean))throw Error('The street opened too soon');
const {seen}=rainScript();
const line=({who,text})=>({who,text,id:seen.get(who+'\n'+text)});
const rows=addresses.map(({id,who,title,station,lines})=>({
  id,station,who,title,
  voices:lines.map(text=>line({who,text})),
  moves:[-1,1].map(dir=>Array.from({length:18},(_,j)=>track(id,(j+1)*dir/18)))
}));
console.log(JSON.stringify({save,rows,gate:arrival.map(line),car:lantern.map(line)}));
