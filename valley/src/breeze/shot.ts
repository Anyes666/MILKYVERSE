import {characters,type StarId} from '../characters.ts';
import {frame} from '../voyage/dialogueCast.ts';
import {story} from './route.ts';

const heights=(id:StarId)=>{
  const [eyes,,crown]=frame[id];
  return {eyes:eyes*characters[id].scale,crown:crown*characters[id].scale};
};

// Keep eye lines on the same side of the lens across the cut. The camera
// sees both players reacting on the first and last lines. Short screens
// leave more of the lower third to the two-line subtitled response.
export function shot(n:number,id:StarId,phrase:number,outro:boolean,r:number,h:number,age:number,still:boolean){
  const [a,b]=story(n).pair,left=heights(a),right=heights(b);
  const side=a===id?-1:1,lead=side<0?left:right;
  const small=h<410,vertical=r<1.05;
  const hold=still?0:1-Math.exp(-.81*Math.max(0,age));
  const single=!still&&(outro?phrase===0:phrase===1);
  if(single){
    const margin=lead.crown-lead.eyes;
    const height=Math.max(margin*2.438,.857,(vertical?.86:1.158)/r);
    const size=height*(1.046-.048*hold);
    const x=side*(.609-Math.min(.19,size*r*.091));
    const y=lead.eyes-size*(small?.161:vertical?.172:.143)+Math.max(0,margin-size*.219)*.676;
    return {single,x,y,size,z:3.64,lift:small?.236:.178,track:-side*.41};
  }
  const top=Math.max(left.crown,right.crown),low=Math.min(left.eyes,right.eyes);
  const limit=vertical?2.61:small?2.64:2.57;
  const base=Math.max((top-low)*(small?2.53:2.16),limit/r,small?1.83:1.52);
  const size=base*(vertical?1:outro?1.021+.069*hold:stability(phrase,still,hold));
  const y=vertical?(top+low)*.5-size*.078:top-size*(small?.384:.36);
  const x=vertical?0:side*Math.min(.148,Math.max(.014,(size*r-limit)*.22));
  return {single,x,y,size,z:5.1,lift:vertical?1.13:.43,track:0};
}

function stability(phrase:number,still:boolean,hold:number){
  if(still)return 1.084;
  return phrase===0?1.154-.069*hold:1.038-.029*hold;
}
