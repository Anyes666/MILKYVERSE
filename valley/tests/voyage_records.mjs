// Run through voyage_records.py. Build a synthetic starting book and three
// input tapes in memory. Only the starting book is seeded in the QA database.
import assert from 'node:assert/strict';
import {initial} from '../src/save.ts';
import {balance,held,mission,numbers,readVoyage,voyageEvent} from '../src/voyage/book.ts';
import {Controls} from '../src/voyage/control.ts';
import {drive} from './night_drive.ts';

const save=initial(),v=save.voyage;
function apply(request){
  assert(voyageEvent(v,{type:'voyage',expected:v.revision,request}));
  save.revision++;
}
for(let station=1;station<=31;station++){
  apply({do:'arrive',station});
  if(station===31)break;
  for(let index=0;index<8;index++){
    const mark={team:v.team,stars:1,frames:mission(v,station,index).span+1200,score:100};
    apply({do:'finish',station,index,mark});
  }
  apply({do:'answer',station,answer:station%2?1:2});
}
// Leave a different first-passage team and nonzero training to check on reload.
apply({do:'party',team:[...v.team].reverse()});
apply({do:'rank',id:'frog',to:5});
apply({do:'style',id:'frog',style:'ember'});
apply({do:'bond',id:'frog',stage:0});
assert.deepEqual(readVoyage(v),v);

// Mirror the input-only surface used in night_input.ts. Keep the browser
// independent of the planner, including the game's hit targets and key edges.
class Surface extends EventTarget{
  style={};classList={remove(){},add(){}};
  closest(){return null;}
  contains(el){return this===el;}
  querySelector(){return this;}
  getBoundingClientRect(){return {x:0,y:0,width:1000,height:1000};}
}
class InputEvent extends Event{
  constructor(type,opts){
    super(type,opts);
    for(const k of ['code','button','pointerId','clientX','clientY'])this[k]=opts[k];
  }
}
const root=new Surface();
Object.assign(globalThis,{window:new EventTarget(),document:{elementFromPoint:()=>root},
  KeyboardEvent:InputEvent,PointerEvent:InputEvent});

async function plan(station,index,route){
  const leg=mission(v,station,index);
  assert.equal(leg.route,route);
  const {create}=await import('../src/voyage/'+route+'/rules.ts');
  const game=create(leg),controller=new Controls(root);
  controller.enabled=true;
  try{
    while(game.status==='playing'&&game.ticks<leg.span*2){
      drive(game,root);
      game.step(controller.read());
      game.sounds.length=0;
    }
    assert.equal(game.status,'clear');
    const {stars,score}=game.meter(),{inputs,frames,period,decisions}=window.nightQA;
    assert.equal(game.ticks,frames);
    assert.equal(period,12);
    assert.equal(decisions,Math.ceil(frames/period));
    return {station,index,route,span:leg.span,period,inputs,decisions,
      mark:{team:v.team,stars,score,frames}};
  }finally{controller.dispose();}
}
const tapes=[await plan(30,7,'toll'),await plan(31,0,'rail'),await plan(31,1,'wind')];
console.log(JSON.stringify({save,token:held(v,31).token,initial:numbers(v),balance:balance(v),tapes}));
