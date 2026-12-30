import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as tick} from 'node:timers/promises';
import {characterModel} from '../../src/characters.ts';
import {introParty,rest} from '../../src/voyage/base.ts';
import {getLeg} from '../../src/voyage/levels.ts';
import {Trail} from '../../src/voyage/trail/rules.ts';
import {openingDouble,openingParty} from '../../src/voyage/openingParty.ts';

const urls=introParty.map(p=>characterModel(p.id));
test('首段 · 第一步就能切换任意队员，旧脚步的影子仍用原槽位',()=>{
  for(let slot=0;slot<4;slot++){
    const a=new Trail(getLeg(1,0));
    assert.notEqual(a.guide.team,false);
    a.step({...rest(),slot,z:1,cast:true});
    assert.equal(a.pose().slot,slot);
    for(let i=0;i<32;i++)a.step({...rest(),slot:(slot+1)%4,z:1});
    assert.equal(a.echo()?.slot,slot);
    assert.equal(a.pose().slot,(slot+1)%4);
  }
});

test('首段 · 开场双角独立，原件只交接一次，四人都解包完成才就绪',async t=>{
  const requests:string[]=[],started:number[]=[];
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    requests.push(url);
    return new Response(new Uint8Array([42]));
  });
  const prior=Object.getOwnPropertyDescriptor(globalThis,'window');
  t.after(()=>{if(prior)Object.defineProperty(globalThis,'window',prior);else Reflect.deleteProperty(globalThis,'window');});
  Object.defineProperty(globalThis,'window',{configurable:true,value:{setTimeout:()=>0}});
  const pair=openingDouble();
  const [one,two]=await Promise.all([pair.read(new AbortController().signal),pair.read(new AbortController().signal)]);
  one![0]=8;assert.equal(two![0],42);two![0]=9;
  pair.keep();
  let ready=false;
  const wait=urls.map(()=>Promise.withResolvers<void>());
  const task=openingParty(introParty,new AbortController(),async(i,bytes)=>{
    assert.equal(bytes[0],42);
    started.push(i);
    await wait[i].promise;
  }).then(()=>{ready=true;});
  assert.deepEqual(requests,urls);
  await tick();assert.deepEqual(started,[0,1]);
  wait[1].resolve();await tick();assert.deepEqual(started,[0,1,2]);
  wait[2].resolve();await tick();assert.deepEqual(started,[0,1,2,3]);
  wait[3].resolve();await tick();assert.equal(ready,false);
  wait[0].resolve();await task;assert.equal(ready,true);
  await openingParty(introParty,new AbortController(),async()=>{});
  assert.deepEqual(requests,[...urls,...urls]);
});

test('首段 · 排在后面的文件失败也要立即取消，不能等前两个文件',async t=>{
  const stop=new AbortController();
  t.mock.method(globalThis,'fetch',async(url:string,{signal}:{signal:AbortSignal})=>{
    if(url===urls[3])return new Response(null,{status:503});
    return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
  });
  await assert.rejects(openingParty(introParty,stop,async()=>{}),/角色模型读取失败/);
  assert.ok(stop.signal.aborted);
});
