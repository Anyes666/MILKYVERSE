import type {FieldPlant} from './flowerFields.ts';

import type {Footprint} from './plinths.ts';
export const bedPixels=512,bedSpan=40;
const density=bedPixels/bedSpan;
const {floor,round,min,max}=Math;
type Stamp={delta:Int16Array;brightness:Uint8Array};

// The same skewed world-space field guides the painted undergrowth and the
// live blades. Integer remainders keep cell colours consistent across GLSL
// and JavaScript, including north and west of the origin.
function patchHash(x:number,z:number){
  const row=z-289*floor(z/289);
  const column=x+(34*row+10)*row%289;
  const cell=column-289*floor(column/289);
  return (34*cell+10)*cell%289/288;
}
export function meadowCover(x:number,z:number){
  const u=.27*x-.19*z,v=.15*x+.48*z;
  const i=floor(u),j=floor(v),s=u-i,t=v-j;
  const a=s*s*(3-2*s),b=t*t*(3-2*t);
  const lo=patchHash(i,j)*(1-a)+patchHash(i+1,j)*a;
  const hi=patchHash(i,j+1)*(1-a)+patchHash(i+1,j+1)*a;
  return lo*(1-b)+hi*b;
}
export const meadowInk=`
float patchHash(vec2 cell){
  float row=mod(cell.y,289.);
  float column=mod(cell.x+mod((34.*row+10.)*row,289.),289.);
  return mod((34.*column+10.)*column,289.)/288.;
}
float meadowCover(vec2 p){
  vec2 q=mat2(.27,.15,-.19,.48)*p;
  vec2 cell=floor(q),f=fract(q);
  f=f*f*(3.-2.*f);
  return mix(mix(patchHash(cell),patchHash(cell+vec2(1.,0.)),f.x),
             mix(patchHash(cell+vec2(0.,1.)),patchHash(cell+vec2(1.)),f.x),f.y);
}
vec3 meadowPigment(float tone,float grove,float wind){
  vec3 low=vec3(.147,.516,.391)+grove*vec3(-.048,-.059,.029)+wind*vec3(.186,.087,-.066);
  vec3 high=vec3(.733,.848,.356)+grove*vec3(-.219,-.044,.128)+wind*vec3(.157,.034,.004);
  return mix(low,high,tone);
}`;

export const swardFadeStart=.52;
function contactWeight(east:number,north:number,x:number,z:number,reach:number){
  const t=min(1,max(0,(Math.hypot(east-x,north-z)/reach-swardFadeStart)/(1-swardFadeStart)));
  return .76*(1-t*t*(3-2*t));
}

// A local contact layer. Depositing precomputed soft footprints when a
// sward tile changes keeps grass out of the full shadow pass.
function brush(size:number,fall:number,strength:number):Stamp{
  const r=Math.ceil(size),delta=[],light=[];
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
    const a=max(0,1-(i*i+j*j)/(size*size));
    if(a<=0)continue;
    delta.push(i+bedPixels*j);light.push(round(255*strength*a**fall));
  }
  return {delta:Int16Array.from(delta),brightness:Uint8Array.from(light)};
}
const brushes=[brush(1.85,1.56,.528),brush(2.38,1.65,.711),brush(3.027,2.1,.816),brush(4.2,2.33,.625)];

export function shadeBed(field:Uint8Array,x:number,z:number,matrices:Float32Array,count:number,
                         plots:Map<number,FieldPlant[]>,high:boolean,reach?:Float32Array){
  field.fill(0);
  function deposit(east:number,north:number,stamp:Stamp,strength:number){
    const i=floor((east-x)*density+bedPixels*.5);
    const j=floor((north-z)*density+bedPixels*.5);
    if(i<5||i>=bedPixels-5||j<5||j>=bedPixels-5)return;
    const p=j*bedPixels+i,s=stamp.delta,b=stamp.brightness;
    for(let k=0;k<s.length;k++){
      const spot=p+s[k],old=field[spot],light=round(b[k]*strength);
      field[spot]=min(255,max(old,light)+((min(old,light)*29)>>7));
    }
  }
  for(let i=0;i<count;i++){
    const k=i*16,h=matrices[k+5],east=matrices[k+12],north=-matrices[k+14];
    const weight=reach?contactWeight(east,north,x,z,reach[i]):1;
    if(weight>.01)deposit(east,north,brushes[h<.162?0:h<.234?1:2],weight);
  }
  const a=floor(x/16),b=floor(z/16);
  for(let i=a-2;i<=a+2;i++)for(let j=b-2;j<=b+2;j++){
    const plants=plots.get(i+1024*j);if(!plants)continue;
    for(const p of plants)if(high||p.float<=.67)deposit(p.x,p.z,brushes[p.size>.43?3:1],1);
  }
  return field;
}

// Shade exactly the projected bottoms of the feet, with a short penumbra.
// The grass and the houses share one local R8 sampler on all three tiers.
export function shadeFeet(field:Uint8Array,x:number,z:number,feet:Footprint[]){
  const half=bedPixels/2;
  for(const p of feet){
    const u=p.halfU,v=p.halfV,spread=.273+.16*Math.min(2,u+v);
    if(Math.abs(p.x-x)>bedSpan/2+u+v+spread||Math.abs(p.z-z)>bedSpan/2+u+v+spread)continue;
    const a=(p.x-x)*density+half-.5,b=(p.z-z)*density+half-.5;
    const r=Math.ceil((Math.hypot(u,v)+spread)*density),sn=Math.sin(p.a),cs=Math.cos(p.a);
    const lo=Math.max(0,Math.floor(a-r)),hi=Math.min(bedPixels-1,Math.ceil(a+r));
    const first=Math.max(0,Math.floor(b-r)),last=Math.min(bedPixels-1,Math.ceil(b+r));
    for(let j=first;j<=last;j++)for(let i=lo;i<=hi;i++){
      const dx=(i-a)/density,dz=(j-b)/density;
      const pu=Math.abs(dx*cs-dz*sn),pv=Math.abs(dx*sn+dz*cs);
      const edge=p.round?(Math.sqrt((pu/u)**2+(pv/v)**2)-1)*Math.min(u,v):
        Math.sqrt(Math.max(0,pu-u)**2+Math.max(0,pv-v)**2);
      if(edge>spread)continue;
      const q=1-Math.max(0,edge-.028)/spread;
      const cell=i+j*bedPixels;
      field[cell]=Math.max(field[cell],Math.round(232*q*q));
    }
  }
  return field;
}
