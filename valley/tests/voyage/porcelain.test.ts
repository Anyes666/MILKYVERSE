import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {adjacent,cargo,keepsakeAt,lamps,loaded,locate} from '../../src/voyage/pocket/collection.ts';
import {readVoyage} from '../../src/voyage/book.ts';
import {responses,stations} from '../../src/voyage/levels.ts';

for(const small of [false,true])test('碗底小车站 · '+(small?'营地小件':'车站展品')+'两封回信各有形状，96 件可在 16 位索引内画完',()=>{
  const digests=new Set<string>();
  let maxTriangles=0;
  for(let i=1;i<=48;i++)for(const reply of [1,2] as const){
    const g=keepsakeAt(i,reply,small),id=i+' / '+reply,n=g.positions.length/3;
    assert.equal(g.defects,0,id);
    assert.equal(n%1,0,id);assert.ok(n>50&&n<65536,id);
    assert.equal(g.normals.length,n*3,id);assert.equal(g.colors.length,n*4,id);
    assert.ok(g.colors.every(x=>x>=0&&x<=1),id);
    assert.ok(g.indices.every(x=>Number.isInteger(x)&&x>=0&&x<n),id);
    assert.equal(g.indices.length%3,0,id);
    maxTriangles=Math.max(maxTriangles,g.indices.length/3);
    let radius=0;
    for(let j=0;j<n*3;j+=3){
      const p=g.positions,t=g.normals;
      radius=Math.max(radius,Math.hypot(p[j],p[j+1],p[j+2]));
      assert.ok(Math.abs(Math.hypot(t[j],t[j+1],t[j+2])-1)<.0001,id);
    }
    assert.ok(radius>.65&&radius<1.24,id);
    const digest=createHash('sha256').update(new Float32Array(g.positions)).update(new Uint16Array(g.indices)).digest('hex');
    assert.ok(!digests.has(digest),id+' 与先前纪念物只有涂色不同');
    digests.add(digest);
  }
  assert.ok(maxTriangles<=(small?7600:26000));
  assert.equal(digests.size,96);
});

test('碗底小车站 · 不预告未选的回信，旧记录和非连续站号都能前后切换',()=>{
  const v=readVoyage();
  assert.deepEqual(loaded(v),[]);assert.equal(locate(v),0);
  assert.equal(adjacent([],4,1),0);assert.equal(lamps(v).length,48);
  v.pages[1]={result:[],reply:1};
  v.pages[2]={result:[],reply:0};
  v.pages[4]={result:[],reply:2};
  v.pages[48]={result:[],reply:1};
  v.last=4;
  const before=JSON.stringify(v);
  for(const n of [-1,0,2,3,49,NaN])assert.equal(cargo(v,n),undefined);
  assert.deepEqual(loaded(v),[1,4,48]);assert.deepEqual(lamps(v).slice(0,5),[1,0,0,2,0]);
  assert.equal(locate(v,2),4);assert.equal(locate(v,1),1);
  assert.equal(adjacent(loaded(v),1,-1),48);
  assert.equal(adjacent(loaded(v),48,1),1);
  assert.equal(adjacent(loaded(v),1,1),4);
  assert.equal(cargo(v,4)?.token,stations[3].forks[1].token);
  assert.equal(cargo(v,4)?.letter,responses[3][1]);
  assert.equal(JSON.stringify(v),before);
  v.last=2;assert.equal(locate(v),48);
});

test('碗底小车站 · 每站两件都用最初回答对应的物品、落款和语音文案',()=>{
  const v=readVoyage();
  for(const s of stations){
    for(const reply of [1,2] as const){
      v.pages[s.id]={result:[],reply};
      const item=cargo(v,s.id)!;
      assert.equal(item.token,s.forks[reply-1].token);
      assert.equal(item.choice,reply);
      assert.ok(item.letter.who&&item.letter.text);
      assert.deepEqual(item.letter,responses[s.id-1][reply-1]);
      assert.notDeepEqual(item.letter,responses[s.id-1][2-reply]);
    }
  }
});
