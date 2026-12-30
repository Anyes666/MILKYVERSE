import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Scene} from '@babylonjs/core/scene.js';
import {SpellMesh} from '../src/spellMesh.ts';
import {SpellVisuals} from '../src/spellVisuals.ts';
import {Adventure} from '../src/simulation.ts';
import {Valley} from '../src/world.ts';
import {MemoryJournal} from '../src/save.ts';

test('战技绘制复用单个网格，限制上传范围并在下一帧自动收起',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const batch=new SpellMesh(scene);
    const mesh=batch.mesh,geometry=mesh.geometry;
    assert.equal(mesh.isEnabled(),false);
    const eye=new Vector3(1,2,3);
    batch.begin(eye);
    batch.point(1,2,4);
    batch.point(2,2,4);
    batch.stroke(.15,0xffeecc,.8);
    batch.finish();
    assert.equal(mesh.isEnabled(),true);
    assert.equal(mesh.subMeshes[0].indexCount,6);
    assert.ok(mesh.subMeshes[0].getBoundingInfo());
    assert.equal(mesh.material?.disableDepthWrite,true);
    assert.ok(mesh.alphaIndex<Number.MAX_VALUE);
    batch.begin(eye);
    for(let i=0;i<2200;i++) batch.glint(i,.4,3,.2,.2,0xffeecc,1);
    batch.finish();
    assert.equal(mesh.subMeshes[0].indexCount,6144);
    assert.equal(mesh.geometry,geometry);
    assert.equal(scene.meshes.length,1);
    batch.begin(eye);
    batch.finish();
    assert.equal(mesh.isEnabled(),false);
  }finally{scene.dispose();engine.dispose();}
});

test('风种带有指示来向的双尾，三个方向共用原批次，退场不留残影',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const raw=readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8');
    const journal=new MemoryJournal();
    const sim=new Adventure(new Valley(JSON.parse(raw)),journal.state,journal);
    const visuals=new SpellVisuals(scene),eye=new Vector3(1,5,45),h=sim.hero;
    const batch=scene.getMeshByName('战技 · 绘制批次')!;
    sim.seeds=[-1,0,1].map(dx=>({x:h.x,y:h.y+1.15,z:h.z,dx,dz:6,life:2.3}));
    const old=structuredClone(sim.seeds);
    for(const low of [true,false]){
      visuals.update(sim,h,eye,1/60,low);
      assert.equal(batch.subMeshes[0].indexCount,3*((low?4:9)*2+1)*6);
      assert.deepEqual(sim.seeds,old);
    }
    sim.seeds.length=0;
    visuals.update(sim,h,eye,1/60,false);
    assert.equal(batch.isEnabled(),false);
  }finally{scene.dispose();engine.dispose();}
});

test('低档保留水泡和共鸣主体，渲染更新不推进规则状态',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const raw=readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8');
    const journal=new MemoryJournal();
    const sim=new Adventure(new Valley(JSON.parse(raw)),journal.state,journal);
    const visuals=new SpellVisuals(scene),eye=new Vector3(1,5,45),h=sim.hero;
    sim.combat.skill();
    assert.equal(sim.combat.bubbles.length,1);
    const bubble=structuredClone(sim.combat.bubbles[0]);
    const batch=scene.getMeshByName('战技 · 绘制批次')!;
    visuals.update(sim,h,eye,1/60,false);
    const high=batch.subMeshes[0].indexCount;
    visuals.update(sim,h,eye,1/60,true);
    assert.ok(batch.subMeshes[0].indexCount>0&&batch.subMeshes[0].indexCount<high);
    assert.deepEqual(sim.combat.bubbles[0],bubble);
    sim.combat.clear();
    visuals.signal({type:'reaction',label:'扩散回响',value:0,x:h.x,y:h.y,z:h.z},sim);
    for(let i=0;i<100;i++) visuals.signal({type:'hit',label:'',value:12,x:h.x,y:h.y,z:h.z,source:'frog'},sim);
    assert.ok(visuals['pops'].some(p=>p.kind==='spread'&&p.life>0));
    visuals.update(sim,h,eye,1/60,true);
    assert.ok(batch.isEnabled());
    visuals.update(sim,h,eye,1,true);
    visuals.update(sim,h,eye,1/60,true);
    assert.equal(batch.isEnabled(),false);
    assert.equal(sim.combat.log.length,0);
  }finally{scene.dispose();engine.dispose();}
});
