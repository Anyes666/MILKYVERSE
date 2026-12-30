import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const patch={name:'lens-bench',setup(b){
  b.onLoad({filter:/[\\/]src[\\/]main\.ts$/},args=>{
    const raw=readFileSync(args.path,'utf8').replaceAll('\r','');
    const tag='await profile(view,sim,ui);';
    assert(raw.includes(tag)&&raw.includes("if(perf||trial==='profile')journal=new MemoryJournal();"));
    const contents="import {burstLensTest} from '../tests/burst_lab.browser.ts';\n"+
      raw.replace(tag,'await burstLensTest(view,sim,ui);');
    return {contents,loader:'ts'};
  });
}};
await build({entryPoints:['src/main.ts'],bundle:true,target:['es2022'],format:'esm',outfile:resolve(process.argv[2]),
  plugins:[patch],minify:false,define:{__VALLEY_KIT_URL__:JSON.stringify('assets/valley-kit.glb'),__PARTY_ASSET_VERSIONS__:'{}'}});
