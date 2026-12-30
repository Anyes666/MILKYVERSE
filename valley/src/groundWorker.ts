import {Valley,type WorldData} from './world.ts';
import {groundData} from './groundData.ts';

self.onmessage=({data}:MessageEvent<WorldData>)=>{
  const result=groundData(new Valley(data));
  const {p,ii,col,tiled,plants,bed,hills}=result;
  const buffers:ArrayBufferLike[]=[p.buffer,ii.buffer,col.buffer,tiled.indices.buffer,plants.shadow.buffer];
  for(const batch of [bed,...plants.batches])buffers.push(batch.points.buffer,batch.colors.buffer,batch.indices.buffer);
  for(const cell of hills)buffers.push(cell.positions.buffer,cell.normals.buffer,cell.colors.buffer,cell.indices.buffer);
  self.postMessage(result,{transfer:buffers as ArrayBuffer[]});
};
