import test from 'node:test';
import assert from 'node:assert/strict';
import {introParty,rest,type Orders,type Rider} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {partyOrder,type CharacterId} from '../../src/characters.ts';
import {create,type Watch} from '../../src/voyage/watch/rules.ts';
import {pace} from '../../src/voyage/watch/route.ts';
import {gold,reaches,spawn,type Signal} from '../../src/voyage/watch/threats.ts';
import {cast,talent} from '../../src/voyage/watch/moves.ts';
import {pilot} from './watch.ts';

function cycle(w:Watch,input:Orders){
  const before=w.light.z;
  w.step(input);w.sounds.length=0;
  assert.ok(w.light.z>=before&&w.light.z-before<=pace+1e-9);
}
function finish(w:Watch){
  let previous=rest();
  while(w.status==='playing'&&w.ticks<w.leg.span+4800){
    const p=pilot(w);
    assert.equal(p.press,p.act&&!previous.act);
    assert.equal(p.cast,p.skill&&!previous.skill);
    assert.equal(p.evade,p.dash&&!previous.dash);
    for(const guest of w.guests){
      assert.ok(guest.z<=w.light.z+5.85+1e-8,'提示开始时必须能到达救援点');
    }
    assert.ok(Math.hypot(p.x,p.z)<1.00001);
    cycle(w,p);previous=p;
  }
  assert.equal(w.status,'clear',JSON.stringify(w.probe()));
  assert.ok(w.ticks>=w.leg.span);
  assert.equal(w.rescued,w.count);
  assert.equal(w.meter().progress,1);
  assert.equal(w.defeated,w.stations.reduce((n,s)=>n+s.attack.length,0));
  const saved=w.probe();cycle(w,rest());assert.deepEqual(w.probe(),saved);
}
test('守夜 · 48 站原编队及轮换队伍，合法输入走完全程',()=>{
  for(const preset of [true,false]){
    let steps=0,bound=0,max=0,counters=0,links=0,saved=0;
    for(let station=1;station<=48;station++){
      const party:readonly Rider[]=preset?introParty:Array.from({length:4},(_,i)=>({
        id:partyOrder[(4*station+i)%partyOrder.length],rank:station%2?20:0,style:i%2?'haven':'ember'
      }));
      const leg=makeLeg(station,'watch',party,preset?0:station%2?1:2);
      const w=create(leg);
      finish(w);steps+=w.ticks;bound+=leg.span;max=Math.max(max,w.ticks-leg.span);
      counters+=w.counters;links+=w.links;saved+=w.rescued;
    }
    assert.ok(links>0&&counters>0);
    console.log({preset,steps,bound,max,counters,links,saved});
  }
});
test('守夜 · 夜渡实际开局队、剧情换队及近战、远程队，全部 48 站 × 三个选择',()=>{
  const batch=(ids:CharacterId[]):Rider[]=>ids.map(id=>({id,rank:0,style:'haven'}));
  let count=0,worst=0;
  for(let station=1;station<=48;station++){
    const index=makeLeg(station,'watch').index;
    const rosters=[batch(['frog','sunny','shiori','milu']),
      batch([0,1,2,3].map(i=>partyOrder[(station*8+index+i*5)%21])),
      batch(['mouse','dune','egg','verna']),batch(['frost','mio','moss','serenna']),introParty];
    for(const choice of [0,1,2] as const)for(const party of rosters){
      const w=create(makeLeg(station,'watch',party,choice));
      finish(w);count++;
      worst=Math.max(worst,w.ticks-w.leg.span);
    }
  }
  assert.equal(count,720);console.log({count,worst});
});
test('守夜 · 原地不动、推住前进并连按，均无法越过两侧救援',()=>{
  for(const station of [1,16,32,48]){
    const leg=makeLeg(station,'watch'),w=create(leg);
    for(let i=0;i<=leg.span;i++)cycle(w,rest());
    assert.equal(w.light.z,0);
    for(let i=0;i<=leg.span;i++)cycle(w,{...rest(),act:true,z:1,skill:true,dash:true,
      cast:i===0,press:i===0,evade:i===0});
    assert.equal(w.status,'playing');assert.ok(w.rescued<w.count);
  }
});
test('守夜 · 熄灯后回到蓝碗旁接火，沿原路继续',()=>{
  const w=create(makeLeg(1,'watch'));
  while(w.ticks<2400&&w.hp)cycle(w,{...rest(),z:1});
  assert.equal(w.hp,0);
  const at=w.light.z;
  for(let k=0;k<120;k++)cycle(w,rest());
  assert.equal(w.light.z,at);
  finish(w);
  assert.ok(w.relights>=1);assert.equal(w.meter().stars,1);
});
test('守夜 · 圆形和冲线预警边界，最后一帧的金圈反击',()=>{
  const cell:Signal={kind:'wing',x:2,z:0,from:{x:-2,z:0},radius:1,line:true,time:30,total:78,gold:29};
  assert.ok(reaches(cell,{x:0,z:1})&&reaches(cell,{x:3,z:0}));
  assert.ok(!reaches(cell,{x:-3.01,z:0})&&!reaches(cell,{x:0,z:1.01}));
  assert.ok(!reaches({...cell,line:false},{x:0,z:0}));
  assert.equal(gold(cell),false);cell.time--;assert.equal(gold(cell),true);
  const w=create(makeLeg(1,'watch'));
  while(!w.foes.length&&w.ticks<600)cycle(w,{...rest(),z:.35});
  while(w.foes[0]?.tell?.time!==1&&w.ticks<1200)cycle(w,rest());
  assert.ok(w.canCounter);
  cycle(w,{...rest(),dash:true,evade:true});
  assert.equal(w.counters,1);assert.equal(w.hp,w.capacity);
});
test('守夜 · 防守战技跨人保留，换人回声沿原动作重演',()=>{
  const w=create(makeLeg(1,'watch'));
  cycle(w,{...rest(),slot:2});
  const start=w.pose();
  cycle(w,{...rest(),skill:true,cast:true});
  for(let i=0;i<46;i++)cycle(w,{...rest(),z:.4});
  assert.ok(w.coat>0&&w.cool[2]>0);
  cycle(w,{...rest(),slot:1});
  assert.equal(w.slot,1);assert.deepEqual(w.echo(),start);
  assert.ok(w.coat>0&&w.cool[2]>0);
  cycle(w,{...rest(),slot:3});assert.equal(w.slot,1);
});
// Controlled combat fixtures only. Full runs above never set world state.
function encounter(first:CharacterId){
  const group=[first,...partyOrder.filter(id=>id!==first).slice(0,3)];
  const w=create(makeLeg(48,'watch',group.map(id=>({id,style:'haven',rank:0}))));
  const foe=spawn(w.leg,w.light,'shell',1,0,true);
  foe.x=w.lead.x-.79;foe.z=w.lead.z+.87;
  w.foes=[foe];
  return {w,foe};
}
test('守夜 · 二十一人各有战技响应，潮湿能拓展冻结和折光',()=>{
  assert.deepEqual(new Set(Object.keys(talent)),new Set(partyOrder));
  for(const id of partyOrder){
    const {w,foe}=encounter(id);
    cast(w);
    assert.ok(foe.life<foe.max||w.coat>0,'战技未命中或护灯 '+id);
  }
  const dry=encounter('frost'),wet=encounter('frost');
  wet.foe.wet=100;cast(wet.w);cast(dry.w);
  assert.ok(wet.foe.ice>dry.foe.ice);
  const normal=encounter('aban'),prism=encounter('aban');
  prism.foe.wet=100;cast(prism.w);cast(normal.w);
  assert.ok(prism.foe.life<normal.foe.life);
  assert.equal(prism.foe.wet,0);
});
test('守夜 · 同一个人不能拆信，换人后小满照常追击',()=>{
  const {w,foe}=encounter('shiori');
  cast(w);w.hit(foe,4,w.slot);assert.equal(foe.seal,w.slot);
  cycle(w,{...rest(),slot:1});
  const hp=foe.life;
  w.hit(foe,4,w.slot);assert.equal(foe.seal,-1);assert.ok(foe.life<hp-4);
  const team=encounter('aster');
  cast(team.w);
  const before=team.foe.life;
  cycle(team.w,{...rest(),slot:1});
  for(let i=0;i<60;i++)cycle(team.w,rest());
  assert.equal(team.w.cat,undefined);assert.ok(team.foe.life<before-41);
});

function lampWarning(station:number,time:number){
  const w=create(makeLeg(station,'watch',[introParty[2],introParty[0],introParty[1],introParty[3]]));
  const foe=spawn(w.leg,w.light,'mortar',1,0,false);
  foe.tell={...w.light,from:{x:foe.x,z:foe.z},kind:foe.kind,line:false,radius:2,time,total:77,gold:28};
  w.foes=[foe];
  return {w,foe};
}
const pressLamp={...rest(),skill:true,cast:true};
test('守夜 · 米露按危险亮起橡果，远处空圈不能开金网，早按或长按只能开普通盾',()=>{
  const {w,foe}=lampWarning(35,29);
  assert.equal(w.fear,2);
  foe.tell!.x+=12;foe.tell!.time=2;assert.equal(w.fear,1);
  foe.tell!.x=w.light.x;foe.tell!.time=29;
  cycle(w,pressLamp);
  for(let i=0;i<10;i++)cycle(w,{...rest(),skill:true});
  assert.ok(w.coat>26&&w.coat<64);assert.equal(w.miracles,0);
  const held=lampWarning(35,25).w;
  for(let i=0;i<10;i++)cycle(held,{...rest(),skill:true});
  assert.equal(held.miracles,0);assert.ok(held.coat>0&&held.coat<64);
});
test('守夜 · 金圈最后一帧能打断普攻救灯，过山后大盾扩大，换人保盾，冷却不能重开',()=>{
  for(const station of [34,35,48]){
    const {w,foe}=lampWarning(station,2);
    const far=spawn(w.leg,w.light,'wing',1,1,false);
    far.x=w.light.x+4.8;far.z=w.light.z;w.foes.push(far);
    cycle(w,{...rest(),act:true,press:true});
    assert.equal(w.fear,3);assert.match(w.meter().hint,/战技/);
    cycle(w,pressLamp);
    assert.equal(w.hp,w.capacity);assert.equal(foe.tell,undefined);
    assert.equal(w.coat,station<35?64:80);
    assert.equal(far.life<far.max,station>=35);
    assert.equal(w.counters,1);assert.equal(w.miracles,1);
    assert.equal(w.pose().clip,'Burst');assert.ok(w.cool[0]>0);
    cycle(w,rest());foe.tell={...w.light,from:{x:foe.x,z:foe.z},kind:foe.kind,line:false,radius:2,time:1,total:77,gold:28};
    assert.equal(w.fear,3);assert.equal(w.readyLamp,false);
    cycle(w,pressLamp);assert.equal(w.miracles,1);
    cycle(w,{...rest(),slot:1});assert.equal(w.slot,1);assert.ok(w.coat&&w.canopy);
    for(let i=0;i<60;i++)cycle(w,rest());
    assert.equal(w.canopy,0);
  }
});
test('守夜 · 米露看见岸边乘客遇险也能开盾，救援仍要亲自接人',()=>{
  const {w,foe}=lampWarning(35,6);
  const guest={x:-4.5,z:w.light.z+3,aboard:false,name:'蛋壳'};
  w.current.guests.push(guest);
  Object.assign(foe.tell!,{x:guest.x,z:guest.z,radius:1});
  assert.ok(!reaches(foe.tell!,w.light)&&!reaches(foe.tell!,w.lead));
  assert.equal(w.fear,3);cycle(w,pressLamp);
  assert.equal(w.miracles,1);assert.ok(foe.life<foe.max);
  assert.equal(w.rescued,0);assert.ok(!guest.aboard);
});
test('守夜 · 错过金圈照常受伤，第九章未编米露也能主动闪身借盾',()=>{
  const missed=lampWarning(35,1).w;
  cycle(missed,rest());assert.ok(missed.hp<missed.capacity);assert.equal(missed.coat,0);
  const team:Rider[]=(['frog','egg','mouse','aban'] as const).map(id=>({id,rank:0,style:'haven'}));
  for(const station of [32,33,35,37]){
    const w=create(makeLeg(station,'watch',team));
    const f=spawn(w.leg,w.light,'mortar',1,0,false);
    f.tell={...w.light,from:{x:f.x,z:f.z},kind:f.kind,line:false,radius:2,time:1,total:77,gold:28};
    w.foes=[f];
    assert.equal(w.fear,0);
    cycle(w,{...rest(),dash:true,evade:true});
    assert.equal(w.counters,1);assert.equal(w.hp,w.capacity);
    assert.equal(w.coat,station===33?8:station===35?14:0);
  }
});
