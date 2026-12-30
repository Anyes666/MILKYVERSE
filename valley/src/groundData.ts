import type {Valley} from './world.ts';
import {terrainGeometry,terrainLevels} from './terrainTiles.ts';
import {paintSand,riverGarden,riverSurface} from './riverside.ts';
import {hillsideGeometry,hillsidePlots} from './saxifrage.ts';

function packStream({points,indices,colors}:ReturnType<typeof riverSurface>){
  const Id=points.length/3<=65536?Uint16Array:Uint32Array;
  return {points:new Float32Array(points),colors:new Float32Array(colors),indices:new Id(indices)};
}

// Only static data crosses the worker boundary. Collision, dynamic lighting,
// distance selection, camera and GPU resource ownership stay in the scene.
export function groundData(w:Valley){
 const g=w.data.grid,{p,ii,col}=terrainGeometry(w);
 paintSand(w,col);
 // Store the falloff of warm hearths in the spare terrain colour channel.
 // Only neighbouring vertices are touched, once on map load.
 for(const prop of [...w.data.props,...w.data.village]){
   if(!/^(Fire|Stove|Lantern|SoupStall|SupperHouse|MillHouse)$/.test(prop.k))continue;
   const radius=prop.k.endsWith('House')?6:prop.k==='Lantern'?3:4;
   const x=(prop.x-g.x)/g.step,z=(prop.z-g.z)/g.step,r=radius/g.step;
   for(let j=Math.max(0,Math.floor(z-r));j<=Math.min(g.nz-1,z+r);j++){
     for(let i=Math.max(0,Math.floor(x-r));i<=Math.min(g.nx-1,x+r);i++){
       const k=(j*g.nx+i)*4+2;
       col[k]=Math.max(col[k],1-((x-i)**2+(z-j)**2)/(r*r));
     }
   }
 }
 const tiled=terrainLevels(w,ii,col);
 const {shadow,batches}=riverGarden(w);
 const plants={shadow,batches:batches.map(packStream)},bed=packStream(riverSurface(w));
 const hills=hillsideGeometry(w,hillsidePlots(w,col)).map(({ix,iz,positions,normals,colors,core,detail})=>{
   const Id=positions.length/3<65536?Uint16Array:Uint32Array;
   const indices=new Id(core.length+detail.length);
   indices.set(core);indices.set(detail,core.length);
   return {ix,iz,positions:new Float32Array(positions),normals:new Float32Array(normals),
     colors:new Float32Array(colors),indices,core:core.length};
 });
 // Preserve the order and full precision of the original normal inputs.
 // Flower placement and slope exclusions also read the unrounded colours.
 const Id=g.nx*g.nz<=65536?Uint16Array:Uint32Array;
 return {p:new Float64Array(p),ii:new Id(ii),col:new Float64Array(col),tiled,plants,bed,hills};
}
export type GroundData=ReturnType<typeof groundData>;
