import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {introParty,type Stage,type Canvas} from '../../src/voyage/base.ts';
import {themeFor} from '../../src/voyage/themes.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {mode as tide} from '../../src/voyage/tide/index.ts';
import {bank,center} from '../../src/voyage/tide/course.ts';
import {mode as wind} from '../../src/voyage/wind/index.ts';

function check(run:(stage:Stage,overlay:Canvas)=>void){
  const engine=new NullEngine();
  try{
    const scene=new Scene(engine);scene.useRightHandedSystem=true;
    const camera=new FreeCamera('谷地',Vector3.Zero(),scene);
    scene.fogStart=13;scene.fogEnd=580;
    const ctx=new Proxy({} as CanvasRenderingContext2D,{get:(_,name)=>
      name==='createRadialGradient'?()=>({addColorStop(){}}):
      name==='measureText'?()=>({width:62}):()=>{}
    });
    run({field:true,theme:themeFor(1),scene,camera,low:false},{ctx,w:568,h:320,top:56,bottom:72});
    assert.deepEqual([scene.fogStart,scene.fogEnd],[13,580]);
    assert.deepEqual([engine.scenes.length,scene.cameras.length],[1,1]);
    assert.deepEqual([scene.meshes.length,scene.geometries.length,scene.materials.length],[0,0,0]);
  }finally{engine.dispose();}
}

test('谷地渡灯 · 两岸随河心弯曲，船身可达处水面连续，岔口和终点绘制后完整回收',()=>check((stage,overlay)=>{
  const party=[...introParty];
  party[0]={...party[0],id:'brook'};party[1]={...party[1],id:'sunny'};
  const a=tide.create(makeLeg(1,'tide',party)),art=tide.paint(a,stage);
  const river=stage.scene.getMeshByName('长河')!,xyz=river.getVerticesData('position')!;
  const widths=new Map<number,number[]>();
  for(let i=0;i<xyz.length;i+=3){
    const z=-xyz[i+2],x=xyz[i]-center(z,a.chart.phase);
    assert.ok(Math.abs(x)<bank+3.2);
    if(z<0||z>a.chart.finish||xyz[i+1]!==0)continue;
    if(!widths.has(z))widths.set(z,[]);
    widths.get(z)!.push(x);
  }
  assert.ok(widths.size>a.chart.finish);
  for(const xs of widths.values())assert.ok(Math.min(...xs)<-bank-1&&Math.max(...xs)>bank+1);
  for(const i of [0,a.chart.reaches.findIndex(r=>r.kind==='fork'),a.chart.reaches.length-1]){
    a.index=i;a.z=a.reach.z-12;a.x=center(a.z,a.chart.phase);
    const state=a.probe();
    art.draw(1/60,overlay);
    assert.deepEqual(a.probe(),state);
    assert.equal(stage.scene.getMeshByName('归灯埠')!.isEnabled(),a.reach.kind==='home');
  }
  art.dispose();
}));

test('谷地追风 · 四种路段保留目标并露出脚下谷地，远雾不扩大局部网格数量',()=>check((stage,overlay)=>{
  const a=wind.create(makeLeg(1,'wind')),art=wind.paint(a,stage);
  for(const land of ['檐','溪','风','天']){
    a.next=a.track.path.indexOf(land)*4;
    a.distance=Math.round((a.mark!.z-12)*1000);
    const state=a.probe();
    art.draw(1/60,overlay);
    assert.deepEqual(a.probe(),state);
    assert.ok(stage.scene.getMeshByName('金色风眼'));
    const chunks=stage.scene.meshes.filter(m=>m.name.startsWith('夜渡 ·'));
    assert.ok(chunks.length>0&&chunks.length<=6);
    for(const m of chunks){
      const colors=m.getVerticesData('color')!;
      for(let i=3;i<colors.length;i+=4)assert.notEqual(colors[i],5,'不能在脚下铺设云层');
    }
  }
  art.dispose();
}));
