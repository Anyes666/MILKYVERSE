import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {MemoryJournal} from '../src/save.ts';
import {Adventure,neutral} from '../src/simulation.ts';
import {Valley,distance,type WorldData,type Prop,type Spawn} from '../src/world.ts';
import {partyOrder} from '../src/characters.ts';
import {normalizeParty} from '../src/party.ts';
import {updateEnemies} from '../src/enemy.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
function fight(layout:WorldData){
  const j=new MemoryJournal();
  j.state.party=normalizeParty({unlocked:[...partyOrder],order:['sunny','frog','milu','aster'],active:'sunny'});
  const g=new Adventure(new Valley(layout),structuredClone(j.state),j);
  return g;
}
const dt=1/60;
function field(props:Prop[]=[],kind:Spawn['kind']='beast'){
  const grid={x:-30,z:-60,step:100,nx:2,nz:2,heights:[0,0,0,0]};
  const g=fight({...data,grid,props,platforms:[],village:[],enemies:[{id:'trail0',kind,x:28,z:-40}]});
  g.teleport({x:28,z:-29.6});g.hero.yaw=Math.PI;
  return {g,e:g.foes[0]};
}
const cast=(g:Adventure,n:number)=>{
  for(let i=0;i<n;i++){
    const c=neutral();if(i===0)c.press.add('wave');g.step(dt,c);
  }
};

test('实地，晴铃在溪谷守护兽北面十米用战技，敌方察觉并追击',()=>{
  const g=fight(data),e=g.foes.find(e=>e.id==='warden')!;
  g.teleport({x:-184.5,z:115.95});g.hero.yaw=Math.PI;
  assert.ok(Math.abs(distance(g.hero,e)-10.4)<1e-5);
  assert.equal(e.mode,'idle');
  cast(g,90);
  assert.ok(e.health<e.max);
  assert.equal(g.inBattle,true);
  assert.equal(e.mode,'pursue');
  assert.ok(distance(e,e.origin)>.75);
  for(let i=0;i<375&&g.hero.hp===g.profile.hp;i++)g.step(dt,neutral());
  assert.ok(g.hero.hp<g.profile.hp,'停留在原地会被追上');
  assert.equal(g.save.fallen.includes('warden'),false);
});

for(const kind of ['beast','wisp'] as const)test('远程受击后回巢，短暂拉开不回血，四秒后复原 · '+kind,()=>{
  const {g,e}=field([],kind);
  updateEnemies(g,dt);
  assert.equal(g.inBattle,false);
  g.harm(e,11,0);
  updateEnemies(g,dt);
  assert.equal(e.mode,'pursue');
  for(let i=0;i<85;i++)updateEnemies(g,dt);
  g.teleport({x:28,z:-20});
  for(let i=0;i<180;i++)updateEnemies(g,dt);
  assert.equal(e.health,e.max-11);
  g.teleport({x:28,z:-29.6});updateEnemies(g,dt);
  assert.equal(e.mode,'pursue');
  assert.equal(e.health,e.max-11);
  e.markUntil=g.now+10;e.wetUntil=g.now+10;
  g.teleport({x:28,z:-20});
  for(let i=0;i<241;i++)updateEnemies(g,dt);
  assert.equal(e.mode,'idle');assert.equal(e.health,e.max);
  assert.equal(e.markUntil,0);assert.equal(e.wetUntil,0);
  assert.ok(distance(e,e.origin)<.032);
  g.teleport({x:28,z:-29.6});updateEnemies(g,dt);assert.equal(e.mode,'idle');
});

test('远射不能穿过树干锁定，低矮花坛和旁边敞开的空隙仍可出手',()=>{
  const tree:Prop={x:28,z:-35,y:0,c:.4,k:'Tree0',s:1,a:0,q:0,tag:''};
  const {g,e}=field([tree]);
  assert.equal(g.combat.aimed(12),undefined);
  cast(g,90);
  assert.equal(e.health,e.max);assert.equal(e.mode,'idle');
  for(const object of [{...tree,x:29},{...tree,k:'Rock0',s:.29}]){
    const {g,e}=field([object]);
    assert.equal(g.combat.aimed(12),e);
    cast(g,80);assert.ok(e.health<e.max);
  }
});

test('原有硬直和预警没有被远程受击抢掉',()=>{
  const {g,e}=field();
  for(const mode of ['recover','tell','lunge','exposed'] as const){
    e.mode=mode;e.clock=.42;
    g.harm(e,1,0);
    assert.equal(e.mode,mode);assert.equal(e.clock,.42);
  }
});

test('溪谷实地，晴铃无法隔着旧树干锁定，但偏到左侧就能命中',()=>{
  const g=fight(data),e=g.foes.find(e=>e.id==='creek')!;
  for(const x of [-148.56,-153.2]){
    g.teleport({x,z:107.05});g.hero.yaw=Math.atan2(e.x-x,e.z-g.hero.z);
    const hit=g.combat.aimed(12)===e;
    assert.equal(hit,x===-153.2);
  }
});

for(const id of ['frog','mouse','aban','sunny','peach','aster','shiori','eve'] as const){
  test('鼓印完全挡下的直接攻击不触发技能熟练与接力 · '+id,()=>{
    const {g,e}=field([],'boss');
    g.save.stones=['crag','grove','wind'];
    g.party.state=normalizeParty({unlocked:[...partyOrder],order:[id,...partyOrder.filter(k=>k!==id)].slice(0,4),active:id});
    g.teleport({x:28,z:-38.2});g.hero.yaw=Math.PI;
    assert.equal(g.targetable(e),true);
    g.harm(e,e.max*.42,0);
    assert.equal(g.drum.pads.length,2);
    const m=g.party.current,hp=e.health;
    m.energy=0;m.mastery=0;
    g.combat.normal('light',false);
    g.combat.skill();
    for(let k=0;k<45;k++)g.combat.tick(dt);
    assert.equal(e.health,hp);assert.equal(m.mastery,0);assert.equal(m.energy,0);
    assert.ok(g.signals.some(s=>s.type==='guarded'));
  });
}
