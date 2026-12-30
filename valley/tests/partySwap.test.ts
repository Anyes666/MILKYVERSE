import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {Valley} from '../src/world.ts';
import {PartySwap} from '../src/partySwap.ts';
const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
function setup(){
  const j=new MemoryJournal();
  j.state.party=normalizeParty({unlocked:['frog','egg','ember','luna','gale'],order:['ember','frog','egg','luna'],active:'ember'});
  const s=new Adventure(world,structuredClone(j.state),j),queue=new PartySwap();
  s.teleport({x:127,z:282});
  const run=(count:number,skill=false)=>{
    for(let i=0;i<count;i++){
      const c=neutral();c.z=1;if(skill&&i===0)c.press.add('wave');
      s.step(1/60,c);queue.finishStep(s,1000*s.now);
    }
  };
  return {s,queue,run};
}
test('移动切换保持速度，最后 200 毫秒仅执行最后一个有效请求，不缩短冷却',()=>{
  const {s,queue:q,run}=setup();run(10);
  assert.ok(q.request(s,'frog',false,1000*s.now));const z=s.hero.z;
  assert.equal(s.hero.clip,'Run');
  assert.equal(q.request(s,'egg',false,s.now*1000),false);assert.equal(q.next,undefined);
  run(24);assert.equal(q.request(s,'egg',false,s.now*1000),false);assert.equal(q.next,'egg');
  run(3);q.request(s,'luna',false,s.now*1000);run(8);
  assert.equal(s.character,'frog');run(1);
  assert.equal(s.character,'luna');assert.equal(q.next,undefined);assert.ok(s.hero.z>z+1);
  assert.equal(s.hero.clip,'Run');
});
test('新菜单、同人再按、掉线、换队、倒下和活动都会清掉提前量',()=>{
  for(const reason of ['menu','same','stale','order','zero','active','ride','external','invalid']){
    const {s,queue:q,run}=setup();q.request(s,'frog',false,0);run(28);
    q.request(s,'luna',false,s.now*1000);assert.equal(q.next,'luna');
    switch(reason){
      case 'menu':q.clear();break;
      case 'same':q.request(s,'frog',false,s.now*1000);break;
      case 'stale':q.finishStep(s,s.now*1000+400);break;
      case 'order':s.party.configure(['ember','egg','frog','luna']);break;
      case 'zero':s.party.state.members.luna.hp=0;break;
      case 'active':s.deskBusy=true;break;
      case 'ride':Object.defineProperty(s,'activity',{value:true});break;
      case 'external':s.party.select('egg',true);break;
      case 'invalid':q.request(s,'gale',false,s.now*1000);break;
    }
    q.finishStep(s,s.now*1000);assert.equal(q.next,undefined,reason);
    assert.notEqual(s.character,'luna');
  }
});
test('同帧先按战技后切人，原伙伴施放成功且新伙伴战技仍准备好',()=>{
  const {s,queue:q,run}=setup();
  assert.equal(q.request(s,'frog',true,0),false);
  run(7,true);assert.equal(s.character,'ember');run(2);
  assert.equal(s.character,'frog');
  assert.ok(s.party.state.members.ember.skillCd>0);assert.equal(s.ability,0);
});
