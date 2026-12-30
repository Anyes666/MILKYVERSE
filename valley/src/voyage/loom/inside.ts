import notes from '../../../art/starfall/under-script.json' with {type:'json'};
import type {Loom} from './rules.ts';

export function underLamp(station:number){
  const x=notes[station-1];
  if(x?.station!==station)throw RangeError('没有这盏灯');
  return x;
}
type Fold={step:number;name:string;words:string;start:number;end:number;order:number[]};
type Script={folds:Fold[];count:number;byCatch:number[]};
const copies=new WeakMap<Loom,Script>();

// Keep the original voice and catch schedule. The lamp first remembers it,
// then light shines through the paper, then a different line can be heard.
// Allocate ink across all three folds. Punctuation stays with its syllable.
function print(g:Loom):Script{
  const {clue,who,text}=underLamp(g.leg.station);
  const folds:Fold[]=[];
  let count=0;
  const lines=[[g.voice.who,g.voice.text],['透光',clue],[who,text]];
  for(const [step,[name,words]] of lines.entries()){
    const start=count;
    const order=Array.from(words,letter=>/\p{Script=Han}/u.test(letter)?++count:Math.max(start+1,count));
    folds.push({step,name,words,start,end:count,order});
  }
  // Divide the available catches, never the syllables at a fold. Each
  // completed fragment remains visible for the full travel of the next lamp.
  const byCatch=[0];
  for(const f of folds){
    const from=byCatch.length-1,limit=Math.round(g.count*f.end/count);
    for(let n=1;n<=limit-from;n++)byCatch.push(f.start+Math.floor(n*(f.end-f.start)/(limit-from)));
  }
  const result={folds,count,byCatch};
  copies.set(g,result);
  return result;
}
export function lanternInk(g:Loom){
  const {folds,count,byCatch}=copies.get(g)??print(g);
  const progress=(n:number)=>byCatch[Math.max(0,n)];
  const top=progress(g.landed),last=progress(g.landed-1);
  const current=folds.find(f=>f.end>=top)??folds[2];
  const end=current.order.findIndex(rank=>rank>top);
  return {current,top,last,count,visible:current.words.slice(0,end<0?undefined:end),
    letter:g.landed?current.words[current.order.findIndex((rank,k)=>rank===top&&/\p{Script=Han}/u.test(current.words[k]))]:''};
}
