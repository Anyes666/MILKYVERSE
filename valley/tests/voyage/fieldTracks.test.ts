import assert from 'node:assert/strict';
import test from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {makeLeg} from '../../src/voyage/levels.ts';
import {themeFor} from '../../src/voyage/themes.ts';
import {mode as trail} from '../../src/voyage/trail/index.ts';
import {mode as trace} from '../../src/voyage/trace/index.ts';
import {pilot as walk} from './trail.ts';
import {pilot as cross} from './trace.ts';

function fixture(chapter:number){
  const engine=new NullEngine(),scene=new Scene(engine);
  const existing=new Mesh('谷地原有地标',scene);
  const position=new Vector3(),target=new Vector3();
  const camera={position,fov:.9,setTarget(v:Vector3){target.copyFrom(v);},
    getViewMatrix(){return Matrix.LookAtRH(position,target,Vector3.Up());},
    getProjectionMatrix(){return Matrix.PerspectiveFovRH(this.fov,568/320,.09,650);},
    getTransformationMatrix(){return this.getViewMatrix().multiply(this.getProjectionMatrix());}};
  const stage={scene,camera,low:true,field:true,theme:themeFor(chapter)};
  const ctx=new Proxy({} as CanvasRenderingContext2D,{get:(_,key)=>key==='measureText'?
    (label:string)=>({width:label.length*13}):()=>({addColorStop(){}})});
  const canvas={ctx,w:568,h:320,top:52,bottom:72,touch:true};
  return {scene,stage,canvas,close(){
    assert.equal(scene.meshes.length,1);
    assert.equal(scene.meshes[0],existing);
    assert.equal(scene.materials.length+scene.cameras.length+scene.lights.length,0);
    scene.dispose();engine.dispose();
  }};
}

test('谷地寻迹 · 两处分岔的脚下格点与规则等高，退出保留原场景',()=>{
  const a=trail.create(makeLeg(1,'trail'));
  const {scene,stage,canvas,close}=fixture(1);
  const art=trail.paint(a,stage);
  const forks=new Set<number>();
  for(;a.status==='playing'&&a.ticks<2*a.leg.span;a.step(walk(a))){
    if(a.ticks%60)continue;
    const before=a.probe();
    art.draw(.1,canvas);
    assert.deepEqual(a.probe(),before);
    if(a.delivery)forks.add(a.row);
    const under=scene.meshes.filter(m=>m.alphaIndex===-24&&m.isEnabled()).find(m=>{
      const {minimum:l,maximum:r}=m.getBoundingInfo().boundingBox;
      return l.x<=a.x&&r.x>=a.x&&l.z<=-a.z&&r.z>=-a.z;
    });
    assert.ok(under);
    const v=under.getVerticesData('position')!;
    for(let i=0;i<v.length;i+=3)assert.ok(Math.abs(v[i+1]-a.map.floor(v[i],-v[i+2]))<.0001);
  }
  assert.equal(forks.size,2);
  assert.equal(a.status,'clear');
  art.dispose();close();
});

test('谷地借影 · 反读、门、雨幕和升降桥均保留，切换路段不引入旧海面与远山',()=>{
  const a=trace.create(makeLeg(48,'trace'));
  const {scene,stage,canvas,close}=fixture(12);
  const art=trace.paint(a,stage);
  const paths=new Set<string>();
  for(;a.status==='playing'&&a.ticks<2*a.leg.span;a.step(cross(a))){
    if(a.ticks%30)continue;
    const before=a.probe();
    art.draw(.1,canvas);
    assert.deepEqual(a.probe(),before);
    if(a.turned)paths.add('reverse');
    paths.add(a.arch().kind);
    assert.equal(scene.meshes.filter(m=>m.name==='两座桥').length,1);
    assert.equal(scene.meshes.filter(m=>m.name==='双桥 · 两岸花结').length,1);
    if(a.arch().kind==='lift')assert.ok(scene.getMeshByName('借重桥'));
    for(const m of scene.meshes)if(m.getTotalVertices()){
      const {minimum:l,maximum:r}=m.getBoundingInfo().boundingBox;
      assert.ok(l.x>=-10&&r.x<=10,m.name);
    }
  }
  assert.equal(a.status,'clear');
  for(const k of ['reverse','rain','hurdle','fork','lift'])assert.ok(paths.has(k),k);
  art.dispose();close();
});
