import {Z} from './space.ts';
import {clamp,riverX,waterY,type Valley} from './world.ts';

/** Reorder the original triangles into contiguous tiles while preserving their vertices and winding. */
export function partitionTerrain(original:readonly number[],nx:number,nz:number,span=48){
 const indices=nx*nz<=65536?new Uint16Array(original.length):new Uint32Array(original.length);
 const tiles:{start:number;count:number}[]=[];
 let cursor=0;
 for(let z=0;z<nz-1;z+=span){
   for(let x=0;x<nx-1;x+=span){
     const start=cursor,width=Math.min(span,nx-1-x),height=Math.min(span,nz-1-z);
     for(let j=z;j<z+height;j++){
       const first=(j*(nx-1)+x)*6;
       for(let i=first;i<first+width*6;i++)indices[cursor++]=original[i];
     }
     tiles.push({start,count:cursor-start});
   }
 }
 return {indices,tiles};
}

function mobileGroundIndices(w:Valley,colors:number[],left:number,top:number,span:number){
 const g=w.data.grid,indices:number[]=[],tile=6,riverEnd=Z(42),index=(x:number,z:number)=>x+g.nx*z;
 for(let z=top;z<Math.min(top+span,g.nz-1);z+=tile)for(let x=left;x<Math.min(left+span,g.nx-1);x+=tile){
   const width=Math.min(tile,g.nx-1-x),height=Math.min(tile,g.nz-1-z);
   const h=(i:number,j:number)=>g.heights[index(x+i,z+j)];
   const a=h(0,0),b=h(width,0),c=h(0,height),d=h(width,height);
   let dense=width<tile||height<tile;
   for(let j=0;j<=height&&!dense;j++){
     const f=j/height,level0=a+(c-a)*f,level1=b+(d-b)*f;
     const worldZ=g.z+(z+j)*g.step,stream=riverX(worldZ);
     for(let i=0;i<=width;i++){
       const worldX=g.x+(x+i)*g.step,k=index(x+i,z+j);
       if(colors[k*4]>.03||Math.abs(h(i,j)-(level0+(level1-level0)*i/width))>16||
          (worldZ<riverEnd&&Math.abs(worldX-stream)<6)){
         dense=true;break;
       }
     }
   }
   if(dense){
     for(let j=0;j<height;j++)for(let i=0;i<width;i++){
       const k=index(x+i,z+j);indices.push(k,k+1,k+g.nx,k+1,k+g.nx+1,k+g.nx);
     }
   }else{
     // Keep every boundary sample. A fine shoreline tile can share any of these edges.
     const ring:number[]=[];
     for(let i=0;i<tile;i++)ring.push(index(x+i,z));
     for(let j=0;j<tile;j++)ring.push(index(x+tile,z+j));
     for(let i=tile;i>0;i--)ring.push(index(x+i,z+tile));
     for(let j=tile;j>0;j--)ring.push(index(x,z+j));
     const center=index(x+tile/2,z+tile/2);
     for(let i=0;i<ring.length;i++)indices.push(center,ring[i],ring[(i+1)%ring.length]);
   }
 }
 return indices;
}

export function terrainGeometry(w:Valley){
 const p:number[]=[],ii:number[]=[],col:number[]=[];const g=w.data.grid;
 // The road weight reaches zero at 3.2 m. Only sample the expanded bounding
 // box of each segment, keeping the original radial falloff at bends and ends.
 const roads=new Float64Array(g.nx*g.nz);
 const margin=3.2;
 for(const path of w.data.paths)for(let n=1;n<path.length;n++){
   const [ax,az]=path[n-1],[bx,bz]=path[n],dx=bx-ax,dz=bz-az;
   const startX=Math.max(0,Math.ceil((Math.min(ax,bx)-margin-g.x)/g.step));
   const endX=Math.min(g.nx-1,Math.floor((Math.max(ax,bx)+margin-g.x)/g.step));
   const startZ=Math.max(0,Math.ceil((Math.min(az,bz)-margin-g.z)/g.step));
   const endZ=Math.min(g.nz-1,Math.floor((Math.max(az,bz)+margin-g.z)/g.step));
   const length2=dx*dx+dz*dz;
   for(let j=startZ;j<=endZ;j++)for(let i=startX;i<=endX;i++){
     const x=g.x+i*g.step-ax,z=g.z+j*g.step-az,k=j*g.nx+i;
     const t=length2?clamp((x*dx+z*dz)/length2,0,1):0;
     roads[k]=Math.max(roads[k],Math.min(1,(margin-Math.hypot(x-dx*t,z-dz*t))/2.7));
   }
 }
 for(let j=0;j<g.nz;j++)for(let i=0;i<g.nx;i++){
   const k=j*g.nx+i,x=g.x+i*g.step,z=g.z+j*g.step,y=g.heights[k]/100;
   const bank=z<Z(42)?clamp((waterY(z)+1.20-y)*.73,0,1):0;
   col.push(roads[k],bank,0,1);p.push(x,y,-z);
   if(i<g.nx-1&&j<g.nz-1)ii.push(k,k+1,k+g.nx,k+1,k+g.nx+1,k+g.nx);
 }
 return {p,ii,col};
}

type Range={indexStart:number,indexCount:number};
const span=90; // Must align with the six-cell patches in the distant mesh.
export function terrainLevels(w:Valley,full:number[],colors:number[]){
 const g=w.data.grid,dense=partitionTerrain(full,g.nx,g.nz,span);
 const extra:number[]=[];
 const tiles=dense.tiles.map((t,i)=>{
   const columns=Math.ceil((g.nx-1)/span),x=i%columns*span,z=Math.floor(i/columns)*span;
   const sparse=mobileGroundIndices(w,colors,x,z,span);
   const farStart=sparse.length===t.count?t.start:dense.indices.length+extra.length;
   if(sparse.length!==t.count)for(const k of sparse)extra.push(k);
   return {...t,farStart,farCount:sparse.length,
     x0:g.x+x*g.step,x1:g.x+Math.min(x+span,g.nx-1)*g.step,
     z0:g.z+z*g.step,z1:g.z+Math.min(z+span,g.nz-1)*g.step};
 });
 const indices=g.nx*g.nz<=65536?new Uint16Array(full.length+extra.length):new Uint32Array(full.length+extra.length);
 indices.set(dense.indices);indices.set(extra,full.length);
 return {indices,tiles};
}

// Both versions share the same vertex buffer and every edge vertex. The
// full submesh bounds therefore remain conservative for either index range.
export function terrainFocus(tiles:ReturnType<typeof terrainLevels>['tiles'],ranges:Range[]){
 let reduced=false,lastX=NaN,lastZ=NaN;
 let active=tiles.reduce((n,t)=>n+t.count,0);
 function focus(x:number,z:number){
   if(!reduced||x===lastX&&z===lastZ)return;
   lastX=x;lastZ=z;
   for(let i=0;i<tiles.length;i++){
     const t=tiles[i],range=ranges[i];
     if(t.farStart===t.start)continue;
     const dx=Math.max(0,t.x0-x,x-t.x1),dz=Math.max(0,t.z0-z,z-t.z1);
     const wasNear=range.indexStart===t.start,radius=wasNear?40:32;
     const near=dx*dx+dz*dz<=radius*radius;
     if(near===wasNear)continue;
     const count=near?t.count:t.farCount;
     active+=count-range.indexCount;
     range.indexStart=near?t.start:t.farStart;range.indexCount=count;
   }
 }
 function setReduced(value:boolean){
   if(value===reduced)return;
   reduced=value;lastX=lastZ=NaN;
   if(!value){
     active=0;
     for(let i=0;i<tiles.length;i++){
       ranges[i].indexStart=tiles[i].start;
       ranges[i].indexCount=tiles[i].count;
       active+=tiles[i].count;
     }
   }
 }
 return {setReduced,focus,triangles:()=>active/3};
}
