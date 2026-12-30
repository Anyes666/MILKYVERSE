import {withMorning} from './night_insets.mjs';
import {resolve} from 'node:path';
import {initial} from '../src/save.ts';
import {partyOrder} from '../src/characters.ts';
import {rainScript} from '../src/starWords.ts';
import {readVoyage, voyageEvent} from '../src/voyage/book.ts';
import {letters, shortest, stations} from '../src/voyage/levels.ts';
import {reunions} from '../src/voyage/reunion.ts';

// Synthetic prerequisites use the actual journal rules. The Chrome run
// receives these saves, then exercises the public controls and real audio.
function fixture(pick, touch = false) {
  const save = initial();
  const voyage = save.voyage;
  const send = request => {
    if (!voyageEvent(voyage, {type: 'voyage', expected: voyage.revision, request})) {
      throw Error(JSON.stringify(request));
    }
  };
  for (let station = 1; station <= stations.length; station++) {
    send({do: 'arrive', station});
    for (let index = 0; index < 8; index++) {
      const mark = {stars: 1, score: 0, frames: shortest(station, index), team: voyage.team};
      send({do: 'finish', station, index, mark});
    }
    // The station answer goes the other way so the test distinguishes the
    // reply in training from the unrelated souvenir choice in the journal.
    if (!touch || station !== 48) send({do: 'answer', station, answer: 3 - pick});
  }
  for (const id of partyOrder) {
    send({do: 'rank', id, to: 4});
    send({do: 'bond', id, stage: 0});
    if (touch && id === 'shiori') continue;
    send({do: 'bond', id, stage: 1, answer: pick});
    send({do: 'bond', id, stage: 2});
  }
  const loaded = readVoyage(voyage);
  for (const id of partyOrder) {
    if (JSON.stringify(loaded.training[id]) !== JSON.stringify(voyage.training[id])) {
      throw Error('The journal does not preserve fixture training for ' + id);
    }
  }
  return save;
}

const {seen} = rainScript();
const cast = partyOrder.map(id => {
  const {who, title, scene, station, lines} = reunions[id];
  const choices = letters[id].forks.map(fork => fork.option);
  const cues = lines.map(text => seen.get(who + '\n' + text));
  if (cues.some(cue => !cue)) throw Error('Missing voice cue for ' + id);
  return {id, who, title, scene, station, lines, choices, cues};
});
const last = withMorning(stations,resolve(import.meta.dirname,'..')).at(-1);
console.log(JSON.stringify({
  cast,
  desktop: [fixture(1), fixture(2)],
  touch: fixture(2, true),
  lastArrival: last.arrival.length,
  lastAnswer: last.last.length + 1,
}));
