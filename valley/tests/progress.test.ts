import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {normalizeParty} from '../src/party.ts';
import {partyOrder} from '../src/characters.ts';
import {LocalJournal,initial,applyChange} from '../src/save.ts';
test('全部六种回响石顺序都能解锁钟庭，首次奖励只发一次',()=>{
 const ids=['crag','grove','wind'];
 for(const first of ids)for(const second of ids.filter(x=>x!==first)){
   let state=initial();
   assert.equal(applyChange(state,{type:'win'}).ok,false);
   assert.equal(applyChange(state,{type:'stone',id:'crag'}).ok,false);assert.equal(applyChange(state,{type:'stone',id:'grove'}).ok,false);
   for(const c of [{type:'rift'},{type:'foe',id:'warden'},{type:'chime',id:'chime-west'},{type:'chime',id:'chime-east'}] as const)state=applyChange(state,c).state;
   for(const id of ids)assert.equal(applyChange(state,{type:'stone',id}).ok,false);
   for(const c of [{type:'orient',index:0,water:true},{type:'orient',index:1,water:true},{type:'orient',index:2,water:true},
        {type:'readMusic'},...([0,2,1,0].map(voice=>({type:'note' as const,voice}))),{type:'flight'}] as const)state=applyChange(state,c).state;
   const order=[first,second,ids.find(x=>x!==first&&x!==second)!];for(const id of order)state=applyChange(state,{type:'stone',id}).state;
   assert.deepEqual(state.stones,order);assert.equal(applyChange(state,{type:'win'}).ok,false);state.party=normalizeParty({unlocked:[...partyOrder],order:[...partyOrder]});const won=applyChange(state,{type:'win'});assert.ok(won.ok);
   assert.equal(applyChange(won.state,{type:'win'}).ok,false);
   assert.equal(won.state.fruit,4);
 }
});
test('并发开箱及修桥，在相互独立的 IndexedDB 连接关闭、重新打开后只结算一次',async()=>{
 const name='cross-tab-valley';const [a,b]=await Promise.all([LocalJournal.open(name),LocalJournal.open(name)]);
 try{
   const rewards=await Promise.all([a.change({type:'chest',id:'chest2'}),b.change({type:'chest',id:'chest2'})]);
   assert.equal(rewards.filter(r=>r.ok).length,1);assert.equal((await a.read()).fruit,3);
   assert.equal((await a.change({type:'bridge'})).ok,false);
   await Promise.all(['vine1','vine2','vine3'].map(id=>b.change({type:'vine',id})));
   const grants=await Promise.all([a.change({type:'bridge'}),b.change({type:'bridge'})]);assert.equal(grants.filter(r=>r.ok).length,1);
 }finally{a.close();b.close();}
 const again=await LocalJournal.open(name);const s=await again.read();again.close();assert.equal(s.groveBridge,true);assert.equal(s.fiber,0);assert.equal(s.opened.length,1);
});
test('异常中止事务时宝箱和奖励一起回滚；蜜果在到期时重新生长',async()=>{
 const db=await LocalJournal.open('abort-valley');
 try{
   const original=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(...args:Parameters<typeof original>){const r=original.apply(this,args);this.transaction.abort();return r;};
   try{await assert.rejects(db.change({type:'chest',id:'chest0'}));}finally{IDBObjectStore.prototype.put=original;}
   const s=await db.read();assert.deepEqual(s.opened,[]);assert.equal(s.fruit,1);
   assert.equal((await db.change({type:'fruit',id:'fruit0',now:1})).ok,true);
   assert.equal((await db.change({type:'fruit',id:'fruit0',now:180000})).ok,false);
   assert.equal((await db.change({type:'fruit',id:'fruit0',now:180001})).ok,true);
 }finally{db.close();}
});
