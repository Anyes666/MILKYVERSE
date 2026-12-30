import {founders} from '../src/characters.ts';
import {normalizeParty} from '../src/party.ts';
import {applyChange, initial} from '../src/save.ts';
import {cargo} from '../src/voyage/pocket/collection.ts';
import {shortest} from '../src/voyage/levels.ts';

function fixture(answer, dinner = false) {
  let save = initial();
  const change = event => {
    const result = applyChange(save, event);
    if (!result.ok) throw Error(JSON.stringify(event));
    save = result.state;
  };
  const send = request => change({type: 'voyage', expected: save.voyage.revision, request});
  send({do: 'arrive', station: 1});
  for (let index = 0; index < 8; index++) {
    const mark = {stars: 1, score: 0, frames: shortest(1, index), team: save.voyage.team};
    send({do: 'finish', station: 1, index, mark});
  }
  send({do: 'answer', station: 1, answer});
  if (dinner) {
    // Supply the prior story milestones, then record the win and invitation
    // using the same events as the adventure. The checkpoint is closeRinging's.
    save.stones = ['crag', 'grove', 'wind'];
    save.party = normalizeParty({unlocked: [...founders], order: [...founders], active: 'frog'});
    change({type: 'win'});
    change({type: 'invite', position: {x: 4.29, z: -40.83}});
  }
  return {save, exhibit: cargo(save.voyage, 1)};
}

console.log(JSON.stringify({desktop: fixture(1), touch: fixture(2), dinner: fixture(1, true)}));
