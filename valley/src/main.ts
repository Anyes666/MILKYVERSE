import {Valley,clamp,riverX} from './world.ts';
import {Adventure,neutral} from './simulation.ts';
import {LocalJournal,MemoryJournal,type Journal} from './save.ts';
import {ValleyView} from './render.ts';
import {Input,by} from './input.ts';
import {ValleyAudio} from './audio.ts';
import {Interface,icons} from './ui.ts';
import type {Quality} from './settings.ts';
import {gameFrameRate,frameWindow,displayRates,useDisplayClock,type FrameRate} from './frameRate.ts';
import {profile,eglProfile} from './renderProfile.ts';
import {X,Z,maxCameraZoom} from './space.ts';
import {fieldguide} from './fieldguide.ts';
import {isCharacter,partyOrder,type CharacterId} from './characters.ts';
import {normalizeParty} from './party.ts';
import {DracoDecoder} from '@babylonjs/core/Meshes/Compression/dracoDecoder';

const search=new URLSearchParams(location.search),trial=search.get('trial')||'',perf=trial==='frames';
const packaged=location.hostname==='appassets.androidplatform.net';
const storage={get(k:string){try{return localStorage.getItem('echo-valley.'+k);}catch{return null;}},set(k:string,v:string){try{localStorage.setItem('echo-valley.'+k,v);return true;}catch{return false;}}};
function summary(ms:number[]){const sorted=[...ms].sort((a,b)=>a-b),total=ms.reduce((a,b)=>a+b,0);return {frames:ms.length,elapsedMs:Math.round(total),fps:+(1000*ms.length/total).toFixed(2),medianMs:+sorted[Math.floor(ms.length*.5)].toFixed(2),p95Ms:+sorted[Math.floor(ms.length*.95)].toFixed(2),over33ms:ms.filter(n=>n>33.4).length,over50ms:ms.filter(n=>n>50).length};}
async function start(){
 const decoder=(file:string)=>new URL('runtime/draco/'+file,document.baseURI).href;
 DracoDecoder.DefaultConfiguration={wasmUrl:decoder('draco_wasm_wrapper_gltf.js'),wasmBinaryUrl:decoder('draco_decoder_gltf.wasm'),fallbackUrl:decoder('draco_decoder_gltf.js'),numWorkers:2};
 icons();
 if(trial==='egl'){await eglProfile(gameFrameRate(search.get('fps'),packaged));return;}
 if(search.get('view')==='nature'){await fieldguide();return;}const world=new Valley(await (await fetch('assets/valley.json')).json());
 let journal:Journal,transient=false;
 if(perf||trial==='profile')journal=new MemoryJournal();
 else try{journal=await LocalJournal.open(trial==='play'?'milkwa.echo-valley.qa.'+(search.get('slot')||'play').replace(/[^a-z0-9-]/gi,'').slice(0,48):undefined);}
 catch{journal=new MemoryJournal();transient=true;}
 const state=await journal.read();
 if(perf||trial==='profile'){const id=search.get('character');state.party=normalizeParty({unlocked:[...partyOrder],order:[...partyOrder],active:isCharacter(id)?id:'frog'});(journal as MemoryJournal).state=state;}
 const sim=new Adventure(world,state,journal);
 if(journal instanceof LocalJournal&&journal.channel){const db=journal;journal.channel.onmessage=async()=>sim.accept(await db.read(),true);}
 const canvas=by<HTMLCanvasElement>('world'),view=new ValleyView(canvas,world),input=new Input(canvas),audio=new ValleyAudio();
 const requested=search.get('quality')||(trial?null:storage.get('quality'));
 const memory=(navigator as Navigator&{deviceMemory?:number}).deviceMemory??4;
 const quality:Quality=requested==='high'||requested==='medium'||requested==='low'?requested:packaged?'high':input.touch?(memory<=4?'low':'medium'):'high';
 const rate=gameFrameRate(search.get('fps')||storage.get('frameRate'),packaged);
 function applyRate(rate:FrameRate){
   if(!view.engine.customAnimationFrameRequester)view.engine.maxFPS=rate;
   try{window.EchoDisplay?.setTarget(rate);}catch{/* The renderer still observes the chosen limit. */}
 }
 applyRate(rate);
 view.quality=quality;
 await view.load(s=>by('loadmsg').textContent=s,sim.character);
 by('loadmsg').textContent='准备伙伴与回响技能';await view.prepareParty(sim);
 const ui=new Interface(sim,view,input,audio,storage);ui.saveMode=transient?'本次会话临时进度':'本机自动存档';
 ui.rate=rate;ui.onRate=value=>{ui.rate=value;applyRate(value);if(!trial)storage.set('frameRate',String(value));};
 ui.profile=async()=>{sim.checkpoint(true);await sim.settle();location.assign(location.pathname+'?trial=profile&quality='+view.quality+'&fps='+ui.rate);};
 ui.egl=async()=>{sim.checkpoint(true);await sim.settle();location.assign(location.pathname+'?trial=egl&fps='+ui.rate);};
 if(trial==='profile'){await view.scene.whenReadyAsync();await profile(view,sim,ui);return;}
 ui.combatBench=async area=>{
   sim.checkpoint(true);await sim.settle();
   const params=new URLSearchParams({trial:'frames',area,seconds:'20',quality:view.quality,fps:String(ui.rate),character:sim.character,show:'result'});
   location.assign(location.pathname+'?'+params);
 };
 ui.choose=id=>{
   if(!sim.switchCharacter(id))return;
   view.showCharacter(id,view.readyActors.get(id)!);ui.update(0,true);
 };
 ui.onQuality=q=>{if(!trial)storage.set('quality',q);};ui.onSound=on=>{if(!trial)storage.set('audio',on?'on':'off');};
 let firstGesture=true;input.gesture=()=>{if(firstGesture){firstGesture=false;if(!trial&&storage.get('audio')!=='off'){void audio.set(true).then(()=>ui.soundIcon()).catch(()=>{});}}};
 input.look=(dx,dy)=>{view.yaw+=dx*.006;view.pitch=clamp(view.pitch+dy*.004,-.18,1.13);};input.zoom=d=>view.zoom=clamp(view.zoom+d,3.1,maxCameraZoom);
 ui.dance=()=>{if(sim.inBattle||sim.hero.mode!=='ground'){ui.note('回到平地并脱离战斗后可以跳舞');return;}sim.dancing=!sim.dancing;if(sim.dancing)sim.hero.yaw=view.yaw+Math.PI;};
 const effects:{kind:string;value:number;label:string;time:number}[]=[];
 const animations:{id:CharacterId;clip:string}[]=[];
 let swings=0,casts=0;
 view.signal=e=>{ui.event(e);if(perf&&meter>=0&&performance.now()>=benchStart){if(e.type==='swing')swings++;if(e.type==='charge')casts++;}
   if(trial==='play'){effects.push({kind:e.type,value:e.value,label:e.label,time:sim.now});if(effects.length>64)effects.shift();}};
 window.addEventListener('resize',()=>view.engine.resize());const resize=new ResizeObserver(()=>view.engine.resize());resize.observe(canvas);
 window.addEventListener('pagehide',()=>{if(!perf)sim.checkpoint(true);});document.addEventListener('visibilitychange',()=>{if(document.hidden){input.reset();if(!perf)sim.checkpoint(true);}});
 const preset=search.get('area')||'camp',seconds=clamp(Number(search.get('seconds'))||60,3,120);
 if(perf){
   if(preset==='forest'){sim.teleport({x:X(-35),z:Z(22)});view.yaw=-.38;}
   if(preset==='boss'){const tmp=structuredClone(state);tmp.stones=['crag','grove','wind'];(journal as MemoryJournal).state=tmp;sim.accept(tmp);sim.teleport({x:X(5),z:Z(53)});view.yaw=0;}
 }
 let meter=-1,samples:number[]=[],benchStart=0,ended=false,previous=performance.now(),debt=0;
 let deviceClockOffset:number|null=null;
 if(perf&&window.EchoDisplay?.clockNs){
   const before=performance.now(),ns=Number(window.EchoDisplay.clockNs()),after=performance.now();
   if(Number.isFinite(ns))deviceClockOffset=ns-(before+after)*500000;
 }
 let recentFrames=0,recentTime=0;
 ui.bench=()=>{samples=[];meter=0;benchStart=performance.now()+1200;ui.note('正在测量当前场景，约 10 秒');};
 let tick=0,lastState=0;const actions:string[]=[];const report=document.createElement('output');report.id='frameResult';report.hidden=true;document.body.append(report);
 const status=document.createElement('output');status.id='playState';status.hidden=true;if(trial)document.body.append(status);
 const warmup=5000;
 await view.scene.whenReadyAsync();by('loading').hidden=true;by('hud').hidden=false;ui.update(0,true);
 if(transient)ui.note('浏览器存储暂不可用，进度仅在本次页面保留');else if(!perf&&sim.save.seconds<2)ui.note('哞哞在营火旁等你。路边的木匣里有阿鼠留下的挑战书。');
 if(perf){meter=0;benchStart=performance.now()+warmup;}
 if(packaged)useDisplayClock(view.engine,()=>ui.rate);
 view.engine.runRenderLoop(()=>{
   const now=performance.now(),frameBeginning=previous,elapsed=now-previous;previous=now;const dt=clamp(elapsed/1000,0,.15);if(document.hidden&&!perf)return;
   if(elapsed<1000){recentFrames++;recentTime+=elapsed;}
   if(recentTime>=1000){ui.actualFps=1000*recentFrames/recentTime;recentFrames=0;recentTime=0;if(ui.openPanel==='settings')ui.rateInfo();}
   if(!ui.openPanel){
     debt=Math.min(.20,debt+dt);sim.cameraYaw=view.yaw;
     while(debt>=1/60){
       const controls=perf?neutral():input.sample();
       if(perf){if(preset==='camp'){controls.x=Math.sin(sim.now*1.15)*.47;controls.z=Math.cos(sim.now*1.15)*.47;}
         if(preset==='boss'||preset==='forest'){
           if(sim.ability<=0)controls.press.add('wave');else if(tick%13===0)controls.press.add('attack');sim.hero.hp=100;
           const closest=sim.foes.find(e=>e.kind===(preset==='boss'?'boss':'beast')&&(preset==='boss'||e.id==='grove1'));if(closest)closest.health=Math.max(closest.max*.48,closest.health);
         }
         view.yaw=(preset==='forest'?-.38:0)+Math.sin(sim.now*.15)*.43;
       }
       if(ui.rate>=60)view.captureStep(sim);
       sim.step(1/60,controls);debt-=1/60;tick++;
       if(trial==='play'){const action=sim.hero.mode+'/'+sim.hero.clip;if(actions.at(-1)!==action){actions.push(action);if(actions.length>32)actions.shift();}}
     }
   }else debt=0;
   view.frame(sim,dt,ui.rate>=60&&!ui.openPanel?clamp(debt*60,0,1):1);ui.update(dt);audio.waterside(Math.abs(sim.hero.x-riverX(sim.hero.z)));
   if(trial==='play'&&(animations.at(-1)?.id!==view.activeId||animations.at(-1)?.clip!==view.playing)){
     animations.push({id:view.activeId,clip:view.playing});if(animations.length>48)animations.shift();
   }
   if(trial==='play'&&now-lastState>65){lastState=now;const h=sim.hero;status.textContent=JSON.stringify({actions,character:sim.character,party:sim.party.state,switchCd:sim.party.switchCd,battle:sim.inBattle,reactions:sim.combat.log,camera:view.tracking?.asArray(),actorPosition:view.hero.position.asArray(),visibleActors:[...view.readyActors].filter(([,asset])=>asset.rootNodes.some(n=>n.parent===view.hero&&n.isEnabled())).map(([id])=>id),model:view.activeId,animation:view.playing,joints:view.jointCount,effects,animations,actionAge:sim.actionAge,guard:sim.shellGuard,heard:sim.heard?.id,cooldowns:sim.cooldowns,x:h.x,y:h.y,z:h.z,yaw:h.yaw,cameraYaw:view.yaw,clip:h.clip,busy:sim.busy,mode:h.mode,hp:h.hp,stamina:h.stamina,area:sim.area,ability:sim.ability,stones:sim.save.stones,near:sim.near?.id,fruit:sim.save.fruit,opened:sim.save.opened,fallen:sim.save.fallen,revision:sim.save.revision,bridge:sim.save.groveBridge,rift:sim.save.rift,won:sim.save.won,enemies:sim.foes.filter(f=>f.mode!=='down'&&Math.hypot(f.x-h.x,f.z-h.z)<12).map(f=>({id:f.id,x:f.x,z:f.z,mode:f.mode,hp:f.health}))});}
   if(meter>=0&&frameBeginning>=benchStart&&!ended&&elapsed>0){
     if(!samples.length)benchStart=frameBeginning;
     samples.push(elapsed);meter=(now-benchStart)/1000;
     if(meter>=(perf?seconds:10)){
       const sampleNs=deviceClockOffset===null?null:[Math.round(deviceClockOffset+benchStart*1e6),Math.round(deviceClockOffset+now*1e6)];
       const result={...summary(samples),...frameWindow(samples),sampleNs,targetFps:ui.rate,display:displayRates(),swings,casts,character:sim.character,area:preset,quality:view.quality,weights:view.influences,importedInfluences:view.influences,joints:view.jointCount,bodyVertices:view.vertices,terrainTriangles:view.ground.triangles(),render:[view.engine.getRenderWidth(),view.engine.getRenderHeight()],viewport:[innerWidth,innerHeight],gpu:view.engine.getGlInfo(),userAgent:navigator.userAgent};
       report.textContent=JSON.stringify(result);report.dataset.ready='true';ui.note('平均 '+result.fps+' 帧/秒　95% 帧耗时 '+result.p95Ms+' 毫秒');meter=-1;if(perf)ended=true;
       if(perf&&search.get('show')==='result'){
         ui.report(result);console.info('ECHO_FRAME_REPORT '+JSON.stringify(result));
       }
     }
   }
 });
}
start().catch(e=>{by('loadmsg').textContent='山谷载入失败 · '+(e instanceof Error?e.message:String(e));console.error(e);});
