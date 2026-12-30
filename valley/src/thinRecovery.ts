import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';

// Babylon caches the last partial upload at offset zero. After context loss
// it rebuilds from that prefix, which can be shorter than the next visible
// batch. Rebind the full arrays only at setup and recovery. Particles grow
// their matrix array at runtime, so read their current allocation on demand.
export function bindThinBuffers(mesh:Mesh,matrices:Float32Array|(()=>Float32Array),extra?:[string,Float32Array,number]){
  function bind(){
    mesh.thinInstanceSetBuffer('matrix',typeof matrices==='function'?matrices():matrices,16,false);
    if(extra)mesh.thinInstanceSetBuffer(...extra,false);
  }
  bind();
  const restored=mesh.getEngine().onContextRestoredObservable;
  const observer=restored.add(()=>{
    const visible=mesh.thinInstanceCount;
    bind();
    mesh.thinInstanceCount=visible;
  });
  mesh.onDisposeObservable.addOnce(()=>restored.remove(observer));
}
