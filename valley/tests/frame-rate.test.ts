import test from 'node:test';
import assert from 'node:assert/strict';
import {frameRate,frameRates,frameWindow,gameFrameRate,FrameSchedule} from '../src/frameRate.ts';
import {RenderPose} from '../src/motion.ts';

test('帧率档位能从存档恢复，非法值回到传入的默认档',()=>{
 for(const rate of frameRates)assert.equal(frameRate(String(rate)),rate);
 for(const invalid of [null,'',-60,59.94,'NaN',Infinity])assert.equal(frameRate(invalid,120),120);
});
test('安卓版首次进入和旧高刷档都落在 60 帧，保留已选的 30 帧',()=>{
 for(const old of [null,undefined,'',60,90,120,144,210])assert.equal(gameFrameRate(old,true),60);
 assert.equal(gameFrameRate('30',true),30);assert.equal(gameFrameRate(144,false),144);
});
test('最慢连续一秒能发现跨两个整秒的卡顿',()=>{
 assert.equal(frameWindow(Array(140).fill(16)).minOneSecond,62);
 const gaps=[...Array(20).fill(16),...Array(12).fill(50),...Array(60).fill(16)];
 const timed=frameWindow(gaps);assert.equal(timed.worstMs,50);assert.equal(timed.over20ms,12);
 const stops=gaps.map((_,i)=>gaps.slice(0,i+1).reduce((a,b)=>a+b,0));stops.unshift(0);
 let slowest=Infinity;
 for(let t=1000;t<=stops.at(-1)!;t++)slowest=Math.min(slowest,stops.filter(x=>x>=t-1000&&x<t).length);
 assert.equal(timed.minOneSecond,slowest);assert.equal(frameWindow([16]).minOneSecond,null);
});
test('安卓补帧时钟在屏幕回调迟到时只绘制一张新画面，恢复前台后重新计时',()=>{
 const clock=new FrameSchedule(),draws:number[]=[];
 for(let t=1;t<=2001;t+=1){if(clock.claim(t,60))draws.push(t);assert.equal(clock.claim(t,60),false);}
 assert.equal(draws.length,121);assert.ok(draws.slice(1).every((t,i)=>t-draws[i]>=16));
 assert.ok(clock.claim(5500,60));assert.equal(clock.claim(5501,60),false);assert.ok(clock.claim(5502,30));
});
test('高刷画面在两个物理步之间连续移动，转身经过最短角度，传送立即生效',()=>{
 const motion=new RenderPose<{x:number;y:number;z:number;yaw:number}>();
 const old={x:0,y:0,z:0,yaw:Math.PI-.1},now={x:1,y:.5,z:-1,yaw:-Math.PI+.1};
 motion.capture(old);
 const half=motion.sample(now,.5);
 assert.deepEqual([half.x,half.y,half.z],[.5,.25,-.5]);assert.ok(Math.abs(half.yaw-Math.PI)<1e-10);
 assert.equal(now.x,1);assert.equal(motion.sample(now,1),now);
 const far={...now,x:41};assert.equal(motion.sample(far,.5),far);
});
