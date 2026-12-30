import type {Adventure,Key} from '../src/simulation.ts';
import type {ValleyView} from '../src/render.ts';

const raf=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
export async function repeatEcho(view:ValleyView,sim:Adventure,count:number){
  // The selected character is already on the field, on a MemoryJournal.
  const {duo,world}=sim,stage=world.places.get('echo0')!;
  const scene=view.scene;
  const input=(...keys:Key[])=>({x:0,z:0,sprint:false,press:new Set(keys),held:new Set<Key>()});
  const paint=()=>view.frame(sim,1/60);
  const state=()=>({
    managers:scene.morphTargetManagers.length,
    textures:scene.textures.length,uploaded:view.engine.getLoadedTexturesCache().length,
    skeletons:scene.skeletons.length,groups:scene.animationGroups.length
  });
  const result=[];
  for(let i=0;i<count;i++){
    await sim.settle();
    sim.teleport(stage);
    sim.busy=null;sim.hero.mode='ground';sim.hero.clip='Idle';
    if(!duo.start(stage))throw Error('未能进入留声台');
    paint();if(i===0)await scene.whenReadyAsync();
    await raf();
    const base=state();
    const resident=new Set(scene.morphTargetManagers);
    const oldTextures=new Set(scene.textures);
    const loaded=new Set(view.engine.getLoadedTexturesCache());
    for(const [p] of duo.sequence){
      // Jump to the actual recording pads. Trigger the production record
      // and cancel inputs. This test measures ownership, not navigation.
      Object.assign(sim.hero,{x:p.x,z:p.z,y:p.y,vy:0,speed:0,mode:'ground'});
      duo.tick(1/60,input('bowl'));
    }
    if(duo.part!=='rewind')throw Error('脚印没有录完');
    paint();if(i===0)await scene.whenReadyAsync();
    paint();await raf();
    const during=state();
    const newManagers=scene.morphTargetManagers.filter(it=>!resident.has(it));
    const temporary=scene.textures.filter(t=>!oldTextures.has(t));
    const newGPUs=view.engine.getLoadedTexturesCache().filter(t=>!loaded.has(t));
    duo.tick(1/60,input('dodge'));
    if(duo.active)throw Error('留声台仍在运行');
    paint();await raf();
    const after=state();
    const left=newManagers.filter(m=>scene.morphTargetManagers.includes(m)).length;
    const removed=[...resident].filter(m=>!scene.morphTargetManagers.includes(m)).length;
    result.push({i,base,during,after,left,removed,
      peakManagers:newManagers.length,peakTextures:temporary.length,peakGPU:newGPUs.length,
      remaining:temporary.filter(t=>scene.textures.includes(t)).map(t=>t.name),
      remainingGPU:newGPUs.filter(t=>view.engine.getLoadedTexturesCache().includes(t)).length});
  }
  return result;
}
