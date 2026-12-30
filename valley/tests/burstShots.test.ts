import test from 'node:test';
import assert from 'node:assert/strict';
import {characters,partyOrder} from '../src/characters.ts';
import {framing,frameSetting,playFrames,shotAt,shotRect} from '../src/burstShots.ts';

test('每招水中倒影从出手开始，命中时题字显全，收招前退干净',()=>{
  assert.deepEqual(Object.keys(framing).sort(),[...partyOrder].sort());
  for(const id of partyOrder){
    const act=characters[id].ultimate,hit=act.hit/24;
    const peak=shotAt(id,hit)!;
    assert.equal(peak.flash,1,id);
    assert.equal(peak.opacity,1,id);
    assert.equal(peak.ink,1,id);
    assert.equal(peak.orbitHead,['egg','mouse','peach','eve'].includes(id),id);
    assert.ok(peak.end<act.frames/24&&peak.end>hit);
    for(const elapsed of [-1,NaN,Infinity,peak.end,act.frames/24]){
      assert.equal(shotAt(id,elapsed),undefined);
    }
    let prev=0;
    for(let f=0;f<peak.end*120;f++){
      const key=shotAt(id,f/120)!;
      for(const v of Object.values(key))assert.ok(typeof v==='boolean'||Number.isFinite(v),id);
      assert.ok(key.span>=.4&&key.span<=1.65&&key.span>=prev,id);
      assert.ok(Math.abs(key.swing)<.43&&Math.abs(key.lean)<.1&&Math.abs(key.tilt)<.19);
      for(const v of [key.ink,key.flash,key.opacity,key.u,key.movement])assert.ok(v>=0&&v<=1);
      prev=key.span;
    }
  }
});

test('平板、竖屏、手机横屏的水纹范围受限，小于最低空间时取消绘制',()=>{
  for(const [w,h] of [[866,308],[568,320],[390,844],[1366,768],[3840,1080],[320,600],[768,1024]]){
    const r=shotRect(w,h)!;
    assert.ok(r.left>=0&&r.top>=.18*h);
    assert.ok(r.width+r.left<=(w/h>=1.1?.4:.675)*w+1);
    assert.ok(r.top+r.height<.49*h);
    assert.ok(Math.abs(r.width/3.2-r.height)<=.51);
  }
  assert.equal(shotRect(269,630),undefined);
  assert.equal(shotRect(790,190),undefined);
  assert.equal(shotRect(NaN,260),undefined);
});

test('自动模式遵守画质与减少动态效果两项设置，手动开关独立',()=>{
  for(const arg of ['auto',1,true,'',null,'yes','all'])assert.equal(frameSetting(arg),'auto');
  for(const low of [true,false])for(const reduced of [true,false]){
    assert.equal(playFrames(frameSetting('on'),low,reduced),true);
    assert.equal(playFrames(frameSetting('off'),low,reduced),false);
    assert.equal(playFrames(frameSetting('auto'),low,reduced),!low&&!reduced);
  }
});
