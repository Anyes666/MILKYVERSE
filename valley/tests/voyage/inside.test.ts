import test from 'node:test';
import {strict as assert} from 'node:assert';
import {makeLeg,stations} from '../../src/voyage/levels.ts';
import {lanternInk,underLamp} from '../../src/voyage/loom/inside.ts';
import {create} from '../../src/voyage/loom/rules.ts';
import {inLight,lampPage,lightShelf} from '../../src/voyage/loom/leaf.ts';
import {readVoyage} from '../../src/voyage/book.ts';

test('灯背　每次接灯至少点亮一个新字，各页依次完整出现，站末听到灯背的新回答',()=>{
  const replies=new Set<string>();
  let catches=0;
  for(const {id,prologue} of stations)for(const choice of [0,1,2] as const){
    const g=create(makeLeg(id,'loom',undefined,choice)),file=underLamp(id);
    assert.ok(file.clue&&file.text&&file.who);
    assert.ok(prologue.every(l=>l.text!==file.text));
    assert.ok(lanternInk(g).visible==='');
    const parts:string[]=[];
    for(g.landed=1;g.landed<=g.count;g.landed++){
      const {letter,current,visible,top,last}=lanternInk(g);
      assert.match(letter,/\p{Script=Han}/u);
      assert.ok(top>last,id+' / '+g.landed);
      assert.ok(current.words.startsWith(visible));
      if(visible===current.words)parts.push(visible);
    }
    assert.deepEqual(parts,[g.voice.text,file.clue,file.text]);
    if(!choice){catches+=g.count;replies.add(file.text);}
  }
  assert.equal(replies.size,48);
  assert.equal(catches,1701);
});
test('灯背　章末保留正式报到、本人承认和晚饭抉择',()=>{
  assert.ok(!underLamp(24).text.includes('到！'));
  assert.ok(!underLamp(39).text.includes('我怕'));
  assert.match(underLamp(48).text,/明天/);
  assert.throws(()=>underLamp(0));assert.throws(()=>underLamp(49));
});


test('灯纸　未收的信不入册，只有刚刚成功的这一盏能提前看，检阅不动进度',()=>{
  const v=readVoyage();
  assert.deepEqual(lightShelf(v),[]);
  v.pages[1]={result:[],reply:1};
  v.pages[2]={result:[],reply:0,pendingReply:1};
  v.pages[5]={result:[],reply:2};
  const before=structuredClone(v);
  assert.deepEqual(lightShelf(v),[1,5]);
  assert.deepEqual(lightShelf(v,2),[1,2,5]);
  assert.deepEqual(lightShelf(v,5),[1,5]);
  const single=lampPage(1,[1],false);
  assert.doesNotMatch(single,/turn-lamp:/);
  assert.match(single,/打开声音/);
  assert.match(lampPage(1,[1,2,5],true),/turn-lamp:5/);
  assert.match(lampPage(5,[1,2,5],true),/turn-lamp:1/);
  assert.deepEqual(v,before);
});
test('灯纸　灯面与拾音第一行相同，收进手记时图文都与关内一致',()=>{
  for(const {id} of stations){
    const g=create(makeLeg(id,'loom')),lines=inLight(id);
    assert.deepEqual(lines,[g.voice,underLamp(id)]);
    const page=lampPage(id,[id],true);
    for(const s of [lines[0].text,lines[1].text,lines[1].clue])assert.ok(page.includes(s));
    assert.ok(!page.includes('undefined'));
  }
});

