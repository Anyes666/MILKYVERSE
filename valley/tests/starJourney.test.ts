import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {Valley} from '../src/world.ts';
import {nightOrder,starOrder} from '../src/characters.ts';
import {invitees,missingGuests,passes,remaining,threadBalance} from '../src/starBook.ts';
import {rainDuration} from '../src/rainStage.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const dt=1/60;
const opening={type:'rainChapter',id:'sunny',branch:1} as const;
const invite=()=>({type:'rainInvite',focus:'eve',rolls:Array(10).fill(.9)} as const);
function setup(){
  const j=new MemoryJournal();
  j.state.party=normalizeParty({revision:5,unlocked:['frog','egg','mouse'],order:['mouse','egg'],active:'egg'});
  Object.assign(j.state.party.members.egg,{hp:11,energy:7,skillCd:2,burstCd:4,mastery:6});
  j.state.party.members.mouse.hp=0;
  const g=new Adventure(new Valley(data),structuredClone(j.state),j);
  g.hero.stamina=39;g.hero.yaw=1.21;g.party.switchCd=.41;g.echoCooldown=.13;g.invincible=.4;g.dodging=.25;
  g.teleport({x:3.5,z:-43});
  return {j,g};
}
function snapshot(g:Adventure){
  const {x,y,z,yaw,stamina}=g.hero;
  return {x,y,z,yaw,stamina,party:structuredClone(g.party.state),switchCd:g.party.switchCd,
    cooldown:g.echoCooldown,invincible:g.invincible,dodging:g.dodging};
}
// Exercise collection, both fights and the actual finish callback. Movement
// and combat rotations are covered separately in rainStage.test.ts.
function deliver(g:Adventure){
  const n=g.rainStage;
  for(let i=0;i<120&&n.active;i++){
    for(const e of n.foes)n.damage(e,500,n.id);
    if(!n.dawn)g.teleport(n.mirror);
    n.tick(dt,neutral());
  }
  assert.ok(!n.active);assert.ok(g.stars.receipt?.stars);
}

test('借一场晴 · 加载失败、写入中断、双击不扣第二份票，正式入队保留实时冷却和伤势',async()=>{
  const {g,j}=setup(),start=await j.read();
  g.ensureActors=async()=>{throw Error('asset missing');};
  assert.equal(await g.stars.request(opening),null);assert.deepEqual(await j.read(),start);
  assert.ok(!(await g.stars.begin('peach')));assert.ok(!g.deskBusy);assert.deepEqual(g.party.state,start.party);
  g.ensureActors=async()=>{};assert.ok(await g.stars.request(opening));
  const before=await j.read();g.ability=.65;g.hero.hp=9;
  const loaded:string[][]=[];
  g.ensureActors=async ids=>{loaded.push([...ids]);throw Error('actor unavailable');};
  assert.equal(await g.stars.request(invite()),null);assert.deepEqual(loaded,[['eve']]);
  assert.deepEqual(await j.read(),before);assert.deepEqual(g.save,before);
  const change=j.change.bind(j);g.ensureActors=async()=>{};
  j.change=async()=>{throw Error('transaction aborted');};
  assert.equal(await g.stars.request(invite()),null);assert.deepEqual(await j.read(),before);
  assert.equal(passes(g.save.stars),10);assert.ok(!g.deskBusy);
  j.change=change;
  const [first,second]=await Promise.all([g.stars.request(invite()),g.stars.request(invite())]);
  assert.ok(first?.ok);assert.equal(second,null);assert.equal(passes(g.save.stars),0);
  assert.equal(g.ability,.65);assert.equal(g.hero.hp,9);assert.deepEqual((await j.read()).party,g.party.state);
});

test('追雨试用 · 战斗、离地、护送、携带信包与加载后失去开场条件均留在原地',async()=>{
  const {g,j}=setup(),back=snapshot(g),before=await j.read();
  g.inBattle=true;assert.ok(!(await g.stars.begin('eve')));g.inBattle=false;
  g.hero.mode='air';assert.ok(!(await g.stars.begin('eve')));g.hero.mode='ground';
  g.wildlife.guiding=0;assert.ok(!(await g.stars.begin('eve')));g.wildlife.guiding=-1;
  const parcel=g.save.supper.parcel;
  g.save.supper.parcel='carrying';assert.ok(!(await g.stars.begin('eve')));g.save.supper.parcel=parcel;
  g.ensureActors=async()=>{g.inBattle=true;};
  assert.ok(!(await g.stars.begin('eve')));assert.ok(!g.rainStage.active);assert.ok(!g.deskBusy);
  assert.deepEqual(snapshot(g),back);assert.deepEqual(await j.read(),before);
});

test('追雨试用 · 九人均可未拥有先借，试用期间强制存档无效，取消与超时归还原班人马',async()=>{
  const {g,j}=setup(),before=await j.read(),back=snapshot(g);
  let returned=0;g.stars.onReturn=()=>returned++;
  for(const [i,id] of starOrder.entries()){
    assert.ok(await g.stars.begin(id));assert.equal(g.character,id);
    assert.deepEqual(g.party.state.order,[id]);assert.equal(g.party.current.energy,g.profile.cost);
    assert.equal(g.hero.hp,g.profile.hp);assert.ok(!(await g.stars.begin('eve')));
    assert.equal(await g.stars.request(opening),null);assert.equal(await g.joinFamily({roll:0}),null);
    assert.ok(!g.configure(['frog']));assert.ok(!g.switchCharacter('frog'));
    g.hero.hp=3;
    const c=neutral();c.press.add('burst');g.step(dt,c);
    for(let k=0;k<75;k++)g.step(dt,neutral());
    g.saveParty();g.checkpoint(true);await g.settle();
    assert.deepEqual(await j.read(),before);assert.deepEqual(g.save,before);
    if(i===0)for(let k=0;k<rainDuration*60&&g.rainStage.active;k++)g.step(dt,neutral());
    else g.rainStage.cancel();
    g.rainStage.cancel();g.stars.claim();await g.settle();
    assert.equal(returned,i+1);assert.equal(g.stars.receipt?.status,'missed');
    assert.equal(g.stars.receipt?.cancelled,i!==0);assert.equal(g.stars.receipt?.passes,0);
    assert.equal(g.stars.receipt?.threads,0);assert.deepEqual(snapshot(g),back);
    assert.deepEqual(await j.read(),before);assert.deepEqual(g.save,before);
  }
});

test('星雨邀约 · 八人同一十连中有一位新伙伴加载失败则整笔回滚，重试只扣八张',async()=>{
  const {g,j}=setup();assert.ok(await g.stars.request(opening));
  const before=await j.read(),back=snapshot(g),loaded:string[][]=[];
  g.ensureActors=async ids=>{
    loaded.push([...ids]);
    if(ids.includes('milu'))throw Error('missing model');
  };
  const request={type:'rainInvite',focus:'serenna',rolls:Array(10).fill(0)} as const;
  assert.equal(await g.stars.request(request),null);
  assert.deepEqual(loaded,[[...invitees]]);assert.deepEqual(await j.read(),before);assert.deepEqual(snapshot(g),back);
  g.ensureActors=async()=>{};assert.ok(await g.stars.request(request));
  assert.equal(g.save.stars.draws[0],'serenna');assert.deepEqual(missingGuests(g.save),[]);
  assert.equal(passes(g.save.stars),2);assert.deepEqual(g.party.state.order,['mouse','egg','sunny','serenna']);
  assert.deepEqual(g.save,await j.read());
});

test('星雨邀约 · 切换旧池到新伙伴保底，加载失败后改愿不打断，另窗完成保底时拒绝旧请求',async()=>{
  const {g,j}=setup();assert.ok(await g.stars.request(opening));
  for(let i=0;i<9;i++)assert.ok(await g.stars.request({type:'rainInvite',focus:'eve',rolls:[.9]}));
  const before=await j.read();assert.equal(passes(before.stars),1);assert.equal(remaining(before.stars),1);
  g.ensureActors=async()=>{throw Error('asset unavailable');};
  assert.equal(await g.stars.request({type:'rainInvite',focus:'mio',rolls:[.9]}),null);
  assert.deepEqual(await j.read(),before);assert.deepEqual(g.save,before);
  const other=new Adventure(new Valley(data),await j.read(),j);
  g.ensureActors=async ids=>{
    if(ids.includes('shiori'))assert.ok(await other.stars.request({type:'rainInvite',focus:'milu',rolls:[.9]}));
  };
  assert.equal(await g.stars.request({type:'rainInvite',focus:'shiori',rolls:[.9]}),null);
  assert.deepEqual(g.save,await j.read());assert.equal(g.save.stars.draws.at(-1),'milu');
  assert.equal(remaining(g.save.stars),10);assert.equal(passes(g.save.stars),0);
  assert.ok(!g.party.state.unlocked.includes('shiori'));assert.ok(g.party.state.unlocked.includes('milu'));
});

test('追雨试用 · 四位新伙伴可先试后读，各给五张首胜和三张剧情奖励，未被招募',async()=>{
  const {g,j}=setup(),back=snapshot(g);
  for(const [index,id] of nightOrder.entries()){
    assert.ok(await g.stars.begin(id));deliver(g);await g.settle();
    const r=g.stars.receipt!;
    assert.equal(r.id,id);assert.equal(r.status,'saved');assert.equal(r.passes,5);
    assert.equal(g.save.stars.clears[id],1);assert.equal(g.save.stars.best[id],r.score);
    assert.equal(passes(g.save.stars),(index+1)*5);assert.deepEqual(snapshot(g),back);
    assert.equal(await g.stars.request({type:'rainChapter',id,branch:2}),null);
  }
  assert.ok(await g.stars.request(opening));
  for(const id of nightOrder)assert.ok(await g.stars.request({type:'rainChapter',id,branch:2}));
  assert.equal(passes(g.save.stars),42);assert.equal(threadBalance(g.save.stars),8);
  assert.deepEqual(missingGuests(g.save),invitees);assert.deepEqual(g.save,await j.read());
});

test('追雨试用 · 首胜、重跑与重载只写奖励，原队伍冷却、位置和试用角色归属不变',async()=>{
  const {g,j}=setup(),before=await j.read(),back=snapshot(g);
  for(const i of [1,2]){
    assert.ok(await g.stars.begin('verna'));g.hero.hp=1;deliver(g);
    assert.deepEqual(snapshot(g),back);await g.settle();
    const r=g.stars.receipt!;
    assert.equal(r.status,'saved');assert.equal(r.record,i===1);
    assert.equal(r.passes,i===1?5:r.stars);assert.equal(r.threads,2);
    const saved=await j.read();assert.deepEqual(saved,g.save);assert.deepEqual(snapshot(g),back);
    assert.deepEqual(saved.party,before.party);assert.deepEqual(saved.checkpoint,before.checkpoint);
    assert.equal(saved.stars.clears.verna,i);assert.equal(saved.stars.best.verna,r.score);
    assert.equal(threadBalance(saved.stars),i*2);assert.equal(passes(saved.stars),5+(i-1)*r.stars);
  }
});

test('追雨试用 · 奖励写入中断后可重试，未领取前禁止再次开局，点击重试两次只发一份',async()=>{
  const {g,j}=setup(),before=await j.read(),back=snapshot(g);
  const change=j.change.bind(j);const tokens:string[]=[];
  j.change=async event=>{
    if(event.type==='rainClear'){
      tokens.push(event.token);if(tokens.length===1)throw Error('aborted');
    }
    return change(event);
  };
  assert.ok(await g.stars.begin('peach'));deliver(g);await g.settle();
  assert.equal(g.stars.receipt?.status,'failed');assert.deepEqual(await j.read(),before);
  assert.deepEqual(snapshot(g),back);assert.ok(!(await g.stars.begin('aster')));
  assert.equal(await g.stars.request(opening),null);
  g.stars.claim();g.stars.claim();await g.settle();g.stars.claim();await g.settle();
  assert.equal(tokens.length,2);assert.equal(tokens[0],tokens[1]);
  assert.equal(g.stars.receipt?.status,'saved');assert.equal(g.save.stars.clears.peach,1);
  assert.equal(passes(g.save.stars),5);assert.equal(threadBalance(g.save.stars),2);
  assert.ok(await g.stars.begin('aster'));g.rainStage.cancel();
});

test('追雨试用 · 另窗招募的队伍延迟到返程才接管，不会将借来的角色写回',async()=>{
  const {g,j}=setup();
  assert.ok(await g.stars.begin('peach'));
  const other=new Adventure(new Valley(data),await j.read(),j);
  assert.ok(await other.stars.request(opening));assert.ok(await other.stars.request(invite()));
  assert.equal(await other.joinFamily({order:['eve','frog'],active:'eve'}),'eve');
  g.accept(await j.read(),true);assert.equal(g.character,'peach');assert.deepEqual(g.party.state.order,['peach']);
  g.rainStage.cancel();assert.deepEqual(g.party.state,other.party.state);
  g.checkpoint(true);await g.settle();
  assert.deepEqual((await j.read()).party.order,['eve','frog']);assert.ok(!g.save.party.unlocked.includes('peach'));
});

test('追雨试用 · 加载时切后台触发的存档与另窗招募冲突，过期回调不能换掉试用角色',async()=>{
  const {g,j}=setup(),change=j.change.bind(j);
  j.change=async event=>{
    if(event.type==='party')await new Promise<void>(resolve=>setImmediate(resolve));
    return change(event);
  };
  g.ensureActors=async ids=>{
    if(!ids.includes('peach'))return;
    g.checkpoint(true);
    assert.ok((await change({...opening,expected:0,partyRevision:5})).ok);
  };
  assert.ok(await g.stars.begin('peach'));await g.settle();
  assert.ok(g.rainStage.active);assert.equal(g.character,'peach');
  g.rainStage.cancel();assert.deepEqual(g.party.state,(await j.read()).party);
  assert.ok(g.party.state.unlocked.includes('sunny'));assert.ok(!g.party.state.unlocked.includes('peach'));
});

test('追雨试用 · 另窗先刷新最高分并邀请伙伴，领奖后模型加载失败，补领不重付也不误报纪录',async()=>{
  const {g,j}=setup();assert.ok(await g.stars.begin('eve'));
  const other=new Adventure(new Valley(data),await j.read(),j);
  assert.ok(await other.stars.request(opening));
  await j.change({type:'rainClear',id:'eve',score:3800,token:'another-window'});
  g.ensureActors=async()=>{throw Error('asset unavailable');};
  deliver(g);await g.settle();assert.equal(g.stars.receipt?.status,'failed');
  const committed=await j.read();assert.equal(committed.stars.clears.eve,2);
  assert.equal(committed.stars.prizes,5+g.stars.receipt!.stars);
  const loaded:string[][]=[];g.ensureActors=async ids=>{loaded.push([...ids]);};
  g.stars.claim();await g.settle();assert.deepEqual(loaded,[['sunny']]);
  assert.deepEqual(await j.read(),committed);assert.deepEqual(g.party.state,committed.party);
  const r=g.stars.receipt!;assert.equal(r.status,'saved');assert.equal(r.passes,r.stars);
  assert.equal(r.threads,2);assert.ok(r.score<3800);assert.equal(r.record,false);
});

test('追雨试用 · 已入账的首胜等待模型恢复，另窗完成二十场后再领取仍只算一次',async()=>{
  const {g,j}=setup();assert.ok(await g.stars.begin('eve'));
  assert.ok((await j.change({...opening,expected:0,partyRevision:5})).ok);
  g.ensureActors=async()=>{throw Error('asset unavailable');};
  deliver(g);await g.settle();assert.equal(g.stars.receipt?.status,'failed');
  assert.equal(j.state.stars.clears.eve,1);
  for(let i=0;i<20;i++){
    const result=await j.change({type:'rainClear',id:'sunny',score:2200,token:'other-run-'+i});
    assert.ok(result.ok);
  }
  const before=await j.read();let writes=0;
  const change=j.change.bind(j);
  j.change=async event=>{writes++;return change(event);};
  g.ensureActors=async()=>{};g.stars.claim();await g.settle();
  assert.equal(g.stars.receipt?.status,'saved');assert.equal(j.state.stars.clears.eve,1);
  assert.equal(g.stars.receipt?.passes,5);assert.equal(writes,0);
  assert.deepEqual(await j.read(),before);assert.deepEqual(g.save,before);
});
