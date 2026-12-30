import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {Scene} from '@babylonjs/core/scene.js';
import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {Quality} from './settings.ts';
import {gardenSpan} from './saxifrage.ts';
import type {GroundData} from './groundData.ts';

export function hillsideView(scene:Scene,hills:GroundData['hills'],stone:ShaderMaterial){
  const cells=hills.map(cell=>{
    const {ix,iz,positions,normals,colors,core,indices}=cell;
    const mesh=new Mesh('山隙 · 虎耳草 '+ix+' / '+iz,scene);
    mesh.setVerticesData('position',positions,false,3);
    mesh.setVerticesData('normal',normals,false,3);
    mesh.setVerticesData('color',colors,false,4);
    mesh.setIndices(indices);
    mesh.material=stone;mesh.isPickable=false;mesh.freezeWorldMatrix();mesh.setEnabled(false);
    return {mesh,sub:mesh.subMeshes[0],core,full:indices.length,far:true,
            x:(ix+.5)*gardenSpan,z:(iz+.5)*gardenSpan};
  });
  let prevX=1e8,prevZ=1e8,quality:Quality|undefined;
  return (eye:Vector3,level:Quality)=>{
    if(quality===level&&(eye.x-prevX)**2+(eye.z-prevZ)**2<1.44)return;
    prevX=eye.x;prevZ=eye.z;quality=level;
    const reach=level==='high'?118:level==='medium'?77:43;
    const dense=level==='high'?53:level==='medium'?29:11;
    for(const c of cells){
      const dx=Math.max(0,Math.abs(c.x-eye.x)-gardenSpan*.5);
      const dz=Math.max(0,Math.abs(c.z+eye.z)-gardenSpan*.5);
      const d=dx*dx+dz*dz;
      const show=d<(reach+(c.mesh.isEnabled()?5:0))**2;
      if(show!==c.mesh.isEnabled())c.mesh.setEnabled(show);
      if(!show)continue;
      c.far=d>=(dense+(c.far?0:4))**2;
      c.sub.indexCount=c.far?c.core:c.full;
    }
  };
}
