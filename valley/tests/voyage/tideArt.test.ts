import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {random,tau} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {themeFor} from '../../src/voyage/themes.ts';
import {bank,center} from '../../src/voyage/tide/course.ts';
import {Lacquer,paintInk} from '../../src/voyage/tide/ink.ts';
import {tree} from '../../src/voyage/tide/grove.ts';
import {tie,cargo} from '../../src/voyage/tide/quay.ts';
import {create} from '../../src/voyage/tide/rules.ts';
import {town,pier} from '../../src/voyage/tide/town.ts';

const dye={leaf:0x208260,bloom:0xf88984,gold:0xffc85c,ink:0x191640,accent:0x38f4fd,slate:0x615378,stone:0x777771};

test('渡灯美术 · 立体树冠的活动顶点、索引与随机序列',()=>{
  for(let ch=1;ch<=12;ch++){
    const next=[];
    for(const low of [false,true]){
      const p=new Lacquer(),roll=random(106);
      tree(p,0,1,0,6,dye,ch,roll,low);
      next.push(roll());
      assert.equal(p.tri.length%3,0);
      assert.ok(p.tri.every(i=>Number.isInteger(i)&&i>=0&&i<p.xyz.length/3));
      assert.ok(p.xyz.every(Number.isFinite));
      assert.ok(p.rgba.every(v=>v>=0&&v<=1));
      assert.ok(p.rgba.filter((_,i)=>i%4===3).some(v=>v<1)||low&&ch!==1&&ch!==2);
      assert.equal(p.rgba[3],1,'树根固定');
    }
    assert.equal(next[0],next[1],'树冠细节不可改变下一个随机数');
  }
});

test('渡灯美术 · 弯道两侧的缆桩、栈台和货物避开船身',()=>{
  for(let ch=1;ch<=12;ch++)for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const phase=i*tau/8,z=i*36;
      const p=new Lacquer(),x=(v:number)=>center(v,phase)+side*11.65;
      tie(p,x(z),z,x(z+6),side,dye);
      cargo(p,x(z+3)+side*1.5,1.062,z+3,side,ch,dye);
      for(let j=0;j<p.xyz.length;j+=3){
        const gap=side*(p.xyz[j]-center(-p.xyz[j+2],phase))-bank;
        assert.ok(gap>1.18,`第${ch}章，离航线边界仅 ${gap} 米`);
      }
    }
  }
});

test('渡灯美术 · 十二章首段与终点各合为一网格，低画质保留预算',()=>{
  const engine=new NullEngine();
  try{
    const scene=new Scene(engine),camera=new FreeCamera('test',Vector3.Zero(),scene);
    for(let ch=1;ch<=12;ch++){
      const ferry=create(makeLeg(ch*4,'tide')),start=ferry.probe();
      for(const low of [false,true]){
        const stage={scene,camera,theme:themeFor(ch),low},mat=paintInk(stage);
        const bank=town(ferry,stage,mat,0),dock=pier(ferry,stage,mat);
        assert.equal(scene.meshes.length,2);
        assert.ok(bank.getTotalIndices()/3<(low?18000:23000));
        for(const mesh of [bank,dock]){
          assert.ok(mesh.getTotalVertices()<65536);
          assert.ok(mesh.getVerticesData('position')!.every(Number.isFinite));
          assert.ok(mesh.getIndices()!.every(i=>i>=0&&i<mesh.getTotalVertices()));
          assert.equal(mesh.isPickable,false);
          mesh.dispose();
        }
        mat.dispose();
        assert.deepEqual(ferry.probe(),start);
      }
    }
  }finally{engine.dispose();}
});
