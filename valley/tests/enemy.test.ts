import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {DangerView} from '../src/warnings.ts';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {Valley,distance,riverX,type Spawn,type Prop,type WorldData} from '../src/world.ts';
import {MemoryJournal} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {partyOrder} from '../src/characters.ts';
import {answerBeat,canAnswerBeat,contains,forecast,moveFoe,replyWindow,updateEnemies} from '../src/enemy.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const dt=1/60;
const tree:Prop={x:28,z:-37,y:0,c:.4,k:'Tree0',s:1,a:0,q:0,tag:''};
function arena(kind:Spawn['kind']='beast',props:Prop[]=[]){
  const grid={x:-30,z:-60,step:100,nx:2,nz:2,heights:[0,0,0,0]};
  const world=new Valley({...data,grid,props,platforms:[],village:[],enemies:[{id:'first',kind,x:28,z:-40}]});
  const j=new MemoryJournal();
  j.state.party=normalizeParty({unlocked:[...partyOrder]});
  j.state.stones=['crag','grove','wind'];
  const g=new Adventure(world,structuredClone(j.state),j);
  g.teleport({x:28,z:-38});
  const e=g.foes[0];
  return {g,e};
}
function run(g:Adventure,n:number,first?:Key){
  for(let i=0;i<n;i++){
    const c=neutral();if(!i&&first)c.press.add(first);g.step(dt,c);
  }
}

test('溪谷旧穿树位置，追击、转短拍及回巢都保留身体净空',()=>{
  const j=new MemoryJournal(),g=new Adventure(new Valley(data),structuredClone(j.state),j);
  const e=g.foes.find(f=>f.id==='creek')!;
  const p=g.world.nearby(e.x,e.z).find(p=>p.k==='Tree0'&&Math.abs(p.x+149.59)<.01&&Math.abs(p.z-103.14)<.01)!;
  assert.ok(p);
  g.teleport({x:-149.4383,z:103.7615});
  let attacked=false;
  for(let tick=1;tick<=1340;tick++){
    if(tick===841)g.teleport(g.world.places.get('camp')!);
    run(g,1);
    if(e.mode==='lunge')attacked=true;
    assert.ok(distance(e,p)>=p.c+.4,'第 '+tick+' 步穿入 Tree0');
  }
  assert.ok(attacked);assert.ok(distance(e,e.origin)<.04);
});

test('击退和预告的冲锋都止于树前，树后的玩家不能凭空答拍',()=>{
  const {g,e}=arena('beast',[tree]);
  updateEnemies(g,dt);
  const lane=forecast(g,e)[0];
  assert.equal(e.mode,'tell');assert.equal(e.attack,'charge');
  assert.ok(lane.length>2&&lane.length<=2.21);
  e.clock=.24;g.teleport({x:28,z:-36.8});
  assert.equal(canAnswerBeat(g),false);
  run(g,50);assert.ok(Math.abs(e.z-(lane.z+lane.length))<1e-6);
  assert.equal(g.hero.hp,g.profile.hp);
  moveFoe(g,e,0,10);assert.ok(e.z<=tree.z-tree.c-.4+1e-6);
});

test('未通桥的深水和高台不能被击退穿过，修桥后可以过水',()=>{
  const {g,e}=arena();
  const z=15,x=riverX(z);
  g.world.data.grid.heights.fill(-300);
  Object.assign(e,{x:x-6,z,y:-3});
  g.world.data.bridge={x,z,y:-3};
  moveFoe(g,e,12,0);assert.ok(e.x<x-3.7);
  Object.assign(e,{x:x-7,z,y:1});g.world.data.bridge.y=1;g.save.groveBridge=true;
  moveFoe(g,e,13,0);assert.ok(e.x>x+5.9);assert.equal(e.y,1);
  g.world.data.platforms.push({id:'wall',x:e.x+2,z,r:1,base:1,top:9,h:8,climb:true});
  const start=e.x;moveFoe(g,e,5,0);assert.ok(e.x<=start+.61);
});

test('相对建筑基座高 3 米仍受高墙阻挡，越过矮石时可通行',()=>{
  const wall=arena('beast',[{...tree,k:'SupperHouse',y:-3}]);
  moveFoe(wall.g,wall.e,0,5);assert.ok(wall.e.z<-37.7);
  const rock=arena('beast',[{...tree,k:'Rock1',y:-3}]);
  moveFoe(rock.g,rock.e,0,5);assert.equal(rock.e.z,-35);
});

test('仅末拍、有效高度和实际覆盖内可招架，满能量只补到上限且不重复触发',()=>{
  const {g,e}=arena('boss');e.health=.5*e.max;
  updateEnemies(g,dt);const path=forecast(g,e)[0];
  e.clock=replyWindow+dt;assert.equal(answerBeat(g),false);
  e.clock=replyWindow;g.hero.x=28+path.radius+.01;assert.equal(canAnswerBeat(g),false);
  g.hero.x=28;g.hero.y=4;assert.equal(canAnswerBeat(g),false);
  g.hero.y=0;g.echoCooldown=.05;assert.equal(answerBeat(g),false);
  g.echoCooldown=0;g.party.current.energy=g.profile.cost-4;
  assert.ok(canAnswerBeat(g));run(g,1,'bowl');
  assert.equal(g.echoCooldown,2.5);assert.equal(e.mode,'exposed');assert.ok(e.clock>2);
  assert.equal(g.party.current.energy,g.profile.cost);assert.equal(answerBeat(g),false);
  const reply=g.signals.filter(s=>s.type==='reply');
  assert.equal(reply.length,1);assert.equal(reply[0].value,4);assert.equal(reply[0].target,e.id);
  run(g,90);assert.equal(g.hero.hp,g.profile.hp);
});

test('同一声只接最先到的攻击，早敲进入冷却且不会获得无敌',()=>{
  const {g,e}=arena();updateEnemies(g,dt);
  const other={...e,id:'second',clock:.08};g.foes.push(other);e.clock=.24;
  assert.ok(answerBeat(g));assert.equal(other.mode,'exposed');assert.equal(e.mode,'tell');
  assert.equal(g.party.current.energy,12);
  const a=arena();updateEnemies(a.g,dt);
  run(a.g,1,'bowl');assert.equal(a.g.echoCooldown,2.5);assert.equal(a.g.invincible,0);
  run(a.g,35);assert.equal(canAnswerBeat(a.g),false);
  run(a.g,58,'bowl');assert.ok(a.g.hero.hp<a.g.profile.hp);assert.equal(a.g.party.current.energy,0);
});

test('锁定方向后不会掉头，冲锋的侧边与尾端内外同预警一致',()=>{
  for(const [side,ahead,inside] of [[1.16,3,true],[1.20,3,false],[0,7.46,true],[0,7.50,false],[0,-2,false]] as const){
    const {g,e}=arena('boss');e.health=.5*e.max;
    updateEnemies(g,dt);const p=forecast(g,e)[0];
    g.teleport({x:e.x+side,z:e.z+ahead});
    assert.equal(contains(p,g.hero),inside);
    run(g,145);assert.equal(g.hero.hp<g.profile.hp,inside);
    assert.equal(e.yaw,0);assert.ok(Math.abs(e.z-p.z-p.length)<1e-5);
  }
});

test('攀爬时风种从脚底擦过，起手、敲碗窗口和实际命中共享身体高度',()=>{
  for(const [feet,inside] of [[1.34,true],[1.36,false],[-1.04,true],[-1.06,false]] as const){
    const {g,e}=arena('wisp');g.hero.mode='climb';g.hero.y=feet;
    updateEnemies(g,dt);assert.equal(e.mode==='tell',inside);
    // Move vertically after the warning has locked in.
    g.hero.y=0;updateEnemies(g,dt);e.clock=.2;g.hero.y=feet;
    assert.equal(canAnswerBeat(g),inside);
    g.seeds.push({x:g.hero.x,z:g.hero.z,y:e.y+1.15,dx:0,dz:0,life:1});
    g.rings(dt);
    assert.equal(g.hero.hp<g.profile.hp,inside);
  }
});
test('抓墙攀出小兽前爪的高度后，已发起的扑击无法隔空命中',()=>{
  for(const [feet,inside] of [[1.39,true],[1.41,false]] as const){
    const {g,e}=arena();updateEnemies(g,dt);
    g.hero.mode='climb';g.hero.y=feet;e.clock=.2;
    assert.equal(canAnswerBeat(g),inside);
    for(let i=0;i<50;i++)updateEnemies(g,dt);
    assert.equal(g.hero.hp<g.profile.hp,inside);
  }
});

test('风种每第三击分三道，听距外或避开全部射线不能招架',()=>{
  const {g,e}=arena('wisp');e.count=2;updateEnemies(g,dt);
  const lanes=forecast(g,e);assert.equal(lanes.length,3);
  e.clock=.25;g.teleport({x:28,z:-31});assert.equal(canAnswerBeat(g),false);
  g.teleport({x:30,z:-37});assert.equal(canAnswerBeat(g),false);
  g.teleport({x:28,z:-34});assert.ok(canAnswerBeat(g));
  run(g,15);assert.equal(g.seeds.length,3);
  for(const [i,s] of g.seeds.entries())assert.ok(Math.abs(s.dx/6.2-lanes[i].ux)<1e-8);
  run(g,62);assert.ok(g.hero.hp<g.profile.hp);
});

test('石鼓三阶段先拍击再震地，中段突进，末段两拍之间安全并留破绽',()=>{
  const {g,e}=arena('boss');
  updateEnemies(g,dt);assert.equal(e.attack,'swipe');
  e.mode='pursue';updateEnemies(g,dt);assert.equal(e.attack,'quake');
  e.mode='pursue';e.health=.55*e.max;updateEnemies(g,dt);assert.equal(e.attack,'charge');
  e.mode='pursue';e.health=.25*e.max;updateEnemies(g,dt);assert.equal(e.attack,'flurry');
  e.clock=dt;run(g,1);const hp=g.hero.hp;assert.ok(hp<g.profile.hp);
  run(g,40);assert.equal(g.hero.hp,hp);assert.equal(canAnswerBeat(g),false);
  run(g,14);assert.ok(g.hero.hp<hp);assert.equal(e.mode,'exposed');
});

test('空渲染引擎核对预警贴地、Z 轴转换、末拍变色、单批次复用与取消',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const {g,e}=arena('boss'),view=new DangerView(scene,g.world);
    e.health=.5*e.max;updateEnemies(g,dt);view.update(g,dt);
    const mesh=scene.meshes[0];
    assert.ok(mesh.isEnabled());assert.ok(mesh.subMeshes[0].indexCount>0);
    assert.ok(mesh.subMeshes[0].getBoundingInfo().boundingSphere.radius>3);
    const pos=mesh.getVerticesData('position')!;
    assert.ok(Math.abs(pos[1]-.083)<1e-6);assert.equal(pos[2],40);
    assert.ok(mesh.getVerticesData('color')![1]<.4);
    e.clock=.15;view.update(g,dt);
    assert.ok(mesh.getVerticesData('color')![1]>.8);
    assert.equal(scene.meshes.length,1);
    answerBeat(g);view.update(g,dt);assert.equal(mesh.isEnabled(),false);
  }finally{scene.dispose();engine.dispose();}
});
