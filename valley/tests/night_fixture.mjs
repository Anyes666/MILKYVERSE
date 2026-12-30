// Private esbuild output for tests/voyage_browser.py. Never writes to game/ or src/.
import {withMorning} from './night_insets.mjs';
import {build,version} from 'esbuild';
import {createHash} from 'node:crypto';
import {cpSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {dirname,join,relative,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const [slot,mode,audio='silent']=process.argv.slice(2);
assert(/^voyage-[0-9a-f]{16}$/.test(slot)&&['fast','wall'].includes(mode)&&['listen','silent'].includes(audio));
const root=resolve(import.meta.dirname,'..');
const out=join(root,'node_modules/.starfall/browser-campaign',slot,'fixture');
mkdirSync(out);
const snapshot=join(out,'snapshot');
const read=file=>readFileSync(file,'utf8');
const sha=data=>createHash('sha256').update(data).digest('hex');
const portable=path=>path.split(sep).join('/');
const digest=dir=>Object.fromEntries(readdirSync(dir,{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name)).sort()
  .map(path=>[portable(relative(dir,path)),sha(readFileSync(path))]));
for(const file of ['src','art/party-moves.json','art/starfall/soles.json','art/starfall/articulation.json','art/starfall/robin.json','art/starfall/catch-script.json','art/starfall/pane-script.json','art/starfall/flower-script.json','art/starfall/under-script.json','art/starfall/home-script.json','art/starfall/gust-script.json','art/starfall/shore-script.json','art/starfall/carriage-script.json','art/space.json','art/night-script.json','art/starfall/morning-script.json','art/starfall/knot-script.json','art/starfall/street-script.json',
  'tests/night_insets.mjs',
  'build.mjs','package-lock.json','tests/night_drive.ts','tests/night_fixture.mjs','tests/voyage_browser.py',
  'tests/night_index.py']){
  cpSync(join(root,file),join(snapshot,file),{recursive:true});
}
// Node won't type-strip a .ts snapshot under node_modules.
const reference=join(out,'reference.mjs');
await build({stdin:{resolveDir:snapshot,contents:`
  export {stations,routes,names,getLeg,responses,chats} from './src/voyage/levels.ts';
  export {routeName,variant,otherFinales} from './src/voyage/ending.ts';
  export {requirement} from './src/voyage/book.ts';
  export {partyOrder,characters} from './src/characters.ts';
  export {callouts,rainScript} from './src/starWords.ts';
  export {underLamp} from './src/voyage/loom/inside.ts';
  export {broadcasts,dispatcher} from './src/voyage/stationCalls.ts';
`},bundle:true,platform:'node',format:'esm',outfile:reference});
const {stations,routes,names,getLeg,responses,routeName,variant,otherFinales,requirement,partyOrder,characters,chats,
  callouts,rainScript,underLamp,broadcasts,dispatcher}=await import(pathToFileURL(reference));
for(const route of [...routes,...otherFinales,'arrival']){
  const path='tests/voyage/'+route+'.ts';
  cpSync(join(root,path),join(snapshot,path));
}
const sources=digest(snapshot);
// Freeze the runtime art and speech independently of the development server.
// Copy, never hard-link: artists may re-record a file in place during a long run.
const runtime=resolve(root,'../game');
cpSync(join(runtime,'assets'),join(out,'assets'),{recursive:true});
const assets=digest(join(out,'assets'));
for(const [file,hash] of Object.entries(assets)){
  const original=join(runtime,'assets',file);
  if(sha(readFileSync(original))!==hash){
    cpSync(original,join(out,'assets',file));
    assets[file]=sha(readFileSync(join(out,'assets',file)));
    assert.equal(sha(readFileSync(original)),assets[file],'Asset changed during capture: '+file);
  }
}
const versions=Object.fromEntries(Object.entries(assets).map(([file,value])=>[file,value.slice(0,12)]));
assert(versions['valley-roam-kit.glb']);
const changes=[];
function replaceOnce(text,from,to){
  assert.equal(text.split(from).length,2,'Expected a unique runner hook at '+from);
  changes.push({from,to});
  return text.replace(from,to);
}
const plugin={name:'voyage-controls',setup(b){
  b.onLoad({filter:/[\\/]voyage[\\/]runner\.ts$/},args=>{
    assert.equal(args.path,join(snapshot,'src/voyage/runner.ts'));
    const input='const read=this.ctl.read();';
    let text=replaceOnce(read(args.path),input,'drive(a,this.root);'+input);
    // A 120-step frame can finish a course before even its first cue decodes.
    // Keep the audio clock unmodified and only speed up the simulation in fast mode.
    if(mode==='fast')text=replaceOnce(text,'this.debt+=limit(t-this.stamp,0,200)*.06;',
      audio==='listen'?'this.debt+=limit(t-this.stamp,0,200)*.06*4;':'this.debt+=120;');
    return {contents:"import {drive} from '../../tests/night_drive.ts';\n"+text,loader:'ts',resolveDir:dirname(args.path)};
  });
}};
const groundWorker=await build({absWorkingDir:snapshot,write:false,entryPoints:['src/groundWorker.ts'],bundle:true,
  minify:true,format:'iife',target:['es2020'],charset:'utf8',legalComments:'eof'});
const bundle=await build({absWorkingDir:snapshot,entryPoints:['src/main.ts'],write:false,plugins:[plugin],
  bundle:true,minify:true,format:'esm',target:['es2020'],splitting:false,legalComments:'eof',
  define:{__PARTY_ASSET_VERSIONS__:JSON.stringify(versions),
    __GROUND_WORKER__:JSON.stringify(groundWorker.outputFiles[0].text),
    __VALLEY_KIT_URL__:JSON.stringify('assets/valley-roam-kit.glb?v='+versions['valley-roam-kit.glb'])}});
assert.equal(changes.length,mode==='fast'?2:1);
const files={};
function emit(file,data){
  files[file]=sha(data);
  mkdirSync(dirname(join(out,file)),{recursive:true});
  writeFileSync(join(out,file),data,{flag:'wx'});
}
emit('runtime/valley.js',bundle.outputFiles[0].contents);
// Follow the build's style list, including newly added UI styles. Fail closed if the format changes.
const styleList=read(join(snapshot,'build.mjs')).match(/const styleParts\s*=\s*await Promise\.all\(\[([^\]]+)\]\.map/);
assert(styleList,'Cannot identify build.mjs style list');
const css=[...styleList[1].matchAll(/['"]([^'"]+\.css)['"]/g)].map(m=>m[1]);
assert(css.includes('voyage/voyage.css')&&css.includes('valley.css'));
emit('valley.css',css.map(file=>read(join(snapshot,'src',file))).join('\n').trimEnd()+'\n');
let html=read(join(snapshot,'src/adventure.html'));
for(const [file,hash] of Object.entries(files))html=html.replace('"'+file+'"','"'+file+'?v='+hash.slice(0,12)+'"');
emit('adventure.html',html);
for(const file of ['app-icon.png','runtime/draco/draco_decoder_gltf.js','runtime/draco/draco_decoder_gltf.wasm',
  'runtime/draco/draco_wasm_wrapper_gltf.js'])emit(file,readFileSync(join(runtime,file)));
emit('story.json',JSON.stringify({names,partyOrder,responses,stations:withMorning(stations,snapshot).map(s=>({...s,actions:s.sequence.map(route=>routeName(s.id,route)),modes:s.sequence.map(route=>variant({station:s.id,route})),prior:requirement(s.id).at(-1)??0,
  spans:s.sequence.map((_,index)=>getLeg(s.id,index).span)}))}));
if(audio==='listen'){
  const {seen,cues}=rainScript();
  const key=(who,text)=>{
    const id=seen.get(who+'\n'+text);
    assert(id&&assets['voice/'+id+'.mp3'],'Missing voice: '+who+' '+text);
    return id;
  };
  const speakers={};
  for(const [line,id] of seen){
    const who=line.split('\n')[0];
    (speakers[id]??=[]).push(who);
    assert(assets['voice/'+id+'.mp3'],'Missing recording '+id);
  }
  const byActor=Object.fromEntries(partyOrder.map(id=>[id,Object.fromEntries(
    Object.entries(callouts[id]).map(([action,line])=>[action,key(characters[id].name,line)]))]));
  emit('voice.json',JSON.stringify({byLine:Object.fromEntries(seen),cues,speakers,byActor,chats,
    shore:JSON.parse(read(join(snapshot,'art/starfall/shore-script.json'))).map(row=>({
      ...row,key:key(characters[row.actor].name,row.text)
    })),
    broadcasts:broadcasts.map(text=>key(dispatcher,text)),
    intercom:Object.values(JSON.parse(read(join(snapshot,'art/starfall/carriage-script.json')))).map(([who,text])=>key(who,text)),
    loom:stations.map(s=>{const line=underLamp(s.id);return key(line.who,line.text);})}));
}
const manifest={slot,mode,built:new Date().toISOString(),node:process.version,esbuild:version,
  audio,frozenAssets:true,changes,files,sources,assets,stepsPerRAF:mode==='fast'&&audio==='silent'?120:null,
  clockScale:mode==='wall'?1:audio==='listen'?4:null,stepHz:60,decisionHz:5};
writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({slot,mode,files}));
