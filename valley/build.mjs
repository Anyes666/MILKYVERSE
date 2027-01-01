import {build} from 'esbuild';
import {prepareRoamKit} from './art/roamKit.mjs';
import './art/starfall/script.mjs';
const {rainScript}=await import('./src/starWords.ts');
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
// Keep the original library for older builds. The runtime downloads only the
// meshes it uses, without changing a byte of the selected Draco streams.
const kit='assets/valley-roam-kit.glb';
const packed=prepareRoamKit(await readFile(new URL('assets/valley-kit.glb',output)));
const kitDigest=createHash('sha256').update(packed).digest('hex').slice(0,12);
const nextKit=new URL(kit+'.'+process.pid+'.tmp',output);
await writeFile(nextKit,packed);
await rename(nextKit,new URL(kit,output));
const lanternIds=["ember","brook","gale","moss","volt","frost","dune","luna"];
const starIds=['sunny','eve','verna','peach','aster','shiori','mio','milu','serenna'];
const partyFiles=['frog','mouse','egg','aban',...lanternIds,...starIds].flatMap(id=>['party-'+id+'.glb','portrait-'+id+'.webp','walk-'+id+'.webp']);
partyFiles.push(...Object.keys(rainScript().cues).map(key=>'voice/'+key+'.mp3'));
partyFiles.push(...Array.from({length:12},(_,i)=>'voyage-'+String(i+1).padStart(2,'0')+'.webp'));
partyFiles.push('voyage-family.webp','night-title.webp','rain-palace.webp','rain-ferry-sky.webp','rain-ferry-town.webp',...starIds.map(id=>'rain-back-'+id+'.webp'));
partyFiles.push('lantern-keepsake.glb',...lanternIds.map(id=>'lantern-'+id+'.webp'),'supper-kit.glb','valley-neighbors.glb','supper-friends.json','valley-guardians.glb','supper-guardians.json','supper-picnic.glb','supper-picnic.json','supper-echo.glb','supper-pack.glb','supper-post.glb','supper-cart.glb','supper-orchard.glb','supper-song.glb','valley.json','valley-ground.jpg');
partyFiles.push('valley-kit.glb','valley-snowlook.glb','valley-pantry.glb','valley-riverotter.glb','valley-ford.glb','valley-kite.glb','valley-whale.glb','valley-skiff.glb','valley-milktree.glb','valley-breezewing.glb','valley-relics.glb','valley-highworks.glb','valley-siller.glb','valley-canopy.glb','valley-camp.glb','valley-homes.glb','valley-monuments.glb',
  'valley-brush-trail.webp','valley-brush-stone.webp','valley-sky-clouds.webp','valley-sky-cirrus.webp','valley-sky-drift.webp');
for(const name of ['valley','region']){
  const file='survey-'+name+'.webp';
  await copyFile(new URL('art/atlas/'+name+'.webp',import.meta.url),new URL('assets/'+file,output));
  partyFiles.push(file);
}
const assetVersions=Object.fromEntries(await Promise.all(partyFiles.map(async file=>[
  file,createHash('sha256').update(await readFile(new URL('assets/'+file,output))).digest('hex').slice(0,12)
])));
const groundWorker=await build({write:false,entryPoints:['src/groundWorker.ts'],bundle:true,minify:true,
  format:'iife',target:['es2020'],charset:'utf8',legalComments:'eof'});
const bundle=await build({write:false,entryPoints:['src/main.ts'],bundle:true,minify:true,format:'esm',
  define:{__GROUND_WORKER__:JSON.stringify(groundWorker.outputFiles[0].text),__PARTY_ASSET_VERSIONS__:JSON.stringify(assetVersions),__VALLEY_KIT_URL__:JSON.stringify(kit+'?v='+kitDigest)},
  target:['es2020'],charset:'utf8',outfile:'../game/runtime/valley.js',splitting:false,legalComments:'eof'});
// A live Windows browser can keep the old bundle mapped during a rebuild.
await mkdir(new URL('runtime/',output),{recursive:true});
const staged=new URL('runtime/valley.'+process.pid+'.tmp',output);
await writeFile(staged,bundle.outputFiles[0].contents);
await rename(staged,new URL('runtime/valley.js',output));
const styleParts=await Promise.all(['valley.css','duet.css','pack.css','office.css','album.css','skyPost.css','song.css','atlas.css','lanternMenu.css','nightRun.css','lanternHud.css','travelOptions.css','walkMenu.css','travelParty.css','rainStage.css','starMenu.css','voyage/voyage.css','voyage/cabin.css','voyage/theatre.css','voyage/course.css','voyage/meeting.css','voyage/pocket/station.css','voyage/pane/window.css','voyage/flowers/press.css','voyage/loom/leaf.css','ferry/letter.css','landfall.css','encounters/outings.css','breeze/wind.css','knot/knot.css','morning/first.css','street/market.css','voyage/gates.css','voyage/wake.css','field/base.css','field/friends.css','field/story.css','field/nature.css','field/map.css','field/hud.css'].map(file=>readFile(new URL('src/'+file,import.meta.url),'utf8')));
await writeFile(new URL('valley.css',output),styleParts.join('\n').trimEnd()+'\n');
for(const path of ['title.css','journeyMenu.js'])await copyFile(new URL('src/'+path,import.meta.url),new URL(path,output));
for(const [entry,resources] of [['index.html',['title.css','journeyMenu.js']],['adventure.html',['runtime/valley.js','valley.css']]]){
  // The public directory must never gain a second playable entry on rebuild.
  if(!preview){
    await copyFile(new URL('src/mainEntry.html',import.meta.url),new URL(entry,output));
    continue;
  }
  let html=await readFile(new URL('src/'+entry,import.meta.url),'utf8');
  for(const path of [...resources,'assets/portrait-frog.webp']){
    const digest=createHash('sha256').update(await readFile(new URL(path,output))).digest('hex').slice(0,12);
    html=html.replace('"'+path+'"','"'+path+'?v='+digest+'"');
  }
  await writeFile(new URL(entry,output),html);
}
await mkdir(new URL('runtime/draco/',output),{recursive:true});
await copyFile(new URL('node_modules/@babylonjs/core/license.md',import.meta.url),new URL('runtime/Babylon-LICENSE.md',output));
for(const f of ['draco_wasm_wrapper_gltf.js','draco_decoder_gltf.wasm','draco_decoder_gltf.js','draco.license'])await copyFile(new URL('node_modules/@babylonjs/core/assets/Draco/'+f,import.meta.url),new URL('runtime/draco/'+f,output));
