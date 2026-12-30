// Executed only against the pre-integration source in the verified local archive.
import {initial} from './src/save.ts';
import {starEvent} from './src/starBook.ts';
import {normalizeParty} from './src/party.ts';
import {voyageEvent} from './src/voyage/book.ts';
import {shortest,stations} from './src/voyage/levels.ts';
function partial(){
  const save=initial();
  function rain(request){
    if(!starEvent(save,{...request,expected:save.stars.revision,partyRevision:save.party.revision}))throw Error('rain');
  }
  rain({type:'rainChapter',id:'sunny',branch:2});
  rain({type:'rainInvite',focus:'aster',rolls:Array(10).fill(.9)});
  const v=save.voyage;
  function send(request){
    if(!voyageEvent(v,{type:'voyage',expected:v.revision,request}))throw Error(JSON.stringify(request));
  }
  for(let station=1;station<=24;station++){
    send({do:'arrive',station});
    for(let index=0;index<(station===24?4:8);index++){
      const mark={stars:1,score:0,frames:shortest(station,index),team:v.team};
      if(station===1&&index===0)mark.favor='hand';
      send({do:'finish',station,index,mark});
    }
    if(station<24)send({do:'answer',station,answer:station%2?1:2});
  }
  send({do:'rank',id:'aster',to:4});
  save.revision=501;
  return save;
}
const early=initial();
delete early.stars;delete early.voyage;delete early.lantern;
Object.assign(early,{seconds:375,won:true,rift:true,groveBridge:true,opened:['chest0'],stones:['grove','crag','wind'],fallen:['warden','boss'],
  party:normalizeParty({unlocked:['frog','mouse','egg','aban'],order:['frog','aban','egg','mouse'],active:'frog'})});
Object.assign(early.supper,{intro:true,heard:true,invited:true,dinner:true,wind:true});
console.log(JSON.stringify({early,partial:partial(),where:stations[23].title,place:stations[23].place}));
