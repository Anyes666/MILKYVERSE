import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {followCamera,foregroundVisibility} from '../src/followCamera.ts';
import {Valley,solidAt} from '../src/world.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const tent=world.data.props.find(p=>p.k==='Tent')!;
const lamp=world.data.props.find(p=>p.k==='Lantern'&&p.x===-3&&p.z===-41)!;

test('雪中回营贴住帐篷时保持原近镜，帐篷仍参与行走碰撞',()=>{
  const pivot={x:-2.4827563,y:1.8418012,z:-41.6009481};
  const fit=followCamera(world,pivot,.139793,.01,3.534237,false);
  assert.deepEqual(fit,{pitch:.01,length:3.534237,obstructed:false,steep:false});
  assert.ok(world.nearby(pivot.x,pivot.z).includes(tent)&&solidAt(tent,pivot.y-1.05));
  const focus={...pivot,z:-pivot.z},eye={x:-2.95545,y:1.88433,z:45.10094};
  assert.equal(foregroundVisibility(eye,focus,tent),0);
  assert.equal(foregroundVisibility(eye,focus,lamp),0);
});

test('帐篷四周可达位置转满一圈，近镜不缩进人物，岸坡和木箱依然避让',()=>{
  let samples=0;
  for(const d of [1.48,1.7,1.96,2.2,2.6,3.2])for(let i=0;i<24;i++){
    const x=tent.x+d*Math.sin(i*Math.PI/12),z=tent.z+d*Math.cos(i*Math.PI/12);
    const y=world.ground(x,z)+1.05;
    if(world.nearby(x,z).some(p=>Math.hypot(x-p.x,z-p.z)<p.c+.279))continue;
    for(let j=0;j<24;j++)for(const pitch of [-.18,.01,.22,.9]){
      const yaw=j*Math.PI/12;
      const f=followCamera(world,{x,y,z},yaw,pitch,3.1,false);
      assert.equal(f.length,3.1);
      assert.ok(f.pitch>=pitch);
      const reach=f.length*Math.cos(f.pitch);
      const ex=x-reach*Math.sin(yaw),ez=z-reach*Math.cos(yaw);
      assert.ok(y+f.length*Math.sin(f.pitch)>world.ground(ex,ez)+.3);
      samples++;
    }
  }
  assert.ok(samples>10000);
});

test('路灯和帐篷的遮挡随转向平滑恢复，镜头上方和无主角取景独立判断',()=>{
  for(const p of [tent,lamp]){
    const x=p.x,y=p.y+1.2,z=-p.z;
    const eye={x:x-5,y,z},focus={x:x+5,y,z};
    assert.equal(foregroundVisibility(eye,focus,p),0);
    assert.equal(foregroundVisibility(eye,null,p),1);
    assert.equal(foregroundVisibility({x,y,z},null,p),0);
    assert.equal(foregroundVisibility({x,y:y+8,z},null,p),1);
    assert.equal(foregroundVisibility({...eye,y:y+8},{...focus,y:y+8},p),1);
    let last=0;
    for(let i=0;i<=500;i++){
      const v=foregroundVisibility({...eye,z:z+i*.01},{...focus,z:z+i*.01},p);
      assert.ok(v>=last&&v-last<.027);
      last=v;
    }
    assert.equal(last,1);
  }
  assert.equal(foregroundVisibility({x:tent.x+3.43,y:tent.y+.21,z:-tent.z},null,tent),0);
});
