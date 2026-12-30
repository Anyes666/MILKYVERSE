import type {StarId} from './characters.ts';

type Region = readonly [number,number,number,number];
interface Portrait {
  // Measurements in millimetres on the rest mesh, X right on the front view.
  // The eyes are independent because the source heads already have a tilt.
  right:Region;left:Region;mouth:Region;
  // Rest lip seam in mouth-local units (offset, tilt, curvature), jaw travel
  // in mm. Sunny has an open, sculpted mouth and uses the original cavity.
  articulation:Region;
  // Eye-line slope, iris centre offset towards the temple and vertical offset.
  slope:number;iris:Region;
  // Width and height radii, minimum facial depth and front of the orbital rim.
  face:Region;
  skin:readonly [number,number,number];
  ink:readonly [number,number,number];
  // First blink and average interval in seconds.
  rhythm:readonly [number,number];
}
export const portraits:Record<StarId,Portrait>={
  eve:{
    right:[-39,999,14.9,10.5],left:[19,1009.5,15,10.5],mouth:[-4.7,968,12,4],
    articulation:[-.205,.46,.455,2.9],
    slope:.19,iris:[-2,-.7,8.1,8.6],face:[58,61,11,47.8],
    skin:[.925,.792,.766],ink:[.235,.119,.124],rhythm:[2.3,3.91]
  },
  verna:{
    right:[-26.4,1003,12.4,4.9],left:[19.7,1007.7,13.2,5.5],mouth:[-2,970,13,5.1],
    articulation:[.032,.262,.32,2.7],
    slope:.116,iris:[-1,-.5,6.3,6.6],face:[45,55,10,35.9],
    skin:[.905,.742,.746],ink:[.123,.059,.144],rhythm:[3.4,4.63]
  },
  sunny:{
    right:[-70.5,865,33.1,33.3],left:[70.5,865,33.1,33.3],mouth:[-.5,793,25,18],
    articulation:[0,0,0,9.3],
    slope:0,iris:[-8.5,-4.3,21,27],face:[137,121,70,134],
    skin:[.952,.792,.704],ink:[.248,.126,.124],rhythm:[1.8,3.58]
  },
  peach:{
    right:[-94,777.5,53,42],left:[96.5,777.5,53,42],mouth:[1,707,20,7],
    articulation:[-.185,.025,.92,5.1],
    slope:0,iris:[-14,-6.4,34,35],face:[180,135,66,158],
    skin:[.968,.8,.78],ink:[.318,.137,.141],rhythm:[2.8,3.19]
  },
  aster:{
    right:[-94,727,54,46],left:[94,727,54,46],mouth:[-.5,649,21,7],
    articulation:[-.325,.034,1.05,5.7],
    slope:0,iris:[-15,-8,33,39],face:[181,124,73,160],
    skin:[.967,.833,.79],ink:[.104,.057,.116],rhythm:[1.4,4.19]
  },
  shiori:{
    right:[-35.7,1049.9,18.3,9],left:[33.9,1050.8,18.9,9],mouth:[-.9,1008.5,8.7,3.3],
    articulation:[.106,.058,-.427,2.37],
    slope:.019,iris:[-3.69,-1.14,9.56,7.77],face:[61,65,35,67],
    skin:[.962,.793,.746],ink:[.153,.076,.111],rhythm:[2.11,3.78]
  },
  mio:{
    right:[-14.25,1047,12,5],left:[35.25,1049,12.75,5.25],mouth:[12,1012,12.75,4.5],
    articulation:[-.119,.165,.284,2.88],
    slope:.053,iris:[-2,-.78,6.24,5.35],face:[46,57,16,39.5],
    skin:[.95,.791,.742],ink:[.181,.103,.103],rhythm:[3.03,4.32]
  },
  milu:{
    right:[-46.4,914.8,26,23.2],left:[70,920,25.6,23.2],mouth:[14.4,863.6,20,7.6],
    articulation:[.102,.191,-.245,4.15],
    slope:.051,iris:[-7.22,-4.03,15.7,19.7],face:[93,85,72,119],
    skin:[.97,.815,.742],ink:[.253,.154,.12],rhythm:[1.19,3.07]
  },
  serenna:{
    right:[-24.2,1003.6,10.4,3.4],left:[17.2,1006,10.4,3.4],mouth:[-.8,978.2,10,4],
    articulation:[.093,.123,-.508,1.98],
    slope:.062,iris:[-1,-.04,4.55,4.27],face:[38.6,47,2.34,11.2],
    skin:[.917,.846,.861],ink:[.149,.142,.174],rhythm:[3.66,5.14]
  }
};

function ease(t:number){
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

// A quick downstroke and a slower recovery, with a second blink occasionally.
// Derive each stroke from elapsed time so a low rendering rate cannot extend it.
export function starBlink(id:StarId,elapsed:number){
  const [first,interval]=portraits[id].rhythm;
  const t=elapsed-first;
  if(t<0)return 0;
  const stroke=Math.floor((t+.7)/interval);
  let age=t-stroke*interval-.51*Math.sin(2.239*stroke);
  if(stroke%5===3&&age>.32)age-=.368;
  if(age<=0||age>=.262)return 0;
  return ease(age/.081)*(1-ease((age-.114)/.148));
}

type EyeLine={
  facing:number;incline:number;solo:boolean;speaking:boolean;still:boolean;
};

// Two actors can be at different heights. Their focus should meet before
// the much slower head turn finishes. Directing this in face coordinates
// also keeps the eyes on the other actor when the phone changes width.
export function dialogueEyes(id:StarId,p:EyeLine,age:number,quiet:boolean,ask:boolean){
  const {solo,facing,speaking,still}=p;
  const reserved=id==='shiori'||id==='serenna'||id==='verna'||id==='aster';
  const lift=solo?0:Math.max(-.145,Math.min(.145,-p.incline*1.04));
  const focus=solo?-.046:speaking?(ask?.285:.196):.285;
  const towards=solo?-1:facing;
  // A listener meets the speaker. Shiori drops her eyes on an admission
  // and steals a look back. Milu checks her lamp before looking up.
  const lookDown=still||!speaking?0:
    ease((age-.28)/.132)*(1-ease((age-(quiet?.94:.62))/.143))*
    (id==='milu'?.91:id==='shiori'?(quiet?1:.52):quiet?(reserved?.58:.43):0);
  const side=id==='shiori'?.392:id==='milu'?.133:.095;
  const lock=still?0:ease((age-.058)/.098)*(1-ease((age-.23)/.221));
  const x=towards*(focus-side*lookDown+lock*(speaking?.048:.033));
  const y=lift-.139*lookDown+lock*(ask?.044:-.018);
  return {x:Math.max(-.33,Math.min(.33,x)),y:Math.max(-.184,Math.min(.184,y))};
}

// Follow the rise and recovery of the authored motion in art/starfall/motion.py,
// so a slow-motion greeting, a crossfade or a paused preview retains its pose.
export function starExpression(clip:string,phase:number){
  const hold=(start:number,peak:number,release:number,end:number)=>
    ease((phase-start)/(peak-start))*(1-ease((phase-release)/(end-release)));
  switch(clip){
    case 'Hurt':return {lid:hold(0,.23,.43,1),smile:0};
    case 'Welcome':
    case 'Greet':return {lid:0,smile:.83*hold(0,.25,.72,1)};
    case 'Offer':return {lid:0,smile:.52*hold(.03,.29,.59,.98)};
    case 'Taste':return {lid:hold(.33,.435,.55,.69),smile:.58*hold(.23,.42,.7,.98)};
    case 'Groove':return {lid:0,smile:(.6-.21*Math.cos(phase*4*Math.PI))*hold(0,.14,.86,1)};
    default:return {lid:0,smile:0};
  }
}
