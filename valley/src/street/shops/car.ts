import {type Block,type Shop,type V,soft} from '../block.ts';
import {carriage} from './lamps/coach.ts';
import {curtain,drawer,seat} from './lamps/passenger.ts';
import {flame,kitchen,starLamp,steam} from './lamps/stove.ts';

const {PI,sin,max}=Math;

export function car(b:Block):Shop{
  const grip:V=[-.46,1.164,.742];
  b.part('car-dining-coach',[0,0,0],m=>{carriage(m);kitchen(m);seat(m);});
  const light=b.part('car-tenth-lamp',grip,starLamp);
  const wick=b.part('car-star-flame',[0,0,.097],flame,light);
  const blinds=[-1,1].map(s=>b.part('car-blind-'+s,[s*1.121,.821,.163],m=>curtain(m,s)));
  const board=b.part('car-pencil-and-wrapper',[.217,1.207,.408],drawer);
  const vapour=b.part('car-tea-steam',[-1.798,1.143,.579],steam);

  return {grip,pose({age,lift,settle}){
    // Only the lamp answers the first cue. Once the curtains part, the
    // writing board folds down around its two fixed brass hinge pins.
    const on=soft(lift),open=soft(settle/.822),out=soft((settle-.191)/.76);
    const drift=sin(age*1.923);
    wick.isVisible=on>0;
    wick.scaling.setAll(max(.001,on*(1+.046*drift)));
    wick.rotation.z=.043*sin(age*2.401);
    light.position.x=grip[0]-.362*soft(settle/.52);
    for(const blind of blinds)blind.scaling.x=1-.793*open;
    const angle=-PI*.5+(PI*.5+.169)*out;
    board.rotation.x=angle;
    board.position.set(.217,.983-.224*sin(angle),.408+.224*Math.cos(angle));
    vapour.rotation.z=.22+.169*drift;
    vapour.scaling.y=.909+.248*sin(age*2.614);
  }};
}
