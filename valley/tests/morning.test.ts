import test from 'node:test';
import assert from 'node:assert/strict';
import {Morning,type Sound,type Task} from '../src/morning/tale.ts';
import {MorningBook,words,type Chapter,type Scenery} from '../src/morning/book.ts';

function scene(c:Chapter,favor:1|2){
  const lines:string[]=[],record:[Chapter,0|Scenery][]=[],sounds:Sound[]=[];
  const m=new Morning(c,favor,s=>sounds.push(s),(k,n)=>record.push([k,n]));
  const advance=(n:number)=>{for(let i=0;i<n;i++)m.tick(1/60);};
  const read=()=>{
    while(m.spoken){
      assert.equal(m.task,undefined);assert.equal(m.act(),false);
      assert.ok(words[m.spoken].text);
      lines.push(m.spoken);assert.equal(m.next(),true);
    }
  };
  const go=(k:Task)=>{
    assert.equal(m.task,k);
    assert.ok(m.hint);
    assert.equal(m.next(),false);
    if(m.canHold){
      const before=structuredClone(k==='post'||k==='handle'?m.train:m.door);
      assert.ok(m.grasp());m.drag(.9);m.drag(.2);assert.equal(m.charge,.9);
      advance(13);m.cancel();assert.ok(!m.holding);assert.ok(!m.release());
      assert.equal(m.task,k);
      if(k==='post')assert.equal(m.train.post,0);
      if(k==='knob')assert.equal(m.door.knob,0);
      assert.ok(before.age<m.age);
      assert.ok(m.grasp());m.drag(NaN);assert.equal(m.charge,0);
      advance(136);
      assert.equal(m.charge,1);assert.equal(m.task,k);assert.equal(m.release(),true);
    }else assert.ok(m.act());
    assert.ok(m.anim);assert.ok(!m.next());
    assert.ok(!m.act());
    advance(170);assert.ok(!m.anim);
  };
  return {go,m,advance,read,lines,record,sounds};
}

for(const n of [1,2] as const)test('井边用新问题换回脚下的路 '+n,()=>{
  const {m,read,go,lines,record}=scene('well',n);
  read();go('ring');
  assert.equal(m.door.bridge,0);read();go('pane');
  assert.equal(m.door.mark,n);
  read();go('bridge');assert.equal(m.door.bridge,1);
  assert.equal(record.length,0);
  read();
  assert.deepEqual(lines,['moor','old','less','echo','hush',...(n===1?['ladle','hot','cool']:['guess','palm','left']),'road','ask']);
  assert.equal(m.step,'finished');assert.deepEqual(record,[['well',0]]);
});
test('门里学着敲三下，手松开才开门，重按不能多记一次',()=>{
  const {m,advance,read,go,lines,record,sounds}=scene('key',1);
  read();assert.equal(m.task,'ring');m.act();advance(10);m.act();advance(18);m.act();
  assert.equal(m.knocks,3);advance(24);assert.ok(!m.act());
  advance(171);assert.deepEqual(sounds.slice(0,6),['tap','tap','tap','answer','answer','answer']);
  read();assert.equal(m.door.open,0);go('knob');assert.equal(m.door.open,1);
  assert.equal(record.length,0);
  read();assert.deepEqual(lines,['early','awake','caught','both','welcome','back','again','run']);
  advance(250);assert.ok(!m.act()&&!m.next());assert.deepEqual(record,[['key',0]]);
});
for(const i of [1,2,3,4])test('头班车两张票，寄第 '+i+' 幕，留一份票根',()=>{
  const {m,advance,read,go,lines,record}=scene('train',1);
  read();go('left');assert.equal(m.train.punched,1);go('right');assert.equal(m.train.punched,2);
  read();go('handle');read();assert.ok(!m.anim);
  for(let j=1;j<i;j++){assert.equal(m.another(),true);assert.equal(m.another(),false);advance(179);read();}
  const n=(i-1)%3+1;
  assert.equal(m.train.distance,n);assert.equal(m.train.stamp,0);
  go('pick');assert.equal(m.train.stamp,n);go('post');
  assert.equal(m.train.post,1);assert.equal(record.length,0);
  read();assert.deepEqual(lines.slice(-3),['rush','slowly','next']);assert.deepEqual(record,[['train',n]]);
});
test('只有寄出的票会换图章，独立旅程、跨窗口、坏数据与存储拒绝',()=>{
  const data=new Map<string,string>();
  const disk={getItem:(n:string)=>data.get(n)??null,setItem:(n:string,s:string)=>void data.set(n,s)};
  const a=new MorningBook(),b=new MorningBook(),c=new MorningBook();
  a.connect(disk,'a');b.connect(disk,'a');c.connect(disk,'b');
  a.finish('well');b.finish('train',2);a.finish('key');b.refresh();
  assert.deepEqual(b.saved,{well:true,key:true,train:2});
  assert.deepEqual(c.saved,{well:false,key:false,train:0});
  a.finish('train',3);assert.equal(a.finish('train',0),false);
  assert.equal(a.saved.train,3);
  const other=new MorningBook();other.connect({getItem:()=>'{',setItem:()=>{throw Error();}},'bad');
  assert.ok(other.finish('key'));assert.ok(other.saved.key&&other.temporary);
});
