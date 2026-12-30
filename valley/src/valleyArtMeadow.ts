import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Vector2} from '@babylonjs/core/Maths/math.vector';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Valley} from './world.ts';
import {bladeIndices,meadowTiles,tileVertices} from './meadowBlades.ts';

// One moving patch, fixed world-space seeds. Blades use the same wind, baked
// light and dusk uniforms as the reeds. The low preset keeps the painted grass.
export function nearMeadow(w:Valley,terrain:number[],material:ShaderMaterial){
 const mesh=new Mesh('风过草甸',material.getScene());
 const center=new Vector2(),blocks=10;
 const capacity=blocks*blocks*tileVertices;
 const p=new Float32Array(capacity*3),c=new Float32Array(capacity*4);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
 mesh.setVerticesData('position',p,true);
 mesh.setVerticesData('color',c,true);
 mesh.setIndices(bladeIndices(capacity));
 mesh.subMeshes[0].indexCount=0;
 mesh.material=material;mesh.freezeWorldMatrix();
 let lastX=NaN,lastZ=NaN,tiles:ReturnType<typeof meadowTiles>|undefined;
 function focus(x:number,z:number){
   if(!mesh.isEnabled())return;
   material.setVector2('meadowCenter',center.set(x,-z));
   // Hysteresis prevents uploading the same two patches on alternate frames.
   if(Math.abs(x-4*lastX)<2.4&&Math.abs(z-4*lastZ)<2.4)return;
   const bx=Math.round(x/4),bz=Math.round(z/4);
   lastX=bx;lastZ=bz;
   tiles??=meadowTiles(w,terrain,blocks);
   let count=0;
   for(let i=-blocks/2;i<blocks/2;i++)for(let j=-blocks/2;j<blocks/2;j++){
     const tile=tiles(bx+i,bz+j);
     p.set(tile.positions,3*count);
     c.set(tile.colors,4*count);
     count+=tile.positions.length/3;
   }
   mesh.updateVerticesData('position',p);
   mesh.updateVerticesData('color',c);
   mesh.subMeshes[0].indexCount=count/7*15;
 }
 return {focus,setReduced:(reduced:boolean)=>mesh.setEnabled(!reduced)};
}
