import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gather,stageCounter,loadLanes} from '../src/landfall.ts';

test('返谷 · 林地与营地分批到达，实际加载进度和原始排列均保留',async()=>{
  const entries:string[]=[];
  const count=stageCounter((n,total)=>entries.push(n+'/'+total));
  const late=Promise.withResolvers<string>();
  const garden=gather([late.promise,Promise.resolve('树')],count);
  const village=gather([Promise.resolve('灯'),Promise.resolve('门')],count);
  assert.deepEqual(await village,['灯','门']);
  assert.equal(entries.at(-1),'3/4');
  late.resolve('溪');
  assert.deepEqual(await garden,['溪','树']);
  assert.deepEqual(entries,['0/2','0/4','1/4','2/4','3/4','4/4']);
});

test('返谷 · 载入失败须传给重试页，未完成的资源不计入',async()=>{
  let n=0,total=0;
  await assert.rejects(gather([Promise.resolve(1),Promise.reject(Error('未载入'))],stageCounter((x,y)=>{n=x;total=y;})),/未载入/);
  assert.deepEqual([n,total],[1,2]);
  assert.deepEqual(await gather([Promise.resolve(2)]),[2]);
});



test('返谷 · 两条通道中较快的一条会继续处理下一位，任何一位都只处理一次',async()=>{
  const log:number[]=[];
  const pending=Array.from({length:4},()=>Promise.withResolvers<void>());
  const work=loadLanes(4,i=>{log.push(i);return pending[i].promise;},()=>true);
  assert.deepEqual(log,[0,1]);
  pending[1].resolve();await Promise.resolve();
  assert.deepEqual(log,[0,1,2]);
  pending[2].resolve();await Promise.resolve();
  assert.deepEqual(log,[0,1,2,3]);
  pending[3].resolve();pending[0].resolve();await work;
  assert.deepEqual(log,[0,1,2,3]);
});

test('返谷 · 离场或模型故障后不再开始新的导入',async()=>{
  for(const fail of [true,false]){
    let live=true;
    const pending=Promise.withResolvers<void>();
    const log:number[]=[];
    const work=loadLanes(4,i=>{log.push(i);return i?pending.promise:fail?Promise.reject(new Error('失效')):Promise.resolve();},()=>live);
    if(fail)await assert.rejects(work,/失效/);
    else live=false;
    pending.resolve();await Promise.resolve();
    if(!fail)await work;
    assert.deepEqual(log,[0,1]);
  }
});
