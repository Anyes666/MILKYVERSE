import {tau,type Stage} from '../base.ts';
import {glyph,inner,mid,outer,reach} from './bridges.ts';
import type {Arch,Trace} from './rules.ts';
import {Paper,deep,dye,ivory,mix,moon,red,rust,sable,sea,sun,type V} from './paper.ts';

const {cos,sin}=Math;
const edge=outer+.32,inside=inner-.32;

function post(p:Paper,x:number,y:number,z:number,c:number,high=false){
  const d=high ? .42 : .21;
  p.turn(x,z,[[y-1,d,sable],[y+.1,d,rust],[y+.17,d,sun],[y+.22,d*.7,sable],
    [y+.91,d*.69,sable],[y+1,d,sun],[y+1.04,d,sable]],7);
  p.turn(x,z,[[y+1.03,d*.85,c],[y+1.26,d*1.06,ivory],[y+1.5,d*.77,c],[y+1.58,d,sable],
    [y+1.67,d*.4,sun],[y+1.74,0,ivory]],7);
}

// Every plank is sampled on the same profile as its two walkable banks.
// Lift slabs are cut out exactly and move separately from the fixed spans.
function planking(p:Paper,a:Trace,side:number,tint:number,active:boolean,cuts:[number,number][],field:boolean,slab=false){
  const tone=active?tint:mix(tint,deep,.44);
  for(const [l,r] of cuts){
    const n=Math.ceil((r-l)/.52);
    for(let i=0;i<n;i++){
      const z=l+(r-l)*i/n,w=l+(r-l)*(i+1)/n,
        y=a.height(side,z),h=a.height(side,w);
      const plank=(x:number,d:number,c:number,t=c,k=0)=>{
        p.quad([x*side,y+k,z],[(x+d)*side,y+k,z],[(x+d)*side,h+k,w],[x*side,h+k,w],c,t);
      };
      const base=mix(tone,deep,i%4===0 ? .13 : i%2 ? .05 : .09);
      // Field boards keep the full walkable width. Each tip extends a
      // little past its binding, like the end of a cut bamboo slip.
      if(field)p.kind=active?5:6;
      plank(inside,edge-inside,mix(base,deep,.12),base);
      if(field){
        const length=.16+.22*(1+cos(z*1.59+side))+.063*sin(13*z);
        const tip=edge+length;
        const face=mix(base,sun,.23);
        p.quad([side*edge,y,z],[side*tip,y,z+.056],[side*tip,h,w-.058],[side*edge,h,w],face,base);
        p.quad([side*tip,y,z+.056],[side*(tip+.087),y-.062,z+.13],
          [side*(tip+.087),h-.062,w-.13],[side*tip,h,w-.058],face,sun);
        p.kind=0;
      }
      p.quad([inside*side,y+.003,z],[edge*side,y+.003,z],[edge*side,y+(h-y)*.03+.003,z+.015],
        [inside*side,y+(h-y)*.03+.003,z+.015],mix(tone,deep,.44));
      for(const x of [inside,edge]){
        const u=x*side;
        const depth=field?.22:.72;
        p.quad([u,y-depth,z],[u,h-depth,w],[u,h,w],[u,y,z],deep,sable);
        const innerEdge=x===inside?x:x-.28;
        plank(innerEdge,.28,sable,rust,.023);
        if(field&&active)p.kind=7;
        plank(innerEdge+.061,.14,active?(a.replay?sun:sea):mix(tone,ivory,.17),undefined,.032);
        p.kind=0;
        plank(x===inside?x+.41:x-.47,.06,mix(tone,ivory,.48),undefined,.016);
      }
      if(i%5===1){
        for(const x of [inside+.64,edge-.64]){
          const u=x*side;
          p.quad([u-.068,y+.028,z],[u,y+.028,z-.1],[u+.068,y+.028,z],[u,y+.028,z+.1],sun,ivory);
        }
      }
    }
  }
  if(slab)return;
  for(let k=0;k<=a.bridge.marks.length;k++){
    const z=k*a.bridge.pitch;
    const y=a.height(side,z);
    post(p,(edge+.02)*side,y,z,active?(a.replay?sun:sea):sun);
    p.turn((edge-.1)*side,z,[[field?y-1.33:-4,field?.09:.61,deep],[y-.73,.39,rust],[y-.49,.6,sun],[y-.2,.6,sable]],8);
    if(k===0)continue;
    const last=(k-1)*a.bridge.pitch;
    for(let j=0;j<12;j++){
      const chain=(t:number,u:number):V=>[(edge+.03)*side,a.height(side,last+t*a.bridge.pitch)+.9-.47*sin(Math.PI*t)+u,last+t*a.bridge.pitch];
      p.quad(chain(j/12,0),chain((j+1)/12,0),chain((j+1)/12,.046),chain(j/12,.046),rust,sun);
    }
  }
}

export function decks(a:Trace,s:Stage){
  const p=new Paper(),lifts:{p:Paper;beat:number}[]=[];
  const last=a.bridge.end+1.5;
  for(const side of [-1,1]){
    const active=side===a.bank,cuts:[number,number][]=[];
    let z=-4;
    const stain=mix(deep,dye(s.theme.stone),.32);
    const tint=mix(stain,active?(a.replay?0xe3a66e:0x7dcac8):0x748fc2,active ? .48 : .25);
    if(active)for(let k=0;k<a.bridge.marks.length;k++){
      const r=a.arch(k);
      if(r.kind==='lift'){
        const f=r.z-.44,t=f+1.79;
        cuts.push([z,f]);z=t;
        const slab=new Paper();
        planking(slab,a,side,mix(tint,sun,.4),true,[[f,t]],!!s.field,true);
        for(const u of [-2.3,0,2.3]){
          const x=side*mid+u,y=a.height(side,r.z)+.12;
          slab.tri([x-.26,y,r.z],[x+.26,y,r.z],[x,y+.16,r.z+.37],ivory,sun);
        }
        lifts.push({p:slab,beat:k});
        for(const x of [edge,inside])post(p,x*side,a.height(side,r.z),r.z,sun,true);
      }
    }
    cuts.push([z,last]);planking(p,a,side,tint,active,cuts,!!s.field);
  }
  return {floor:p,lifts};
}

export function barrier(p:Paper,a:Trace,r:Arch){
  const x=mid*r.bank,z=r.z,y=a.height(x,z);
  if(r.kind==='hurdle'){
    const w=edge-inside-.28;
    p.box(x,y+.21,z,w,.44,.36,rust,red);
    p.box(x,y+.47,z,w,.09,.4,red,ivory);
    for(let i=-3;i<=3;i++){
      const u=x+i*.85;
      p.tri([u-.25,y+.13,z-.19],[u+.25,y+.13,z-.19],[u,y+.43,z-.19],sun,ivory);
    }
  }
  if(r.kind==='fork'){
    const u=x*2-r.open,side=Math.sign(u-x);
    const wall=x+1.72*side;
    p.box(wall,y+.65,z,3.46,1.48,.38,sable,rust);
    p.box(wall,y+1.51,z,3.74,.17,.62,rust,sun);
    for(let i=-2;i<=2;i++){
      const t=wall+.66*i;
      p.box(t,y+.84,z-.22,.51,1.07,.12,rust,sun);
      p.tri([t-.2,y+1.17,z-.29],[t+.2,y+1.17,z-.29],[t,y+.71,z-.29],sun,ivory);
    }
    for(const v of [r.open-1.57,r.open+1.57])post(p,v,y,z,sea);
    p.box(r.open,y+.024,z,2.6,.088,.83,sea,moon);
  }
  if(r.kind==='rain'){
    for(const u of [x-3.35,x+3.35])post(p,u,y,z,moon);
    p.box(x,y+3.17,z,6.86,.17,.29,deep,moon);
    p.kind=3;
    for(let i=-17;i<=17;i++){
      const u=x+i*.189,h=y+.04+.57*sin(.8*i);
      p.quad([u-.012,h,z],[u+.012,h,z],[u+.041,y+3.12,z],[u-.041,y+3.12,z],moon,0x5888f4);
      if(!(i%3))p.gem(u,y+.05,z,.096,.16,moon);
    }
    p.kind=0;
  }
}

function inlay(p:Paper,x:number,y:number,z:number,star:boolean,c:number){
  const flat=(a:number,r:number):V=>[x+r*cos(a),y,z+r*sin(a)];
  if(star){
    for(let i=0;i<10;i++)p.tri([x,y,z],flat(i*tau/10+tau/4,i%2 ? .31 : .73),flat((i+1)*tau/10+tau/4,i%2 ? .73 : .31),ivory,c);
  }else{
    const moonEdge=(i:number,d:number):V=>[x+.46-d*sin(Math.PI*i/16),y,z+.65*cos(Math.PI*i/16)];
    for(let i=0;i<16;i++)p.quad(moonEdge(i,1.08),moonEdge(i+1,1.08),moonEdge(i+1,.47),moonEdge(i,.47),ivory,c);
  }
}

// The copper plates are also waymarks. Only the two puzzle glyphs recur
// throughout the trip. Unpaired emblems belong to the current shoreline.
function emblem(p:Paper,x:number,y:number,z:number,c:number,chapter:number){
  const point=(u:number,v:number):V=>[x+u,y+.074,z+v];
  function line(u:number,v:number,w:number,h:number,r=.05,tint=c){
    const a=Math.atan2(h-v,w-u),dx=-sin(a)*r,dz=cos(a)*r;
    p.quad(point(u+dx,v+dz),point(w+dx,h+dz),point(w-dx,h-dz),point(u-dx,v-dz),tint,ivory);
  }
  function box(l:number,b:number,r:number,t:number){
    line(l,b,r,b);line(r,b,r,t);line(r,t,l,t);line(l,t,l,b);
  }
  switch(chapter){
    case 1:case 12:{
      for(let i=0;i<16;i++){
        const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
        p.tri(point(.72*cos(a),.09-.54*sin(a)),point(.72*cos(b),.09-.54*sin(b)),point(0,.09),c,ivory);
      }
      line(-.32,-.51,.32,-.51);line(-.73,.17,.73,.17,.044);
      for(const j of [-1,0,1]){
        line(.26*j,.31,.26*j-.067,.44,.033);
        line(.26*j-.067,.44,.26*j,.59,.033);
      }
      break;
    }
    case 2:{
      for(let i=0;i<16;i++){
        const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
        p.tri(point(.67*cos(a),.08+.57*sin(a)),point(.67*cos(b),.08+.57*sin(b)),point(0,.08),c,ivory);
      }
      line(0,.13,0,-.51);line(0,-.51,.23,-.51);line(.23,-.51,.23,-.37);break;
    }
    case 4:box(-.58,-.55,.58,.55);line(0,.55,0,-.55);line(-.19,-.1,-.19,.11);line(.19,-.1,.19,.11);break;
    case 5:{
      for(const i of [-1,1]){
        p.tri(point(0,0),point(.69*i,-.33),point(.69*i,.44),ivory,c);
        line(0,0,.35*i,-.6,.078);
      }
      break;
    }
    case 6:case 10:{
      const n=chapter===6?4:6;
      for(let j=0;j<n;j++){
        const a=j*tau/n;
        line(0,0,.73*cos(a),.73*sin(a));
        for(const i of [-1,1])line(.39*cos(a),.39*sin(a),.64*cos(a+i*.36),.64*sin(a+i*.36),.035);
      }
      break;
    }
    case 7:case 11:{
      box(-.66,-.4,.66,.4);
      if(chapter===7){line(-.66,.4,0,-.13);line(0,-.13,.66,.4);}
      else{line(.24,-.4,.24,.4);line(-.46,.14,.06,.14);line(-.46,-.11,-.1,-.11);}
      break;
    }
    case 8:{
      for(const i of [-1,1])line(.52*i,-.58,.27*i,.58);
      for(let i=-1;i<=1;i++)line(-.52,i*.33,.52,i*.33,.041);
      break;
    }
    default:{
      const n=chapter===9?4:7;
      for(let i=0;i<n;i++){
        const a=i*tau/n;
        const f=(r:number,t:number):V=>point(r*sin(a+t),r*cos(a+t));
        p.quad(f(.16,0),f(.46,-.32),f(.82,0),f(.46,.32),ivory,c);
      }
      p.ring(x,y+.075,z,.3,.26,c,ivory,12);
    }
  }
}

function copper(p:Paper,x:number,y:number,z:number,c:number,chapter:number,shape?:string){
  p.turn(x,z,[[y+.009,reach+.11,deep],[y+.041,reach,c],[y+.055,reach-.09,ivory],
    [y+.056,reach-.14,mix(c,deep,.52)],[y+.06,0,deep]],36);
  if(shape)inlay(p,x,y+.074,z,shape==='星',c);
  else emblem(p,x,y,z,c,chapter);
}
export function seals(a:Trace){
  const p=new Paper(),n=a.bridge.marks.length;
  for(let i=0;i<n;i++){
    const plates=a.plates(i);
    for(const v of plates)copper(p,v.x,v.y,v.z,a.replay?sun:sea,a.leg.chapter,v.shape);
    if(a.replay){
      const entry=a.stamps[a.turned?n-1-i:i];
      const x=-a.bank*Math.abs(entry.plate),z=a.bridge.pitch*(i+1);
      copper(p,x,a.height(x,z),z,sea,a.leg.chapter,plates.length===2?glyph(entry.x):undefined);
      const points=entry.steps;
      for(let j=0;j<points.length;j+=Math.max(7,Math.floor(points.length/40))){
        const v=points[j],u=a.turned?-v.x:v.x,t=a.turned?a.bridge.end-v.z:v.z;
        if(t>n*a.bridge.pitch+reach)continue;
        p.gem(u,v.y+.088,t,.053,.059,sea,moon,4);
      }
    }
  }
  return p;
}
export function wreath(replay:boolean){
  const p=new Paper(),t=replay?sun:sea;
  p.kind=4;
  p.ring(0,.092,0,reach+.11,.081,t,ivory);
  for(let j=0;j<12;j++){
    const a=j*tau/12;
    const f=(r:number,k:number,h:number):V=>[cos(a+k)*r,h,sin(a+k)*r];
    p.quad(f(1.08,-.17,.087),f(1.08,.17,.087),f(1.23,.11,.16),f(1.44,0,.21),t,ivory);
    p.gem(1.41*cos(a),.36,1.41*sin(a),.046,.089,t,ivory,4);
  }
  return p;
}
export function flame(){
  const p=new Paper();p.kind=4;
  p.turn(0,0,[[-.33,0,sun],[-.26,.16,red],[-.2,.24,sun],[0,.29,ivory],
    [.17,.24,0xffe983],[.31,.09,rust],[.42,0,sun]],9);
  for(let i=0;i<5;i++)p.gem(.32*cos(i*tau/5),-.09,.32*sin(i*tau/5),.06,.19,sun);
  p.gem(0,-.46,0,.064,.14,red);
  return p;
}

// The dial sits on the actual gold seal. Its twelve petals stay put while
// the hand sweeps once, independent of camera movement or frame rate.
export function flowerClock(){
  const dial=new Paper(),hand=new Paper(),rose=0xfe77a6;
  const at=(a:number,r:number,h:number):V=>[sin(a)*r,h,cos(a)*r];
  dial.turn(0,0,[[.11,1.1,deep],[.21,1.02,rose],[.22,.93,sable],[.22,0,deep]],48);
  dial.ring(0,.23,0,.93,.04,ivory,sun,48);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    dial.quad(at(a,.9,.24),at(a-.19,1.13,.37),at(a,1.44,.5),at(a+.19,1.13,.37),rose,ivory);
    dial.tri(at(a-.063,.83,.24),at(a+.063,.83,.24),at(a,i%3 ? .71 : .56,.24),ivory,sun);
  }
  hand.tri([-.12,.25,-.18],[.12,.25,-.18],[0,.25,.84],rose,ivory);
  hand.gem(0,.27,0,.14,.13,sun);
  return {dial,hand};
}

// A folded shadow puppet under the flame, with a separate white tail tip.
export function paperFox(){
  const p=new Paper(),scarlet=0xe13b36,apricot=0xff8c37;
  const nose:V=[0,-.93,-.18],brow:V=[0,-.47,-.1];
  for(const s of [-1,1]){
    const cheek:V=[s*.54,-.7,0],ear:V=[s*.47,-.07,0],temple:V=[s*.14,-.45,-.03];
    p.tri(cheek,ear,temple,scarlet,apricot);
    p.tri([s*.42,-.55,-.05],[s*.41,-.22,-.05],[s*.23,-.5,-.07],sable,ivory);
    p.tri(temple,brow,cheek,scarlet,apricot);
    p.tri(brow,cheek,nose,apricot,scarlet);
    p.tri(cheek,[s*.21,-.71,-.12],[0,-.95,-.19],ivory,sun);
    p.tri([s*.09,-.71,-.18],[s*.29,-.6,-.13],[s*.18,-.73,-.18],deep);
    p.gem(s*.26,-.92,.03,.11,.14,apricot,ivory,4);
  }
  p.gem(0,-.89,-.2,.073,.071,sable,deep,4);
  p.quad([.12,-.94,.12],[-.56,-1,.13],[-.9,-.57,.16],[-.49,-.65,.14],scarlet,apricot);
  p.tri([-.9,-.57,.16],[-.57,-.65,.14],[-1.01,-.24,.12],sun,ivory);
  return p;
}

export function ripple(){
  const p=new Paper();p.kind=4;
  p.ring(0,.024,0,.51,.046,sea,moon,30);
  for(let i=0;i<9;i++){
    const a=tau*i/9;
    p.gem(.61*cos(a),.11+.09*sin(a*3),.61*sin(a),.028,.085,sea,moon,4);
  }
  return p;
}
