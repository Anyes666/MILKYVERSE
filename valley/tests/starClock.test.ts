import assert from 'node:assert/strict';
import test from 'node:test';
import {StarClock,nextLook} from '../src/starClock.ts';

test('镜头预览不影响真实时辰，快门前立刻切换，退出恢复旅程',()=>{
 const sky=new StarClock();
 sky.update(false,false);
 for(const [name,light,stars] of [['sun',0,0],['dusk',1,0],['stars',1,1],['journey',0,0]] as const){
   sky.preview=nextLook(sky.preview);
   sky.update(false,false,1/60);
   assert.deepEqual([sky.preview,sky.dusk,sky.stars,sky.evening],[name,light,stars,false]);
 }
 sky.eveningStars=true;sky.update(true,false);sky.preview='sun';sky.update(true,false,1/60);
 assert.deepEqual([sky.dusk,sky.stars,sky.evening],[0,0,true]);
 sky.preview='journey';sky.update(true,false,1/60);
 assert.deepEqual([sky.dusk,sky.stars],[1,1]);
});

test('晚霞、漫天繁星和巡灯夜航渐变一致，返程保持原选项',()=>{
 for(const prefer of [false,true]){
   const sky=new StarClock();sky.eveningStars=prefer;sky.update(false,false);
   const phase=(rest:boolean,voyage:boolean,late:number,stars:number)=>{
     let previous=sky.stars;
     for(let i=1;i<=300;i++){
       sky.update(rest,voyage,1/60);
       assert.ok(sky.stars>=0&&sky.stars<=sky.dusk&&sky.dusk<=1);
       assert.ok(Math.abs(previous-sky.stars)<.031);
       previous=sky.stars;
     }
     assert.deepEqual([sky.dusk,sky.stars,sky.eveningStars],[late,stars,prefer]);
   };
   phase(false,true,1,1);
   phase(false,false,0,0);
   phase(true,false,1,Number(prefer));
   phase(true,true,1,1);
   phase(true,false,1,Number(prefer));
   phase(false,false,0,0);
 }
});
