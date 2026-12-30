import test from 'node:test';
import assert from 'node:assert/strict';
import {characters,partyOrder} from '../../src/characters.ts';
import {readVoyage,voyageEvent,numbers,bestMark,type Order,type JourneyMark,type Voyage} from '../../src/voyage/book.ts';
import {stations,shortest} from '../../src/voyage/levels.ts';
import {collection,petalPage,pressed,trailLeg,inscription,pressedLink} from '../../src/voyage/flowers/press.ts';
import {bouquet} from '../../src/voyage/flowers/stamp.ts';
import stories from '../../art/starfall/flower-script.json' with {type:'json'};

const post=(v:Voyage,request:Order)=>voyageEvent(v,{type:'voyage',expected:v.revision,request});
const mark=(v:Voyage,n:number,i:number,stars:number):JourneyMark=>({
  stars,score:120,frames:shortest(n,i),team:v.team.slice()
});
const replay=(v:Voyage)=>readVoyage(JSON.parse(JSON.stringify(v)));

test('花笺正面沿用每站岔路的发现，背面由原站领衔人写给玩家',()=>{
  const people=new Set(),postcards=new Set(),captions=new Set(),finds=new Set();
  assert.equal(Object.keys(stories).length,48);
  for(const s of stations){
    const card=inscription(s.id);
    assert.equal(card.id,s.lead);
    assert.equal(card.who,characters[s.lead].name);
    assert.equal(s.sequence[trailLeg(s.id)],'trail');
    assert.equal(s.sequence.filter(k=>k==='trail').length,1);
    assert.ok(card.title&&card.text&&card.where);
    people.add(card.id);captions.add(card.text);finds.add(card.where);
    const sheet=bouquet(s.id);
    assert.doesNotMatch(sheet,/undefined|NaN|Infinity|<image|<script/);
    postcards.add(sheet);
    const body=petalPage(s.id,[s.id],true);
    assert.ok(body.includes(card.where)&&body.includes(card.text)&&body.includes(sheet));
    assert.ok(!body.includes('petal-to:'));
  }
  assert.deepEqual(people,new Set(partyOrder));
  assert.deepEqual([postcards.size,captions.size,finds.size],[48,48,48]);
});

test('首轮寻迹三星可以在结算偷看自己的花笺，手记依照已寄回的信解锁',()=>{
  const v=readVoyage();
  assert.deepEqual(collection(v,48),[]);
  assert.ok(!pressed(v,0)&&!pressed(v,49));
  assert.equal(pressedLink(v,48),'');
  for(const {id:n} of stations){
    assert.ok(post(v,{do:'arrive',station:n}));
    for(let i=0;i<8;i++){
      assert.ok(post(v,{do:'finish',station:n,index:i,mark:mark(v,n,i,3)}));
      assert.equal(pressed(v,n),i>=trailLeg(n));
      assert.equal(collection(v).length,n-1);
      assert.equal(collection(v,n).length,n-1+Number(i>=trailLeg(n)));
      assert.equal(pressedLink(v,n),'');
    }
    assert.ok(pressedLink(v,n,true).includes('data-vdo="petal"'));
    assert.ok(post(v,{do:'answer',station:n,answer:n%2?1:2}));
    assert.ok(pressedLink(v,n).includes(inscription(n).title));
    assert.equal(collection(v).length,n);
  }
  const loaded=replay(v),keys=collection(loaded);
  assert.deepEqual(keys,stations.map(s=>s.id));
  const before=structuredClone(loaded);
  for(const n of keys){
    const page=petalPage(n,keys,false);
    assert.ok(page.includes('petal-to:'+(n===48?1:n+1))&&page.includes('petal-to:'+(n===1?48:n-1)));
  }
  assert.deepEqual(loaded,before);
});

test('旧档未集齐只能看到回程入口，补全重玩永久入册，不再领一次成长点',()=>{
  let v=readVoyage();
  const n=1,index=trailLeg(n);
  assert.ok(post(v,{do:'arrive',station:n}));
  for(let i=0;i<8;i++)assert.ok(post(v,{do:'finish',station:n,index:i,mark:mark(v,n,i,i===index?2:3)}));
  assert.ok(post(v,{do:'answer',station:n,answer:2}));
  v=replay(v);
  assert.equal(pressedLink(v,n,true),'');
  assert.match(pressedLink(v,n),/data-vdo="gather"/);
  assert.ok(!pressedLink(v,n).includes(inscription(n).title));
  assert.deepEqual(collection(v),[]);
  const first=structuredClone(v.pages[n]!.result);
  const total=numbers(v);
  assert.ok(post(v,{do:'improve',station:n,index,mark:mark(v,n,index,3)}));
  assert.equal(post(v,{do:'improve',station:n,index,mark:mark(v,n,index,1)}),false);
  v=replay(v);
  assert.equal(bestMark(v,n,index)?.stars,3);
  assert.equal(v.pages[n]?.reply,2);
  assert.deepEqual(v.pages[n]?.result,first);
  assert.deepEqual(numbers(v),total);
  assert.deepEqual(collection(v),[n]);
});
