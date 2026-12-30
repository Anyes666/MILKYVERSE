import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Viewport} from '@babylonjs/core/Maths/math.viewport.js';
import {Adventure,neutral} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {Valley,distance,facing} from '../src/world.ts';
import {normalizeParty} from '../src/party.ts';
import {starOrder,type StarId} from '../src/characters.ts';
import {meadow} from '../src/nightRun.ts';
import {stageRadius,mirrorRadius,mirrorCount,rainBearing,rainDuration,rainStars,type RainResult} from '../src/rainStage.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const dt=1/60;
function setup(id:StarId='sunny',yaw=0){
  const journal=new MemoryJournal(),results:RainResult[]=[];
  journal.state.party=normalizeParty({unlocked:['frog',id],order:[id],active:id});
  const g=new Adventure(new Valley(data),structuredClone(journal.state),journal);
  g.cameraYaw=yaw;
  const n=g.rainStage;
  n.onFinish=r=>results.push(r);
  const before=structuredClone(g.foes),save=structuredClone(journal.state),h=g.hero,back=[h.x,h.y,h.z,h.yaw,h.stamina];
  assert.ok(n.start(id));assert.ok(!n.start(id));
  return {g,n,results,journal,checkReturn(){
    assert.equal(n.active,false);assert.equal(g.inBattle,false);assert.equal(n.foes.length,0);
    assert.deepEqual([h.x,h.y,h.z,h.yaw,h.stamina],back);
    assert.deepEqual(g.foes,before);assert.deepEqual(journal.state,save);
  }};
}

function follow(g:Adventure,racing:boolean){
  const n=g.rainStage,casts=new Set<string>();
  for(let i=0;i<(rainDuration+2)*60&&n.active;i++){
    const e=n.target,p=e??n.mirror,h=g.hero,c=neutral(),d=distance(h,p);
    const a=facing(p.x-h.x,p.z-h.z)-g.cameraYaw;
    if(!n.dawn&&(!e||d>1.7)){
      c.x=Math.sin(a);c.z=Math.cos(a);c.sprint=racing;
    }
    if(!e&&racing&&!n.home&&d<4.25&&d>mirrorRadius&&!g.busy)c.press.add('dodge');
    if(e&&!g.busy){
      if(racing&&g.ability<=0&&d<4)c.press.add('wave');
      else if(racing&&g.party.current.energy>=g.profile.cost&&!g.party.current.burstCd&&d<4)c.press.add('burst');
      else if(d<2.6)c.press.add('attack');
    }
    for(const key of c.press)casts.add(key);
    g.step(dt,c);
    if(n.active)assert.ok(distance(h,meadow)<=stageRadius+1e-6);
  }
  return casts;
}

for(const id of starOrder)test('追雨场 · '+id+' 仅走路普攻可送达，闪避穿镜与战技、爆发可冲三星',async()=>{
  let base=0;
  for(const racing of [false,true]){
    const {g,n,results,checkReturn}=setup(id,racing?1.07:-2.41),casts=follow(g,racing);
    await g.settle();checkReturn();
    assert.equal(results.length,1);const r=results[0];
    assert.equal(r.id,id);assert.equal(r.cancelled,false);assert.ok(r.stars>=1);
    assert.equal(n.drops,mirrorCount);
    if(!racing){base=r.score;assert.equal(n.dashes,0);assert.ok(r.stars<3);}
    else{
      assert.ok(casts.has('wave'));assert.ok(casts.has('burst'));
      assert.ok(n.dashes>=6);assert.equal(r.stars,3);assert.ok(r.score>base);
    }
  }
});

function collectNext(g:Adventure){
  const n=g.rainStage;g.teleport(n.mirror);n.tick(dt,neutral());
}

test('追雨场 · 右手系镜头的屏幕四向、箭头与摇杆相符，入场前三滴直行可接',()=>{
  for(const yaw of [0,1.35,-Math.PI/2,Math.PI,9.53]){
    const {g,n}=setup('sunny',yaw),h=g.hero;
    const pitch=.56,zoom=8,s=Math.sin(yaw),c=Math.cos(yaw);
    const eye=new Vector3(h.x-s*Math.cos(pitch)*zoom,h.y+1.05+Math.sin(pitch)*zoom,-h.z+c*Math.cos(pitch)*zoom);
    const view=Matrix.LookAtRH(eye,new Vector3(h.x+s,h.y+1.29,-h.z-c),Vector3.Up());
    const transform=view.multiply(Matrix.PerspectiveFovRH(.85,866/308,.09,650));
    const project=(x:number,z:number)=>Vector3.Project(new Vector3(x,h.y,-z),Matrix.Identity(),transform,new Viewport(0,0,866,308));
    const centre=project(h.x,h.z);
    for(const [x,z] of [[0,1],[1,0],[0,-1],[-1,0]]){
      const p={x:h.x+c*x+s*z,z:h.z+c*z-s*x};
      const q=project(p.x,p.z),a=rainBearing(h,p,yaw);
      assert.ok((q.x-centre.x)*x+(centre.y-q.y)*z>0);
      assert.ok(Math.sin(a)*x+Math.cos(a)*z>.999);
    }
    const c0=neutral();c0.z=1;
    for(let i=0;i<265;i++)g.step(dt,c0);
    assert.equal(n.drops,3);n.cancel();
  }
});

test('追雨场 · 强制存档、换人、骑车、敲碗、吃果子均不带出试用状态',async()=>{
  const {g,n,checkReturn}=setup('peach');
  assert.ok(!g.night.start());
  assert.ok(!g.switchCharacter('frog'));
  g.hero.hp=25;const c=neutral();
  for(const key of ['cart','eat','bowl'] as const)c.press.add(key);
  g.step(dt,c);
  assert.equal(g.cart.active,false);assert.equal(g.hero.hp,25);assert.equal(g.echoCooldown,0);
  g.saveParty();g.checkpoint(true);await g.settle();
  n.cancel();checkReturn();
});
test('追雨场 · 镜外、未亮水镜和未清场不收雨，战斗目标独立，返程只触发一次',()=>{
  const {g,n,checkReturn,results}=setup();
  g.teleport(n.preview!);n.tick(dt,neutral());assert.equal(n.drops,0);
  g.teleport({...n.mirror,x:n.mirror.x+mirrorRadius+.001});n.tick(dt,neutral());assert.equal(n.drops,0);
  for(let i=0;i<4;i++)collectNext(g);
  assert.equal(n.foes.length,2);assert.equal(n.drops,4);
  const e=n.target!;assert.ok(g.combat.opponents.includes(e));assert.ok(!g.foes.includes(e));
  collectNext(g);assert.equal(n.drops,4);assert.equal(n.damage(g.foes[0],100,'sunny'),false);
  n.cancel();n.cancel();checkReturn();
  const score=n.score;assert.ok(n.damage(e,300,'sunny'));assert.equal(n.score,score);
  assert.deepEqual(results,[{id:'sunny',score,stars:0,cancelled:true}]);
});

test('追雨场 · 暴雨落点在预警时锁定，跑开、护盾或闪避可挡雨，站桩扣分但不会触发团灭',()=>{
  for(const mode of ['run','guard','dodge','idle']){
    const {g,n}=setup('peach');
    for(let i=0;i<4;i++)collectNext(g);
    for(let i=0;i<160&&!n.squall;i++)n.tick(dt,neutral());
    const q=n.squall!;assert.ok(q);
    g.hero.hp=4;const score=n.score;
    if(mode==='run')g.teleport(meadow);
    if(mode==='guard')g.combat.skill();
    if(mode==='dodge')g.invincible=.2;
    for(let i=0;i<100&&n.squall;i++)n.tick(dt,neutral());
    assert.equal(n.squall,null);assert.ok(n.active);
    assert.equal(g.hero.hp,mode==='idle'?1:4);
    assert.equal(n.score,mode==='idle'?score-45:score);
    if(mode==='guard')assert.ok(g.signals.some(s=>s.label==='thorn'));
    n.cancel();
  }
});

test('追雨场 · 空等 4800 步超时，最后一步送达仍计星，结算动画不再扣时',()=>{
  const idle=setup();
  for(let i=0;i<rainDuration*60-1;i++)idle.n.tick(dt,neutral());
  assert.ok(idle.n.active);idle.n.tick(dt,neutral());idle.checkReturn();
  assert.equal(idle.results[0].stars,0);assert.equal(idle.results[0].cancelled,false);
  const {g,n,results,checkReturn}=setup();
  while(!n.home){
    if(!n.target)collectNext(g);
    else{
      for(const e of n.foes)n.damage(e,500,'sunny');
      n.tick(dt,neutral());
    }
  }
  n.seconds=dt;const before=n.score;collectNext(g);assert.ok(n.dawn>0);
  for(let i=0;i<57;i++)n.tick(dt,neutral());
  checkReturn();assert.equal(results.length,1);assert.equal(results[0].score,before+200);
  assert.ok(results[0].stars>0);
  assert.deepEqual([2399,2400,2999,3000].map(rainStars),[1,2,2,3]);
});
