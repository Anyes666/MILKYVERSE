import type {Species} from './habitatModels.ts';
import type {Quality} from './settings.ts';
import {bounds,Z} from './space.ts';
import {clamp,riverX,type Valley} from './world.ts';
import {inYard,paving} from './workshopWalk.ts';
import {riverLevel} from './riverside.ts';

const {sin,cos,floor,min,max}=Math,tau=2*Math.PI;
const tileSize=10,riverEnd=Z(32)+2;
export const habitatRange={low:9,medium:14,high:19};
export const refreshStep=1.5;
type Anchor={x:number,z:number,a:number,kind:'shade'|'rock'|'bank'|'path'|'field'|'drift'|'gate'};
type Obstacle={x:number,z:number,r:number};
type Track={x:number,z:number,dx:number,dz:number,inv:number,halfWidth:number};
type Patch={anchors:Anchor[],obstacles:Obstacle[],tracks:Track[]};
export type Sprig={kind:Species,x:number,y:number,z:number,gx:number,gz:number,size:number,
  angle:number,tone:number,value:number,level:number};

// Each region has a pair of local flowers and an occasional pale variant.
// Stone, foliage and flower colours shift together across each watershed.
const palette={
 camp:{rock:0xd5ae81,grass:0xc1db64,flower:0xff8067,star:0xffedb1},
 crag:{rock:0xb8967f,grass:0xb8cb65,flower:0xffbf45,star:0xff8852},
 grove:{rock:0x8eac9d,grass:0x91d481,flower:0xaaa2ff,star:0x9de5f2},
 wind:{rock:0xd4b690,grass:0xe9c86d,flower:0x9799ff,star:0xffde89},
 bell:{rock:0xbbaa99,grass:0xeac977,flower:0xff86a2,star:0xffce95},
 bank:{rock:0x819ea5,grass:0xa9da8a,flower:0xf988a7,star:0x77ceff}
};
function randomFor(seed:number){
 let s=Math.imul(seed^0xab43915,0x9e3779b1);
 return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
}
function key(i:number,j:number){return i+1024*j;}
function clear(patch:Patch,x:number,z:number,margin:number){
 for(const o of patch.obstacles)if((o.x-x)**2+(o.z-z)**2<(o.r+margin)**2)return false;
 for(const t of patch.tracks){
   const u=x-t.x,v=z-t.z,f=clamp((u*t.dx+v*t.dz)*t.inv,0,1);
   if((u-t.dx*f)**2+(v-t.dz*f)**2<(t.halfWidth+margin)**2)return false;
 }
 return true;
}


export class HabitatLayout{
 private w:Valley;
 private patches=new Map<number,Patch>();
 private cache=new Map<number,Sprig[]>();
 private selected:Sprig[]=[];
 private court:{x:number,z:number};
 private patch(i:number,j:number){
   const k=key(i,j);
   let p=this.patches.get(k);
   if(!p){p={anchors:[],obstacles:[],tracks:[]};this.patches.set(k,p);}
   return p;
 }
 constructor(w:Valley){
   this.w=w;
   const data=w.data,rand=randomFor(646417);
   this.court=data.enemies.find(e=>e.kind==='boss')??{x:5,z:418};
   const anchor=(kind:Anchor['kind'],x:number,z:number,a:number)=>{
     this.patch(floor(x/tileSize),floor(z/tileSize)).anchors.push({kind,x,z,a});
   };
   // Extend the exclusion mask across tile boundaries. A scattered
   // petal may be 1.6 m from its seed and a frond can reach 0.7 m.
   const cover=(x0:number,z0:number,x1:number,z1:number,add:(p:Patch)=>void)=>{
     for(let i=floor((x0-2.4)/tileSize);i<=floor((x1+2.4)/tileSize);i++)
       for(let j=floor((z0-2.4)/tileSize);j<=floor((z1+2.4)/tileSize);j++)add(this.patch(i,j));
   };
   const reserve=(x:number,z:number,r:number)=>{
     const o={x,z,r};cover(x-r,z-r,x+r,z+r,p=>p.obstacles.push(o));
   };
   const corridor=(x:number,z:number,bx:number,bz:number,r:number)=>{
     const dx=bx-x,dz=bz-z;
     const t={x,z,dx,dz,inv:1/max(.0001,dx*dx+dz*dz),halfWidth:r};
     cover(min(x,bx)-r,min(z,bz)-r,max(x,bx)+r,max(z,bz)+r,p=>p.tracks.push(t));
   };
   for(const {pool,outlet} of data.falls){
     reserve(pool.x,pool.z,max(pool.rx,pool.rz));
     for(let j=1;j<outlet.length;j++){
       const p=outlet[j-1],q=outlet[j];
       corridor(p.x,p.z,q.x,q.z,max(p.halfWidth,q.halfWidth));
     }
   }
   for(const p of data.items)reserve(p.x,p.z,p.kind==='stone'?1.65:1.12);
   for(const p of data.platforms)reserve(p.x,p.z,p.r+.13);
   for(const p of data.village){
     reserve(p.x,p.z,p.k==='SnowLook'?5.94:max(.46,p.c+.1));
     if(paving[p.k]){
       reserve(p.x,p.z,3.85);const last=inYard(p,0,-paving[p.k].length);
       corridor(p.x,p.z,last.x,last.z,1.39);
     }
     if(p.k==='FloralGate'||p.k==='MemoryArch'){
       const s=typeof p.s==='number'?p.s:1;
       for(const side of [-1,1]){
         const a=-p.a+(side<0?Math.PI:0);
         const d=2.47*s;
         reserve(p.x+cos(a)*d,p.z+sin(a)*d,p.k==='MemoryArch'?.55*s:.24*s);
         anchor('gate',p.x+cos(a)*(d+.85),p.z+sin(a)*(d+.85),a);
       }
     }
   }
   for(const p of data.props){
     const scale=typeof p.s==='number'?p.s:p.s[0];
     if(p.k.startsWith('Tree')||p.k.startsWith('Rock')||p.k==='CragPillar'){
       const tree=p.k.startsWith('Tree'),a=rand()*tau;
       const edge=tree?max(p.c,.32*scale):scale*.94;
       reserve(p.x,p.z,edge*.75);
       const count=p.k==='CragPillar'?6:tree&&rand()<.43?2:1;
       for(let j=0;j<count;j++){
         const angle=a+j*tau/count,r=edge+.22+rand()*.21;
         anchor(tree?'shade':'rock',p.x+cos(angle)*r,p.z+sin(angle)*r,angle);
       }
     }else if(/^(Sign|Pennant|Tent|Crate|Fire|Lantern|CourtPillar)/.test(p.k)){
       reserve(p.x,p.z,max(.81,p.c));
     }else if(/^(Flowers|Shrub)/.test(p.k))reserve(p.x,p.z,.46*scale);
   }
   for(const path of data.paths)for(let n=1;n<path.length;n++){
     const [x,z]=path[n-1],[bx,bz]=path[n],dx=bx-x,dz=bz-z,len=Math.hypot(dx,dz);
     if(len<.01)continue;
     corridor(x,z,bx,bz,1.03);
     for(let d=rand()*2.4;d<len;d+=1.7+rand()*2.9){
       const side=rand()<.5?1:-1,r=side*(1.29+rand()*.72);
       anchor('path',x+(dx*d-dz*r)/len,z+(dz*d+dx*r)/len,Math.atan2(dz,dx)+(side<0?Math.PI:0));
     }
   }
   // A second, drier shelf behind the existing reeds. Leave crossing
   // approaches and the boat channel open.
   for(const side of [-1,1])for(let z=bounds.z0;z<riverEnd;z+=2.3+rand()*3.1){
     if(Math.abs(z-data.bridge.z)<3.1||Math.abs(z-Z(-32))<3.1||Math.abs(z-Z(32))<3.1)continue;
     anchor('bank',riverX(z)+side*(5.63+rand()*1.33),z,side>0?-Math.PI/2:Math.PI/2);
   }
   for(let i=0;i<38;i++){
     const a=i*2.4,r=7.6+rand()*7.6;
     anchor('drift',this.court.x+cos(a)*r,this.court.z+sin(a)*r,-.23+rand()*.54);
   }
 }
 private grow(i:number,j:number){
   const id=key(i,j),cached=this.cache.get(id);
   if(cached)return cached;
   const batch:Sprig[]=[],patch=this.patch(i,j),rand=randomFor(id),w=this.w;
   const group=({x,z,a,kind}:Anchor)=>{
     const wind=cos(a),cross=sin(a);
     const district=kind==='bank'?'bank':w.zone({x,z}).id as keyof typeof palette;
     const color=palette[district],scale=.8+.33*rand();
     const place=(species:Species,along:number,across:number,size:number,tone:number,level=0,angle=rand()*tau)=>{
       const px=x+wind*along-cross*across,pz=z+cross*along+wind*across;
       const r=size*scale,stone=species==='slate'||species==='pebble',fallen=species==='petal';
       if(px<bounds.x0||px>bounds.x1||pz<bounds.z0||pz>bounds.z1)return;
       const court2=(px-this.court.x)**2+(pz-this.court.z)**2;
       if(court2<7.65**2||court2<14.4**2&&!fallen&&!stone)return;
       if(!clear(patch,px,pz,stone||fallen?r*1.14:max(.18,r*.74)))return;
       const y=w.ground(px,pz);
       if(pz<riverEnd&&Math.abs(px)<25){
         const bank=Math.abs(px-riverX(pz));
         if(bank<4.28||bank<8&&riverLevel(px,pz,y)>y+(stone?.033:-.017))return;
       }
       const gx=(w.ground(px+.21,pz)-w.ground(px-.21,pz))/.42;
       const gz=(w.ground(px,pz+.21)-w.ground(px,pz-.21))/.42;
       if(gx*gx+gz*gz>.54**2)return;
       batch.push({kind:species,x:px,y,z:pz,gx,gz,size:r,angle,tone,value:.9+.17*rand(),level});
     };
     const bloom=(d:number,f:number,h:number,level:number)=>{
       const star=rand()<.47;
       place(star?'star':'rose',d,f,h,rand()<.12?0xfff4d8:star?color.star:color.flower,level);
     };
     if(kind==='path'||kind==='bank'){
       const bank=kind==='bank';
       const host=bank?'pebble':'slate';
       place(host,0,0,bank?.18+rand()*.16:.105+rand()*.14,color.rock,0,a+.4*rand());
       for(let k=0;k<4;k++){
         const d=k===0?-.37:.26+rand()*.63;
         place(host,d,rand()*.56-.21,(.032+rand()*.075)*(bank?1.29:1),
           rand()<.33?0xe7cda9:color.rock,k<2?1:2,a+rand()*1.4);
       }
       place('grass',-.21,.46,.14+rand()*.14,color.grass);
       if(bank||rand()<.37){
         bloom(-.39,.84,.32+rand()*.18,0);
         bloom(-.17,1.04,.19+rand()*.15,1);
       }
     }else if(kind==='rock'||kind==='shade'){
       const shade=kind==='shade',fern=shade?0x77b96a:0x90bb63;
       place('fern',.23,.24,.35+rand()*.28,fern);
       for(let k=0;k<4;k++)place(k===0&&!shade?'pebble':'moss',rand()*.37-.1,.1-rand()*.71,
         .08+rand()*.14,k===0&&!shade?color.rock:k%2?0x759948:0x8eb454,k>1?2:1);
       if(shade&&rand()<.72){
         place('cap',.1,-.24,.229+rand()*.058,0xe88947);
         place('cap',.29,-.35,.149,0xce6843,1);
         place('cap',.19,-.47,.096,0xf2b153,2);
       }else place('grass',.45,-.28,.3,color.grass);
     }else if(kind==='gate'){
       // A taller flower at the post, spilling into a loose crescent of stars.
       place('rose',0,0,.535,color.flower);
       place('star',.23,.21,.37,color.star);
       place('star',.18,.51,.30,0xfff1cd,1);
       place('rose',.13,-.27,.32,color.flower,1);
       place('grass',.43,.03,.38,color.grass);
       place('grass',.19,-.47,.29,color.grass,2);
     }else if(kind==='drift'){
       for(let k=0;k<12;k++){
         const t=rand()**2;
         place('petal',t*1.45,(rand()-.5)*(.42+.91*t),.044+rand()*.05,
           k%3?0xff9398:0xffd087,k%3);
       }
     }else{
       const waving=district==='wind'&&rand()<.71;
       const wild=rand()<.38||district==='grove';
       if(waving){
         for(let k=0;k<5;k++)place('plume',rand()*.8,rand()*.56,
           (.4+rand()*.27)*(k===0?1:.81),color.grass,k%3,rand()*.78-.39);
       }else if(wild){
         bloom(0,0,.37+rand()*.17,0);
         bloom(.28,.16,.28+rand()*.11,1);
         bloom(-.23,.11,.205+rand()*.1,1);
         if(rand()<.45)bloom(.55,.31,.215,2);
       }else{
         place('slate',.19,0,.15+rand()*.16,color.rock);
         place('slate',-.08,.14,.086,color.rock,1);
       }
       place('grass',-.101,-.18,.26+rand()*.16,color.grass);
       place('grass',.48,.19,.19+rand()*.104,color.grass,1);
       place('grass',-.41,.065,.16,color.grass,2);
     }
   };
   for(const seed of patch.anchors)group(seed);
   for(let k=0;k<4;k++)group({kind:'field',x:(i+rand())*tileSize,z:(j+rand())*tileSize,a:rand()*tau});
   // Only the recent tiles retain expanded plants. Returning to an evicted
   // tile recreates exactly the same arrangement from its coordinate seed.
   if(this.cache.size>=96)this.cache.delete(this.cache.keys().next().value!);
   this.cache.set(id,batch);
   return batch;
 }
 near(x:number,z:number,quality:Quality){
   const r=habitatRange[quality]+refreshStep,level=quality==='low'?0:quality==='medium'?1:2;
   const out=this.selected;out.length=0;
   for(let i=floor((x-r-2)/tileSize);i<=floor((x+r+2)/tileSize);i++)
     for(let j=floor((z-r-2)/tileSize);j<=floor((z+r+2)/tileSize);j++)
       for(const p of this.grow(i,j))if(p.level<=level&&(p.x-x)**2+(p.z-z)**2<=r*r)out.push(p);
   return out;
 }
}
