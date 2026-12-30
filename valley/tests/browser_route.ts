/** Read the map served to Chrome once, then plan walks without a game instance. */
import {createInterface} from 'node:readline';
import {Valley} from '../src/world.ts';
import {chapterPlaces} from '../src/story.ts';
import {findTrail} from '../src/trail.ts';
import {layOut} from '../src/field/survey.ts';
import {planWards} from '../src/field/ward/plan.ts';

let world:Valley | undefined;
for await (const line of createInterface({input:process.stdin})) {
  const data=JSON.parse(line);
  if(!world){
    world=new Valley(data);
    for(const p of chapterPlaces(world))world.places.set(p.id,p);
    if(process.argv.includes('--world-1.0')){
      const sites=layOut(world);
      world.addObstacles(planWards(world,sites).solids);
    }
    console.log(JSON.stringify({
      places:Object.fromEntries(world.places),
      platforms:world.data.platforms
    }));
  }else{
    console.log(JSON.stringify(findTrail(world,data.from,data.to,data.flags)));
  }
}
