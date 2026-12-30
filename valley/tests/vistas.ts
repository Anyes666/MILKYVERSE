// Deterministic positions in the actual ValleyView. No player database or game globals.
import {rootFeedback} from './rootFeedback.ts';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {clearBouquets} from '../src/flowerClearance.ts';
import {Valley,solidAt} from '../src/world.ts';
import {lensFloor} from '../src/riverside.ts';
import {lanternOrder} from '../src/characters.ts';
import {Adventure} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {ValleyView} from '../src/render.ts';
import {DracoDecoder} from '@babylonjs/core/Meshes/Compression/dracoDecoder';

async function start(){
  const decoder=(file:string)=>new URL('runtime/draco/'+file,document.baseURI).href;
  DracoDecoder.DefaultConfiguration={wasmUrl:decoder('draco_wasm_wrapper_gltf.js'),wasmBinaryUrl:decoder('draco_decoder_gltf.wasm'),fallbackUrl:decoder('draco_decoder_gltf.js'),numWorkers:2};
  const world=new Valley(await (await fetch('assets/valley.json')).json());
  const journal=new MemoryJournal(),save=await journal.read();
  save.party=normalizeParty({unlocked:['frog','mouse','aban','egg','ember'],order:['ember','frog','mouse','egg'],active:'ember'});
  save.groveBridge=true;
  journal.state=save;
  const sim=new Adventure(world,save,journal);
  const canvas=document.querySelector<HTMLCanvasElement>('#world')!;
  const v=new ValleyView(canvas,world);
  const t0=performance.now();
  await v.load(()=>{},sim.character);
  await v.prepareParty(sim);
  await v.scene.whenReadyAsync();
  const load=performance.now()-t0;
  const structures=world.data.village.filter(p=>p.k!=='LeafTile');
  const contact=()=>v.village.houses.map((house,i)=>{
    const p=structures[i],point=new Vector3(),m=house.computeWorldMatrix(true);
    const all=house.getVerticesData('position')!;
    const bins=new Map<string,number[]>();
    for(let j=0;j<all.length;j+=3){
      Vector3.TransformCoordinatesFromFloatsToRef(all[j],all[j+1],all[j+2],m,point);
      if(point.y>p.y+.115)continue;
      const key=Math.round(point.x*4)+'/'+Math.round(point.z*4);
      if(bins.has(key)&&bins.get(key)![2]<point.y)continue;
      const delta=point.y-world.ground(point.x,-point.z);
      bins.set(key,[point.x,-point.z,point.y,delta,all[j],-all[j+2],all[j+1]].map(n=>+n.toFixed(4)));
    }
    const cells=[...bins.values()].sort((a,b)=>a[3]-b[3]);
    let minY=Infinity;
    for(let j=1;j<all.length;j+=3)minY=Math.min(minY,all[j]);
    const toes:number[][]=[];
    for(let j=0;j<all.length;j+=3)if(all[j+1]<minY+.006){
      Vector3.TransformCoordinatesFromFloatsToRef(all[j],all[j+1],all[j+2],m,point);
      toes.push([point.x,point.y,-point.z]);
    }
    return {kind:p.k,tag:p.tag,site:[p.x,p.y,p.z],count:cells.length,low:cells[0],high:cells.at(-1),cells,toes};
  });
  const frame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
  const draw=async ([x,z,heading,pitch,zoom,dusk,level,quality,time=28,star=0,tilt=null,wing=null,offset=0,feast=false,weather="clear"]:any[])=>{
    if(v.quality!==quality)v.setQuality(quality);
    v.weather.preview=weather;
    const h=sim.hero;
    h.x=x;h.z=z;h.y=level??world.floor(x,z,world.ground(x,z)+.4,true);
    if(world.deep(x,z)||world.nearby(x,z).some(o=>Math.hypot(o.x-x,o.z-z)<o.c+.37&&solidAt(o,h.y)))
      throw Error('不可站立的取景机位 '+[x,z]);
    h.yaw=heading+offset;
    v.pitch=pitch;v.yaw=heading;v.zoom=zoom;v.tracking=null;v.dusk=dusk;v.skyClock.stars=star;
    sim.party.state.unlocked=['frog','mouse','aban','egg',...(star?lanternOrder:['ember'] as const)];
    if(wing)await v.ensureActors([wing]);
    h.mode=wing?'glide':'ground';h.clip=wing?'Glide':'Idle';
    sim.party.state.active=wing??'ember';
    if(wing){
      sim.party.state.unlocked=['frog','mouse','aban','egg',...lanternOrder];
      sim.party.state.order=[wing];
    }
    sim.save.stones=feast?['grove','creek','wind']:[];
    v.hero.setEnabled(true);v.heroShadow.setEnabled(true);
    v.photoCamera=tilt===null?undefined:()=>{
      // Match the freely aimed landscape mode in Album.renderPhoto().
      v.takingPhoto=true;
      const lens=v.camera,position=lens.position,reach=Math.cos(tilt);
      lens.setTarget(position.clone().addInPlaceFromFloats(reach*Math.sin(heading),Math.sin(tilt),-reach*Math.cos(heading)));
      v.hero.setEnabled(false);v.heroShadow.setEnabled(false);
    };
    sim.now=time;
    v.clock=time;
    for(let i=0;i<9;i++){
      v.frame(sim,.083);await frame();
      if(i===1)await v.scene.whenReadyAsync();
    }
    v.clock=time;
    v.frame(sim,1/60);
    const lens=v.camera.position;
    const clearance=lens.y-lensFloor(world,lens.x,-lens.z,world.ground(lens.x,-lens.z));
    if(!(clearance>.215))throw Error('相机陷入水面或地形 '+[x,z,clearance]);
    if(wing&&(!v.wing.isEnabled()||sim.character!==wing||!v.hero.isEnabled()))throw Error('No glider for '+wing);
    const mirrorInstances=v.sectors.reduce((total,b)=>total+b.reflectedOnly,0);
    return {weather,vaporCount:v.showers.drops,mirrorInstances,wing:wing&&{id:sim.character,position:v.wing.position.asArray()},clearance,loadMs:Math.round(load),hero:[h.x,h.y,h.z],eye:v.camera.position.asArray(),target:v.camera.getTarget().asArray(),
      fov:v.camera.fov,quality:v.quality,triangles:Math.round(v.scene.getActiveIndices()/3),meshes:v.scene.getActiveMeshes().length,
      textures:v.scene.textures.length,materials:v.scene.materials.length,mirror:v.scene.customRenderTargets.some(t=>t.name==='溪面 · 倒影'),
      render:[v.engine.getRenderWidth(),v.engine.getRenderHeight()]};
  };
  document.querySelector<HTMLElement>('#loading')!.hidden=true;
  const piers=()=>{
    const mesh=v.scene.getMeshByName('山路上的木墩与石脚')!,m=mesh.computeWorldMatrix(true);
    const p=mesh.getVerticesData('position')!,point=new Vector3(),vertices:number[][]=[];
    for(let i=0;i<p.length;i+=3){
      Vector3.TransformCoordinatesFromFloatsToRef(p[i],p[i+1],p[i+2],m,point);
      vertices.push([point.x,point.y,-point.z]);
    }
    return {vertices,indices:Array.from(mesh.getIndices()!)};
  };
  Object.assign(window,{drawVista:draw,structureContact:()=>({roots:rootFeedback(v),buildings:contact(),feet:v.ground.slope.feet,piers:piers(),
    beds:[...clearBouquets(world,v.ground.slope.feet)].map(([p,q])=>[p.k,p.x,p.z,q.x,q.z,q.y])})});
}
start().catch(e=>{console.error(e);document.body.dataset.error=String(e);});
