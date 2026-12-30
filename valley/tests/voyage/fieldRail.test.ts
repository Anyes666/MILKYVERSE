import assert from 'node:assert/strict';
import test from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Viewport} from '@babylonjs/core/Maths/math.viewport.js';
import type {FieldContext,FieldLens} from '../../src/field/live.ts';
import {rest,type Canvas} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {railMachine} from '../../src/voyage/rail/field.ts';
import {carriage,fork,framing,point,quay,stop} from '../../src/voyage/rail/fieldTrack.ts';
import {ferryX,forkX,islandY,length} from '../../src/voyage/rail/chart.ts';
import {create,inner} from '../../src/voyage/rail/rules.ts';
import {pilot} from './rail.ts';

const screens=[
  {w:1360,h:760,top:84,bottom:56,touch:false},
  {w:844,h:390,top:68,bottom:40,touch:true},
  {w:866,h:308,top:62,bottom:40,touch:true},
  {w:390,h:844,top:84,bottom:80,touch:true},
];
const ctx=new Proxy({} as CanvasRenderingContext2D,{get:()=>()=>({addColorStop(){}})});
function close(actual:number[],expected:number[]){
  assert.ok(actual.every((n,i)=>Math.abs(n-expected[i])<1e-9),actual+' ≠ '+expected);
}
function sceneFixture(){
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
  const context={ui:{view:{scene}},site:{x:23.5,y:1.21,z:-29.75}} as FieldContext;
  const previous=globalThis.Path2D;
  if(!previous)Object.defineProperty(globalThis,'Path2D',{value:class{},configurable:true});
  return {scene,context,finish(){
    if(!previous)Reflect.deleteProperty(globalThis,'Path2D');
    scene.dispose();engine.dispose();
  }};
}
// Tap the projection of the actual 3D lamp using Babylon's own matrices,
// independently of the HUD projection routine.
function screenTap(scene:Scene,lens:FieldLens,{w,h}:Canvas,[x,y,z]:number[]){
  const root=scene.transformNodes[0];
  const view=Matrix.LookAtRH(lens.eye,lens.target,Vector3.Up());
  const projection=Matrix.PerspectiveFovRH(lens.fov,w/h,.09,650);
  const pos=Vector3.Project(new Vector3(x,y+.055,-z),root.computeWorldMatrix(true),
    view.multiply(projection),new Viewport(0,0,w,h));
  return {u:Math.round(pos.x)/w,v:Math.round(pos.y)/h};
}

test('现场调度 · 用三维灯座投影点击 48 站，车辆沿原岔道、桥面和泊台运行，可提前交接',()=>{
  const {scene,context,finish}=sceneFixture();
  try{
    for(let station=1;station<=48;station++){
      const a=create(makeLeg(station,'rail')),m=railMachine(context,a);
      const canvas={ctx,...screens[(station-1)%screens.length]};
      const before=a.probe();
      m.draw(0,canvas);
      assert.deepEqual(a.probe(),before);
      const active=scene.meshes.filter(x=>x.isEnabled());
      assert.ok(active.length<=8);
      assert.ok(active.reduce((sum,x)=>sum+x.getTotalIndices()/3,0)<55000);
      for(const mesh of scene.meshes)assert.ok(mesh.getTotalVertices()>0&&mesh.getTotalVertices()<65536);
      let ahead=0;
      while(a.status==='playing'&&a.ticks<a.runs.length*480){
        const order=pilot(a);
        const pre=a.next&&a.ticks%12===0?a.next.cars.find(c=>c.first!==c.lane&&(!a.linked||a.next!.run.express===c.side)):undefined;
        if(pre||order.tap){
          const car=pre??a.urgent,anchor=inner(car)?point(car.side,car.exit):fork(car.side);
          const tap=screenTap(scene,m.draw(0,canvas),canvas,anchor);
          const input=m.read({...rest(),tap});
          if(pre)ahead++;
          assert.deepEqual(input.tap,pre?{u:ferryX(pre.side,forkX),v:islandY[1]}:order.tap);
          a.step(input);
        }else a.step(order);
        for(const c of a.cars){
          if(c.at===c.fork)close(carriage(c).p,fork(c.side));
          if(c.at===c.pickup)close(carriage(c).p,stop(c.side,c.lane));
          if(c.at===(c.pickup+c.points)/2)assert.equal(carriage(c).p[1],c.exit===c.lane?0:.45);
          if(c.at===c.points)close(carriage(c).p,point(c.side,c.exit));
          if(c.at===length)close(carriage(c).p,quay(c.side,a.run.berth));
        }
      }
      assert.ok(ahead>0);
      assert.equal(a.status,'clear');assert.equal(a.meter().stars,3);assert.equal(a.misses,0);
      m.dispose();
      assert.equal(scene.meshes.length,0);assert.equal(scene.materials.length,0);
      assert.equal(scene.transformNodes.length,0);
    }
  }finally{finish()}
});

test('现场调度 · 旋转画面保留键盘边沿，非灯位不误扳，问路和缓行使用原冷却',()=>{
  const {context,finish}=sceneFixture();
  try{
    for(const screen of screens){
      const a=create(makeLeg(32,'rail')),machine=railMachine(context,a);
      machine.draw(0,{ctx,...screens[0]});machine.draw(0,{ctx,...screen});
      const {keyX,keyY}=framing(screen);
      const tap=(x:number,y:number)=>machine.read({...rest(),tap:{u:x/screen.w,v:y/screen.h}});
      const left={...rest(),x:-1},right={...rest(),x:1};
      for(const order of [left,left,right,right])a.step(machine.read(order));
      assert.equal(a.changes,2);
      assert.equal(tap(0,0).tap,undefined);
      a.step(tap(keyX,keyY));assert.equal(a.assisted,true);
      a.step(tap(screen.w-keyX,keyY));assert.equal(a.slow,150);assert.equal(a.linked,false);
      a.step(tap(screen.w-keyX,keyY));assert.equal(a.slow,149);
      machine.dispose();
    }
  }finally{finish()}
});
