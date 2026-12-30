import test from 'node:test';
import assert from 'node:assert/strict';
import {Mailbox} from '../src/ferry/mailbox.ts';
import {invitees,type Drop} from '../src/starBook.ts';

function cupboard(){
  const shelf=new Map<string,string>();
  return {getItem:(k:string)=>shelf.get(k)??null,setItem:(k:string,v:string)=>shelf.set(k,v)} as Storage;
}
const ticket:Drop[]=['silk','silk','gold','silk','silk','gold','silk','silk','silk','aster'];
const copy=(store?:Storage,name='window')=>{
  const box=new Mailbox();
  box.connect(store,name);
  return box;
};

test('选定的对象随存档保留，已同行或未开放的角色不能挤掉可选人选',()=>{
  const s=cupboard(),a=copy(s);
  a.choose('aster');
  assert.equal(copy(s).focus(invitees),'aster');
  assert.equal(copy(s,'other').focus(invitees),'eve');
  assert.equal(copy(s).focus(['mio','shiori'],'sunny'),'mio');
  assert.equal(copy(s).focus(invitees,'milu'),'milu');
  assert.equal(copy(s).focus(invitees,'sunny'),'aster');
  s.setItem('echo-valley.letter.window.wish','__proto__');
  assert.equal(copy(s).focus(invitees),'eve');
});

test('重放仅取完整流水的末批，改动早期记录也使旧回执作废',()=>{
  const s=cupboard(),box=copy(s),history:Drop[]=['gold','silk',...ticket];
  box.posted(history,2);
  const reload=copy(s),before=structuredClone(history);
  const replay=reload.latest(history);
  assert.deepEqual(replay,ticket);
  replay?.reverse();
  assert.deepEqual(history,before);
  assert.deepEqual(reload.latest(history),ticket);
  assert.equal(reload.latest(['silk','gold',...ticket]),undefined);
  assert.equal(reload.latest(ticket),undefined);
  assert.equal(reload.latest([...history,'silk']),undefined);
  const next:Drop[]=[...history,'mio'];
  box.posted(next,history.length);
  assert.deepEqual(reload.latest(next),['mio']);
  box.connect(s,'other');
  assert.equal(box.latest(next),undefined);
});

test('异常、陈旧以及超长的回执不会被当成物资来源',()=>{
  const s=cupboard(),history:Drop[]=['gold',...ticket];
  const encode=(from:unknown,items:unknown)=>JSON.stringify({from,history:items});
  for(const raw of ['','}','null','undefined','[1,2]','""',encode(null,ticket),encode({},history),
    encode('1',history),encode(0,history),encode(-1,history),encode(2.1,history),
    encode(11,history),encode(2,ticket),encode(1,{length:11}),' '.repeat(2049)+encode(1,history)]){
    s.setItem('echo-valley.letter.window.last',raw);
    assert.equal(copy(s).latest(history),undefined,raw.slice(0,60));
  }
  const box=copy();
  for(const from of [-1,0,11,12,.3,NaN,Infinity]){
    box.posted(history,from);
    assert.equal(box.latest(history),undefined);
  }
});

test('禁用本地存储仍可选人、回看，换存档会清空临时状态',()=>{
  const deny=()=>{throw new Error('private tab');};
  const box=copy({getItem:deny,setItem:deny} as unknown as Storage);
  box.choose('milu');box.posted(ticket,0);
  assert.equal(box.focus(invitees),'milu');
  assert.deepEqual(box.latest(ticket),ticket);
  box.connect(undefined,'resume');
  assert.equal(box.focus(invitees),'eve');
  assert.equal(box.latest(ticket),undefined);
});
