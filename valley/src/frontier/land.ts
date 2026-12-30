import {traversableBounds as extent} from '../space.ts';
import {ridgeScenery} from '../ridgeSettlements.ts';
import {makeShore,shoreline} from '../inletShore.ts';
import {lakeLandscape} from '../northLakeLand.ts';
import type {Prop,Valley} from '../world.ts';
import {Surface} from './surface.ts';

const {abs,max,sin,cos,hypot}=Math;
const edge=(angle:number)=>178+6*sin(13*angle+.7)+5*sin(29*angle)+2*sin(71*angle);

// Offset the terrain lip along a rounded contour. Short irregular rock
// shelves on the contour mark the limit even where the skyline dips.
export function insideRange(x:number,z:number){
  if(!(x>=extent.x0&&x<=extent.x1&&z>=extent.z0&&z<=extent.z1))return false;
  const dx=max(0,abs(x+3)-235),dz=max(0,abs(z-195)-261);
  return dx*dx+dz*dz<edge(Math.atan2(z-195,x+3))**2;
}

function outerCrags(land:Surface,water:Surface){
  const rocks:Prop[]=[];
  let seed=9518;
  const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let a=-Math.PI;a<Math.PI;){
    const u=cos(a),v=sin(a),d=edge(a);
    let low=360,high=610;
    for(let j=0;j<12;j++){
      const t=(low+high)/2;
      if(hypot(max(0,abs(t*u)-235),max(0,abs(t*v)-261))<d)low=t;
      else high=t;
    }
    const t=low+1.3+1.4*r(),x=-3+t*u,z=195+t*v,y=land.height(x,z);
    const w=3.2+2.8*r(),h=w*(.81+.93*r());
    a+=(1.82+r()*1.26)/t;
    if(!Number.isFinite(y)||y<water.height(x,z))continue;
    rocks.push({x,z,y:y-.34*h,k:'Rock'+Math.floor(6*r()),s:[w,h,w],c:w*.56,q:0,a:r()*6.28,tag:''});
  }
  return rocks;
}

type Ridges=ReturnType<typeof ridgeScenery>;
const cached=new WeakMap<Valley['data']['grid'],Frontier>();
export function frontier(w:Valley,scenery?:Ridges){
  let index=cached.get(w.data.grid);
  if(!index){
    index=new Frontier(scenery??ridgeScenery(w));
    cached.set(w.data.grid,index);
  }
  return index;
}

class Frontier {
  readonly land=new Surface();
  readonly water=new Surface();
  readonly rock=new Surface();
  readonly props:Prop[];
  readonly crags:Prop[];
  private nearby=new Map<number,Prop[]>();
  constructor({patches,verge,trees,buildings}:Ridges){
    for(const p of patches){
      if(p.ink[3]===2)this.water.add(p.positions,p.indices.high);
      else this.land.add(p.positions,p.indices.high,p.ink);
    }
    const firs:Prop[]=[];
    const {lake,bluff}=lakeLandscape(patches,undefined,firs);
    this.water.add(lake.positions,lake.indices.high);
    this.rock.add(bluff.positions,bluff.indices.high,bluff.ink);
    const shore=makeShore(shoreline(patches));
    this.rock.add(shore.positions,shore.indices,shore.colors);
    this.crags=outerCrags(this.land,this.water);
    this.props=[...buildings,...trees,...firs,...this.crags];
    for(const p of verge){
      const s=typeof p.s==='number'?p.s:1;
      const c=p.k.startsWith('Tree')?.34*s:p.k.startsWith('Rock')?.49*s:0;
      if(c)this.props.push({...p,c});
    }
    // Tower foundations can be wider than a 6 m cell. Insert each prop
    // into every cell touched by its footprint, with room for the camera.
    for(const p of this.props){
      const radius=p.c+2;
      for(let x=Math.floor((p.x-radius)/6);x<=Math.floor((p.x+radius)/6);x++)
        for(let z=Math.floor((p.z-radius)/6);z<=Math.floor((p.z+radius)/6);z++){
          const key=x+512*z;
          let items=this.nearby.get(key);
          if(!items)this.nearby.set(key,items=[]);
          items.push(p);
        }
    }
  }
  solids(ix:number,iz:number){return this.nearby.get(ix+iz*512);}
  ground(x:number,z:number){
    const h=this.land.height(x,z);
    return z>475||z< -66?max(h,this.rock.height(x,z,true)):h;
  }
  canTraverse(x:number,z:number){
    // Exclude near-vertical rock faces, including the outer snow gullies.
    // Even a full sprint crosses less than 27 cm vertically per 60 Hz step.
    const h=this.land.height(x,z,false,2.5);
    if(!Number.isFinite(h))return false;
    if(h<this.water.height(x,z))return false;
    return this.rock.height(x,z,true)<=h+.43;
  }
}
