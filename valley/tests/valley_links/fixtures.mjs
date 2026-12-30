// Generate valid QA checkpoints for first visits to long-unlocked field
// activities. These fixtures deliberately contain no activity results.
import {readFileSync} from 'node:fs';
import {Valley} from '../../src/world.ts';
import {layOut} from '../../src/field/survey.ts';
import {Adventure} from '../../src/simulation.ts';
import {initial,MemoryJournal} from '../../src/save.ts';
import {normalizeParty} from '../../src/party.ts';
import {readVoyage,voyageEvent} from '../../src/voyage/book.ts';
import {shortest,stations} from '../../src/voyage/levels.ts';
import {partyOrder} from '../../src/characters.ts';
const world=new Valley(JSON.parse(readFileSync(new URL('../../../game/assets/valley.json',import.meta.url),'utf8')));
const store=new MemoryJournal();
new Adventure(world,store.state,store);
const places=layOut(world);
const save=initial();
Object.assign(save,{won:true,rift:true,groveBridge:true,seconds:834,
  opened:['chest0'],stones:['grove','crag','wind'],fallen:['warden','boss'],
  party:normalizeParty({unlocked:partyOrder,active:'frog',order:['frog','mio','shiori','milu']})});
Object.assign(save.supper,{intro:true,heard:true,invited:true,dinner:true,wind:true});
const v=save.voyage;
function send(request){
  if(!voyageEvent(v,{type:'voyage',expected:v.revision,request}))throw Error(JSON.stringify(request));
}
let pending;
for(const {id:station} of stations){
  send({do:'arrive',station});
  for(let index=0;index<8;index++){
    const mark={stars:1,score:0,frames:shortest(station,index),team:v.team};
    if(station===1&&index===0)mark.favor='hand';
    send({do:'finish',station,index,mark});
  }
  if(station===48)pending=structuredClone(save);
  send({do:'answer',station,answer:1});
}
send({do:'rank',id:'milu',to:4});
if(!readVoyage(v).pages[48]?.reply)throw Error('没有收录末站回信');
console.log(JSON.stringify({save,pending,sites:Object.fromEntries(places.map(p=>[p.id,p]))}));
