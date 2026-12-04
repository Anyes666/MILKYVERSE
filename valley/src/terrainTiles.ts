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
