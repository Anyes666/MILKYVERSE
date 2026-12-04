import test from 'node:test';
import assert from 'node:assert/strict';
import {partitionTerrain} from '../src/terrainTiles.ts';

test('地形分块完整保留边界、三角形与绕序',()=>{
 const nx=8,nz=6,original:number[]=[];
 for(let z=0;z<nz-1;z++)for(let x=0;x<nx-1;x++){
   const a=z*nx+x;original.push(a,a+1,a+nx,a+1,a+nx+1,a+nx);
 }
 const {indices,tiles}=partitionTerrain(original,nx,nz,3);
 const triangles=(list:ArrayLike<number>)=>Array.from({length:list.length/3},(_,i)=>[list[i*3],list[i*3+1],list[i*3+2]].join(',')).sort();
 assert.deepEqual(triangles(indices),triangles(original));
 let start=0;
 for(const tile of tiles){assert.equal(tile.start,start);assert.ok(tile.count>0);start+=tile.count;}
 assert.equal(start,original.length);assert.deepEqual(tiles.map(t=>t.count),[54,54,18,36,36,12]);
});
