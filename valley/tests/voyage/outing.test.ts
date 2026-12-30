import assert from 'node:assert/strict';
import test from 'node:test';
import {OutingBook} from '../../src/encounters/ledger.ts';

test('留一步　两扇窗口各自留下一笔，换旅程隔离，损坏的笔记不改变同行或招募',()=>{
  const db=new Map([['echo-valley.outings.v1.test','{"unknown":2,"eve":1,"verna":3,"mio":"1"}'],['echo-valley.walk.v1.test','untouched']]);
  const storage={getItem:(k:string)=>db.get(k)??null,setItem:(k:string,v:string)=>{db.set(k,v);}};
  const a=new OutingBook(),b=new OutingBook();
  a.connect(storage,'test');b.connect(storage,'test');
  assert.equal(b.count,1);
  a.record('sunny',1);b.record('mio',2);a.record('eve',2);
  assert.equal(a.page('mio'),2);assert.equal(a.count,3);
  b.connect(storage,'test');
  assert.equal(b.page('sunny'),1);assert.equal(b.page('eve'),2);
  a.connect(storage,'elsewhere');assert.equal(a.count,0);
  assert.equal(db.get('echo-valley.walk.v1.test'),'untouched');
  assert.equal(db.size,2);
  db.set('echo-valley.outings.v1.test','{');
  b.connect(storage,'test');assert.equal(b.count,0);
});
test('留一步　配额不足时保留本页，恢复后只补记本页未落盘的回答',()=>{
  const a=new OutingBook();let raw='',full=true;
  a.connect({getItem:()=>raw,setItem:(_,v)=>{if(full)throw Error('full');raw=v;}},'test');
  a.record('milu',1);assert.equal(a.temporary,true);assert.equal(a.page('milu'),1);
  raw='{"serenna":1}';full=false;a.record('shiori',2);
  assert.equal(a.temporary,false);assert.deepEqual(JSON.parse(raw),{serenna:1,milu:1,shiori:2});
  a.connect(undefined,'other');a.record('peach',2);assert.equal(a.temporary,true);assert.equal(a.count,1);
});


import {Hand} from '../../src/encounters/hands.ts';

test('留一步　低帧率下点按和短拖动各保留按下与抬起，第二个手指不会拖走道具',()=>{
  const h=new Hand();
  h.touch(10,'start',22,33);h.touch(10,'end',22,33);
  h.touch(20,'start',240,123);h.touch(21,'start',0,0);h.touch(21,'end',0,50);h.touch(20,'end',458,103);
  const frames=Array.from({length:6},()=>({...h.step()}));
  assert.deepEqual(frames.map(f=>[f.x,f.y,+f.press,+f.down,+f.release]),
    [[22,33,1,1,0],[22,33,0,0,1],[240,123,1,1,0],[458,103,0,1,0],[458,103,0,0,1],[458,103,0,0,0]]);
});
test('留一步　方向键和空格可组合拖动，移出窗口不保留按键',()=>{
  const h=new Hand();h.key('Space',true);h.key('ArrowLeft',true);
  assert.equal(h.step().press,true);
  for(let i=0;i<90;i++)h.step();
  assert.equal(h.finger.x,0);assert.equal(h.finger.down,true);
  h.reset();assert.equal(h.step().release,true);assert.equal(h.step().down,false);
});

