import type {Scene} from '@babylonjs/core/scene';
import type {Valley} from './world.ts';
import {groundData,type GroundData} from './groundData.ts';

declare const __GROUND_WORKER__:string;

// Inline the tiny, self-contained worker in the same versioned game script.
// Restricted WebViews and tests can use the same generator on the main thread.
export async function prepareGround(w:Valley,scene:Scene){
  let worker:Worker|undefined,url:string|undefined,timer:number|undefined;
  let cancel:()=>void=()=>{};
  let result:GroundData|undefined;
  if(typeof __GROUND_WORKER__!=='undefined'&&typeof Worker!=='undefined'){
    try{
      url=URL.createObjectURL(new Blob([__GROUND_WORKER__],{type:'text/javascript'}));
      const job=worker=new Worker(url);
      result=await new Promise<GroundData|undefined>(resolve=>{
        cancel=()=>resolve(undefined);
        job.onmessage=e=>resolve(e.data);
        job.onerror=e=>{e.preventDefault();cancel();};
        job.onmessageerror=cancel;
        scene.onDisposeObservable.addOnce(cancel);
        timer=window.setTimeout(cancel,30000);
        job.postMessage(w.data);
      });
    }catch{
      // Blob URLs, worker construction or structured cloning can be disabled.
    }finally{
      if(timer!==undefined)window.clearTimeout(timer);
      scene.onDisposeObservable.removeCallback(cancel);
      worker?.terminate();
      if(url!==undefined)URL.revokeObjectURL(url);
    }
  }
  if(scene.isDisposed)throw new Error('场景已关闭');
  return result??groundData(w);
}
