import {traversableBounds as bounds,Z} from './space.ts';
import {deckHalf,deckEnd,deckPull,deckMouth,distance,riverX,solidAt,waterY,type Point,type Valley} from './world.ts';

type Flags={bridge:boolean,rift:boolean,visitors?:readonly (Point&{y:number;radius?:number;height?:number})[]};
const minX=Math.ceil(bounds.x0),minZ=Math.ceil(bounds.z0);
const width=Math.floor(bounds.x1)-minX+1,height=Math.floor(bounds.z1)-minZ+1;
const size=width*height;
const xAt=(i:number)=>minX+i%width,zAt=(i:number)=>minZ+Math.floor(i/width);
const index=(x:number,z:number)=>(z-minZ)*width+x-minX;
const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
const crossings=[Z(-32),Z(32),Z(39)+1];
const riverEnd=Z(39);

// The search is synchronous. Reuse the typed work arrays, never a route
// from an earlier bridge/rift state. Only visited lattice nodes have a cost.
class Search {
  costs=new Float64Array(size);
  seen=new Uint8Array(size);
  previous=new Int32Array(size);
  samples=new Uint8Array(4*size);
  flags=-1;
  heap:number[]=[];
  ranks:number[]=[];
  push(id:number,f:number){
    let i=this.heap.length;
    while(i){
      const p=(i-1)>>1;
      if(this.ranks[p]<=f)break;
      this.heap[i]=this.heap[p];this.ranks[i]=this.ranks[p];i=p;
    }
    this.heap[i]=id;this.ranks[i]=f;
  }
  pop(){
    const id=this.heap[0],item=this.heap.pop()!,f=this.ranks.pop()!;
    if(!this.heap.length)return id;
    let i=0;
    while(2*i+1<this.heap.length){
      let c=2*i+1;
      if(c+1<this.heap.length&&this.ranks[c+1]<this.ranks[c])c++;
      if(this.ranks[c]>=f)break;
      this.heap[i]=this.heap[c];this.ranks[i]=this.ranks[c];i=c;
    }
    this.heap[i]=item;this.ranks[i]=f;
    return id;
  }
}
const searches=new WeakMap<Valley,Search>();

function inside(x:number,z:number){
  return x>=bounds.x0&&x<=bounds.x1&&z>=bounds.z0&&z<=bounds.z1;
}

/**
 * Ground travel only. Exclude raised platforms even when the destination
 * is their centre: getting onto them requires a separate action hint.
 */
export function findTrail(world:Valley,from:Point,to:Point,flags:Flags):Point[]{
  if(!inside(from.x,from.z)||!inside(to.x,to.z))return [];
  const rift=world.places.get('rift'),bridge=world.data.bridge;
  const start={x:from.x,z:from.z},goal={x:to.x,z:to.z};
  function free(x:number,z:number,pad:number,contact=0){
    if(!inside(x,z)||!world.canTraverse(x,z))return false;
    if(!flags.rift&&rift&&(x-rift.x)**2+(z-rift.z)**2<(1.22+pad)**2)return false;
    for(const p of world.data.platforms){
      if((x-p.x)**2+(z-p.z)**2<(p.r+.28+pad)**2)return false;
    }
    // floor() also knows about the two shallow crossings and the deck.
    const river=world.deep(x,z),ford=Math.abs(z-crossings[0])<1.25||Math.abs(z-crossings[1])<1.25;
    const y=river||ford||flags.bridge&&Math.abs(x-bridge.x)<8&&Math.abs(z-bridge.z)<2
      ?world.floor(x,z,-Infinity,flags.bridge):world.ground(x,z);
    if(river&&y<waterY(z)-.38)return false;
    if(flags.visitors)for(const p of flags.visitors){
      if(Math.abs(y-p.y)<(p.height??1.32)&&(x-p.x)**2+(z-p.z)**2<((p.radius??.938)+pad)**2)return false;
    }
    for(const p of world.nearby(x,z)){
      if((x-p.x)**2+(z-p.z)**2<(p.c+.28+pad-contact)**2&&solidAt(p,y))return false;
    }
    return true;
  }
  function clear(x:number,z:number,bx:number,bz:number){
    const dx=bx-x,dz=bz-z,len=Math.hypot(dx,dz),n=Math.max(1,Math.ceil(len/.20));
    // Do not cut diagonally across the side of a raised deck. A narrow
    // strip of deep water may lie between two otherwise walkable samples.
    // Beyond the bank the hero is still pulled between the rope posts.
    // Leave a turning margin outside the full end of the rail.
    if(flags.bridge&&dz&&Math.min(z,bz)<=bridge.z+deckPull&&Math.max(z,bz)>=bridge.z-deckPull){
      for(const side of [-1,1]){
        const rail=(bridge.z+side*deckHalf-z)/dz;
        if(rail>0&&rail<1&&Math.abs(x+rail*dx-bridge.x)<deckEnd+.24)return false;
        // Cross the funnel outside the posts. via() can turn up to .53 m
        // early, otherwise the inbound assist catches a walk *off* the bridge.
        const turn=(bridge.z+side*deckPull-z)/dz;
        if(turn>0&&turn<1&&Math.abs(x+turn*dx-bridge.x)<deckMouth+.53)return false;
      }
    }
    for(let i=1;i<=n;i++){
      const t=i/n;
      if(!free(x+dx*t,z+dz*t,Math.min(.065,.20*len*t,.20*len*(1-t))))return false;
    }
    return true;
  }
  const openGoal=free(goal.x,goal.z,0);
  // A character brushed against two overlapping stall colliders can settle a
  // few millimetres inside the first circle. Permit that contact only here.
  // Every subsequent sample still has to clear the complete surface.
  if(!free(start.x,start.z,-1e-5,.012))return [];
  if(distance(start,goal)<1e-6)return [start];
  if(openGoal&&clear(start.x,start.z,goal.x,goal.z))return [start,goal];
  if(!openGoal){
    if(distance(start,goal)<=1.32)return [start];
    let reachable=false;
    for(let i=0;i<24&&!reachable;i++){
      const angle=i*Math.PI/12;
      reachable=free(goal.x+1.30*Math.sin(angle),goal.z+1.30*Math.cos(angle),.015);
    }
    if(!reachable)return [];
  }

  // Use points on the interaction ring when scenery occupies the exact
  // target. Approach on the side facing the last free node, never teleport.
  function finish(p:Point,end:Point,exact:boolean):Point|undefined{
    if(exact)return clear(p.x,p.z,end.x,end.z)?end:undefined;
    const d=distance(p,end);
    if(d<=1.32)return p;
    const yaw=Math.atan2(p.x-end.x,p.z-end.z);
    for(const turn of [0,.32,-.32,.64,-.64,1,-1,1.5,-1.5]){
      const x=end.x+1.30*Math.sin(yaw+turn),z=end.z+1.30*Math.cos(yaw+turn);
      if(free(x,z,.015)&&clear(p.x,p.z,x,z))return {x,z};
    }
  }
  function simplify(points:Point[]){
    const result=[points[0]];
    for(let i=0;i<points.length-1;){
      const p=points[i];
      let best=i+1,step=2,upper=points.length;
      // Exponential extension avoids rescanning every metre of a long road.
      while(best<points.length-1){
        const n=Math.min(i+step,points.length-1),q=points[n];
        if(!clear(p.x,p.z,q.x,q.z)){upper=n;break;}
        best=n;step*=2;
      }
      while(best+1<upper){
        const n=(best+upper)>>1,q=points[n];
        if(clear(p.x,p.z,q.x,q.z))best=n;else upper=n;
      }
      if(best===i+1&&!clear(p.x,p.z,points[best].x,points[best].z))return [];
      i=best;
      if(distance(p,points[i])>1e-6)result.push(points[i]);
    }
    return result;
  }
  function route(a:Point,b:Point,exact:boolean,fine=false):Point[]{
    if(exact&&clear(a.x,a.z,b.x,b.z))return [a,b];
    let search=searches.get(world);
    if(!search){search=new Search();searches.set(world,search);}
    const {seen,costs,previous,samples}=search;
    const state=Number(flags.bridge)*2+Number(flags.rift);
    if(search.flags!==state){search.flags=state;samples.fill(0);}
    function sample(x:number,z:number){
      // A guest or a stall is not part of the permanent terrain cache.
      if(flags.visitors?.length)return free(x,z,.15);
      const k=2*(x-minX)+4*width*(z-minZ);
      if(!samples[k])samples[k]=free(x,z,.15)?1:2;
      return samples[k]===1;
    }
    seen.fill(0);search.heap.length=search.ranks.length=0;
    const heuristic=(x:number,z:number)=>1.17*Math.hypot(b.x-x,b.z-z);
    const sx=Math.round(a.x),sz=Math.round(a.z);
    for(let x=sx-1;x<=sx+1;x++)for(let z=sz-1;z<=sz+1;z++){
      if(!sample(x,z)||!clear(a.x,a.z,x,z))continue;
      const id=index(x,z);seen[id]=1;previous[id]=-1;costs[id]=Math.hypot(a.x-x,a.z-z);
      search.push(id,costs[id]+heuristic(x,z));
    }
    // A sealed destination must not trigger a whole-map flood on the input
    // thread. Keep distant queries proportional to the length of the trip.
    let budget=Math.max(2048,Math.ceil(distance(a,b)*32));
    while(search.heap.length&&budget>0){
      const id=search.pop();
      if(seen[id]===2)continue;
      seen[id]=2;budget--;
      const x=xAt(id),z=zAt(id);
      if((x-b.x)**2+(z-b.z)**2<=9){
        const last=finish({x,z},b,exact);
        if(last){
          const points=[last];
          for(let k=id;k>=0;k=previous[k])points.push({x:xAt(k),z:zAt(k)});
          points.push(a);
          const result=simplify(points.reverse());
          return result.length||fine?result:route(a,b,exact,true);
        }
      }
      for(const [dx,dz] of dirs){
        const nx=x+dx,nz=z+dz,k=index(nx,nz);
        if(!inside(nx,nz)||seen[k]===2)continue;
        const cost=costs[id]+(dx&&dz?Math.SQRT2:1);
        if(seen[k]&&costs[k]<=cost)continue;
        if(!sample(nx,nz)||!sample(x+dx*.5,z+dz*.5))continue;
        const nearDeck=flags.bridge&&Math.abs(x-bridge.x)<deckMouth+1.6&&Math.abs(z-bridge.z)<3;
        if((fine||nearDeck)&&!clear(x,z,nx,nz))continue;
        seen[k]=1;previous[k]=id;costs[k]=cost;search.push(k,cost+heuristic(nx,nz));
      }
    }
    return [];
  }

  // A long line facing the river otherwise expands along both banks before
  // finding a ford. Rank known crossings, then fall back to a free search.
  const sideA=start.x-riverX(start.z),sideB=goal.x-riverX(goal.z);
  if(sideA*sideB<0&&Math.min(start.z,goal.z)<riverEnd){
    const gates=crossings.map(z=>({x:riverX(z),z}));
    if(flags.bridge)gates.push({x:bridge.x,z:bridge.z});
    const via=(p:Point)=>distance(start,p)+distance(p,goal);
    gates.sort((a,b)=>via(a)-via(b));
    const gate=gates[0],offset=Math.sign(sideA)*(gate.z===bridge.z?7:5.2);
    const entry={x:gate.x+offset,z:gate.z},exit={x:gate.x-offset,z:gate.z};
    if(distance(start,entry)<.01)Object.assign(entry,start);
    if(distance(goal,exit)<.01)Object.assign(exit,goal);
    if(free(entry.x,entry.z,0)&&clear(entry.x,entry.z,exit.x,exit.z)){
      const first=distance(start,entry)===0?[start]:route(start,entry,true);
      const second=first.length&&(distance(exit,goal)===0?[goal]:route(exit,goal,openGoal));
      if(second&&second.length)return [...first,...second];
    }
  }
  return route(start,goal,openGoal);
}
