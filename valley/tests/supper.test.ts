import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {Valley,type WorldData,distance,solidAt} from '../src/world.ts';
import {MemoryJournal,applyChange,initial,maxStamina,type Change,type Progress} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {partyOrder} from '../src/characters.ts';
import {flow,score,outlets,readSupper} from '../src/supper.ts';
import {answerBeat} from '../src/enemy.ts';
import {actionClue} from '../src/guidance.ts';
import {fishKinds} from '../src/fishing.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')) as WorldData;
const dt=1/60;
function setup(victory=false){
  const j=new MemoryJournal();
  j.state.party=normalizeParty({unlocked:[...partyOrder]});
  j.state.stones=['crag','grove','wind'];j.state.won=victory;
  if(victory)j.state.fallen=['boss'];
  j.state.supper=readSupper({invited:victory,dinner:victory},j.state.stones,victory);
  const g=new Adventure(new Valley(data),structuredClone(j.state),j);
  function frame(...actions:Key[]){
    const c=neutral();for(const key of actions)c.press.add(key);
    g.step(dt,c);
  }
  return {g,j,frame,e:g.drum.boss};
}
function sequence(s:Progress,actions:Change[]){
  for(const a of actions){
    const o=applyChange(s,a);assert.ok(o.ok,JSON.stringify(a)+' '+o.note);s=o.state;
  }
  return s;
}
test('钟庭按林间的四声报平安，石鼓敲第五声。中断再读不能提前跳过晚饭',async()=>{
  const {g,j,frame}=setup();
  g.teleport(g.world.places.get('bell')!);
  const won=await j.change({type:'win'});g.accept(won.state);frame('use');
  assert.ok(g.festival.ringing&&g.activity&&!g.save.supper.invited);
  assert.equal(g.switchCharacter('egg'),false);
  assert.equal(g.festival.safeTravel('camp'),false);
  for(let i=0;i<122;i++)frame();
  g.checkpoint(true);await g.settle();
  const mid=await j.read();assert.ok(mid.won&&!mid.supper.invited&&!mid.supper.dinner);
  assert.ok(distance(mid.checkpoint,g.world.places.get('bell')!)<1.2);
  const reloaded=new Adventure(g.world,mid,j);
  reloaded.step(dt,neutral());
  assert.equal(reloaded.near?.id,'bell');assert.equal(reloaded.objective().id,'bell');
  for(let i=0;i<350;i++)frame();
  await g.settle();frame();
  assert.equal(g.signals.filter(e=>e.type==='bell').length,1);
  assert.deepEqual(g.signals.filter(e=>e.type==='listenTone').map(e=>e.value),[...score]);
  assert.equal(g.signals.filter(e=>e.type==='safeHome').length,4);
  assert.ok(!g.festival.ringing&&g.save.supper.invited&&g.save.picnic.dusk);
  assert.equal(g.near?.id,'table');assert.equal(g.objective().id,'table');
  frame('use');for(let i=0;i<110;i++)frame();
  g.checkpoint(true);await g.settle();
  const supper=await j.read();assert.ok(!supper.supper.dinner&&supper.supper.invited);
  const interrupted=new Adventure(g.world,supper,j);interrupted.step(dt,neutral());
  assert.equal(interrupted.near?.id,'table');assert.equal(interrupted.objective().id,'table');
  for(let i=0;i<1350;i++)frame();
  await g.settle();
  const heard=g.signals.filter(e=>e.type==='dialogue').map(e=>e.label.split('｜')[0]);
  assert.deepEqual(heard.slice(-6),['阿鼠','石鼓','奶蛋','阿斑','奶蛙','哞哞']);
  assert.equal(g.signals.filter(e=>e.type==='credits').length,1);
  assert.ok(!g.activity&&(await j.read()).supper.dinner);
  const fruit=g.save.fruit;
  frame('use');for(let i=0;i<56;i++)frame();
  frame('use');await g.settle();
  assert.equal(g.signals.filter(e=>e.type==='credits').length,2);
  assert.equal(g.save.fruit,fruit);assert.equal(g.activity,false);
});
test('十二人再次开席有独立的归灯对白，原有结局奖励不重领',async()=>{
  const {g,frame}=setup(true);
  const before=g.save.fruit;
  g.festival.startFeast();
  assert.equal(g.festival.reunion,true);
  for(let i=0;i<1410;i++)frame();
  await g.settle();
  const words=g.signals.filter(e=>e.type==='dialogue').map(e=>e.label);
  assert.deepEqual(words.map(w=>w.split('｜')[0]),['栗芽','石鼓','砂砾','石鼓','绯灯','奶蛙']);
  assert.match(words[5],/找不到家/);
  assert.equal(g.save.fruit,before);assert.ok(g.save.supper.dinner&&!g.festival.reunion);
});
test('点跳过敲钟依旧进晚饭，反复输入不写两次邀请',async()=>{
  const {g,j,frame}=setup();
  g.teleport(g.world.places.get('bell')!);
  g.accept((await j.change({type:'win'})).state);
  frame();frame('bowl');
  assert.ok(g.festival.ringing);
  for(let i=0;i<60;i++)frame();
  frame('use');frame('use');await g.settle();
  assert.equal(g.signals.filter(e=>e.type==='travel').length,1);
  assert.ok(g.save.supper.invited&&!g.save.supper.dinner);
  assert.ok(!g.festival.ringing&&!g.festival.feast);
});
test('阿斑手镜优先正前方，只在近身缠斗且身前无目标时转身',()=>{
  const {g,e}=setup();
  g.teleport({x:4,z:420});g.hero.yaw=0;
  e.x=4;e.z=417;e.mode='pursue';
  assert.equal(g.combat.aimed(12)?.id,'boss');
  e.z=415;assert.equal(g.combat.aimed(12),undefined);
  e.z=417;e.mode='idle';assert.equal(g.combat.aimed(12),undefined);
  e.mode='pursue';
  const other=g.foes.find(v=>v.kind==='beast')!;
  Object.assign(other,{x:4,y:g.hero.y,z:428,mode:'pursue'});
  assert.equal(g.combat.aimed(12)?.id,other.id);
});
test('旧路线的已取得石头补齐对应机关，保留尚未开始的主线结尾',()=>{
  const before=initial();before.stones=['crag','wind'];before.fruit=9;
  Reflect.deleteProperty(before,'picnic');Reflect.deleteProperty(before,'supper');
  const saved=sequence(before,[{type:'checkpoint',elapsed:1,combat:0,x:1,z:1}]);
  assert.equal(saved.supper.wind,true);assert.deepEqual(saved.supper.spouts,outlets);
  assert.equal(saved.supper.heard,false);assert.equal(saved.supper.dinner,false);
  assert.equal(saved.fruit,9);assert.equal(saved.picnic.pet,-1);
});
test('磨坊三只碗可以乱序旋转，水泡只接最上游，水流经过的碗不再倒转',()=>{
  let s=initial();
  assert.equal(applyChange(s,{type:'orient',index:1,water:true}).ok,false);
  s=sequence(s,[{type:'orient',index:2},{type:'orient',index:2},{type:'orient',index:0}]);
  assert.equal(flow(s.supper),1);assert.equal(applyChange(s,{type:'orient',index:0}).ok,false);
  s=sequence(s,[{type:'orient',index:1,water:true}]);assert.equal(flow(s.supper),3);
  assert.deepEqual(s.supper.spouts,outlets);
});
test('走调时保留可复用的第一拍，最后一铃按实际唱歌进度提示',()=>{
  let s=initial();assert.equal(applyChange(s,{type:'note',voice:0}).ok,false);
  s=sequence(s,[{type:'readMusic'},{type:'note',voice:0},{type:'note',voice:0}]);
  assert.equal(s.supper.song,1);assert.equal(s.supper.mistakes,1);
  s=sequence(s,[{type:'chime',id:'chime-east'}]);
  const west={type:'chime' as const,id:'chime-west'};
  assert.match(applyChange(s,west).note,/回家歌/);
  s=sequence(s,score.slice(1).map(voice=>({type:'note',voice})));
  assert.match(applyChange(s,west).note,/唤醒苔林石/);
  assert.equal(sequence(s,[west,{type:'stone',id:'grove'}]).stones.length,1);
});
test('修桥的两条路线可交叉，先修好再送汤不会多发山藤，记录不重复发奖',()=>{
  let s=sequence(initial(),[{type:'parcel'},{type:'serve'},{type:'bridge'}]);
  assert.ok(s.groveBridge);assert.equal(s.fiber,0);
  assert.equal(applyChange(s,{type:'serve'}).ok,false);
  s=sequence(initial(),[{type:'vine',id:'vine1'},{type:'vine',id:'vine3'},{type:'vine',id:'vine4'},{type:'bridge'},{type:'parcel'},{type:'serve'}]);
  assert.equal(s.fiber,0);assert.equal(s.fruit,3);
  const once=sequence(s,[{type:'record',seconds:36}]);
  assert.equal(applyChange(once,{type:'record',seconds:50}).ok,false);
  const twice=sequence(once,[{type:'record',seconds:31}]);
  assert.equal(twice.fruit,once.fruit);assert.equal(twice.supper.best,31);
});
test('聚餐不能早于敲响饭铃，石环与收据的体力奖励仅给一次',()=>{
  const {j}=setup();
  assert.equal(applyChange(j.state,{type:'invite'}).ok,false);
  const end=sequence(j.state,[{type:'win'}]);
  assert.equal(applyChange(end,{type:'dinner'}).ok,false);
  const s=sequence(end,[{type:'invite'},{type:'dinner'},{type:'memory',index:4},{type:'lookout'}]);
  assert.equal(maxStamina(s),138);
  for(const c of [{type:'invite'},{type:'dinner'},{type:'memory',index:4},{type:'lookout'}] as const)assert.equal(applyChange(s,c).ok,false);
});
test('结算时计入异步写盘中的行旅时间，完成或写失败都不丢不重复', async()=>{
  const {g,j,frame}=setup();for(let i=0;i<201;i++)frame();
  g.checkpoint(true);
  assert.ok(Math.abs(g.playedSeconds-201*dt)<1e-5);
  await g.settle();assert.ok(Math.abs(g.playedSeconds-201*dt)<1e-5);
  j.change=async()=>{throw Error('quota');};
  for(let i=0;i<60;i++)frame();
  g.checkpoint(true);await g.settle();assert.ok(Math.abs(g.playedSeconds-261*dt)<1e-5);
});
test('滑翔、孤台落地和攀爬的提示对准动作，落地不再提示收翼',()=>{
  const {g}=setup(),wind=g.world.places.get('wind')!;
  g.teleport(wind);g.hero.mode='glide';
  assert.match(actionClue(g,wind),/收翼/);
  g.hero.mode='ground';assert.match(actionClue(g,wind,true),/唤醒/);
  g.hero.mode='climb';assert.match(actionClue(g,g.world.places.get('launch')!),/向前爬/);
});
test('鼓印同时挡下多段爆发，不可隔空按印。贴近按 F、金拍招架都能破印',async()=>{
  const {g,e,frame}=setup();
  g.teleport({x:e.x,z:e.z-1.65});
  g.harm(e,5000,0);g.harm(e,3000,0);
  assert.ok(Math.abs(e.health-e.max*.67)<1e-5);assert.equal(g.drum.pads.length,2);
  assert.equal(g.drum.respond(g.drum.nearest,'step'),false);
  const first=g.drum.nearest!;g.teleport(first);frame('use');
  assert.equal(g.drum.pads.length,1);assert.equal(g.drum.respond(first,'step'),false);
  g.teleport({x:e.x,z:e.z+1.6});Object.assign(e,{mode:'tell',attack:'swipe',clock:.21});
  assert.ok(answerBeat(g));assert.equal(g.drum.shielded,false);assert.equal(e.mode,'exposed');
  g.harm(e,5000,0);assert.ok(Math.abs(e.health-e.max*.34)<1e-5);
  assert.equal(g.drum.pads.length,3);assert.equal(g.save.won,false);
  for(const p of [...g.drum.pads]){g.teleport(p);frame('use');}
  g.harm(e,5000,0);await g.settle();assert.ok(g.save.won);
});
test('让石鼓朝亮圈冲锋可撞响鼓印，撤出钟庭重置本轮',()=>{
  const {g,e}=setup();
  g.teleport(g.drum.circles[0]);g.harm(e,500,0);g.enemies(dt);
  assert.equal(e.attack,'charge');
  for(let i=0;i<147;i++)g.enemies(dt);
  assert.equal(g.drum.pads.length,1);
  g.teleport({x:e.origin.x,z:e.origin.z-20});
  for(let i=0;i<245;i++)g.enemies(dt);
  assert.equal(e.health,e.max);assert.ok(!g.drum.shielded);
  g.harm(e,500,0);assert.equal(g.drum.pads.length,2);
});
test('饭后切磋不重发破关奖励，存档写入不提前杀死首领，离开可重新开战',async()=>{
  const {g,e,frame}=setup(true);const old=g.save.fruit;
  g.teleport(g.world.places.get('bell')!);frame('use');assert.ok(g.drum.encore);
  g.saveParty();await g.settle();assert.notEqual(e.mode,'down');
  for(let i=0;i<2;i++){
    g.harm(e,e.max*3,0);
    for(const p of [...g.drum.pads]){g.teleport(p);frame('use');}
  }
  g.harm(e,5000,0);await g.settle();
  assert.ok(g.save.picnic.encore>0);assert.equal(g.save.fruit,old);
  assert.ok(g.save.won&&g.save.supper.dinner&&!g.drum.encore);assert.equal(e.mode,'down');
  g.teleport(g.world.places.get('bell')!);frame('use');assert.ok(g.drum.encore);
  g.teleport({x:e.origin.x,z:e.origin.z-22});for(let i=0;i<250;i++)frame();
  assert.ok(!g.drum.encore);assert.equal(e.mode,'down');
});
test('炉火保留余温，失手或离开不扣食材，成功上桌只扣一份',async()=>{
  const {g,j,frame}=setup();
  const p=g.world.places.get('stove0')!;g.teleport({x:p.x,z:p.z-1.5});
  frame('use');assert.equal(g.kitchen.phase,'choose');frame('use');
  assert.equal(g.kitchen.phase,'heat');
  g.kitchen.held=true;for(let i=0;i<250;i++)frame();
  assert.equal(g.kitchen.phase,'result');assert.equal(g.save.fruit,1);
  frame('jump');assert.equal(g.kitchen.active,false);
  frame('use');frame('use');
  for(let i=0;i<960&&g.kitchen.active&&g.kitchen.round<3;i++){
    const k=g.kitchen;k.held=k.heat<k.target-.05;
    if(k.error<.031)frame('use');else frame();
  }
  await g.settle();const state=await j.read();
  assert.equal(state.picnic.meal,1);assert.equal(state.picnic.soups[1],3);assert.equal(state.fruit,0);
});
test('野炊、宠物、飞跃奖励不会因刷新重复发放或负库存',()=>{
  const s=initial();const fish={type:'cook' as const,dish:2,stars:3};
  assert.equal(applyChange(s,fish).ok,false);
  const p=sequence(s,[{type:'catch',species:0,weight:fishKinds[0].min},fish,{type:'rescue',id:0},{type:'bounce',route:1,stars:2}]);
  assert.equal(p.fruit,4);assert.equal(p.picnic.pet,0);assert.equal(p.picnic.fish,0);
  for(const c of [fish,{type:'rescue',id:0},{type:'pet',id:1},{type:'bounce',route:1,stars:1},{type:'cook',dish:9,stars:5}] as const)assert.equal(applyChange(p,c).ok,false);
  assert.equal(sequence(p,[{type:'bounce',route:1,stars:3}]).fruit,p.fruit);
});
test('三条琴菇路线全程有通行空间、按最高点各得三铃，半途可转滑翔',async()=>{
  for(let i=0;i<3;i++){
    const {g,frame}=setup(),route=g.world.data.bounces[i];
    g.teleport(route[0]);frame('use');assert.ok(g.springs.active);
    for(let j=0;j<400&&g.springs.active;j++){
      if(g.springs.ready)frame('bowl');else frame();
      const h=g.hero;
      const collision=g.world.nearby(h.x,h.z).find(p=>solidAt(p,h.y)&&distance(h,p)<p.c+.24);
      assert.ok(!collision,'路线 '+i+' 第 '+j+' 步 '+collision?.k);
      assert.ok(h.y>=g.world.ground(h.x,h.z)-.01);
    }
    await g.settle();
    assert.equal(g.save.picnic.jumps[i],3);assert.ok(distance(g.hero,route[3])<.01);
    g.teleport(route[0]);frame('use');frame();frame('jump');assert.equal(g.hero.mode,'glide');
    assert.ok(!g.springs.active);
  }
});
test('护送跑得过远会吓到小獭，近处敲碗才会再跟随，交给窝时只发一次奖励',async()=>{
  const {g,frame}=setup();const k=g.wildlife.kits[0];g.teleport(k);frame();frame('bowl');
  assert.equal(g.wildlife.guiding,0);g.teleport({x:k.x,z:k.z+17});
  for(let i=0;i<52;i++)frame();
  assert.equal(g.wildlife.frightened,true);assert.equal(g.wildlife.call(),false);
  g.teleport({x:k.x+1,z:k.z});frame('bowl');assert.equal(g.wildlife.frightened,false);
  const den=g.wildlife.den;g.teleport(den);g.wildlife.interact(den);await g.settle();
  assert.equal(g.save.picnic.rescued.length,0);
  Object.assign(k,den,{id:0});g.wildlife.frightened=false;g.wildlife.interact(den);await g.settle();
  assert.deepEqual(g.save.picnic.rescued,[0]);assert.equal(g.save.picnic.pet,0);
  const total=g.save.fruit;g.wildlife.interact(den);await g.settle();
  assert.equal(g.save.picnic.pet,-1);assert.equal(g.save.fruit,total);
});
