import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {LocalJournal} from '../../src/save.ts';
import {postPasses,postReward} from '../../src/starBook.ts';
import {available,credit,latestReply,numbers,readVoyage,resumeAt,voyageEvent,type Order,type Voyage} from '../../src/voyage/book.ts';
import {shortest} from '../../src/voyage/levels.ts';
import {openMeeting} from '../../src/voyage/meeting.ts';
import {locate} from '../../src/voyage/pocket/collection.ts';

function send(v:Voyage,request:Order,ok=true){
  const before=ok?undefined:structuredClone(v),expected=v.revision;
  assert.equal(voyageEvent(v,{type:'voyage',expected,request}),ok,JSON.stringify(request));
  assert.equal(v.revision,expected+Number(ok));
  if(before)assert.deepEqual(v,before);
}
function land(v:Voyage,station:number,count=8){
  send(v,{do:'arrive',station});
  for(let index=0;index<count;index++){
    send(v,{do:'finish',station,index,mark:{team:v.team,frames:shortest(station,index),stars:2,score:777}});
  }
}
function complete(v:Voyage,station:number){
  land(v,station);
  send(v,{do:'answer',station,answer:1});
}

for(const answer of [1,2] as const)test('夜渡 · 48 站选择 '+answer+' 中断重读，收信时才开站、赴约并领取两种首奖',()=>{
  let v=readVoyage();
  for(let station=1;station<=48;station++){
    land(v,station);
    const earned=credit(v),passes=postPasses(v),other=answer===1?2:1;
    const before=Array.from({length:48},(_,i)=>available(v,i+1));
    send(v,{do:'choose',station,answer});
    v=readVoyage(v);
    assert.equal(v.pages[station]?.pendingReply,answer);
    assert.equal(v.pages[station]?.reply,0);
    assert.equal(resumeAt(v),station);
    assert.equal(numbers(v).answers,station-1);
    assert.equal(credit(v),earned);assert.equal(postPasses(v),passes);
    assert.deepEqual(Array.from({length:48},(_,i)=>available(v,i+1)),before);
    if(station%4===0)assert.equal(openMeeting(v,station/4),false);
    send(v,{do:'choose',station,answer:other},false);
    send(v,{do:'answer',station,answer:other},false);
    send(v,{do:'answer',station,answer});
    assert.deepEqual(readVoyage(v),v);
    assert.equal(v.pages[station]?.pendingReply,undefined);
    assert.equal(v.pages[station]?.reply,answer);
    assert.equal(credit(v),earned+6);assert.equal(postPasses(v),passes+postReward(station));
    if(station%4===0)assert.equal(openMeeting(v,station/4),true);
    send(v,{do:'choose',station,answer},false);
    send(v,{do:'answer',station,answer},false);
  }
  assert.equal(numbers(v).answers,48);assert.equal(credit(v),1068);assert.equal(postPasses(v),72);
});

test('夜渡 · 交错完成 9、5 并启程 6，手记与桌上车站都保留最后收的第 5 封信',()=>{
  const v=readVoyage();
  for(const n of [1,2,3,4,9,5])complete(v,n);
  land(v,6,1);
  const saved=readVoyage(v);
  assert.equal(resumeAt(saved),6);assert.equal(latestReply(saved),5);assert.equal(locate(saved),5);
  assert.equal(locate(saved,9),9);
  delete saved.lastReply;
  assert.equal(latestReply(readVoyage(saved)),9);
  saved.last=5;assert.equal(latestReply(readVoyage(saved)),5);
  saved.lastReply=6;assert.equal(readVoyage(saved).lastReply,undefined);
});

test('夜渡 · 并行章节保留各自未收的分支，坏档不生成尾声或覆盖旧信',()=>{
  const v=readVoyage();
  for(let i=1;i<=4;i++)complete(v,i);
  land(v,9);send(v,{do:'choose',station:9,answer:2});
  land(v,5,7);assert.equal(resumeAt(v),9);
  send(v,{do:'choose',station:5,answer:1},false);
  v.pages[5]!.pendingReply=1;v.pages[4]!.pendingReply=2;
  const copy=readVoyage(v);
  assert.equal(copy.pages[4]?.reply,1);assert.equal(copy.pages[4]?.pendingReply,undefined);
  assert.equal(copy.pages[5]?.pendingReply,undefined);
  send(copy,{do:'finish',station:5,index:7,mark:{team:copy.team,frames:shortest(5,7),stars:2,score:123}});
  send(copy,{do:'choose',station:5,answer:1});
  assert.equal(resumeAt(readVoyage(copy)),5);
  send(copy,{do:'answer',station:5,answer:1});assert.equal(resumeAt(readVoyage(copy)),9);
  copy.pages[9]!.pendingReply=3 as never;assert.equal(readVoyage(copy).pages[9]?.pendingReply,undefined);
});

test('夜渡 · 两个数据库连接争答和收信，只有一个分支和一笔首奖',async()=>{
  const slot='voyage-reply-'+crypto.randomUUID(),a=await LocalJournal.open(slot),b=await LocalJournal.open(slot);
  try{
    const send=async(request:Order)=>{
      const {voyage}=await a.read();
      assert.ok((await a.change({type:'voyage',expected:voyage.revision,request})).ok);
    };
    await send({do:'arrive',station:1});
    const team=(await a.read()).voyage.team;
    for(let index=0;index<8;index++)await send({do:'finish',station:1,index,mark:{team,stars:1,score:1,frames:shortest(1,index)}});
    async function race(left:Order,right:Order){
      const expected=(await a.read()).voyage.revision;
      const out=await Promise.all([a.change({type:'voyage',expected,request:left}),b.change({type:'voyage',expected,request:right})]);
      assert.equal(out.filter(x=>x.ok).length,1);
      assert.deepEqual(await a.read(),await b.read());
      return (await b.read()).voyage;
    }
    const pending=await race({do:'choose',station:1,answer:1},{do:'choose',station:1,answer:2});
    const answer=pending.pages[1]!.pendingReply!;
    assert.ok(answer);assert.equal(postPasses(pending),0);
    const collect:Order={do:'answer',station:1,answer};
    const saved=await race(collect,collect);
    assert.equal(saved.pages[1]?.reply,answer);assert.equal(postPasses(saved),1);assert.equal(credit(saved),34);
  }finally{a.close();b.close();}
});

test('夜渡 · 终章报到暂存核验，重复、越段、缺人、非法起句和伪造替换均无效',()=>{
  const v=readVoyage();
  const mark={team:v.team,frames:shortest(48,7),score:400,stars:2};
  const door={mark,from:20,slot:3};
  send(v,{do:'door',door},false);
  for(let n=1;n<48;n++)complete(v,n);
  land(v,48,7);
  for(const bad of [{from:22},{from:-1},{from:1.5},{slot:4},{mark:{...mark,team:v.team.slice(1)}},
    {mark:{...mark,frames:mark.frames-1}},{mark:{...mark,stars:0}}]){
    send(v,{do:'door',door:{...door,...bad}},false);
    assert.equal(readVoyage({...v,pendingDoor:{...door,...bad}}).pendingDoor,undefined);
  }
  const earned=credit(v);
  send(v,{do:'door',door});
  const saved=readVoyage(v);
  assert.equal(credit(saved),earned);assert.equal(numbers(saved).legs,383);
  assert.deepEqual(saved.pendingDoor,door);assert.equal(openMeeting(saved,12),false);
  send(saved,{do:'door',door:{...door,from:21}},false);
  send(saved,{do:'finish',station:48,index:7,mark},false);
  send(saved,{do:'choose',station:48,answer:2},false);
  send(saved,{do:'party',team:['egg','mouse','mio','frog']});
  send(saved,{do:'collectDoor'});assert.equal(credit(saved),earned+2);
  assert.deepEqual(saved.pages[48]?.result[7],mark);assert.equal(saved.pendingDoor,undefined);
  send(saved,{do:'collectDoor'},false);assert.equal(numbers(saved).answers,47);
  assert.equal(readVoyage({...saved,pendingDoor:door}).pendingDoor,undefined);
});
