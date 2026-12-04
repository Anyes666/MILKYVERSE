import { build } from 'esbuild';
import { copyFile, mkdir,readFile,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const output = new URL('../game/',import.meta.url);
await mkdir(output,{recursive:true});
await copyFile(new URL('android/app/src/main/res/drawable-nodpi/launcher.png',import.meta.url),new URL('app-icon.png',output));
const kit='assets/valley-kit.glb';
const kitDigest=createHash('sha256').update(await readFile(new URL(kit,output))).digest('hex').slice(0,12);
const partyFiles=['frog','mouse','egg','aban'].flatMap(id=>['party-'+id+'.glb','portrait-'+id+'.webp']);
const assetVersions=Object.fromEntries(await Promise.all(partyFiles.map(async file=>[
  file,createHash('sha256').update(await readFile(new URL('assets/'+file,output))).digest('hex').slice(0,12)
])));
await build({entryPoints:['src/main.ts'],bundle:true,minify:true,format:'esm',
  define:{__PARTY_ASSET_VERSIONS__:JSON.stringify(assetVersions),__VALLEY_KIT_URL__:JSON.stringify(kit+'?v='+kitDigest)},
  target:['es2020'],outfile:'../game/runtime/valley.js',splitting:false,legalComments:'eof'});
await copyFile(new URL('src/valley.css',import.meta.url),new URL('valley.css',output));
await copyFile(new URL('src/title.css',import.meta.url),new URL('title.css',output));
for(const [entry,resources] of [['index.html',['title.css']],['adventure.html',['runtime/valley.js','valley.css']]]){
  let html=await readFile(new URL('src/'+entry,import.meta.url),'utf8');
  for(const path of resources){
    const digest=createHash('sha256').update(await readFile(new URL(path,output))).digest('hex').slice(0,12);
    html=html.replace('"'+path+'"','"'+path+'?v='+digest+'"');
  }
  await writeFile(new URL(entry,output),html);
}
await mkdir(new URL('runtime/draco/',output),{recursive:true});
await copyFile(new URL('node_modules/@babylonjs/core/license.md',import.meta.url),new URL('runtime/Babylon-LICENSE.md',output));
for(const f of ['draco_wasm_wrapper_gltf.js','draco_decoder_gltf.wasm','draco_decoder_gltf.js','draco.license'])await copyFile(new URL('node_modules/@babylonjs/core/assets/Draco/'+f,import.meta.url),new URL('runtime/draco/'+f,output));
