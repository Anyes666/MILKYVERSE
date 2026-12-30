import {test} from 'node:test';
import assert from 'node:assert/strict';
import {climate,conditions,WeatherClock} from '../src/weather.ts';

test('天气只接受已定义的本地偏好，非法参数和旧存档仍按晴空进入',()=>{
  for(const w of conditions) assert.equal(climate(w),w);
  for(const query of ['__proto__','constructor','smog','',null,undefined])assert.equal(climate(query),'clear');
});
test('任意旅行天气均可一键轮换另外三种取景天气并立即复原',()=>{
  for(const base of conditions){
    const w=new WeatherClock();w.chosen=base;w.update(0);
    const queue=new Set([w.current]);
    for(let i=0;i<4;i++){
      w.advance();w.update(0);
      assert.equal(w.chosen,base);
      assert.equal(w.rain,Number(w.current==='rain'));
      assert.equal(w.bow,Number(w.current==='bow'));
      assert.equal(w.snow,Number(w.current==='snow'));
      queue.add(w.current);
    }
    assert.equal(w.preview,'journey');assert.equal(w.current,base);
    assert.equal(queue.size,4);
  }
});
test('快速换天色不叠加过曝，按时间而非帧数收敛，拍照退出也不会改旅行选择',()=>{
  const trace=(hz:number)=>{
    const w=new WeatherClock();w.chosen='rain';w.update(0);
    w.chosen='snow';
    for(let i=0;i<hz;i++)w.update(1/hz);
    const point=w.snow;
    assert.ok(point>.86&&point<.91);
    for(let i=0;i<300;i++){
      if(i%7===0)w.chosen=conditions[(i*5)%4];
      w.update(1/hz);
      assert.ok(w.snow>=0&&w.bow>=0&&w.rain>=0&&w.bow+w.snow+w.rain<=1.002);
    }
    w.chosen='rain';w.update(4);
    assert.equal(w.rain,1);
    w.preview='snow';w.update(0);assert.equal(w.snow,1);
    w.preview='journey';w.update(0);assert.equal(w.rain,1);assert.equal(w.snow,0);
    return point;
  }
  assert.ok(Math.abs(trace(30)-trace(120))<1e-7);
});