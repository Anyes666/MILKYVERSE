import assert from 'node:assert/strict';
import {test} from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {nightOrder,starOrder,type CharacterId,type StarId} from '../src/characters.ts';
import {SilkTrail} from '../src/silkTrail.ts';
import type {Adventure,Clip} from '../src/simulation.ts';
import {Valley} from '../src/world.ts';

function setup(grade=0){
  const engine=new NullEngine();
  const scene=new Scene(engine);
  const world=new Valley({
    grid:{x:30,z:-50,step:100,nx:2,nz:2,heights:[-5000*grade,5000*grade,-5000*grade,5000*grade]},
    bridge:{x:51,y:6,z:8},platforms:[],items:[],props:[],village:[],falls:[],paths:[],bounces:[],stages:[],course:[],enemies:[]
  });
  const state={
    save:{stars:{trail:null as StarId|null},groveBridge:false},
    hero:{x:80,y:0,z:0,yaw:0,vy:0,mode:'ground' as Adventure['hero']['mode'],clip:'Run' as Clip},
    now:0,character:'frog' as CharacterId,cart:{active:false},
    rainStage:{active:false,id:'sunny' as StarId,foes:[] as {id:string}[],squall:null as {x:number;z:number}|null,
      mirror:{x:80,z:25},dawn:0},
    night:{active:false},activity:false,busy:null as Adventure['busy'],inBattle:false
  };
  const trail=new SilkTrail(scene,world);
  const render=(low=false,dt=1/60)=>trail.update(state as unknown as Adventure,dt,low);
  const mesh=()=>scene.getMeshByName('晴丝步迹');
  const tick=(dx:number,dz:number,low=false)=>{
    state.hero.x+=dx;
    state.hero.z+=dz;
    if(state.hero.mode==='ground')state.hero.y=world.floor(state.hero.x,state.hero.z,state.hero.y,state.save.groveBridge);
    state.now+=1/60;
    render(low);
  };
  return {engine,scene,world,state,mesh,render,tick};
}

test('所有步迹可由普通角色佩戴，同帧重复和原地站立不会留下印记',t=>{
  const {engine,scene,state,mesh,render,tick}=setup();
  t.after(()=>engine.dispose());
  for(const id of starOrder){
    state.save.stars.trail=id;
    for(let i=0;i<80;i++)tick(0,0);
    assert.ok(!mesh()?.isEnabled());
    for(let i=0;i<72;i++){
      tick(0,.0525);
      render(false,0);
    }
    const batch=mesh()!;
    assert.ok(batch.isEnabled());
    assert.equal(scene.meshes.length,1);
    assert.equal(batch.isPickable,false);
    state.save.stars.trail=null;
    render();
    assert.ok(!batch.isEnabled());
  }
});

test('低画质步迹沿斜坡铺设，追雨和跃迁清理旧痕',t=>{
  const {engine,world,state,mesh,render,tick}=setup(.57);
  t.after(()=>engine.dispose());
  state.save.stars.trail='eve';
  for(let i=0;i<80;i++)tick(.027,.043,true);
  const batch=mesh()!,xyz=batch.getVerticesData('position')!,ink=batch.getVerticesData('color')!;
  let painted=0;
  for(let i=0;i<batch.getTotalVertices();i++){
    if(ink[i*4+2]<0)continue;
    const [x,y,z]=xyz.slice(i*3,i*3+3);
    assert.ok(Math.abs(y-world.ground(x,-z)-.028)<.00002);
    painted++;
  }
  assert.ok(painted>=25);
  state.rainStage.active=true;
  render(true);
  assert.ok(!batch.isEnabled());
  for(let i=0;i<60;i++)tick(.027,.043,true);
  assert.ok(!batch.isEnabled());
  state.rainStage.active=false;
  for(let i=0;i<60;i++)tick(.027,.043,true);
  assert.ok(batch.isEnabled());
  tick(-14,12,true);
  assert.ok(!batch.isEnabled());
});

test('桥板上的印记避开高差边缘，换队员后仍可继续佩戴',t=>{
  const {engine,world,state,mesh,tick}=setup();
  t.after(()=>engine.dispose());
  state.save.stars.trail='peach';state.save.groveBridge=true;
  Object.assign(state.hero,{x:49,y:6,z:7.95});
  for(let i=0;i<48;i++)tick(.065,0);
  state.character='egg';
  for(let i=0;i<54;i++)tick(.03,.019);
  const batch=mesh()!,xyz=batch.getVerticesData('position')!,ink=batch.getVerticesData('color')!;
  assert.ok(batch.isEnabled());
  let painted=0;
  for(let i=0;i<batch.getTotalVertices();i++){
    if(ink[i*4+2]<0)continue;
    const [x,y,z]=xyz.slice(i*3,i*3+3);
    assert.ok(Math.abs(y-world.floor(x,-z,6,true)-.028)<.00002);
    assert.ok(y>6);
    painted++;
  }
  assert.ok(painted>=25);
});

test('低画质保留离地、腾空和落地，有界寿命在停步后清空',t=>{
  const {engine,state,mesh,tick,render}=setup();
  t.after(()=>engine.dispose());
  state.save.stars.trail='aster';
  render(true);
  state.hero.mode='air';state.hero.clip='Jump';state.hero.vy=7.4;
  for(let i=0;i<11;i++){
    state.hero.y+=.07;
    tick(0,.053,true);
  }
  state.hero.mode='ground';state.hero.clip='Idle';
  tick(0,0,true);
  const batch=mesh()!,ink=batch.getVerticesData('color')!;
  const emitted=new Set<number>();
  for(let i=2;i<ink.length;i+=4)if(ink[i]>=0)emitted.add(ink[i+1]);
  assert.deepEqual([...emitted].sort(),[2,3]);
  for(let i=0;i<60;i++)tick(0,0,true);
  assert.ok(!batch.isEnabled());
});

test('四位夜渡试用者在安全路段预览各自步迹，预警和水镜附近清空且不写入装备',t=>{
  const {engine,state,mesh,tick,render}=setup();
  t.after(()=>engine.dispose());
  for(const id of nightOrder){
    state.rainStage.active=true;state.rainStage.id=id;state.character=id;state.inBattle=true;
    state.rainStage.mirror.z=state.hero.z+9;
    render(true);
    for(let i=0;i<40;i++)tick(0,.0525,true);
    const batch=mesh()!;
    assert.ok(batch.isEnabled(),id);
    assert.equal(state.save.stars.trail,null);
    state.rainStage.foes.push({id:'rain-1'});
    render(true);
    assert.ok(!batch.isEnabled());
    state.rainStage.foes.length=0;
    for(let i=0;i<40;i++)tick(0,.0525,true);
    assert.ok(batch.isEnabled());
    state.rainStage.squall={x:state.hero.x,z:state.hero.z};
    render(true);
    assert.ok(!batch.isEnabled());
    state.rainStage.squall=null;
    state.rainStage.mirror.z=state.hero.z+1.8;
    for(let i=0;i<35;i++)tick(0,.03,true);
    assert.ok(!batch.isEnabled());
    state.rainStage.active=false;state.character='frog';state.inBattle=false;
    for(let i=0;i<35;i++)tick(0,.0525,true);
    assert.ok(!batch.isEnabled());
  }
  state.save.stars.trail='serenna';state.character='serenna';
  for(let i=0;i<40;i++)tick(0,.0525,true);
  assert.ok(mesh()?.isEnabled());
  state.rainStage.active=true;state.inBattle=true;state.rainStage.mirror.z=state.hero.z+8;
  render(true);
  assert.ok(!mesh()?.isEnabled());
  for(let i=0;i<40;i++)tick(0,.0525,true);
  assert.ok(mesh()?.isEnabled());
  state.rainStage.active=false;state.inBattle=false;
  render(true);
  assert.ok(!mesh()?.isEnabled());
  assert.equal(state.save.stars.trail,'serenna');
  for(let i=0;i<40;i++)tick(0,.0525,true);
  assert.ok(mesh()?.isEnabled());
});

test('夜渡步迹适配慢跑与疾跑，低画质持续移动时仍限制为一个批次',t=>{
  const {engine,scene,mesh,state,tick}=setup();
  t.after(()=>engine.dispose());
  for(const id of nightOrder){
    state.character=id;state.save.stars.trail=id;
    for(let i=0;i<65;i++)tick(0,.0525,true);
    const batch=mesh()!;
    const markTypes=()=>batch.getVerticesData('color')!.filter((kind,i,data)=>i%4===3&&data[i-1]>=0);
    assert.ok(markTypes().includes(0));
    for(let i=0;i<120;i++)tick(0,.086,true);
    assert.ok(markTypes().includes(1));
    assert.ok(batch.isEnabled());
    assert.equal(scene.meshes.length,1);
    assert.equal(batch.getTotalVertices(),250);
  }
});
