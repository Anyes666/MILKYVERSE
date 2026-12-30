// Screen text expected after the campaign scene, before selecting a second key or two tickets.
// Read the written script independently of the menu and its current conversation index.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

export function withMorning(stations,root){
  const story=JSON.parse(readFileSync(join(root,'art/starfall/morning-script.json'),'utf8'));
  const copy=structuredClone(stations);
  const last=copy.find(s=>s.id===48);
  if(!last||last.arrival.some(line=>line.text===story.wish.text))throw Error('Unexpected ending structure');
  last.arrival.push(story.wish,story.two,story.tomorrow);
  last.forks[0].option='我早点回来，等你开门';
  last.forks[1].option='我带上笔，陪你坐头班车';
  return copy;
}
