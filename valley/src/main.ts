import {arrive,homeButton,takeVisit,type Visit} from './tide/legacy.ts';
import {BookmarkShelf} from './bookmark.ts';
import {journeySlot,journalName,markerFor} from './journeySlot.ts';
import {Valley,clamp,riverX} from './world.ts';
import {localAsset} from './assets.ts';
import {Adventure,neutral} from './simulation.ts';
import {InvitationHistoryError,LocalJournal,MemoryJournal,type Journal} from './save.ts';
import {ValleyView} from './render.ts';
import {Input,by} from './input.ts';
import {ValleyAudio} from './audio.ts';
import {readMix} from './mix.ts';
import {Album} from './album.ts';
import {Songbook} from './songbook.ts';
import {SongStage} from './songStage.ts';
import {Interface,icons} from './ui.ts';
import {layOut} from './field/survey.ts';
import {stageCounter} from './landfall.ts';
import {PartySwap} from './partySwap.ts';
import {frameSetting} from './burstShots.ts';
import {initialQuality,type Quality} from './settings.ts';
import {AutoQuality,autoSelected} from './autoQuality.ts';
import {gameFrameRate,frameWindow,displayRates,useDisplayClock,type FrameRate} from './frameRate.ts';
import {profile,eglProfile} from './renderProfile.ts';
import {maxCameraZoom} from './space.ts';
import {climate} from './weather.ts';
import {climbHeading,lookLimit,settleLook} from './followCamera.ts';
import {atWestEnd,crossesEast,eastRoadReady,eastSeam,makeRoad} from './tide/eastRoad.ts';

import {isCharacter,partyOrder,type CharacterId} from './characters.ts';
import {normalizeParty} from './party.ts';
import {DracoDecoder} from '@babylonjs/core/Meshes/Compression/dracoDecoder';

declare global {interface Window {valleyBack?:()=>boolean;valleyLeavePier?:()=>boolean;valleyPierReturnFailed?:()=>void}}
const search=new URLSearchParams(location.search),trial=search.get('trial')||'',perf=trial==='frames';
const packaged=location.hostname==='appassets.androidplatform.net';
const storage={get(k:string){try{return localStorage.getItem('echo-valley.'+k);}catch{return null;}},set(k:string,v:string){try{localStorage.setItem('echo-valley.'+k,v);return true;}catch{return false;}}};
function summary(ms:number[]){const sorted=[...ms].sort((a,b)=>a-b),total=ms.reduce((a,b)=>a+b,0);return {frames:ms.length,elapsedMs:Math.round(total),fps:+(1000*ms.length/total).toFixed(2),medianMs:+sorted[Math.floor(ms.length*.5)].toFixed(2),p95Ms:+sorted[Math.floor(ms.length*.95)].toFixed(2),over33ms:ms.filter(n=>n>33.4).length,over50ms:ms.filter(n=>n>50).length};}
let visit:Visit|undefined;
async function start(){
 const decoder=(file:string)=>new URL('runtime/draco/'+file,document.baseURI).href;
 DracoDecoder.DefaultConfiguration={wasmUrl:decoder('draco_wasm_wrapper_gltf.js'),wasmBinaryUrl:decoder('draco_decoder_gltf.wasm'),fallbackUrl:decoder('draco_decoder_gltf.js'),numWorkers:2};
 icons();
 if(trial==='egl'){await eglProfile(gameFrameRate(search.get('fps'),packaged));return;}
 const nativePier=packaged&&window.EchoDisplay?.isPierBridge?.()===true;
 const journey=journeySlot(search);
 if(!trial&&(!packaged||nativePier))visit=takeVisit(search,journey,nativePier);
 const road=trial||visit?Promise.resolve(false):packaged?Promise.resolve(nativePier):eastRoadReady();
 const world=new Valley(await (await fetch(localAsset('valley.json'))).json());
 let journal:Journal,transient=false;
 if(perf||trial==='profile')journal=new MemoryJournal();
 else try{journal=await LocalJournal.open(journalName(search));}
 catch{journal=new MemoryJournal();transient=true;}
 if(visit&&transient)throw Error('journal unavailable');
 const state=await journal.read();
 if(perf||trial==='profile'){const id=search.get('character');state.party=normalizeParty({unlocked:[...partyOrder],order:isCharacter(id)?[id,...partyOrder.filter(c=>c!==id)]:[...partyOrder],active:isCharacter(id)?id:'frog'});(journal as MemoryJournal).state=state;}
 const sim=new Adventure(world,state,journal);
 const eastRoad=await road;
 const alongPier=eastRoad&&search.get('fromPier')==='1';
 let onPass=false;
 if(alongPier)sim.teleport(atWestEnd);
 // Register every real address before restoring an old map pin. Entry links
 // select a destination only. Every slot always loads the same landscape.
 layOut(world);
 if(!trial||trial==='play'){
   const pin='echo-valley.pin.'+journalName(search);
   try{
     const remembered=trial?sessionStorage:localStorage;
     sim.target=markerFor(remembered.getItem(pin),world.places);
     sim.onTrack=id=>{
       try{if(id)remembered.setItem(pin,id);else remembered.removeItem(pin);}catch{/* Route guidance remains available in memory. */}
     };
   }catch{/* Local storage can be disabled independently of IndexedDB. */}
 }

 const canvas=by<HTMLCanvasElement>('world'),view=new ValleyView(canvas,world),input=new Input(canvas),audio=new ValleyAudio();
 if(!trial)audio.adjust(readMix(storage.get('mix')));
 const requested=search.get('quality')||(trial?null:storage.get('quality'));
 const memory=(navigator as Navigator&{deviceMemory?:number}).deviceMemory??4;
 const quality:Quality=initialQuality(requested,input.touch||packaged,memory,navigator.hardwareConcurrency);
 const automatic=new AutoQuality(autoSelected(requested,input.touch||packaged,!!trial));
 const rate=gameFrameRate(search.get('fps')||storage.get('frameRate'),packaged||input.touch);
 function applyRate(rate:FrameRate){
   if(!view.engine.customAnimationFrameRequester)view.engine.maxFPS=rate;
   try{window.EchoDisplay?.setTarget(rate);}catch{/* The renderer still observes the chosen limit. */}
 }
 applyRate(rate);
 view.quality=quality;
 view.burstView.mode=frameSetting(trial?search.get('cutin'):storage.get('cutin'));
 view.burstView.reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 view.burstView.onChange=active=>by('hud').classList.toggle('has-burst-window',active);
 const previewDusk=trial==='play'&&search.get('dusk')==='1';
 view.skyClock.eveningStars=trial?search.get('sky')==='stars':storage.get('eveningSky')==='stars';
 view.weather.chosen=climate(trial?search.get('weather'):storage.get('weather'));
 view.skyClock.update(previewDusk||sim.save.picnic.dusk,sim.night.active);
 const event=search.get('event')??'';
 const beginning=sim.save.seconds<2&&!sim.save.supper.intro&&!sim.save.voyage.pages[1]&&!sim.save.won&&!sim.save.opened.includes('chest0')&&!sim.save.stones.length;
 const landscape=async()=>{
   const pier=by('loading'),meter=pier.querySelector('progress')!,count=by('loadCount');
   pier.classList.add('by-the-lake');
   const tip=by('loadTip');
   tip.textContent=sim.rainStage.fish?'打中纸鱼，等同伴应声。再打一次追击，或用闪避换来护身。':sim.rainStage.active?(sim.rainStage.lesson?'同伴亮起手势时，跟着她的节拍接住下一击。':'先靠近发光的雨滴。闪避穿过脚下的小圈，可以多拿一份分数。'):
     beginning?'沿篝火旁的小径，到桌边找哞哞。':'在山谷打开旅伴档案，可以约一位家人同行。';
   const label=(text:string)=>{
     by('loadmsg').textContent=text;
     count.textContent='';meter.removeAttribute('value');
   };
   const phase=(title:string)=>{
     label(title);
     return stageCounter((ready,total)=>{
       if(!total)return;
       count.textContent=ready+' / '+total;
       meter.max=total;meter.value=ready;
     });
   };
   await view.load(label,sim.character,phase('沿岸的房屋与林地'));
   await view.prepareParty(sim,phase('同行的伙伴'));
   label('点亮溪边营地');

 };
 await landscape();
 sim.ensureActors=ids=>view.ensureActors(ids);
 sim.actorsReady=ids=>ids.every(id=>view.readyActors.has(id));
 let notebooks:Storage|undefined;
 if(!trial||trial==='play')try{notebooks=trial?sessionStorage:localStorage;}catch{/* Session-only walks. */}
 view.walk.book.connect(notebooks,journalName(search),sim.party.state.unlocked);
 sim.sleeve.book.connect(notebooks,journalName(search));
 const ui=new Interface(sim,view,input,audio,storage);
 const arrival=visit?.entry?arrive(sim,ui.field.sites,visit.entry):undefined;
 if(arrival){view.yaw=sim.hero.yaw;view.captureStep(sim);}
 ui.stars.mail.connect(notebooks,journalName(search));
 ui.outings.book.connect(notebooks,journalName(search));
 ui.breeze.book.connect(notebooks,journalName(search));
 ui.voyage.mornings.connect(notebooks,journalName(search));
 const bookmark=new BookmarkShelf(notebooks,journalName(search));
 ui.breeze.returnTo(bookmark.show);
 ui.rememberPlace=(place,n)=>bookmark.visit(place,n);
 if(!trial)ui.saveMix=mix=>storage.set('mix',JSON.stringify(mix));
 if(journal instanceof LocalJournal&&journal.channel){
   const db=journal;
   const sync=async()=>{
     try{
       const latest=await db.read();
       if(latest.revision<=sim.save.revision&&latest.party.revision<=sim.party.state.revision)return;
       await sim.ensureActors(latest.party.unlocked);sim.accept(latest,true);
       if(ui.openPanel==='lantern'||ui.openPanel==='star')ui.refreshFamily();
       if(ui.openPanel==='voyage')ui.voyage.sync();
     }catch{ui.note('暂时无法同步另一窗口的旅程，请检查本地资源');}
   };
   journal.channel.onmessage=sync;await sync();
 }
 let album:Album,music:SongStage;
 const keepsakes=()=>{
   album=new Album(ui,journalName(search));
   music=new SongStage(view,new Songbook(ui,journalName(search)));
 };
 keepsakes();
 const menu=input.menu;
 input.menu=which=>{if(by('loading').hidden)menu(which);};
 // Keep the Android system Back gesture on the same path as the close
 // buttons. In a timed run it must never silently discard a settlement.
 window.valleyBack=()=>{
   if(!by('loading').hidden)return true;
   if(ui.openPanel){
     if(ui.openPanel==='field'){ui.field.back();return true;}
     if(ui.openPanel==='map'){ui.field.map.back();return true;}
     if(ui.openPanel==='voyage'){ui.voyage.back();return true;}
     if(ui.openPanel==='star'){ui.stars.back();return true;}
     if(ui.openPanel==='album'||ui.openPanel==='song')
       window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',cancelable:true}));
     else ui.panel(ui.openPanel==='layout'?'settings':'');
     return true;
   }
   if(sim.rainStage.active||sim.night.active||sim.pending.has('nightReward')){ui.panel('settings');return true;}
   if(sim.activity||sim.deskBusy){input.menu('settings');return true;}
   return false;
 };
 ui.voyage.transient=transient;
 if(transient){
   const warning=document.createElement('div');warning.className='desk-storage-alert';
   warning.setAttribute('role','alert');warning.textContent='临时旅程 · 无法保存，关闭后会丢失';
   by('stage').append(warning);
 }
 ui.saveMode=transient?'本次进度无法保存，离开后会丢失':trial?'本次旅程':'旅程'+['一','二','三'][journey-1]+' · 本机自动存档';
 if(!trial&&!transient){
   ui.goToGuide=async()=>{
     if(sim.activity||sim.night.active||sim.pending.has('nightReward')||sim.inBattle)return false;
     ui.field.guide();return true;
   };
   if(!visit)ui.returnHome=async()=>{
     if(onPass||sim.rainStage.active||sim.deskBusy)return false;
     onPass=true;input.reset();
     try{
       await sim.settle();
       const saved=sim.checkpointNumber;
     sim.checkpoint(true);await sim.settle();
     if(saved===sim.checkpointNumber||sim.partySaveFailed)return false;
       location.assign('./?journey='+journey);return true;
     }finally{onPass=false;}
   };
 }
 ui.rate=rate;ui.onRate=value=>{ui.rate=value;applyRate(value);if(!trial)storage.set('frameRate',String(value));};
 if(trial==='profile'){await view.scene.whenReadyAsync();await profile(view,sim,ui);return;}
 const swaps=new PartySwap();
 const applySwap=()=>{
   const id=sim.character;
   view.showCharacter(id,view.readyActors.get(id)!);ui.update(0,true);
 };
 input.onReset=()=>swaps.clear();
 ui.nextLeader=()=>swaps.next;
 ui.choose=id=>{
   if(swaps.request(sim,id,input.castQueued,performance.now()))applySwap();
   else ui.updateRoster();
 };
 ui.onWeather=weather=>{if(!trial)storage.set('weather',weather);};
 ui.onFrames=mode=>{if(!trial)storage.set('cutin',mode);};
 ui.onStars=stars=>{if(!trial)storage.set('eveningSky',stars?'stars':'dusk');};
 ui.automatic=automatic.enabled;
 ui.onQuality=q=>{automatic.reset(q==='auto');if(!trial)storage.set('quality',q);};ui.onSound=on=>{if(!trial)storage.set('audio',on?'on':'off');};
 let firstGesture=true;input.gesture=()=>{if(firstGesture){firstGesture=false;if(!trial&&storage.get('audio')!=='off'){void audio.set(true).then(()=>ui.soundIcon()).catch(()=>{});}}else if(audio.enabled)void audio.set(true).catch(()=>{});};
 let lastPitch=0;
 input.look=(dx,dy)=>{if(sim.sail.active||sim.office.active||sim.office.sailing||sim.festival.scene)return;view.yaw=sim.hero.mode==='climb'?climbHeading(view.yaw,sim.climbYaw,dx*.006):view.yaw+dx*.006;if(dy)lastPitch=performance.now();
   view.pitch=clamp(view.pitch+dy*.004,sim.inBattle||sim.hero.mode==='climb'||sim.cart.active?-.18:lookLimit,1.13);};input.zoom=d=>view.zoom=clamp(view.zoom+d,3.1,maxCameraZoom);
 ui.dance=()=>{if(sim.inBattle||sim.cart.active||sim.hero.mode!=='ground'){ui.note('回到平地并脱离战斗后可以跳舞');return;}sim.dancing=!sim.dancing;if(sim.dancing)sim.hero.yaw=view.yaw+Math.PI;};
 const effects:{kind:string;value:number;label:string;time:number}[]=[];
 const animations:{id:CharacterId;clip:string}[]=[];
 let swings=0,casts=0,hitsDealt=0,hitsTaken=0;
 view.signal=e=>{ui.event(e);if(perf&&meter>=0&&performance.now()>=benchStart){if(e.type==='swing')swings++;if(e.type==='charge')casts++;if(e.type==='hit'&&e.value>0)hitsDealt++;if(e.type==='hurt'&&e.value>0)hitsTaken++;}
   if(trial==='play'){effects.push({kind:e.type,value:e.value,label:e.label,time:sim.now});if(effects.length>64)effects.shift();}};
 window.addEventListener('resize',()=>view.resize());const resize=new ResizeObserver(()=>view.resize());resize.observe(canvas);
 const saveTrip=()=>{if(!perf&&!onPass)sim.checkpoint(true);};
 window.addEventListener('pagehide',saveTrip);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){input.reset();saveTrip();}});
 const preset=search.get('area')||'camp',seconds=clamp(Number(search.get('seconds'))||60,3,120);
 if(perf){
   if(preset==='forest'){sim.teleport({x:-186,z:234.5});sim.hero.yaw=view.yaw=0;}
   if(preset==='boss'){const tmp=structuredClone(state);tmp.stones=['crag','grove','wind'];(journal as MemoryJournal).state=tmp;sim.accept(tmp);sim.teleport({x:5,z:414});sim.hero.yaw=view.yaw=0;}
 }
 let meter=-1,samples:number[]=[],benchStart=0,ended=false,previous=performance.now(),debt=0;
 let deviceClockOffset:number|null=null;
 if(perf&&window.EchoDisplay?.clockNs){
   const before=performance.now(),ns=Number(window.EchoDisplay.clockNs()),after=performance.now();
   if(Number.isFinite(ns))deviceClockOffset=ns-(before+after)*500000;
 }
 if(trial==='play')window.addEventListener('measureValley',()=>{samples=[];meter=0;benchStart=performance.now()+1200;delete report.dataset.ready;});
 let tick=0,lastState=0;const actions:string[]=[];const report=document.createElement('output');report.id='frameResult';report.hidden=true;if(trial)document.body.append(report);
 const status=document.createElement('output');status.id='playState';status.hidden=true;if(trial)document.body.append(status);
 const measureRoam=trial==='play'&&search.get('profileRoam')==='1';
 const measureArm=trial==='play'&&search.get('profileArm')==='1';
 const measureMeal=trial==='play'&&search.get('profileMeal')==='1';
 const warmup=5000;
 await view.scene.whenReadyAsync();
 let nearEast=false;
 if(eastRoad)makeRoad(view,sim);
 if(alongPier){sim.hero.yaw=view.yaw=-Math.PI/2;view.captureStep(sim);}
 const home=visit?homeButton(by('hud'),()=>{void toPier(false);}):undefined;
 function returnFailed(fromRoad:boolean){
   if(home)home.disabled=false;
   onPass=false;
   ui.note(fromRoad?'保存或过路未完成。可再向东走过山口。':'旅程未能保存并返回。请留在山谷，再试一次。');
 }
 let passingRoad=false;
 if(nativePier){
   window.valleyLeavePier=()=>{void toPier(false);return true;};
   window.valleyPierReturnFailed=()=>returnFailed(passingRoad);
 }
 async function toPier(fromRoad:boolean){
   if(onPass)return;
   if(visit&&(ui.openPanel||sim.deskBusy||sim.rainStage.active||sim.night.active||
      sim.activity||sim.pending.has('nightReward')||sim.festival.race||sim.cart.active||sim.inBattle)){
     ui.note('请先结束当前活动、战斗或对话，再保存返回。');return;
   }
   if(home)home.disabled=true;
   onPass=true;passingRoad=fromRoad;input.reset();
   if(fromRoad)sim.teleport(atWestEnd);
   try{
     if(transient||sim.rainStage.active||sim.deskBusy)throw Error('save');
     // Finish older attempts first. Their success must never be mistaken for
     // acknowledgement of this crossing if the last journal write fails.
     await sim.settle();
     const last=sim.checkpointNumber;
     sim.checkpoint(true);
     await sim.settle();
     const cp=sim.save.checkpoint;
     if(sim.checkpointNumber===last||sim.partySaveFailed||
         fromRoad&&Math.hypot(cp.x-atWestEnd.x,cp.z-atWestEnd.z)>.05)throw Error('save');
     if(visit)visit.leave((await journal.read()).party);
     else if(nativePier)location.replace('./return-to-pier?journey='+journey);
     else location.replace('tide/?road=west&journey='+journey);
   }catch{returnFailed(fromRoad);}
 }
 if(alongPier){
   const current=new URL(location.href);
   current.searchParams.delete('fromPier');
   try{history.replaceState(history.state,'',current);}catch{/* Embedding may disallow history updates. */}
 }
 if(!trial)storage.set('journey',String(journey));
 ui.rememberPlace('valley');
 by('loading').hidden=true;by('hud').hidden=false;ui.update(0,true);
 if(!trial||trial==='play'){
   if(search.get('view')==='nature')ui.field.guide(search.get('asset')||undefined);
   else ui.field.legacy(event);
 }
 previous=performance.now();
 if(arrival){
   // F was pressed beside the site in Unity. Reuse the original lock,
   // dialogue and reward path, including the pending final reply.
   if(arrival.kind==='table'){sim.near=arrival;sim.interact();}
   else ui.field.resume(arrival.id);
 }else if(visit)ui.note(visit.entry?'地点暂时无法抵达，已保留原旅程进度。':'已继续原旅程。');
 else if(transient)ui.note('本次进度无法保存，离开后会丢失。');else if(alongPier)ui.note('东岭山口 · 沿旧道回营地，转身走过木坊回晾潮埠。');else if(!perf&&!search.get('event')&&beginning)ui.note('哞哞摆好了五只碗。走到桌边，看看多出来的那只。');
 if(perf){meter=0;benchStart=performance.now()+warmup;}
 if(packaged)useDisplayClock(view.engine,()=>ui.rate);
 const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
 view.engine.onContextLostObservable.add(()=>{input.reset();debt=0;});
 view.engine.onContextRestoredObservable.add(()=>{previous=performance.now();debt=0;view.resize();});
 const draw=()=>{
   const now=performance.now(),frameBeginning=previous,elapsed=now-previous;previous=now;const dt=clamp(elapsed/1000,0,.15);if(document.hidden&&!perf)return;
   if(!ui.openPanel&&!onPass){
     debt=Math.min(.20,debt+dt);sim.cameraYaw=view.yaw;
     while(debt>=1/60){
       const controls=perf?neutral():input.sample();
       if(perf){if(preset==='camp'){controls.x=Math.sin(sim.now*1.15)*.47;controls.z=Math.cos(sim.now*1.15)*.47;}
         if(preset==='boss'||preset==='forest'){
           if(sim.drum.ready)controls.press.add('use');
           if(sim.ability<=0)controls.press.add('wave');else if(tick%13===0)controls.press.add('attack');sim.hero.hp=100;
           const closest=sim.foes.find(e=>e.kind===(preset==='boss'?'boss':'beast')&&(preset==='boss'||e.id==='grove1'));if(closest){
             closest.health=Math.max(closest.max*.48,closest.health);
             const chase=sim.drum.nearest??closest,dx=chase.x-sim.hero.x,dz=chase.z-sim.hero.z,d=Math.hypot(dx,dz);
             if(d>1.85){
               const yaw=sim.cameraYaw;
               controls.x=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/d;
               controls.z=(dz*Math.cos(yaw)+dx*Math.sin(yaw))/d;
             }
           }
         }
         view.yaw=Math.sin(sim.now*.15)*.43;
       }
       if(ui.rate>=60)view.captureStep(sim);
       view.pitch=settleLook(view.pitch,1/60,(now-lastPitch)*.001,sim.inBattle||Math.hypot(controls.x,controls.z)>.18);
       const escort=sim.night.active;
       const oldX=sim.hero.x;
       sim.step(1/60,controls);debt-=1/60;tick++;
       if(eastRoad){
         const h=sim.hero;
         const close=Math.hypot(h.x-eastSeam.x,h.z-eastSeam.z)<12;
         if(close&&!nearEast&&(!alongPier||tick>2))ui.note('晾潮埠 · 沿金色路钉，向东走过木坊。');
         nearEast=close;
         const intent=controls.x*Math.cos(sim.cameraYaw)+controls.z*Math.sin(sim.cameraYaw)>.04;
         if(crossesEast(oldX,h.x,h.z,intent)&&!sim.busy&&!sim.inBattle&&!sim.activity&&!sim.night.active&&h.mode==='ground'&&!sim.cart.active){
           void toPier(true);debt=0;break;
         }
       }
       // Reaching the last lantern returns the hero to the guide. A held
       // stick, direction or attack from the meadow belongs to that run.
       if(escort&&!sim.night.active){input.reset();debt=0;break;}
       // A return from a rain trial can open its receipt synchronously. A
       // second step in the same display frame must not tick the loaned-back
       // family, trigger a checkpoint or move the player through this menu.
       if(ui.openPanel){debt=0;break;}
       if(swaps.next&&swaps.finishStep(sim,now))applySwap();
       if(trial==='play'){const action=sim.hero.mode+'/'+sim.hero.clip;if(actions.at(-1)!==action){actions.push(action);if(actions.length>32)actions.shift();}}
     }
   }else debt=0;
   if(automatic.enabled){
     const safe=!ui.openPanel&&!sim.inBattle&&!sim.night.active&&!sim.activity&&!sim.cart.active&&!sim.busy&&sim.hero.mode==='ground';
     const level=automatic.sample(view.quality,elapsed,ui.rate,safe);
     if(level)view.setQuality(level);
   }
   view.skyClock.update(previewDusk||sim.save.picnic.dusk,sim.night.active,dt);
   ui.field.frame(dt);
   if(home)home.hidden=!!ui.openPanel||sim.activity||sim.rainStage.active||sim.night.active||sim.inBattle;
   if(!['lantern','star','voyage','map'].includes(ui.openPanel)||view.activeId!==sim.character)
     view.frame(sim,dt,ui.rate>=60&&!ui.openPanel?clamp(debt*60,0,1):1);
   if(measureArm&&!ui.openPanel){
     const h=sim.hero,eye=view.camera.position;
     performance.mark('valley-arm-frame',{startTime:now,detail:[view.scene.getFrameId(),h.x,h.y,h.z,view.pitch,view.elevation,eye.x,eye.y,eye.z,h.mode]});
   }
   if(measureRoam&&!ui.openPanel)performance.mark('valley-roam-frame',{startTime:now});
   if(measureMeal&&sim.festival.feast)performance.mark('valley-meal-frame',{startTime:now});
   ui.update(dt);ui.outings.update(dt);audio.waterside(Math.abs(sim.hero.x-riverX(sim.hero.z)));audio.score(sim,dt,!!ui.openPanel);
   if(trial==='play'&&(animations.at(-1)?.id!==view.activeId||animations.at(-1)?.clip!==view.playing)){
     animations.push({id:view.activeId,clip:view.playing});if(animations.length>48)animations.shift();
   }
   if(trial==='play'&&now-lastState>65){lastState=now;const h=sim.hero;status.textContent=JSON.stringify({worldReady:true,worldVersion:'1.0',field:ui.field.status,actions,graphics:{mode:automatic.enabled?'auto':'fixed',quality:view.quality,pixels:[view.engine.getRenderWidth(),view.engine.getRenderHeight()]},walkingPair:view.walk.state,sleeve:sim.sleeve.status,paperFish:sim.rainStage.fish,air:album.airState(),frame:view.scene.getFrameId(),frameAt:now,starBook:sim.save.stars,outing:ui.outings.status,breeze:ui.breeze.status,starUI:ui.stars.status,voyage:ui.voyage.status,rain:{active:sim.rainStage.active,pair:sim.stars.pair,
          lesson:sim.rainStage.lesson&&(({phase,wicks,wave,breaks,guardHits,lamp,gold,close,canRestart})=>
            ({phase,wicks,wave,breaks,guardHits,lamp,gold,close,canRestart}))(sim.rainStage.lesson),id:sim.rainStage.id,drops:sim.rainStage.drops,seconds:sim.rainStage.seconds,score:sim.rainStage.score,dashes:sim.rainStage.dashes,mirror:sim.rainStage.mirror,home:sim.rainStage.home,receipt:sim.stars.receipt,target:sim.rainStage.target?{x:sim.rainStage.target.x,z:sim.rainStage.target.z}:null},night:{lamp:sim.night.lamp,target:sim.night.target&&{x:sim.night.target.x,z:sim.night.target.z},canRing:sim.night.canRing,flight:sim.night.flight,active:sim.night.active,round:sim.night.round,left:sim.night.left,score:sim.night.score,light:sim.night.light},lantern:sim.save.lantern,character:sim.character,party:sim.party.state,switchCd:sim.party.switchCd,nextLeader:swaps.next??null,battle:sim.inBattle,reactions:sim.combat.log,camera:view.tracking?.asArray(),eye:view.camera.position.asArray(),wishLine:view.photoLine.status,pair:album.pairState,snow:album.snowState,wingOn:view.wing.isEnabled(),actorPosition:view.hero.position.asArray(),visibleActors:[...view.readyActors].filter(([,asset])=>asset.rootNodes.some(n=>n.parent===view.hero&&n.isEnabled())).map(([id])=>id),model:view.activeId,pack:view.pack.preview,song:music.state,spin:view.pack.spin,animation:view.playing,stride:view.strideSample(),acting:view.acting.report(),joints:view.jointCount,effects,animations,actionAge:sim.actionAge,guard:sim.shellGuard,echo:sim.echoCooldown,heard:sim.heard?.id,cooldowns:sim.cooldowns,x:h.x,y:h.y,z:h.z,yaw:h.yaw,cameraYaw:view.yaw,cameraZoom:view.zoom,pitch:view.pitch,elevation:view.elevation,environment:measureRoam?{reflectedOnly:view.sectors.reduce((n,b)=>n+b.reflectedOnly,0),mirrored:view.scene.customRenderTargets.some(t=>t.name==='溪面 · 倒影'),triangles:Math.round(view.scene.getActiveIndices()/3),textures:view.scene.textures.length,meshes:view.scene.meshes.length}:undefined,clip:h.clip,busy:sim.busy,mode:h.mode,hp:h.hp,stamina:h.stamina,area:sim.area,ability:sim.ability,quest:sim.objective(),cart:sim.cart.status,grown:sim.save.bloom,view:view.courtProjection(sim),flight:view.flightProjection(sim),mail:sim.save.mail,office:sim.office.state,drum:{pads:sim.drum.pads,encore:sim.drum.encore},target:sim.target,duet:sim.duet.status,sail:sim.sail.status,fireflies:sim.fireflies.status,duo:{stage:sim.duo.stage,part:sim.duo.part,index:sim.duo.index,near:sim.duo.near,inBeat:sim.duo.inBeat,clock:sim.duo.clock,marks:sim.duo.marks,ghost:sim.duo.double},light:view.dusk,starlit:view.skyClock.stars,photoSky:view.skyClock.preview,weather:{mode:view.weather.current,field:view.weather.chosen,preview:view.weather.preview,drops:view.showers.drops,prints:view.trailPrints.visible,rain:view.weather.rain,snow:view.weather.snow,bow:view.weather.bow},picnic:sim.save.picnic,follow:sim.wildlife.guiding,otters:sim.wildlife.kits.map(k=>[k.x,k.z]),fish:{phase:sim.fishing.phase,tension:sim.fishing.tension,rush:sim.fishing.rush,progress:sim.fishing.progress},pan:{phase:sim.kitchen.phase,heat:sim.kitchen.heat,goal:sim.kitchen.target,round:sim.kitchen.round},spring:{active:sim.springs.active,stars:sim.springs.stars,leg:sim.springs.leg,ready:sim.springs.ready},time:sim.now,meal:sim.festival.feast,ringing:sim.festival.ringing,home:view.homeProjection(sim),supper:sim.save.supper,gates:sim.festival.ringIndex,overIsle:sim.festival.overIsle,approach:sim.festival.approach,race:sim.festival.race,discovered:sim.save.found,chimes:sim.save.chimes,vines:sim.save.vines,trail:sim.festival.trail,stones:sim.save.stones,near:sim.near?.id,fruit:sim.save.fruit,opened:sim.save.opened,fallen:sim.save.fallen,revision:sim.save.revision,bridge:sim.save.groveBridge,rift:sim.save.rift,won:sim.save.won,enemies:sim.foes.filter(f=>f.mode!=='down'&&Math.hypot(f.x-h.x,f.z-h.z)<12).map(f=>({id:f.id,x:f.x,z:f.z,mode:f.mode,hp:f.health,clock:f.clock,phase:f.phase,attack:f.attack,yaw:f.yaw}))});}
   if(meter>=0&&frameBeginning>=benchStart&&!ended&&elapsed>0){
     if(!samples.length)benchStart=frameBeginning;
     samples.push(elapsed);meter=(now-benchStart)/1000;
     if(meter>=(perf?seconds:10)){
       const sampleNs=deviceClockOffset===null?null:[Math.round(deviceClockOffset+benchStart*1e6),Math.round(deviceClockOffset+now*1e6)];
       const result={...summary(samples),...frameWindow(samples),sampleNs,targetFps:ui.rate,display:displayRates(),swings,casts,hitsTaken,hitsDealt,character:sim.character,area:preset,quality:view.quality,weights:view.influences,importedInfluences:view.influences,joints:view.jointCount,bodyVertices:view.vertices,terrainTriangles:view.ground.triangles(),render:[view.engine.getRenderWidth(),view.engine.getRenderHeight()],viewport:[innerWidth,innerHeight],gpu:view.engine.getGlInfo(),userAgent:navigator.userAgent};
       report.textContent=JSON.stringify(result);report.dataset.ready='true';meter=-1;if(perf)ended=true;
       if(perf&&search.get('show')==='result'){
         ui.report(result);console.info('ECHO_FRAME_REPORT '+JSON.stringify(result));
       }
     }
   }
 };
 view.engine.runRenderLoop(()=>{
   // A driver can invalidate the context before WebGL posts the loss event.
   // Rendering once in that gap can abort the engine's next frame request.
   if(gl?.isContextLost())return;
   try{draw();}catch(e){if(!gl?.isContextLost())throw e;}
 });
}
start().catch(e=>{
  console.error(e);
  const loading=by('loading');loading.hidden=false;loading.classList.add('valley-interrupted');
  const webgl=/webgl|gl context/i.test(String(e));
  by('loadmsg').textContent=e instanceof InvitationHistoryError?
    '这本旅程的邀约记录不完整，原档已保留。请返回并核对旅程，或在恢复备份后重试。':webgl?'无法启动三维画面。请开启浏览器的图形加速，或换用支持 WebGL 的浏览器。':'暂时无法进入山谷，请再试一次。';
  loading.querySelector('progress')?.remove();
  const bar=document.createElement('div');bar.className='retry-valley';
  for(const [text,action] of [['重试',()=>location.reload()],[visit?'返回主世界':'返回标题',()=>visit?visit.leave():location.assign('./?journey='+journeySlot(search))]] as const){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;bar.append(b);
  }
  loading.querySelector('.pier-copy')?.append(bar);
});
