import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GroundStride} from '../src/stride.ts';
import type {CharacterId} from '../src/characters.ts';

function travel(id:CharacterId,hertz:number,speed:number){
  const step=new GroundStride();
  for(let i=0;i<=hertz*2;i++)step.update(id,i*.8*speed/hertz,-i*.6*speed/hertz,true,1/hertz);
  return step;
}

test('同一段匀速路程在 30、60、120 帧下的落脚点相同',()=>{
  for(const speed of [.43,.72,3.15,5.25,6.38]){
    const steps=[30,60,120].map(hz=>travel('ember',hz,speed));
    for(const step of steps){
      assert.ok(step.active);
      assert.ok(Math.abs(steps[0].phase-step.phase)<1e-8);
      assert.ok(Math.abs(steps[0].length-step.length)<1e-8);
      for(const leg of [0,1])assert.ok(Math.abs(step.position(leg)-steps[0].position(leg))<1e-8);
    }
  }
});

test('顶墙不会空转，松开后停步，换人、跳转和后台恢复不补走瞬移距离',()=>{
  const step=travel('mouse',60,5.25);
  const phase=step.phase;
  for(let i=0;i<6;i++)step.update('mouse',8.4,-6.3,true,1/60);
  assert.equal(step.blocked,false);
  step.update('mouse',8.4,-6.3,true,1/60);
  assert.ok(step.blocked&&!step.active);
  assert.equal(step.phase,phase);
  step.update('mouse',8.4,-6.27,true,1/60);
  assert.ok(!step.blocked&&step.active);
  step.update('mouse',8.4,-6.25,false,1/60);
  assert.ok(!step.active&&!step.blocked&&step.length===0);
  for(const [id,z,dt] of [['mouse',-6.22,.016],['moss',-6.16,.016],['moss',200,.016],['moss',200.1,.5]] as const){
    step.update(id,8.4,z,true,dt);
    assert.equal(step.length,0);
    assert.equal(step.active,false);
    step.update(id,8.4,z+.03,true,1/60);
    assert.ok(step.active&&step.length>0);
  }
});

test('慢走到冲刺时，脚掌交替承重，过渡点和循环边界没有位置跳变',()=>{
  for(const id of ['mouse','aban','luna'] as const){
    for(const speed of [.43,3.15,6.38]){
      const step=travel(id,60,speed);
      for(const leg of [0,1]){
        let position=0,up=0;
        for(let i=0;i<=1000;i++){
          step.phase=(i*.001+.25+.5*leg)%1;
          const p=step.position(leg),y=step.lift(leg);
          if(i===0)assert.equal(y,0);
          if(i===500)assert.ok(y>0&&step.lift(1-leg)===0);
          if(i>0)assert.ok(Math.abs(p-position)<.003&&Math.abs(y-up)<.002);
          position=p;up=y;
        }
      }
    }
  }
  const rolling=travel('egg',60,3.15);
  assert.ok(!rolling.active&&rolling.phase>0&&rolling.length>0);
});

test('坡长控制步相，重复画面保持承重，停步期间战斗或换人会取消收步',()=>{
  const step=new GroundStride(),dt=1/60;
  step.update('moss',0,0,true,dt,1,true);
  step.update('moss',.04,0,true,dt,1.01,true);
  assert.ok(Math.abs((step.phase-.17)*step.length-Math.hypot(.04,.01))<1e-9);
  const phase=step.phase;
  step.update('moss',.04,0,true,0,1.01,true);
  step.update('moss',.04,0,true,dt,1.01,true);
  assert.equal(step.phase,phase);
  assert.ok(step.active);
  step.update('moss',.04,0,false,dt,1.01,true);
  assert.ok(step.settling>.9);
  step.update('moss',.04,0,false,dt,1.01,false);
  assert.equal(step.settling,0);
  step.update('moss',0,0,true,dt,1,true);
  step.update('moss',.04,0,true,dt,1.01,true);
  step.update('moss',.04,0,false,dt,1.01,true);
  assert.ok(step.settling>.9);
  step.update('volt',.04,0,false,dt,1.01,true);
  assert.equal(step.settling,0);
});

test('急转身沿最短弧限制每帧转角，攻击、登壁和换人不会等镜头追上',()=>{
  for(const fps of [30,60,120]){
    const s=new GroundStride(),dt=1/fps;
    let yaw=s.facing('frost',0,true,dt);
    for(let i=0;i<Math.ceil(fps*.2);i++){
      const p=s.facing('frost',Math.PI,true,dt);
      assert.ok(p>=yaw&&p-yaw<=17*dt+.000001);
      yaw=p;
    }
    assert.equal(yaw,Math.PI);
    assert.equal(s.facing('frost',-Math.PI+.05,true,dt),-Math.PI+.05);
    assert.equal(s.facing('frost',0,false,dt),0);
    assert.equal(s.facing('egg',Math.PI,true,dt),Math.PI);
  }
});
