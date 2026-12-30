import {repeatEcho} from './echo_clean.browser.ts';
import type {ValleyView} from '../src/render.ts';
import type {Adventure,Key} from '../src/simulation.ts';
import type {Interface} from '../src/ui.ts';
import {characters,partyOrder,type CharacterId} from '../src/characters.ts';
import {normalizeParty} from '../src/party.ts';

const raf=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
const ready=(v:ValleyView)=>Promise.race([v.scene.whenReadyAsync(),
  new Promise<never>((_,reject)=>setTimeout(()=>reject(Error('renderer not ready')),18000))]);
export async function burstLensTest(view:ValleyView,sim:Adventure,ui:Interface){
  document.getElementById('loading')!.hidden=true;
  document.getElementById('hud')!.hidden=false;
  const paint=()=>{view.frame(sim,1/60);ui.update(1/60,true);};
  const tick=(...keys:Key[])=>sim.step(1/60,{x:0,z:0,sprint:false,press:new Set(keys),held:new Set()});
  const camera=view.camera;
  const expected=[sim.hero.x,sim.hero.y,sim.hero.z];
  const pose=()=>{
    const head=view.activeAsset?.transformNodes.find(n=>n.name==='Head');
    const lens=view.scene.getCameraByName('回声的眼睛');
    if(!head||!lens)return;
    const a=head.absolutePosition;
    const f=head.getWorldMatrix().m;
    const at=lens.position.subtract(a).normalize();
    const proj=(i:number)=>(f[i]*at.x+f[i+1]*at.y+f[i+2]*at.z)/Math.hypot(f[i],f[i+1],f[i+2]);
    return {side:proj(0),above:proj(4),front:proj(8),yaw:sim.hero.yaw,
      forward:[f[8],f[9],f[10]],angle:at.asArray()};
  };
  const info=()=>({
    pose:pose(),
    visible:view.burstView.visible,age:sim.actionAge,energy:sim.party.current.energy,id:sim.character,
    position:[sim.hero.x,sim.hero.y,sim.hero.z],rect:view.burstView.rect,health:document.getElementById('vitals')?.getBoundingClientRect().toJSON(),
    lens:view.scene.activeCamera===camera,targets:view.scene.customRenderTargets.map(t=>t.name),
    active:sim.busy,gl:view.engine.webGLVersion,triangles:Math.round(view.scene.getActiveIndices()/3)
  });
  let frame=0;
  async function enter(id:CharacterId,yaw:number,on:boolean){
    await sim.settle();
    view.burstView.mode=on?'on':'off';
    sim.party.state=normalizeParty({revision:sim.party.state.revision,unlocked:[...partyOrder],order:[id,...partyOrder.filter(z=>z!==id)].slice(0,4),active:id});
    sim.combat.clear();
    Object.assign(sim.hero,{x:expected[0],y:expected[1],z:expected[2],vy:0,speed:0,mode:'ground'});
    sim.hero.hp=characters[id].hp;sim.party.current.energy=characters[id].cost;sim.party.current.burstCd=0;
    sim.party.switchCd=0;sim.hero.yaw=yaw;sim.busy=null;sim.hero.clip='Idle';sim.combat.leaveField();
    paint();await ready(view);paint();
    tick('burst');
    frame=0;
    paint();await ready(view);await raf();
    return info();
  }
  async function frameTo(goal:number,renderAll=false){
    while(frame<goal){
      tick();frame++;
      if(renderAll){paint();await raf();}
    }
    paint();await raf();
    return info();
  }
  async function abort(){
    sim.start('Hurt');paint();await raf();
    for(let i=0;i<48;i++)tick();
    paint();await raf();return info();
  }
  paint();await ready(view);paint();
  Object.assign(window,{lensTest:{info,enter,frameTo,abort,expected,ids:partyOrder,dance:(count:number)=>repeatEcho(view,sim,count),
    hits:Object.fromEntries(partyOrder.map(k=>[k,characters[k].ultimate.hit/24]))}});
}
