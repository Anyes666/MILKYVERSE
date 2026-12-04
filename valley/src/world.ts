import {X,Z,originalZ} from './space.ts';
export type Point = {x:number,z:number};
export type Place = Point & {id:string,kind:string,y:number,title:string};
export type Prop = Point & {k:string,y:number,a:number,s:number|[number,number,number],q:number,c:number,tag:string};
export type Plateau = Point & {id:string,r:number,base:number,top:number,h:number,climb:boolean};
export type Spawn = Point & {id:string,kind:'beast'|'wisp'|'boss'};
export interface WorldData {
  grid:{x:number,z:number,step:number,nx:number,nz:number,heights:number[]};
  paths:[number,number][][];platforms:Plateau[];bridge:Point&{y:number};
  props:Prop[];items:Place[];enemies:Spawn[];
}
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
export class Valley {
  data:WorldData;
  places:Map<string,Place>;
  buckets=new Map<string,Prop[]>();
  private neighborhoods=new Map<string,Prop[]>();
  constructor(data:WorldData){
    this.data=data;this.places=new Map(data.items.map(p=>[p.id,p]));
    for(const p of data.props) if(p.c>0){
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
    if(bridge && Math.abs(x-b.x)<7.9 && Math.abs(z-b.z)<1.65) y=Math.max(y,b.y);
    for(const p of this.data.platforms) if(Math.hypot(x-p.x,z-p.z)<p.r+.14 && fromY>=p.top-.48)y=Math.max(y,p.top);
    if(Math.abs(z-Z(-32))<1.25 && Math.abs(x-riverX(Z(-32)))<5.75 || Math.abs(z-Z(32))<1.25 && Math.abs(x-riverX(Z(32)))<5.75)y=Math.max(y,waterY(z)+.13);
    return y;
  }
  deep(x:number,z:number){return z<Z(39) && Math.abs(x-riverX(z))<3.8 && waterY(z)-this.ground(x,z)>.60;}
  zone(point:Point){return ZONES.reduce((a,b)=>distance(a,point)<distance(b,point)?a:b);}
}
