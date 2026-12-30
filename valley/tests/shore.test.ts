import assert from 'node:assert/strict';
import test from 'node:test';
import {initial} from '../src/save.ts';
import {getLeg,letters,stations} from '../src/voyage/levels.ts';
import {cabin,waiting} from '../src/voyage/cabin.ts';
import {fromShore,fastBoard,sayHello,shore,wake} from '../src/voyage/shore.ts';
import {characters,starOrder} from '../src/characters.ts';
import articulation from '../art/starfall/articulation.json' with {type:'json'};
import {rainScript} from '../src/starWords.ts';
import {prepare as prepareWake} from './wake_fixture.mjs';

const mark=()=>({stars:3,frames:6400,score:14,team:initial().voyage.team});
for(const favor of ['soup','hand'] as const)test('锅沿来信 · '+favor+'第一章每站保留四张同行邀约',()=>{
  const v=initial().voyage,voices=rainScript(),visited=new Set<string>();
  v.pages[1]={result:[{...mark(),favor}],reply:0};
  for(const s of stations){
    let count=0;
    for(let i=0;i<s.sequence.length;i++){
      const a=getLeg(s.id,i),q=fromShore(v,a,favor==='soup'?'hand':'soup');
      assert.equal(fastBoard(a),i<7&&(s.chapter>1||s.id>1&&i<6));
      if(!q||q.title)continue;
      assert.notEqual(a.route,'loom');
      assert.equal(q.after,i+1);
      assert.equal(q.station,s.id);
      if(q.favor)assert.equal(q.favor,favor);
      const key=voices.seen.get(characters[q.actor].name+'\n'+q.text);
      assert.ok(key&&Object.hasOwn(articulation,key));
      assert.ok(sayHello(v,q).includes('去见她'));
      visited.add(q.actor);count++;
    }
    assert.equal(count,s.chapter===1?4:0);
  }
  assert.deepEqual(visited,new Set(starOrder));
});

test('过桥以后用原信的甲乙选择读出对应留言，尚未回信时不提前送达',()=>{
  const {seen}=rainScript();
  for(const side of [1,2] as const){
    const {save}=prepareWake(side);
    const v=save.voyage as ReturnType<typeof initial>['voyage'];
    for(const row of wake){
      const leg=getLeg(row.station,row.after-1);
      assert.notEqual(leg.route,'loom');
      const result=fromShore(v,leg),text=row.from&&side===2?row.other:row.text;
      assert.equal(result?.actor,row.actor);
      assert.equal(result?.text,text);
      assert.equal(result?.title,row.title);
      const key=seen.get(characters[row.actor].name+'\n'+text);
      assert.ok(key&&Object.hasOwn(articulation,key));
      if(row.from){
        const earlier=v.pages[row.from]!;
        earlier.reply=0;
        assert.equal(fromShore(v,leg),undefined);
        earlier.reply=side;
      }
    }
  }
});
test('九人各有两句，所有可选句都能走到，不丢口型',()=>{
  const v=initial().voyage;
  assert.equal(shore.length,18);
  for(const id of starOrder)assert.equal(shore.filter(q=>q.actor===id).length,2);
  for(const q of shore)assert.equal(fromShore(v,getLeg(q.station,q.after-1),q.favor as 'hand'|'soup'),q);
});
test('同行信封在同行后才亮，礼物待领时替换，收下即消失',()=>{
  const save=initial(),v=save.voyage,id='sunny',a=v.training[id],page=()=>cabin(save,id,2);
  assert.ok(!page().includes('vd-seal'));
  v.pages[1]={result:[mark()],reply:0};
  assert.equal(waiting(v,id),'mail');
  assert.equal((page().match(/vd-seal mail/g)||[]).length,4);
  a.bond=1;
  assert.equal(waiting(v,id),undefined);
  v.pages[1].result.push(mark());
  assert.equal(waiting(v,id),'mail');
  a.bond=2;a.reply=1;
  assert.equal(waiting(v,id),undefined);
  v.pages[1].result=Array.from({length:8},mark);
  assert.equal(waiting(v,id),undefined);
  a.rank=4;
  assert.equal(waiting(v,id),'keepsake');
  assert.ok(page().includes('去收下「'+letters[id].token+'」'));
  assert.ok(page().includes('vd-seal keepsake'));
  assert.ok(sayHello(v,shore[0]).includes('收下礼物'));
  a.bond=3;
  assert.equal(waiting(v,id),undefined);
  assert.ok(!page().includes('vd-seal keepsake'));
  assert.ok(sayHello(v,shore[0]).includes('看档案'));
});
