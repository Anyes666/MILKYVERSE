import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {starOrder} from '../src/characters.ts';
const hook=registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
}});
const {HemInertia,Swing}=await import('../src/hemInertia.ts');
hook.deregister();

test('风衣、披风与裙片的回摆跟随转向，前片和手臂留给原动作',()=>{
  const rear={verna:'Skirt4.L',peach:'Skirt1.BR',milu:'Cape2.L',serenna:'Cape2.B'};
  const fake=()=>({rotationQuaternion:Quaternion.Identity()} as TransformNode);
  for(const id of starOrder){
    const name=rear[id]??'Skirt2.B';
    const back=fake(),front=fake(),hand=fake(),hair=fake();
    const panel=new HemInertia(id,new Map([[name,back],['Skirt2.FL',front],['Hand.L',hand],['Hair3.C',hair]]));
    const rotate=(n:number,sign:number)=>{
      panel.reset();
      panel.advance(3.1,5.25,.01,false);
      for(let i=1;i<=n;i++){
        const yaw=3.1+sign*1.7*i/n;
        panel.advance(Math.atan2(Math.sin(yaw),Math.cos(yaw)),5.25,.1/n,false);
      }
      assert.ok(panel.apply());
      const a=back.rotationQuaternion!.clone();
      panel.apply();
      assert.deepEqual(back.rotationQuaternion!.asArray(),a.asArray());
      assert.ok(front.rotationQuaternion!.equals(Quaternion.Identity()));
      assert.ok(hand.rotationQuaternion!.equals(Quaternion.Identity()));
      assert.ok(hair.rotationQuaternion!.equals(Quaternion.Identity()));
      panel.restore();panel.restore();
      assert.ok(back.rotationQuaternion!.equals(Quaternion.Identity()));
      return a;
    };
    const a=rotate(6,1);
    assert.ok(a.z>.005,id);
    for(const step of [1,3,6,12])for(const dir of [-1,1]){
      const q=rotate(step,dir);
      assert.ok(Math.abs(q.z-dir*a.z)<1e-6&&Math.abs(q.x-a.x)<1e-6,id);
    }
    panel.advance(0,0,.3,false);
    assert.equal(panel.apply(),false);
  }
});

test('单次减速冲量在不同渲染帧率下有同一回摆，随后衰减并回到静止',()=>{
  const spring=new Swing();
  for(const damping of [.462,.715,1]){
    function sample(n:number){
      spring.reset();
      for(let i=0;i<n;i++)spring.advance(0,i===0?-1.73:0,.108/n,20.6,damping);
      return [spring.value,spring.velocity];
    }
    const [x,v]=sample(1);
    assert.ok(x<0&&v>0);
    for(const n of [2,3,6,9,24]){
      const [a,b]=sample(n);
      assert.ok(Math.abs(a-x)<1e-7&&Math.abs(b-v)<1e-7);
    }
    spring.advance(0,0,.103,20.6,damping);
    assert.ok(spring.value>0&&spring.value<.32);
    for(let k=0;k<120;k++)spring.advance(0,0,1/60,20.6,damping);
    assert.equal(spring.value,0);
    assert.equal(spring.velocity,0);
  }
});
