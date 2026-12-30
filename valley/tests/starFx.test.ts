import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Adventure} from '../src/simulation.ts';
import {Valley} from '../src/world.ts';
import {MemoryJournal} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {characters,starOrder,partyOrder,type StarId} from '../src/characters.ts';
import {SpellVisuals} from '../src/spellVisuals.ts';
import {StarPreview,type StarAnchors} from '../src/starFx.ts';
import {trackHalfWidth} from '../src/starCombat.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
function arena(active:StarId,...members:StarId[]){
  const journal=new MemoryJournal();
  journal.state.party=normalizeParty({unlocked:[...partyOrder],order:[active,...members,'frog'].slice(0,4),active});
  const sim=new Adventure(world,structuredClone(journal.state),journal);
  const h=sim.hero;h.yaw=0;
  for(const f of sim.foes)f.mode='down';
  const x=h.x,z=h.z+2;
  const foe=Object.assign(sim.foes[0],{x,z,y:world.ground(x,z),origin:{x,z},mode:'recover' as const,health:800,max:800,clock:30});
  const engine=new NullEngine(),scene=new Scene(engine),fx=new SpellVisuals(scene);
  const eye=new Vector3(h.x+1,h.y+4,-h.z+6);
  const draw=fx['draw'];
  function frame(low=false,dt=0,anchors?:StarAnchors){
    for(const s of sim.signals.splice(0)){
      const handled=fx.signal(s,sim);
      if(s.type==='star')assert.ok(handled,s.label);
    }
    fx.update(sim,h,eye,dt,low,anchors);
    const n=draw['vertices'];
    assert.equal(scene.meshes.length,1);
    assert.ok(n<4096,'不允许耗尽共享绘制批次');
    assert.equal(draw.mesh.isEnabled(),n>0);
    assert.ok(draw['xyz'].subarray(0,n*3).every(Number.isFinite));
    assert.ok(draw['rgba'].subarray(0,n*4).every(v=>v>=0&&v<=1));
    return n;
  }
  function close(){scene.dispose();engine.dispose();}
  return {sim,h,foe,draw,frame,close};
}

for(const id of starOrder){
  test(characters[id].name+'三段攻击、蓄力、战技与爆发产生有限顶点，降低画质后保留主体，退场后清空',()=>{
    for(const move of ['light','follow','finish','charged','skill','burst'] as const){
      const {sim,foe,frame,close}=arena(id);
      try{
        const c=sim.combat;
        if(move==='skill')c.skill();
        else if(move==='burst')c.burst();
        else c.normal(move==='charged'?'finish':move,move==='charged');
        const hp=foe.health,shield=c.shieldHp,beams=structuredClone(c.beams);
        const high=frame(),low=frame(true);
        assert.ok(low>0&&low<=high,move);
        if(move==='burst')assert.ok(low<high);
        assert.equal(foe.health,hp);
        assert.equal(c.shieldHp,shield);
        assert.deepEqual(c.beams,beams);
        c.clear();foe.mode='down';frame(false,1);
        assert.equal(frame(),0,move);
      }finally{close();}
    }
  });
}
test('光刃跟随手心，正确转换 Babylon 的 Z，换人中止起手后消失',()=>{
  const {sim,h,draw,frame,close}=arena('verna');
  try{
    sim.busy='JabL';sim.actionAge=.097;
    const gripR=new Vector3(h.x+.53,h.y+1.22,-h.z-.1);
    const n=frame(false,0,{id:'verna',gripR});
    const points=draw['xyz'].slice(0,n*3);
    assert.ok(n>40);
    gripR.z+=.68;
    assert.equal(frame(false,0,{id:'verna',gripR}),n);
    const offset=points.reduce((sum,v,i)=>i%3===2?sum+draw['xyz'][i]-v:sum,0)/n;
    assert.ok(Math.abs(offset-.68)<.003);
    sim.busy=null;
    assert.equal(frame(),0);
  }finally{close();}
});
test('落雨印记以结算位置为中心，换人后新一拍跟随前台',()=>{
  const {sim,h,foe,draw,frame,close}=arena('sunny');
  try{
    const c=sim.combat;
    // Keep the independent wet status on a foe out of the rain footprint.
    foe.mode='down';
    c.burst();
    const initial=h.x;
    assert.ok(sim.switchCharacter('frog'));h.x+=7;
    sim.signals=sim.signals.filter(s=>s.label==='rain');
    const bounds=()=>{
      const n=frame(true,1),points=draw['xyz'].slice(0,n*3).filter((_,i)=>i%3===0);
      return (Math.max(...points)+Math.min(...points))*.5;
    };
    assert.ok(Math.abs(bounds()-initial)<.1);
    sim.now+=1;c.star.tick();
    assert.ok(Math.abs(bounds()-h.x)<.1);
  }finally{close();}
});
test('织盾、束缚、猎星和影剑同时存在时仍可接力，清场后没有残影',()=>{
  const {sim,foe,frame,close}=arena('peach','aster','verna');
  try{
    const c=sim.combat;
    c.star.skill('peach',foe);
    c.star.skill('aster',foe);
    c.star.skill('verna',foe);
    assert.ok(c.star.woven&&c.star.bound(foe)&&c.star.hunted(foe));
    assert.equal(c.star.swords,3);
    assert.ok(frame()>0);
    c.beams.length=0;c.lantern.clear();
    frame(false,1);
    assert.ok(frame(true)>0);
    c.clear();
    assert.equal(frame(),0);
  }finally{close();}
});
test('四人轮换爆发，同拍折光连锁与目标标记不挤满共享批次',()=>{
  const order=['sunny','eve','peach','verna'] as const;
  const {sim,h,frame,close}=arena(...order);
  try{
    for(let i=0;i<4;i++){
      const x=h.x-.9+i*.5,z=h.z+2+i*.34;
      Object.assign(sim.foes[i],{x,z,y:world.ground(x,z),origin:{x,z},mode:'recover',health:800,max:800,clock:30});
    }
    // Force a synchronous beat every second to stress the rendered events.
    // This fixture bypasses action cooldowns, it does not advance player input.
    let peak=0;
    for(let i=0;i<300;i++){
      if(i%60===0&&i<240)sim.combat.star.burst(order[i/60]);
      sim.combat.tick(1/60);sim.now+=1/60;
      peak=Math.max(peak,frame(false,1/60));
    }
    assert.ok(peak>1000);
    assert.ok(sim.combat.log.some(entry=>entry.reaction==='折光共鸣'));
  }finally{close();}
});
test('技能展示独立于冒险，九人六种动作可按秒拖回，同帧一致且释放绘制资源',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const preview=new StarPreview(scene),d=preview['draw'];
    const eye=new Vector3(1,1.3,5),origin=new Vector3(1,0,1);
    for(const id of starOrder){
      for(const clip of ['JabL','JabR','Bash','Charged','Slam','Burst']){
        const render=(age:number,low=false)=>{
          preview.update(id,clip,age,eye,undefined,origin,Math.PI,low);
          const n=d['vertices'];
          assert.ok(n>0&&n<4096,id+clip);
          const xyz=d['xyz'].slice(0,n*3);
          assert.ok(xyz.every(Number.isFinite));
          return xyz;
        };
        const pos=render(.13);
        render(.34,true);
        assert.deepEqual(render(.13),pos);
        assert.equal(scene.meshes.length,1);
      }
    }
    preview.clear();assert.equal(d.mesh.isEnabled(),false);
    preview.update('shiori','Burst',.5,eye);assert.equal(d.mesh.isEnabled(),true);
    preview.update('shiori','Idle',.5,eye);assert.equal(d.mesh.isEnabled(),false);
    preview.dispose();assert.equal(scene.meshes.length,0);
    assert.equal(scene.materials.some(m=>m.name==='战技 · 有色轮廓'),false);
  }finally{scene.dispose();engine.dispose();}
});
test('刀尖跟随握柄所用的插值帧，仿真前进而姿势未变时刀刃不跳动',()=>{
  const {sim,h,draw,frame,close}=arena('verna');
  try{
    sim.busy='JabL';sim.actionAge=.14;
    const rig:StarAnchors={id:'verna',poseAge:.13,gripR:new Vector3(h.x+.34,h.y+1,-h.z-.47)};
    const render=()=>draw['xyz'].slice(0,3*frame(false,0,rig));
    const xyz=render();
    sim.actionAge=.18;assert.deepEqual(render(),xyz);
    rig.poseAge=.18;assert.notDeepEqual(render(),xyz);
  }finally{close();}
});
test('伞尖、橡果灯芯和知更鸟取自道具骨挂点，切换角色时不复用前一支骨架',()=>{
  for(const id of ['mio','milu','serenna'] as const){
    const {sim,h,draw,frame,close}=arena(id);
    try{
      sim.busy='Slam';sim.actionAge=.15;
      const prop=new Vector3(h.x+.1,h.y+1.09,-h.z-.41);
      const render=(owner:StarId)=>draw['xyz'].slice(0,3*frame(false,0,{id:owner,prop}));
      const current=render(id),old=render('shiori');
      prop.x+=.27;prop.z+=.14;
      assert.notDeepEqual(render(id),current);
      assert.deepEqual(render('shiori'),old);
    }finally{close();}
  }
});
test('轨道使用结算时的朝向、半宽和长度，转身不改变已驶出的线路',()=>{
  const {sim,h,draw,frame,close}=arena('mio');
  try{
    h.yaw=Math.PI/2;
    sim.combat.burst();sim.signals=sim.signals.filter(s=>s.label==='train');
    assert.equal(sim.signals.length,1);
    const range=sim.signals[0].value;
    h.yaw=0;
    const n=frame(),xyz=draw['xyz'].slice(0,3*n);
    const xs=xyz.filter((_,i)=>i%3===0),zs=xyz.filter((_,i)=>i%3===2);
    assert.ok(Math.abs(Math.max(...xs)-h.x-range)<.09);
    assert.ok(Math.abs(Math.max(...zs)+h.z-trackHalfWidth)<.09);
    assert.ok(Math.abs(Math.min(...zs)+h.z+trackHalfWidth)<.09);
  }finally{close();}
});
test('换人后敌人仍带有信封和冰封，前台携带灯盾和冰翼，到期与清场不会残留',()=>{
  const {sim,foe,frame,close}=arena('shiori','serenna','milu','mio');
  try{
    const c=sim.combat;
    c.star.skill('milu',foe);c.star.skill('serenna',foe);c.star.burst('serenna');
    // A hit by the new actor would open the letter, so apply it last.
    c.star.skill('shiori',foe);
    assert.ok(sim.switchCharacter('milu'));
    assert.ok(c.star.lit&&c.star.wings&&c.star.frozen(foe)&&c.star.sealed(foe));
    assert.ok(frame(false,1)>0);c.beams.length=0;
    assert.ok(frame(true)>0);
    sim.now+=7;c.tick(1/60);
    assert.ok(!c.star.lit&&!c.star.wings&&!c.star.frozen(foe)&&!c.star.sealed(foe));
    c.clear();sim.signals.length=0;assert.equal(frame(),0);
  }finally{close();}
});
