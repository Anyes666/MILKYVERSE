import { build } from 'esbuild';
import { copyFile, cp, mkdir,readFile,writeFile,rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const preview=process.argv.includes('--preview');
const output = new URL(preview?'node_modules/.echo-preview/game/':'../game/',import.meta.url);
await mkdir(output,{recursive:true});
if(preview){
  await cp(new URL('../game/assets/',import.meta.url),new URL('assets/',output),{recursive:true});
  await copyFile(new URL('serve.py',import.meta.url),new URL('../serve.py',output));
}
await copyFile(new URL('android/app/src/main/res/drawable-nodpi/launcher.png',import.meta.url),new URL('app-icon.png',output));
const kit='assets/valley-kit.glb';
const kitDigest=createHash('sha256').update(await readFile(new URL(kit,output))).digest('hex').slice(0,12);
const partyFiles=['frog','mouse','egg','aban'].flatMap(id=>['party-'+id+'.glb','portrait-'+id+'.webp']);
partyFiles.push('supper-kit.glb','supper-friends.glb','supper-friends.json','supper-guardians.glb','supper-guardians.json','supper-picnic.glb','supper-picnic.json','supper-echo.glb','supper-pack.glb','supper-post.glb','supper-cart.glb','supper-orchard.glb','supper-song.glb','valley.json','valley-ground.jpg');
const assetVersions=Object.fromEntries(await Promise.all(partyFiles.map(async file=>[
  file,createHash('sha256').update(await readFile(new URL('assets/'+file,output))).digest('hex').slice(0,12)
])));
const bundle=await build({write:false,entryPoints:['src/main.ts'],bundle:true,minify:true,format:'esm',
  define:{__PARTY_ASSET_VERSIONS__:JSON.stringify(assetVersions),__VALLEY_KIT_URL__:JSON.stringify(kit+'?v='+kitDigest)},
  target:['es2020'],outfile:'../game/runtime/valley.js',splitting:false,legalComments:'eof'});
// A live Windows browser can keep the old bundle mapped during a rebuild.
await mkdir(new URL('runtime/',output),{recursive:true});
const staged=new URL('runtime/valley.'+process.pid+'.tmp',output);
await writeFile(staged,bundle.outputFiles[0].contents);
await rename(staged,new URL('runtime/valley.js',output));
const styleParts=await Promise.all(['valley.css','duet.css','pack.css','office.css','album.css','song.css','atlas.css'].map(file=>readFile(new URL('src/'+file,import.meta.url),'utf8')));
await writeFile(new URL('valley.css',output),styleParts.join('\n'));
for(const path of ['title.css','journeyMenu.js'])await copyFile(new URL('src/'+path,import.meta.url),new URL(path,output));
for(const [entry,resources] of [['index.html',['title.css','journeyMenu.js']],['adventure.html',['runtime/valley.js','valley.css']]]){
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
