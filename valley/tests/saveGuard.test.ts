import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {initial,applyChange,LocalJournal,type Change,type Progress} from '../src/save.ts';
import {shortest} from '../src/voyage/levels.ts';
import type {Order} from '../src/voyage/book.ts';
import {nightOrder} from '../src/characters.ts';
import {remaining} from '../src/starBook.ts';

const checkpoint={type:'checkpoint',x:3,z:-44,elapsed:1,combat:0} as const;
async function withSlot(run:(db:LocalJournal)=>Promise<void>){
  const db=await LocalJournal.open('test-guard-'+crypto.randomUUID());
  try{await run(db);}finally{db.close();}
}
function seed(db:LocalJournal,raw:unknown){
  return new Promise<void>((resolve,reject)=>{
    const tx=db.db.transaction('adventure','readwrite');
    tx.objectStore('adventure').put(raw,'main');
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
  });
}
function stored(db:LocalJournal){
  return new Promise<Progress>((resolve,reject)=>{
    const req=db.db.transaction('adventure').objectStore('adventure').get('main');
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
function paid(){
  let s=initial();
  const send=(event:Change)=>{
    const out=applyChange(s,event);assert.ok(out.ok,out.note);s=out.state;
  };
  const voyage=(request:Order)=>send({type:'voyage',request,expected:s.voyage.revision});
  for(let station=1;station<=4;station++){
    voyage({do:'arrive',station});
    for(let index=0;index<8;index++)voyage({do:'finish',station,index,
      mark:{team:s.voyage.team.slice(),stars:1,score:1,frames:shortest(station,index)}});
    voyage({do:'choose',station,answer:1});voyage({do:'answer',station,answer:1});
  }
  send({type:'rainChapter',id:'sunny',branch:1,expected:s.stars.revision,partyRevision:s.party.revision});
  for(let i=0;i<16;i++)send({type:'rainInvite',focus:i<10?'eve':'verna',rolls:[.9],
    expected:s.stars.revision,partyRevision:s.party.revision});
  assert.equal(s.stars.draws.length,16);
  return s;
}

test('原旅程 · 读档后另一连接丢失站页，自动存盘及重试均不能缩短原邀约流水',()=>withSlot(async db=>{
  const good=paid(),other=await LocalJournal.open(db.db.name);
  try{
    await seed(db,good);assert.deepEqual(await db.read(),good);
    const broken=structuredClone(good);delete broken.voyage.pages[1];
    await seed(other,broken);
    await assert.rejects(db.change(checkpoint),/邀约/);
    await assert.rejects(other.change({type:'party',expected:good.party.revision,party:good.party}),/邀约/);
    await assert.rejects(other.read(),/邀约/);
    assert.deepEqual(await stored(db),broken);
    await seed(other,good);
    assert.ok((await db.change(checkpoint)).ok);
    assert.deepEqual((await stored(other)).stars,good.stars);
  }finally{other.close();}
}));

test('原旅程 · 持有凭据缺失或流水类型异常时，普通读写保留原件',()=>withSlot(async db=>{
  const wrong=paid();wrong.party.unlocked=wrong.party.unlocked.filter(id=>id!=='eve');
  for(const raw of [wrong,{...wrong,stars:{...wrong.stars,draws:'broken'}}]){
    await seed(db,raw);
    await assert.rejects(db.read(),/邀约/);
    await assert.rejects(db.change({type:'chest',id:'chest0'}),/邀约/);
    assert.deepEqual(await stored(db),raw);
  }
}));

test('原旅程 · 新档、旧字段缺省及五人版的第十邀继续使用原规则，不重复扣付',()=>withSlot(async db=>{
  assert.deepEqual(await db.read(),initial());
  assert.ok((await db.change(checkpoint)).ok);
  for(const missing of ['stars','draws'] as const){
    const old=initial();Reflect.deleteProperty(old,'voyage');
    if(missing==='stars')Reflect.deleteProperty(old,'stars');else Reflect.deleteProperty(old.stars,'draws');
    await seed(db,old);
    assert.deepEqual(await db.read(),initial());
    assert.deepEqual(await db.change(checkpoint),applyChange(old,checkpoint));
  }
  let old=initial();
  old=applyChange(old,{type:'rainChapter',id:'sunny',branch:1,expected:0,partyRevision:0}).state;
  for(let i=0;i<9;i++){
    const out=applyChange(old,{type:'rainInvite',focus:'eve',rolls:[.9],
      expected:old.stars.revision,partyRevision:old.party.revision});
    assert.ok(out.ok);old=out.state;
  }
  Reflect.deleteProperty(old,'voyage');
  for(const id of nightOrder){
    Reflect.deleteProperty(old.party.members,id);
    Reflect.deleteProperty(old.stars.best,id);Reflect.deleteProperty(old.stars.clears,id);
  }
  await seed(db,old);
  const current=await db.read();assert.equal(remaining(current.stars),1);
  const request:Change={type:'rainInvite',focus:'milu',rolls:[.99],
    expected:current.stars.revision,partyRevision:current.party.revision};
  const next=await db.change(request);
  assert.deepEqual(next,applyChange(old,request));assert.ok(next.ok);
  assert.equal(next.state.stars.draws[9],'milu');
  assert.equal((await db.change(request)).ok,false);
  assert.deepEqual(await stored(db),next.state);
}));
