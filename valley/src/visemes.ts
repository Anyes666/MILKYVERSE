import tracks from '../art/starfall/articulation.json' with {type:'json'};

// A vowel's aperture and width are independent. A positive curve rounds
// and protrudes the lips, a negative one spreads the corners. One timeline
// is sampled at the voice source's clock, including two simultaneous voices.
export const lipRate=50;
export type MouthRead<T>=(id:T,channel?:'curve')=>number;
type Landmark={start:number;end:number;initial:string;vowel:string};
export type Articulated={opening:Float32Array;curve:Float32Array};
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const ease=(v:number)=>{const x=clamp(v);return x*x*(3-2*x);};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;

// "yu", the u after j/q/x and the written v are the same rounded vowel.
// zhi/chi/shi/ri and zi/ci/si are not the wide smile of the vowel in yi.
export function spelling(py:string){
  const initial=/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcswy])/.exec(py)?.[1]??'';
  let vowel=py.slice(initial.length);
  if((initial==='y'||initial==='j'||initial==='q'||initial==='x')&&vowel.startsWith('u'))vowel='v'+vowel.slice(1);
  if(vowel==='i'&&/^(?:[zcsr]|[zcs]h)$/.test(initial))vowel='apical';
  return {initial,vowel};
}

function shape(v:string,t:number){
  const release=ease((t-.43)/.51);
  const roundIn=+(/^[uv]/.test(v))*(1-ease(t/.54));
  if(v===''||v==='g')return [.26,.11] as const;
  if(v==='apical')return [.49,-.13] as const;
  if(v==='o'||v==='uo'||v.endsWith('ong'))return [.78,.88] as const;
  if(v==='u'||v==='v'||v==='un'||v==='vn')return [.59,.96] as const;
  if(v==='ui')return [.56,lerp(.82,-.65,release)] as const;
  if(v==='ie'||v==='ve'||v==='e'||v==='ei'||v==='er')
    return [.76-.21*release,-.28-.27*release+.91*roundIn] as const;
  if(v==='ou'||v==='iu')return [.81-.24*release,.47+.47*release] as const;
  if(v.includes('a')){
    const glide=v.endsWith('o')?.93:v.endsWith('i')?-.82:.06;
    return [1.04-.27*release,lerp(-.21,glide,release)+.82*roundIn] as const;
  }
  if(v.includes('i'))return [.58-.09*release,-.86] as const;
  return [.77-.17*release,-.15+.72*roundIn] as const;
}

function read(key:string,version:string){
  const encoded=(tracks as Record<string,string>)[key];
  if(!encoded)return [];
  const [hash,...edges]=encoded.split(' ');
  if(version&&version!==hash)return [];
  return edges.map(edge=>{
    const [a,b,py]=edge.split(':');
    return {start:Number(a)*.01,end:Number(b)*.01,...spelling(py)};
  });
}

// The amplitude envelope prevents a caption or a pause from animating
// the actor. Short transitions cross-fade neighbouring vowels. Bilabial
// consonants explicitly close even while the nasal m remains audible.
export function articulate(key:string,power:Float32Array,version=''):Articulated{
  const marks:Landmark[]=read(key,version);
  const curve=new Float32Array(power.length);
  if(!marks.length)return {opening:power,curve};
  const opening=new Float32Array(power.length);
  let cursor=0;
  for(let i=0;i<power.length;i++){
    const t=i/lipRate+.016;
    while(cursor<marks.length&&marks[cursor].end<t-.08)cursor++;
    let weight=0,motion=0,width=0,seal=0;
    for(let j=cursor;j<marks.length&&marks[j].start<=t+.062;j++){
      const k=marks[j],span=k.end-k.start,age=t-k.start;
      const mass=ease((age+.062)/.086)*ease((span-age+.076)/.112);
      if(!mass)continue;
      const bite='bmp'.includes(k.initial)&&k.initial!=='';
      const preface=!!k.initial&&k.initial!=='y'&&k.initial!=='w';
      const stop=preface?Math.min(span*.33,bite?.067:.045):0;
      const u=clamp((age-stop)/Math.max(.03,span-stop));
      const [jaw,bow]=shape(k.vowel,u);
      const attack=stop?ease((age+.004)/(stop+.009)):1;
      const w=k.initial==='w'?1-ease(u/.44):0;
      motion+=mass*jaw*(.74+.26*attack);
      width+=mass*lerp(bow,.82,w);
      weight+=mass;
      if(bite||k.initial==='f'){
        const close=ease((age+.041)/.043)*(1-ease((age-stop*.5)/.037));
        seal=Math.max(seal,close*(bite?1:.69));
      }
    }
    const energy=power[i],speak=Math.max(.001,weight);
    // Sighs and audible intakes of breath outside the written syllables
    // get a small unrounded aperture. The envelope still owns every pause.
    const vowel=lerp(.281,motion/speak,clamp(weight*1.9))*(1-seal);
    opening[i]=clamp(energy*vowel);
    curve[i]=clamp(weight*1.62)*width/speak*ease(energy*2.8)*(1-seal*.96);
  }
  return {opening,curve};
}

// Sunny is sculpted with open teeth at neutral. Narrow vowels are below
// that rest pose. A smile, a bilabial stop and a wide a remain distinct.
export function sunnyJaw(energy:number,curve:number){
  const accent=1-(curve<0?-.57:.285)*curve;
  return 1.96*energy*(.635+.365*energy)*accent-.96;
}

export function blendRound(curve:number,base=.17){
  return Math.min(.87,Math.max(.036,base+curve*(curve<0?.22:.69)));
}
