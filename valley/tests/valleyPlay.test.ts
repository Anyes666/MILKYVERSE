import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {Valley,distance,railLimit,waterY,type WorldData} from '../src/world.ts';
import {MemoryJournal,initial,applyChange,maxStamina} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {partyOrder,characters} from '../src/characters.ts';
import {canWear,healFriends,newCharm} from '../src/charms.ts';
import {picnicState} from '../src/picnic.ts';
import {journalName,markerFor,returnToGame,journeySlot} from '../src/journeySlot.ts';
import {contactGap} from '../src/enemy.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')) as WorldData;
const dt=1/60;
function setup(){
  const j=new MemoryJournal();
  j.state.party=normalizeParty({unlocked:[...partyOrder],order:[...partyOrder]});
  const g=new Adventure(new Valley(data),structuredClone(j.state),j);
  const frame=(...keys:Key[])=>{
    const input=neutral();keys.forEach(k=>input.press.add(k));g.step(dt,input);
  };
  return {g,j,frame};
}
test('碗舟往返五道急弯与十四盏灯，合拍、跃浪、首次奖励，记录不回退',async()=>{
  const {g,j,frame}=setup(),s=g.sail;
  const fruit=j.state.fruit;
  for(const [lap,port] of [0,1,0].entries()){
    const departure=g.world.places.get('dock'+port)!,arrival=g.world.places.get('dock'+(1-port))!;
    if(lap===0)g.teleport(departure);
    frame();assert.equal(g.near?.id,departure.id);frame('use');assert.equal(s.port,port);
    for(let tick=0;s.active&&tick<3000;tick++){
      const c=neutral(),eddy=s.board.eddies[s.hazard];
      c.x=Math.max(-1,Math.min(1,((s.ahead?.lane??0)-s.lane)*1.3));c.z=1;
      if(s.ready)c.press.add('bowl');
      if(eddy&&eddy.s-s.along<4.5)c.press.add('jump');
      g.step(dt,c);
    }
    await g.settle();
    assert.equal(s.active,false);assert.equal(s.perfect,14);assert.equal(s.misses,0);
    assert.equal(s.hazard,5);assert.equal(s.total,14);assert.ok(distance(g.hero,arrival)<1);
    assert.equal(j.state.fruit,fruit+2*Math.min(lap+1,2));assert.equal(j.state.picnic.lamps[port],14);
    assert.equal(distance(j.state.checkpoint,g.hero),0);
  }
  assert.deepEqual(j.state.picnic.voyages,[2,1]);assert.deepEqual(j.state.picnic.perfect,[14,14]);
  const replay=applyChange(j.state,{type:'sail',port:0,lamps:0,perfect:0,seconds:32});
  assert.ok(replay.ok);assert.equal(replay.state.picnic.rowing[0],j.state.picnic.rowing[0]);
  assert.equal(replay.state.picnic.lamps[0],14);assert.equal(replay.state.fruit,j.state.fruit);
  assert.equal(applyChange(j.state,{type:'sail',port:0,lamps:1,perfect:2,seconds:5}).ok,false);
});
test('碗舟半途退出不发奖，不操作也能抵达但会错过灯、在返程打转',async()=>{
  const {g,j,frame}=setup(),dock=g.world.places.get('dock0')!;
  g.teleport(dock);frame();frame('use');
  for(let i=0;i<600;i++)frame();
  assert.ok(g.sail.along>36);frame('dodge');await g.settle();
  assert.ok(!g.activity);assert.ok(distance(g.hero,dock)<1);assert.deepEqual(j.state.picnic.voyages,[0,0]);
  const fruit=j.state.fruit;
  for(let port=0;port<2;port++){
    frame();frame('use');
    for(let i=0;i<3700&&g.activity;i++)frame();
    await g.settle();assert.equal(g.activity,false);
    if(port===1)assert.ok(g.sail.misses>0);
    assert.equal(g.sail.perfect,0);assert.ok(g.sail.total<8);assert.equal(j.state.fruit,fruit);
  }
  assert.deepEqual(j.state.picnic.voyages,[1,1]);
});
test('同台双影舞错拍保留原始脚步，重新应答成功只加一次上限与蜜果',async()=>{
  const {g,j,frame}=setup(),p=g.world.places.get('echo0')!,song=g.duo;
  const stamina=maxStamina(j.state),fruit=j.state.fruit;
  for(let round=0;round<2;round++){
    g.teleport(p);frame();frame('use');assert.equal(song.stage,0);
    for(const [blue] of song.sequence){
      g.teleport(blue);
      for(let t=0;t<22;t++)frame();
      frame('bowl');
    }
    const saved=song.steps.map(step=>({...step}));
    assert.equal(song.part,'rewind');
    if(!round){
      for(let t=0;t<320;t++)frame();
      assert.equal(song.part,'retry');frame('use');
      assert.deepEqual(song.steps,saved);assert.equal(song.tries,2);
    }
    while(song.part==='rewind')frame();
    for(const [blue,gold] of song.sequence){
      g.teleport(gold);
      for(let t=0;t<300&&song.clock<song.marks[song.index]+.1;t++)frame();
      assert.ok(song.inBeat);assert.ok(song.near);assert.ok(distance(song.double,blue)<.12);
      frame('bowl');
    }
    await g.settle();
    assert.ok(!song.active);assert.equal(song.steps.length,0);assert.equal(song.marks.length,0);
    assert.ok(j.state.picnic.tracks[0]>0);assert.equal(maxStamina(j.state),stamina+4);assert.equal(j.state.fruit,fruit+2);
  }
});
test('信物正确解锁，篡改和条件不足时不能佩戴，取下和佩戴跨读档保留',async()=>{
  const {g,j}=setup(),locked=picnicState();
  assert.equal(picnicState({charm:2}).charm,0);
  for(const id of [1,2,3,4,5,1.5,NaN])assert.equal(g.wear(id),false);
  const awards=[
    {catches:[1]},{jumps:[2]},{tracks:[3.2]},{flies:[0,1,2]}
  ];
  for(const [i,item] of awards.entries()){
    const got=picnicState(item);assert.ok(canWear(got,i+1));assert.ok(newCharm(locked,got));
    assert.deepEqual(newCharm(got,got),undefined);
  }
  assert.ok(canWear(picnicState({voyages:[1,0],lamps:[8,0]}),1));
  assert.ok(canWear(picnicState({duets:60}),3));assert.ok(canWear(picnicState({rescued:[0,2,1]}),4));
  assert.equal(canWear(picnicState({rescued:[1,1,1]}),4),false);
  g.commit('spring',{type:'bounce',route:0,stars:2});await g.settle();
  assert.equal(g.signals.filter(s=>s.type==='keepsake').length,1);
  assert.ok(g.wear(2));await g.settle();
  const load=()=>new Adventure(new Valley(data),structuredClone(j.state),j);
  assert.equal(load().save.picnic.charm,2);
  assert.ok(g.wear(-1));await g.settle();assert.equal(load().save.picnic.charm,-1);
});
test('游鱼扣省体力和冷却，竹风车滑翔耗力减半，晚萤结不复活候补',()=>{
  const {g,frame}=setup();g.save.picnic=picnicState({catches:[1],charm:1});
  const prev=g.hero.stamina;
  frame('dodge');assert.equal(g.dodging,.62);assert.ok(g.hero.stamina>=prev-7&&g.hero.stamina<prev-6);
  function flight(charm:number){
    const f=setup();f.g.save.picnic=picnicState({jumps:[3],charm});
    const h=f.g.hero;h.y+=7;h.mode='glide';const initial=h.stamina;
    for(let tick=0;tick<60;tick++)f.frame();
    return initial-h.stamina;
  }
  assert.ok(Math.abs(flight(2)*2-flight(0))<.00001);
  const party=g.party.state;party.order=['frog','egg','aban'];g.save.picnic=picnicState({flies:[0,1,2],charm:4});
  party.members.egg.hp=0;party.members.aban.hp=characters.aban.hp-2;
  party.members.frog.hp=62;party.members.mouse.hp=60;healFriends(g);
  assert.equal(party.members.frog.hp,69);assert.equal(party.members.aban.hp,characters.aban.hp);
  assert.equal(party.members.egg.hp,0);assert.equal(party.members.mouse.hp,60);
});
test('双影扣交棒一击在 0.28 秒后落地，触发水印，冷却内不能叠加',()=>{
  const {g,frame}=setup(),e=g.foes[0];
  g.save.picnic=picnicState({duets:60,charm:3});
  g.teleport({x:e.x,z:e.z-2.61});frame();assert.ok(g.inBattle);
  const old=e.health;assert.ok(g.switchCharacter('mouse'));assert.equal(g.relay.owner,'frog');
  for(let i=0;i<16;i++)frame();assert.equal(e.health,old);
  frame();assert.ok(e.health<old);assert.ok(e.wetUntil>g.now);
  const now=e.health;g.relay.begin('mouse');
  for(let i=0;i<20;i++)frame();assert.equal(e.health,now);assert.equal(g.relay.owner,'frog');
});
test('溪谷守护兽收招后双方自动让开，奶蛙原地不动也不被裹在模型里',()=>{
  const {g,frame}=setup(),e=g.foes.find(f=>f.id==='warden')!;
  g.save.rift=true;g.teleport(e);e.mode='recover';e.clock=1;
  for(let i=0;i<22;i++)frame();
  assert.ok(distance(e,g.hero)>=contactGap(e)-.000001);
  const v=neutral();v.x=(e.x-g.hero.x)/distance(e,g.hero);v.z=(e.z-g.hero.z)/distance(e,g.hero);v.sprint=true;
  for(let i=0;i<25;i++)g.step(dt,v);
  assert.ok(distance(e,g.hero)>=contactGap(e)-.000001);
});
test('吊桥两岸中线和贴近绳边各 7 个位置，持续直行 19 米不滑进河底',()=>{
  for(const sign of [-1,1])for(const dz of [0,-.89,.89,-1.4,1.4,-1.72,1.72]){
    const {g,j}=setup(),b=data.bridge;
    g.save.groveBridge=j.state.groveBridge=true;
    g.teleport({x:b.x+sign*9.4,z:b.z+dz});g.target=sign<0?'launch':'score';
    const c=neutral();c.x=-sign;c.sprint=true;
    for(let i=0;i<217;i++){
      g.step(dt,c);
      if(Math.abs(g.hero.x-b.x)<6.6){
        assert.ok(g.hero.y>waterY(g.hero.z)+2);
        assert.ok(Math.abs(g.hero.z-b.z)<=railLimit+.001);
        assert.equal(g.objective().id,'crossing');
      }
    }
    assert.ok(sign*(g.hero.x-b.x)<-8);
  }
});
test('旅程编号兼容旧档，测试地址不可写入正式旅程，手选路径过滤过期地标',()=>{
  const q=(raw:string)=>new URLSearchParams(raw);
  assert.equal(journalName(q('')),'milkwa.echo-valley.v1');
  assert.equal(journalName(q('journey=2')),'milkwa.echo-valley.v1.journey2');
  assert.equal(journeySlot(q('journey=unknown')),1);
  assert.equal(journalName(q('trial=play&journey=3&slot=..@@')),'milkwa.echo-valley.qa.play');
  for(const trial of ['frames','profile','egl','other','..@@','']){
    const key=journalName(q('trial='+trial+'&journey=3&slot=xx'));
    assert.match(key,/^milkwa\.echo-valley\.qa\.[a-z]+\.xx$/);
    assert.notEqual(key,journalName(q('trial=play&slot=xx')));
  }
  assert.equal(returnToGame('/game/',q('trial=play&slot=x&journey=3')),'/game/?journey=3');
  const map=new Valley(data).places;
  assert.equal(markerFor('camp',map),'camp');assert.equal(markerFor('bridge',map),'bridge');
  assert.equal(markerFor('stale',map),null);assert.equal(markerFor('__proto__',map),null);
  assert.equal(applyChange(initial(),{type:'wear',id:2}).ok,false);
});
