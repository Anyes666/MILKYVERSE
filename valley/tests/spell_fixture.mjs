import {readFile} from 'node:fs/promises';

// Use with the isolated preview build only. Real DOM input stays attached.
export const spellFixture={name:'spell-time-controls',setup(api){
  api.onLoad({filter:/[\\/]src[\\/]main\.ts$/},async ({path})=>{
    let source=await readFile(path,'utf8');
    const hook='const warmup=5000;';
    const frame='const dt=clamp(elapsed/1000,0,.15);if(document.hidden&&!perf)return;';
    if(!source.includes(hook)||!source.includes(frame))throw new Error('Refresh the spell preview hooks');
    source=source.replace(hook,`let checkFrames=0;
      Object.assign(globalThis,{spellCheck:{sim,view,
        advance(frames){checkFrames=frames;return new Promise(resolve=>{
          function complete(){if(checkFrames<=0)resolve();else requestAnimationFrame(complete);}
          requestAnimationFrame(complete);
        });}
      }});
      ${hook}`);
    source=source.replace(frame,'if(checkFrames<=0)return;checkFrames--;const dt=1/60;');
    return {contents:source,loader:'ts'};
  });
}};
