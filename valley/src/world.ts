import {X,Z,originalZ} from './space.ts';
export type Point = {x:number,z:number};
export type Place = Point & {id:string,kind:string,y:number,title:string};
export type Prop = Point & {k:string,y:number,a:number,s:number|[number,number,number],q:number,c:number,tag:string};
export type Plateau = Point & {id:string,r:number,base:number,top:number,h:number,climb:boolean};
export type Spawn = Point & {id:string,kind:'beast'|'wisp'|'boss'};
export interface WorldData {
  grid:{x:number,z:number,step:number,nx:number,nz:number,heights:number[]};
  paths:[number,number][][];platforms:Plateau[];bridge:Point&{y:number};
  bounces:(Point&{y:number})[][];
  stages:[Point&{y:number},Point&{y:number}][][];
  village:Prop[];course:(Point&{y:number,a:number})[];falls:(Point&{width:number,rise:number,base:number,
    pool:Point&{y:number,rx:number,rz:number},outlet:(Point&{y:number,halfWidth:number})[]})[];
  props:Prop[];items:Place[];enemies:Spawn[];
}
// Planks are 2.54 m wide. The hanging ropes are centred at ±1.41 m.
export const deckHalf=1.24,railLimit=.91,deckEnd=7.56;
export const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export const riverX=(z:number)=>{const b=originalZ(z);return -8+5.4*Math.sin(.072*b)+1.3*Math.sin(.17*b);};
export const waterY=(z:number)=>.2+(originalZ(z)+55)*.011;
export const facing=(x:number,z:number)=>Math.atan2(x,z);
export const deltaAngle=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const ZONES=[
  {id:'camp',name:'溪边营地',x:3,z:-44}, {id:'crag',name:'溪谷裂岩',x:-29,z:-8},
  {id:'grove',name:'苔林断桥',x:-33,z:23},{id:'wind',name:'风口悬台',x:35,z:21},
  {id:'bell',name:'山顶钟庭',x:5,z:58}
].map(p=>({...p,x:X(p.x),z:Z(p.z)}));
const heights:Record<string,number>={SingingTable:1.13,MeadowRail:.77,RestTrough:.77,FruitBucket:.70,Stove:1.08,Angler:1.41,SupperHouse:5,MillHouse:5.6,WindMast:8,MemoryArch:4.3,FloralGate:3.75,BellFrame:7.2,RiftArch:3.25,PostBox:2.1,SupperTable:1.05,SoupStall:2.6,RopePost:1.35,EchoBowl:1.08,Tent:2.7,CourtPillar:3.45};
export function obstacleHeight(p:Prop){
  if(p.k==='Rune')return 2.2;
  return Array.isArray(p.s)?p.s[1]:(heights[p.k]??(p.k.startsWith('Tree')?6:p.k.startsWith('Rock')?.94:2.4))*p.s;
}
export function solidAt(p:Prop,y:number){
  return y>p.y-1.7&&y<p.y+obstacleHeight(p)-.05;
}
// Split arches at the door and fit long counters with overlapping round shapes.
function footprints(p:Prop):Prop[]{
  const s=typeof p.s==='number'?p.s:1, parts:Prop[]=[];
  const part=(x:number,z:number,r:number)=>{
    parts.push({...p,x:p.x+s*(x*Math.cos(p.a)+z*Math.sin(p.a)),z:p.z+s*(z*Math.cos(p.a)-x*Math.sin(p.a)),c:r*s});
  };
  if(['BellFrame','FloralGate','MemoryArch','RiftArch'].includes(p.k)){
    for(const sign of [-1,1])part(sign*(p.k==='RiftArch'?2.05:2.47),0,p.k==='FloralGate'?.24:p.k==='MemoryArch'?.55:p.k==='BellFrame'?.66:.71);
  }else if(p.k==='SingingTable'){
    for(const i of [-2,-1,0,1,2])part(i*.85,0,.51);
  }else if(p.k==='MeadowRail'){
    for(let i=-3;i<=3;i++)part(.37*i,0,.196);
  }else if(p.k==='RestTrough'){
    for(const offset of [-.67,0,.67])part(offset,0,.54);
  }else if(p.k==='MailLodge'){
    for(const offset of [-.89,0,.89])part(offset,0,.74);
  }else if(p.k==='DryingRack'){
    for(const sign of [-1,1])part(sign*1.6,0,.16);
  }else if(p.k==='CragPillar'&&p.c>0&&Array.isArray(p.s)){
    // The waterfall buttresses are deeper than they are wide. A single
    // footprint left roughly a metre of the north/south wall walkable.
    // Three overlapping circles follow the long axis of the actual mesh.
    const [rx,,rz]=p.s;
    const radius=Math.min(rx,rz)*1.047;
    for(const sign of [-1,0,1])part(0,sign*(rz-rx),radius);
  }else if(p.k==='SupperTable'||p.k==='SoupStall'){
    for(const i of [-1,0,1])part(.82*i,0,p.k==='SoupStall'?.79:.64);
  }else if(p.c>0)parts.push(p);
  if(p.k==='MillHouse')part(1.45,-2.05,1.17);
  return parts;
}
export class Valley {
  data:WorldData;
  places:Map<string,Place>;
  buckets=new Map<string,Prop[]>();
  private neighborhoods=new Map<string,Prop[]>();
  constructor(data:WorldData){
    this.data=data;this.places=new Map(data.items.map(p=>[p.id,p]));
    // The three stones are animated as items, but their bases are solid.
    const runes:Prop[]=data.items.filter(p=>p.kind==='stone').map(p=>({...p,k:'Rune',a:0,s:1,q:0,c:.59,tag:p.id}));
    for(const asset of [...data.props,...(data.village??[]),...runes]) for(const p of footprints(asset)){
      const key=this.cell(p.x,p.z);const list=this.buckets.get(key)||[];list.push(p);this.buckets.set(key,list);
    }
  }
  cell(x:number,z:number){return Math.floor(x/6)+','+Math.floor(z/6);}
  nearby(x:number,z:number){
    const ix=Math.floor(x/6),iz=Math.floor(z/6),key=ix+','+iz;
    const cached=this.neighborhoods.get(key);if(cached)return cached;
    const out:Prop[]=[];
    for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){const cell=this.buckets.get(i+','+j);if(cell)out.push(...cell);}
    this.neighborhoods.set(key,out);
    return out;
  }
  ground(x:number,z:number){
    const g=this.data.grid,fx=(x-g.x)/g.step,fz=(z-g.z)/g.step;
    const i=clamp(Math.floor(fx),0,g.nx-2),j=clamp(Math.floor(fz),0,g.nz-2);
    const u=clamp(fx-i,0,1),v=clamp(fz-j,0,1),k=i+j*g.nx,h=g.heights;
    return (u+v<1 ? h[k]*(1-u-v)+h[k+1]*u+h[k+g.nx]*v : h[k+g.nx+1]*(u+v-1)+h[k+1]*(1-v)+h[k+g.nx]*(1-u))/100;
  }
  floor(x:number,z:number,fromY:number,bridge:boolean){
    let y=this.ground(x,z);
    const b=this.data.bridge;
    if(bridge&&Math.abs(z-b.z)<=deckHalf){
      const s=clamp((deckEnd+1.52-Math.abs(x-b.x))/1.52,0,1);
      y+=s*Math.max(0,b.y-y);
    }
    for(const p of this.data.platforms) if(Math.hypot(x-p.x,z-p.z)<p.r+.14 && fromY>=p.top-.48)y=Math.max(y,p.top);
    if(Math.abs(z-Z(-32))<1.25 && Math.abs(x-riverX(Z(-32)))<5.75 || Math.abs(z-Z(32))<1.25 && Math.abs(x-riverX(Z(32)))<5.75)y=Math.max(y,waterY(z)+.13);
    for(const route of this.data.bounces??[])for(let j=0;j<3;j++){
      const p=route[j],dx=p.x-x,dz=p.z-z;if(Math.abs(dx)>2.03||Math.abs(dz)>2.03)continue;
      const d=Math.hypot(dx,dz);
      if(d<=1.97)y=Math.max(y,p.y+1.3*clamp((1.97-d)/.82,0,1));
    }
    return y;
  }
  deep(x:number,z:number){return z<Z(39) && Math.abs(x-riverX(z))<3.8 && waterY(z)-this.ground(x,z)>.60;}
  zone(point:Point){return ZONES.reduce((a,b)=>distance(a,point)<distance(b,point)?a:b);}
}
