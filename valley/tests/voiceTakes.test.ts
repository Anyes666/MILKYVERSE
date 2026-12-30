import test from 'node:test';
import assert from 'node:assert/strict';
import {VoiceTakes} from '../src/voiceTakes.ts';

const tick=()=>Promise.resolve();
const checkAbort=(e:unknown)=>e instanceof DOMException&&e.name==='AbortError';

test('同一行重按合并，翻过十行只取仍在屏幕上的那句',async()=>{
  const takes=new VoiceTakes<number>();
  const seen:number[]=[];
  const all=[];
  for(let i=0;i<11;i++){
    takes.cancel();
    const p=takes.read('line'+i,async()=>{seen.push(i);return i;});
    assert.equal(takes.read('line'+i,async()=>999),p);
    all.push(p);
  }
  const result=await Promise.allSettled(all);
  assert.deepEqual(seen,[10]);
  assert.deepEqual([...takes.cache.keys()],['line10']);
  assert.equal(await all[10],10);
  assert.ok(result.slice(0,-1).every(r=>r.status==='rejected'&&checkAbort(r.reason)));
});

test('两人的叠音一起撤销，旧的慢解码不能覆盖重听的同一句',async()=>{
  const takes=new VoiceTakes<number>();
  const signals:AbortSignal[]=[];
  let release!:(n:number)=>void;
  const slow=(s:AbortSignal)=>{
    signals.push(s);
    return new Promise<number>(resolve=>{release=resolve;});
  };
  const a=takes.read('wan',slow),b=takes.read('frog',slow);
  await tick();
  assert.equal(signals.length,2);
  takes.cancel();
  const replay=takes.read('frog',async()=>34);
  await Promise.all([assert.rejects(a,checkAbort),assert.rejects(b,checkAbort)]);
  assert.ok(signals.every(s=>s.aborted));
  release(1);
  assert.equal(await replay,34);
  await tick();
  assert.deepEqual([...takes.cache.keys()],['frog']);
  assert.equal(await takes.read('frog',async()=>0),34);
});

test('只能缓存六句完成的录音，点旧句会提升它的保留顺序',async()=>{
  const takes=new VoiceTakes<number>();
  for(let i=1;i<=6;i++)await takes.read('a'+i,async()=>i);
  const broken=takes.read('missing',async()=>{throw Error('not found');});
  await assert.rejects(broken,/not found/);
  assert.equal(takes.cache.size,6);
  assert.equal(await takes.read('a1',async()=>99),1);
  await takes.read('missing',async()=>7);
  takes.cancel();
  assert.deepEqual([...takes.cache.keys()],['a3','a4','a5','a6','a1','missing']);
});

test('超时也能终止不响应取消的解码任务，稍后可以重试',async()=>{
  const takes=new VoiceTakes<string>(18);
  let signal!:AbortSignal;
  const first=takes.read('late',s=>{signal=s;return new Promise(()=>{});});
  await assert.rejects(first,checkAbort);
  assert.ok(signal.aborted);
  assert.equal(takes.cache.size,0);
  assert.equal(await takes.read('late',async()=>'到站'),'到站');
});
