import assert from 'node:assert/strict';
import test from 'node:test';
import {rest,type Orders,type Rider} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {fireLimit,opening,pickupRadius,Pursuit} from '../../src/voyage/watch/pursuit.ts';
import {distance,pace} from '../../src/voyage/watch/route.ts';
import {create,type Watch} from '../../src/voyage/watch/rules.ts';
import {spawn} from '../../src/voyage/watch/threats.ts';
import {pilot} from './watch.ts';

const party:Rider[]=(['frog','sunny','shiori','milu'] as const).map(id=>({id,style:'haven',rank:0}));
const launch={...rest(),act:true,press:true},dash={...rest(),dash:true,evade:true};

// Controlled encounters for timing and hitbox edges. No elapsed wall time.
function incoming(station=1){
  const w=create(makeLeg(station,'watch',party));
  w.pursuit=new Pursuit(w.leg,w.light,w.weather,1,160);
  return w;
}
function waitFor(w:Watch,left:number){
  while(w.pursuit&&w.pursuit.left>left)w.step(rest());
  assert.equal(w.pursuit?.left,left);
}
test('守夜 · 绕过第一颗仍能拾下一颗，三格库存与十二点累计分开',()=>{
  const w=incoming();
  assert.equal(w.needTeam,2);assert.equal(w.needFire,12);
  const missed={x:-5,z:0},close={x:w.lead.x+pickupRadius-.001,z:w.lead.z};
  w.embers.splice(0,w.embers.length,missed,close);
  w.step(rest());
  assert.deepEqual(w.embers,[missed]);assert.equal(w.fire,1);
  w.embers.push({x:w.lead.x+pickupRadius+.001,z:w.lead.z});
  w.step(rest());assert.equal(w.kindled,1);
  for(let i=0;i<11;i++){
    w.embers.push({x:w.lead.x,z:w.lead.z});w.step(rest());
  }
  assert.equal(w.fire,fireLimit);assert.equal(w.kindled,12);
  assert.equal(w.needFire,0);assert.equal(w.needTeam,2);assert.equal(w.qualified,true);
  w.step(launch);
  assert.equal(w.fire,fireLimit-1);assert.equal(w.needFire,0);assert.equal(w.qualified,true);
});
test('守夜 · 长按不自动消耗，进金圈前一帧还能用火，进圈后只能贴身迎击',()=>{
  const w=incoming(),p=w.pursuit!;
  w.fire=1;
  for(let i=0;i<30;i++)w.step({...rest(),act:true});
  assert.equal(w.fire,1);assert.equal(w.counters,0);
  assert.match(w.meter().hint,/松开再点连击/);
  waitFor(w,p.window+1);
  assert.ok(w.canFire&&!w.canCounter&&distance(p,w.light)>p.radius);
  w.step(launch);assert.equal(w.pursuit,undefined);assert.equal(w.fired,1);
  assert.equal(w.fire,0);assert.equal(w.coat,12);assert.equal(w.needTeam,1);
  assert.equal(w.distance,0);assert.ok(w.sounds.includes('reveal'));
  const late=incoming();late.fire=1;
  waitFor(late,late.pursuit!.window);
  assert.ok(Math.abs(distance(late.pursuit!,late.light)-late.pursuit!.radius)<1e-8);
  assert.ok(late.canCounter&&!late.canFire);
  late.step(launch);assert.equal(late.fire,1);assert.ok(late.pursuit);
  waitFor(late,1);
  late.lead.x=late.light.x+late.pursuit!.radius;late.lead.z=late.light.z;
  assert.ok(late.canCounter);
  late.step({...dash,x:1});
  assert.equal(late.counters,1);assert.equal(late.returning,0);
  assert.equal(late.turned,1);assert.equal(late.missed,0);assert.equal(late.hp,late.capacity);
});
test('守夜 · 在金圈外缘接住还击前锋，贴碗才反击整队，换人后仍只回击一次',()=>{
  for(const close of [false,true]){
    const w=incoming(14);
    waitFor(w,close?1:w.pursuit!.window);
    assert.equal(w.pursuit!.close(w.light),close);
    w.step(dash);assert.equal(w.wideReturn,close);
    w.step({...rest(),slot:1});assert.equal(w.returning,0);
    const first=spawn(w.leg,w.light,'claw',1,0,false);
    const other=spawn(w.leg,w.light,'wing',-1,1,false);
    w.foes=[first,other];
    for(let i=0;i<12;i++)w.step(rest());
    assert.equal(first.life,first.max);
    for(let i=0;i<36;i++)w.step(rest());
    assert.equal(first.life,first.max-(close?40:29));
    assert.equal(other.life,other.max-(close?40:0));
    assert.equal(w.returning,-1);assert.equal(w.wideReturn,false);
  }
});
test('守夜 · 圈外闪身、冷却和漏防，不跳路、不灭最后一点火、不重复刷同一段',()=>{
  const w=incoming();
  waitFor(w,1);w.lead.x=w.light.x+w.pursuit!.radius+.001;w.lead.z=w.light.z;
  assert.equal(w.canCounter,false);
  w.step(dash);assert.equal(w.turned,0);assert.equal(w.missed,1);
  assert.equal(w.hp,w.capacity-3);
  for(let i=0;i<480;i++)w.step(rest());
  assert.equal(w.missed,1);assert.equal(w.distance,0);
  const noDash=incoming(47);waitFor(noDash,1);
  noDash.dodge=15;noDash.hp=2;noDash.shield(3);
  noDash.step(dash);assert.equal(noDash.turned,0);assert.equal(noDash.coat,0);
  assert.equal(noDash.hp,1);assert.equal(noDash.relights,0);
  const safe=incoming();waitFor(safe,1);safe.shield(9);safe.step(rest());
  assert.equal(safe.hp,safe.capacity);assert.equal(safe.coat,6);
});
test('守夜 · 换轨可截逆行灯，米露最后一刻开金网只计一次，回声留在碗边也能接住空车票',()=>{
  const metro=incoming(31);
  assert.ok(metro.canPass);metro.step({...rest(),slot:1});
  assert.equal(metro.returning,1);assert.equal(metro.turned,1);
  assert.equal(metro.pursuit,undefined);assert.equal(metro.counters,1);
  const hill=incoming(35);
  hill.step({...rest(),slot:3});assert.equal(hill.fear,2);
  waitFor(hill,1);assert.equal(hill.fear,3);
  hill.step({...dash,skill:true,cast:true});
  assert.equal(hill.miracles,1);assert.equal(hill.coat,80);
  assert.equal(hill.counters,1);assert.equal(hill.turned,1);assert.equal(hill.returning,-1);
  const echo=incoming(44);
  waitFor(echo,21);echo.step({...rest(),slot:2});
  echo.lead.z=echo.light.z+5.8;
  assert.equal(echo.guarding,echo.echo());assert.ok(echo.canCounter);
  echo.step(dash);assert.equal(echo.turned,1);assert.match(echo.meter().flash!,/回声护灯/);
});
test('守夜 · 短弯、乘客呼救前和观景弯不插入追灯',()=>{
  const w=create(makeLeg(1,'watch'));
  const gate={...w.stations[1],at:20};
  assert.ok(opening(w.leg,gate,1,w.light)>0);
  assert.equal(opening(w.leg,{...gate,at:3},1,w.light),0);
  assert.equal(opening(w.leg,{...gate,guests:[{x:4.5,z:8,aboard:false,name:'小手'}]},1,w.light),0);
  assert.equal(opening(w.leg,gate,4,w.light),0);
});
test('守夜 · 清完追兵可以停下来，沿路每次遇袭只结算一次',()=>{
  const w=create(makeLeg(1,'watch',party));
  while(w.index===0&&w.ticks<800)w.step(pilot(w));
  assert.equal(w.index,1);
  const at=w.distance;
  for(let i=0;i<480;i++)w.step(rest());
  assert.equal(w.pursuit,undefined);assert.equal(w.missed,0);assert.equal(w.distance,at);
  while(!w.pursuit&&w.ticks<1800)w.step(pilot(w));
  assert.ok(w.pursuit);
  const stop=w.distance;
  for(let i=0;i<720;i++)w.step(rest());
  assert.equal(w.missed,1);assert.equal(w.distance,stop);
  while(w.index===1&&w.ticks<3600)w.step(pilot(w));
  assert.equal(w.index,2);assert.equal(w.missed,1);
});

// Full routes below only send ordinary inputs. A forward nudge follows
// the moving bowl when already standing in the guard circle.
function onRoad(w:Watch,fire:boolean,previous:Orders){
  const o=pilot(w);
  if(w.pursuit){
    const spark=fire&&w.fetchable;
    const target=spark||{x:w.light.x,z:w.light.z+1.6};
    const x=target.x-w.lead.x,z=target.z-w.lead.z,d=Math.max(1,Math.hypot(x,z));
    o.x=x/d;o.z=z/d;
    if(!spark&&Math.hypot(o.x,o.z)<.2)o.z=.33;
    if(fire&&w.canFire)o.act=true;
    else if(w.canCounter&&!w.dodge)o.dash=true;
  }
  o.press=o.act&&!previous.act;o.cast=o.skill&&!previous.skill;o.evade=o.dash&&!previous.dash;
  return o;
}
test('守夜 · 48 站两条答复路线，金火先发或守圈反击均可带全乘客三星过关',()=>{
  const seen=new Set<number>();
  for(const fire of [false,true]){
    let trips=0,shots=0,catches=0,frames=0;
    for(const answer of [1,2] as const)for(let n=1;n<=48;n++){
      const w=create(makeLeg(n,'watch',party,n===1?0:answer));
      let previous=rest(),count=0,quiet=0;
      while(w.status==='playing'&&w.ticks<2*w.leg.span){
        const p=w.pursuit;
        if(p){
          assert.ok(!w.foes.length&&!w.guests.length);
          assert.equal(p.gold(w.light),p.left<=p.window);
          if(p.left===p.total){seen.add(p.kind);count++;}
          if(w.ticks%12===0)assert.ok(w.meter().hint.length<=23);
        }else if(!w.guests.length&&!w.foes.length)quiet++;
        const o=onRoad(w,fire,previous),before=w.distance;
        assert.ok(Math.hypot(o.x,o.z)<=1+1e-9);
        w.step(o);w.sounds.length=0;previous=o;
        assert.ok(w.distance>=before&&w.distance<=before+1);
        assert.equal(w.light.z,w.distance*pace);
      }
      assert.equal(w.status,'clear');assert.equal(w.distance,w.leg.span);
      assert.ok(w.ticks>=w.leg.span&&quiet>60);
      assert.equal(w.rescued,w.count);assert.equal(w.meter().stars,3);
      assert.equal(w.defeated,w.stations.reduce((total,g)=>total+g.attack.length,0));
      assert.ok(count>0);assert.equal(w.missed,0);
      assert.equal(w.fired+w.turned,count);assert.equal(w.returning,-1);
      assert.ok(fire?w.fired>0:w.turned===count);
      shots+=w.fired;catches+=w.turned;frames+=w.ticks;trips++;
    }
    console.log({fire,trips,shots,catches,frames});
  }
  assert.deepEqual([...seen].sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10,11]);
});
