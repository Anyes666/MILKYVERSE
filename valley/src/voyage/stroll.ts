import type {CharacterId} from '../characters.ts';
import type {PartyState} from '../party.ts';

// A borrowed night passenger need not belong to the player's Valley party.
export function canStroll(party:PartyState|undefined,id:CharacterId){
  return !!party&&id!==party.active&&party.unlocked.includes(id)&&party.members[id].hp>0;
}
export function afterStory(party:PartyState|undefined,...people:CharacterId[]){
  const guest=people.find(id=>canStroll(party,id));
  return guest?{action:'stroll',id:guest} as const:{action:'gift',id:people[0]} as const;
}
