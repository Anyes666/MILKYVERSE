import test from 'node:test';
import assert from 'node:assert/strict';
import {Take,arrange,limitMs,maxNotes,readBell,renderTune,sampleRate,songKey,tones,type Tap} from '../src/song.ts';
import {initial} from '../src/save.ts';
import {journalName} from '../src/journeySlot.ts';
import {frequency} from '../src/music.ts';

test('首音定起点，允许和弦，保留快慢差异，撤音后等到敲击才继续计时',()=>{
  const take=new Take();
  assert.equal(take.elapsed(18000),0);
  for(const [key,time] of [[0,30000],[3,30000],[2,30167],[5,30611]])take.tap(key,time);
  assert.deepEqual(take.notes,[{key:0,ms:0},{key:3,ms:0},{key:2,ms:167},{key:5,ms:611}]);
  take.undo();assert.equal(take.running,false);
  take.tap(4,50000);take.tap(1,50120);
  assert.deepEqual(take.notes.slice(-2),[{key:4,ms:611},{key:1,ms:731}]);
  while(take.notes.length)take.undo();
  take.tap(3,62000);assert.deepEqual(take.notes,[{key:3,ms:0}]);
});

test('八秒与二十四音各自封顶，边界时刻可录，撤销后能补录',()=>{
  const take=new Take();
  take.tap(0,1000);take.tap(3,1000+limitMs);take.tap(5,1001+limitMs);
  assert.equal(take.notes.length,2);
  const dense=new Take();
  for(let i=0;i<maxNotes+2;i++)dense.tap(i%6,100*i);
  assert.equal(dense.notes.length,maxNotes);
  dense.undo();dense.tap(0,99999);
  assert.equal(dense.notes.at(-1)?.ms,2300);
});

test('伙伴只续写尾音，接唱沿用最后几次敲击的节奏，原曲不限速',()=>{
  const notes=[{key:0,ms:0},{key:1,ms:17},{key:3,ms:333},{key:4,ms:495}];
  const phrases=new Set();
  for(const speaker of ['moomoo','frog','mouse','egg','aban'] as const){
    const result=arrange(notes,speaker);
    assert.deepEqual(result.slice(0,4),notes.map(n=>({...n,reply:false})));
    const tail=result.slice(4);
    assert.deepEqual(tail.map(n=>n.ms),[1020,1336,1498]);
    assert.ok(tail.every(n=>n.reply&&n.key>=0&&n.key<6));
    phrases.add(tail.map(n=>n.key).join(''));
    assert.equal(arrange(notes,speaker,true)[0].ms,0);
  }
  assert.equal(phrases.size,5);
});

test('校验本机饭铃记录，恢复原曲后仍保留自编曲，旧档和损坏的数据回到原曲',()=>{
  const bell={tone:1,selected:false,notes:[{key:0,ms:0},{key:4,ms:528}]};
  assert.deepEqual(readBell(JSON.stringify(bell)),bell);
  for(const raw of [null,'{', '{}','[]', ' '.repeat(2049)])assert.equal(readBell(raw),null);
  for(const bad of [{tone:-1},{tone:4},{tone:'1'},{selected:1},{notes:[]},{notes:[null]},{notes:[{key:6,ms:0}]},
    {notes:[{key:0,ms:1}]},{notes:[...bell.notes,{key:0,ms:444}]},{notes:[...bell.notes,{key:1,ms:8001}]},
    {notes:Array.from({length:25},()=>({key:0,ms:0}))}]){
    assert.equal(readBell(JSON.stringify({...bell,...bad})),null);
  }
});

test('瓷碗新档可用，用钓获历史、石头和风环分别开放其余音色',()=>{
  const save=initial(),access=()=>tones.map(t=>t.ready(save));
  assert.deepEqual(access(),[true,false,false,false]);
  save.picnic.catches[1]++;assert.equal(save.picnic.fish,0);
  assert.deepEqual(access(),[true,true,false,false]);
  save.stones.push('grove');assert.deepEqual(access(),[true,true,true,false]);
  save.supper.wind=true;assert.ok(access().every(Boolean));
});

function power(samples:Float32Array,hz:number){
  let a=0,b=0;
  for(let i=0;i<samples.length;i++){
    const angle=i*2*Math.PI*hz/sampleRate;
    a+=Math.cos(angle)*samples[i];b+=Math.sin(angle)*samples[i];
  }
  return Math.hypot(a,b);
}

test('四种合成音色都保持六键对应音高，音头与收尾无阶跃，密集滑奏不溢出',()=>{
  const pitches=[62,64,66,69,71,74].map(frequency);
  const signatures=pitches.map(()=>new Set<number>());
  for(let tone=0;tone<tones.length;tone++){
    for(let key=0;key<pitches.length;key++){
      const pcm=renderTune(tone,[{key,ms:0,reply:false}]);
      assert.equal(pcm[0],0);assert.equal(pcm.at(-1),0);
      const energy=pitches.map(hz=>power(pcm,hz));
      assert.equal(energy.indexOf(Math.max(...energy)),key);
      assert.ok(energy[key]>200);
      signatures[key].add(Math.round(energy[key]));
    }
  }
  for(const timbres of signatures)assert.equal(timbres.size,tones.length);
  const dense:Tap[]=Array.from({length:maxNotes},(_,i)=>({key:i%6,ms:i}));
  const pcm=renderTune(0,arrange(dense,'mouse'));
  assert.ok(pcm.every(sample=>Number.isFinite(sample)&&Math.abs(sample)<=1));
});

test('三份玩家旅程和同名试验槽的饭铃分开存放',()=>{
  const names=['journey=1','journey=2','journey=3','trial=play&slot=journey2','trial=play&slot=journey3'];
  const keys=names.map(query=>songKey(journalName(new URLSearchParams(query))));
  assert.equal(new Set(keys).size,names.length);
  assert.ok(keys.slice(3).every(key=>key.includes('.qa.')));
});
