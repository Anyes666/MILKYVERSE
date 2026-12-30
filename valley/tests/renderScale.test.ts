import test from 'node:test';
import assert from 'node:assert/strict';
import {initialQuality,renderScale,valleyPreset} from '../src/settings.ts';
test('安卓横竖屏与高分平板以像素数限制画布，三档渐进提升分辨率',()=>{
 for(const [w,h,dpr] of [[866,308,2.625],[915,412,2.625],[412,915,2.625],[1280,800,2],[2400,1080,3],[640,320,1]]){
   let previous=0;
   for(const q of ['low','medium','high'] as const){
     const scale=renderScale(q,dpr,w,h,true),px=w*h/(scale*scale);
     assert.ok(px>=previous&&px<=valleyPreset[q].pixels+1);
     assert.ok(scale>=1/dpr);previous=px;
     assert.equal(scale,renderScale(q,dpr,h,w,true));
   }
 }
 assert.equal(renderScale('high',1,1920,1080,false),1);
 assert.equal(renderScale('low',1,1920,1080,false),1.35);
});
test('尊重已选画质，默认独立考虑核心数和设备内存',()=>{
  assert.equal(initialQuality('low',false,16,8),'low');
  assert.equal(initialQuality('high',true,2,2),'high');
  assert.equal(initialQuality(null,true,2,8),'low');
  assert.equal(initialQuality(null,true,4,4),'medium');
  assert.equal(initialQuality(null,true,8,8),'high');
  assert.equal(initialQuality('bogus',false,2,2),'high');
});
