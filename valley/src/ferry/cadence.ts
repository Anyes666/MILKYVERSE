import type {StarId} from '../characters.ts';

// Seconds from the first sample of each -01 take. Landmarks are the recorded
// syllables in art/starfall/articulation.json, including the opening breaths.
export const duration:Record<StarId,number>={
  sunny:6.51,eve:6.631,verna:6.56,peach:6.851,aster:6.676,
  shiori:6.452,mio:5.676,milu:3.86,serenna:3.398
};
export type Accent={
  x:number;y:number;yaw:number;pitch:number;roll:number;blush:number;warmth:number;
  smile:number;lid:number;measure:number;lift:number;
};
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const ramp=(x:number)=>{const a=clamp(x);return a*a*(3-2*a);};
const rad=Math.PI/180;

export function inflection(id:StarId,t:number):Accent{
  const hold=(a:number,b:number,c:number,d:number)=>
    ramp((t-a)/(b-a))*(1-ramp((t-c)/(d-c)));
  const blink=(at:number)=>hold(at-.094,at-.016,at+.018,at+.157);
  const nod=(at:number)=>hold(at-.205,at-.012,at+.027,at+.325);
  let x=0,y=0,yaw=0,pitch=0,roll=0,blush=0,warmth=0,measure=0,lift=0,smile=0,lid=0;
  switch(id){
    case 'sunny':{
      // Her hands split the sky into two halves before she checks our reaction.
      const left=hold(.82,.97,1.41,1.7),right=hold(1.62,1.79,2.34,2.72);
      const sun=hold(3.82,4.18,4.66,5.08);
      x=.20*(right-left);y=-.07*(left+right)+.14*sun;
      yaw=4.8*(right-left);roll=-2.7*nod(3.43)+3.15*nod(5.93);
      pitch=2.45*nod(3.45)-3.2*sun;smile=.64*hold(3.04,3.69,6,6.48);
      lid=blink(2.89);break;
    }
    case 'eve':{
      const listen=hold(.18,.48,1.79,2.54),ask=hold(3.5,3.88,4.2,4.75);
      x=.194*listen-.116*ask;y=-.09*ask+.036*listen;
      yaw=5.4*listen-3.7*ask;roll=3.68*listen-2.9*hold(4.47,4.96,6.06,6.62);
      pitch=1.93*nod(1.94)+2.18*nod(5.57);lid=blink(3.41);
      smile=.68*hold(4.32,4.97,6.18,6.593);break;
    }
    case 'verna':{
      const guard=hold(3.95,4.29,4.92,5.57);
      x=-.24*guard;y=.057*guard;yaw=-7.35*guard;
      pitch=-1.9*nod(2.63)+3.64*nod(6.04);lid=blink(3.35);
      smile=.23*hold(5.32,5.74,6.04,6.53);break;
    }
    case 'peach':{
      // She stops guessing the glove size and measures the offered hand twice.
      const down=hold(2.46,2.84,3.91,4.42);
      measure=hold(2.67,3.05,3.93,4.47);
      const pinch=nod(3.31)-nod(3.68);
      lift=measure*pinch;
      x=.104*pinch;y=-.167*down;pitch=7.65*down+1.14*pinch;roll=3.4*nod(1.52)-3.43*down;
      lid=blink(2.44);smile=.79*hold(4.12,4.71,6.43,6.83);
      blush=.45*hold(2.33,2.76,3.9,4.68);break;
    }
    case 'aster':{
      const pocket=hold(1.72,2,2.72,3.2),order=hold(3.41,3.85,4.32,4.75);
      x=.172*pocket;y=-.18*pocket+.041*order;yaw=4.16*pocket;
      pitch=5.6*pocket-2.35*order+2.46*nod(4.78)+2.8*nod(6.19);
      lid=blink(3.19);break;
    }
    case 'shiori':{
      // Keep the head nearly still at the hairpin contact. Eyes return first.
      const avoid=hold(.47,.74,3.58,4.14),turn=hold(1.64,2.42,3.71,4.86);
      const secret=hold(2.36,2.74,3.66,4.27),ask=hold(4.73,5.13,5.88,6.42);
      x=.287*avoid-.033*ask;y=-.135*secret+.054*ask;
      yaw=7.1*turn;pitch=3.42*secret-1.67*ask;roll=-3.68*ask;
      blush=.91*hold(2.07,3.18,5.75,6.44);smile=.34*ask;lid=blink(3.66);break;
    }
    case 'mio':{
      const warm=hold(.26,.58,1.18,1.91),trust=hold(3.83,4.5,5.08,5.64);
      x=.071*warm;y=-.085*warm-.034*trust;roll=3.9*trust;
      pitch=2.33*nod(1.87)+3.14*nod(4.64);
      lid=blink(2.73);smile=.77*hold(3.13,3.87,5.12,5.66);break;
    }
    case 'milu':{
      const lamp=hold(.12,.44,1.02,1.46);
      const back=hold(1.93,2.21,2.55,2.94);
      x=-.13*lamp+.247*back;y=-.158*lamp+.093*nod(3.27);
      yaw=5*back;pitch=2.79*lamp-2.68*nod(3.28);roll=-3.83*nod(3.18);
      warmth=.8*hold(.025,.61,1.28,2.56);lid=blink(1.22);break;
    }
    case 'serenna':{
      const bird=hold(.91,1.18,1.51,2.08),shelter=hold(1.97,2.33,2.77,3.38);
      x=-.074*bird+.112*shelter;y=-.154*bird-.025*shelter;
      pitch=2.84*bird+1.8*nod(2.78);yaw=3.52*shelter;
      smile=.19*shelter;lid=blink(1.69);break;
    }
  }
  return {x,y,yaw:yaw*rad,pitch:pitch*rad,roll:roll*rad,blush,warmth,smile,lid,measure,lift};
}

// A second, short action gets its own cue. Never slow down the welcome clip to
// fill a long take. The last gesture must be over before the next response.
export function followThrough(id:StarId,t:number){
  const score=extra[id];
  if(!score)return;
  const [name,from,to]=score;
  return t>=from&&t<to?{name,phase:(t-from)/(to-from)}:undefined;
}
const extra:Partial<Record<StarId,readonly [string,number,number]>>={
  sunny:['Offer',4.89,6.43],eve:['Offer',4.66,6.46],verna:['Greet',5.12,6.52],
  peach:['Offer',2.56,4.53],aster:['Greet',4.92,6.61]
};
