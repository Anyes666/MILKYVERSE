/** Read the map served to Chrome once, then plan walks without a game instance. */
import {createInterface} from 'node:readline';
import {Valley} from '../src/world.ts';
import {chapterPlaces} from '../src/story.ts';
import {findTrail} from '../src/trail.ts';

let world:Valley | undefined;
for await (const line of createInterface({input:process.stdin})) {
  const data=JSON.parse(line);
  if(!world){
    world=new Valley(data);
    console.log(JSON.stringify({
      places:Object.fromEntries([...world.data.items,...chapterPlaces(world)].map(p=>[p.id,p])),
      platforms:world.data.platforms
    }));
  }else{
    console.log(JSON.stringify(findTrail(world,data.from,data.to,data.flags)));
  }
}
