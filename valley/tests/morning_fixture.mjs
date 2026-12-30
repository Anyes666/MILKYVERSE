import { initial } from '../src/save.ts';
import { rainScript } from '../src/starWords.ts';
import { words } from '../src/morning/book.ts';
import { readVoyage, voyageEvent } from '../src/voyage/book.ts';
import { shortest, stations } from '../src/voyage/levels.ts';

// Only the prerequisites are seeded. No morning memory is put in the fixture.
function fixture(favor, ending) {
  const save = initial();
  const voyage = save.voyage;
  function send(request) {
    if (!voyageEvent(voyage, { type: 'voyage', expected: voyage.revision, request })) {
      throw Error(`Invalid fixture step: ${JSON.stringify(request)}`);
    }
  }
  for (const { id: station } of stations) {
    send({ do: 'arrive', station });
    for (let index = 0; index < 8; index++) {
      const mark = { stars: 1, score: 0, frames: shortest(station, index), team: voyage.team };
      if (station === 1 && index === 0) mark.favor = favor;
      send({ do: 'finish', station, index, mark });
    }
    send({ do: 'answer', station, answer: station === 48 ? ending : 1 });
  }
  const loaded = readVoyage(voyage);
  if (loaded.pages[1]?.result[0]?.favor !== favor || loaded.pages[48]?.reply !== ending) {
    throw Error('The journal did not preserve the required branches');
  }
  return save;
}

const { seen } = rainScript();
const lines = Object.fromEntries(Object.entries(words).map(([id, line]) => [
  id, { ...line, cue: seen.get(`${line.who}\n${line.text}`) ?? null },
]));
console.log(JSON.stringify({ lines, saves: { soup: fixture('soup', 1), hand: fixture('hand', 2) } }));
