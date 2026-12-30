import {partyOrder,type CharacterId} from '../characters.ts';
import {stations} from './levels.ts';

// A rider can cover the first watch for one stretch. The signed party
// never changes, including when you give up, reload, or leave mid-crossing.
export function relief(n:number,i:number):CharacterId|undefined{
  const s=stations[n-1];
  switch(s?.sequence[i]){
    case 'trail':return n===1?'shiori':n%3===1?'shiori':n%2===0?'mouse':'aban';
    case 'tide':return n%2?'sunny':'brook';
    case 'wind':return n%2?'aster':'gale';
    case 'loom':return 'peach';
    case 'rail':return 'mio';
    case 'trace':return n===1||n%2?'eve':'ember';
    // Around town everyone gets a turn, including the original travellers.
    case 'watch':return n===1?'verna':n===35?'milu':n%4===0?s.lead:partyOrder[(n+3)%partyOrder.length];
    case 'toll':return n%4?s.lead:undefined;
  }
}
