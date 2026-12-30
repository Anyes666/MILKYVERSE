import test from 'node:test';
import assert from 'node:assert/strict';
import {partyOrder,type CharacterId} from '../../src/characters.ts';
import {rainScript,portraitActor} from '../../src/starWords.ts';
import {readVoyage,voyageEvent,type Order,type Voyage} from '../../src/voyage/book.ts';
import {letters,stations,shortest} from '../../src/voyage/levels.ts';
import {reunions,reunionAt,reunionFor} from '../../src/voyage/reunion.ts';

const script=rainScript();
function write(v:Voyage,request:Order){
  assert.ok(voyageEvent(v,{type:'voyage',expected:v.revision,request}));
}
function arrive(v:Voyage,n:number,reply:1|2){
  for(let station=1;station<=n;station++)if(!v.pages[station]){
    write(v,{do:'arrive',station});
    for(let i=0;i<8;i++)write(v,{do:'finish',station,index:i,
      mark:{stars:1,score:0,frames:shortest(station,i),team:v.team}});
    write(v,{do:'answer',station,answer:reply});
  }
}
function meeting(v:Voyage,id:CharacterId,answer:1|2){
  write(v,{do:'rank',id,to:4});
  for(let stage=0;stage<3;stage++){
    assert.equal(reunionFor(v,id),undefined);
    write(v,{do:'bond',id,stage,answer:stage===1?answer:undefined});
  }
}
test('每位旅伴有一个专属回访地点、两句独立录音，署名与出镜身份一致',()=>{
  assert.deepEqual(Object.keys(reunions),[...partyOrder]);
  const keys=new Set(),stops=new Set();
  for(const id of partyOrder){
    const {station,scene,lines,who}=reunions[id];
    assert.equal(portraitActor(who),id);
    assert.ok(stations[station-1]&&scene.length);
    stops.add(station);
    assert.equal(lines.length,2);
    for(const text of lines){
      const k=script.seen.get(who+'\n'+text);
      assert.ok(k);assert.equal(script.cues[k].actor,id);
      keys.add(k);
    }
  }
  assert.equal(stops.size,21);assert.equal(keys.size,42);
});
for(const order of ['先收礼','先回信'])for(const pick of [1,2] as const){
  test(order+' · 同行选择 '+pick+' 决定回访，主线选项、预览和重载不会覆盖它',()=>{
    const v=readVoyage();
    const other=pick===1?2:1;
    arrive(v,order==='先收礼'?4:48,other);
    for(const id of partyOrder){
      const r=reunions[id];
      assert.equal(reunionAt(v,r.station),undefined);
      meeting(v,id,pick);
      if(order==='先收礼')assert.equal(reunionFor(v,id),undefined);
    }
    arrive(v,48,other);
    const original=structuredClone(v),reloaded=readVoyage(v);
    for(const id of partyOrder){
      const r=reunions[id],hit=reunionAt(reloaded,r.station)!;
      assert.equal(hit.id,id);assert.equal(hit.who,r.who);assert.equal(hit.text,r.lines[pick-1]);
      assert.equal(hit.choice,letters[id].forks[pick-1].option);
      assert.equal(hit.chapter,stations[r.station-1].chapter);
      assert.equal(v.pages[r.station]!.reply,other);
      assert.deepEqual(hit,reunionFor(v,id));
      assert.ok(!voyageEvent(v,{type:'voyage',expected:v.revision,request:{do:'bond',id,stage:1,answer:other}}));
    }
    assert.deepEqual(v,original);assert.deepEqual(reloaded,original);
    assert.equal(reunionAt(v,0),undefined);
    assert.equal(reunionAt(v,1),undefined);
  });
}
test('旧存档遗失同行回答或回信时不代选',()=>{
  const v=readVoyage();
  arrive(v,48,1);meeting(v,'frog',2);
  assert.ok(reunionFor(v,'frog'));
  v.training.frog.reply=0;
  assert.equal(reunionFor(v,'frog'),undefined);
  assert.equal(reunionAt(readVoyage(v),48),undefined);
  v.training.frog.reply=2;
  v.pages[48]!.result.pop();
  assert.equal(reunionAt(readVoyage(v),48),undefined);
});
