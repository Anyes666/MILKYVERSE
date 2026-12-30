import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import '@babylonjs/core/Materials/standardMaterial.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {Scene} from '@babylonjs/core/scene.js';
import {bindThinBuffers} from '../src/thinRecovery.ts';

const hook=registerHooks({resolve(id,context,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,context);
}});
const {ValleyParticles}=await import('../src/particles.ts');
hook.deregister();

// NullEngine normally reports every allocation as one byte and ignores
// uploads. Track the WebGL byte bounds while exercising Babylon's own
// partial update, geometry rebuild and context restoration callbacks.
class SizedEngine extends NullEngine{
  uploads:number[]=[];
  override createDynamicVertexBuffer(data:Float32Array|number[]){
    const buffer=super.createDynamicVertexBuffer(data);
    buffer.capacity=data.length*4;
    return buffer;
  }
  override updateDynamicVertexBuffer(buffer:{capacity:number},data:Float32Array|number[],offset=0){
    const bytes=data.length*4;
    assert.ok(offset+bytes<=buffer.capacity,'上传长度超过重建后的缓冲区容量');
    this.uploads.push(bytes);
  }
  restore(mesh:Mesh){
    mesh.geometry!._rebuild();
    this.onContextRestoredObservable.notifyObservers(this);
  }
}

test('部分上传后恢复完整矩阵和附加属性，保留可见数、隐藏状态和后续扩展空间',()=>{
  const engine=new SizedEngine(),scene=new Scene(engine);
  try{
    for(const [kind,stride] of [['tone',4],['swardReach',1]] as const){
      const mesh=new Mesh(kind,scene);
      mesh.setVerticesData('position',[0,0,0,1,0,0,0,0,1]);
      mesh.doNotSyncBoundingInfo=true;
      const matrices=new Float32Array(128*16),extra=new Float32Array(128*stride);
      bindThinBuffers(mesh,matrices,[kind,extra,stride]);
      for(const n of [2,7,0,128,1,120]){
        mesh.setEnabled(n>0);mesh.thinInstanceCount=n;
        if(n){
          mesh.thinInstancePartialBufferUpdate('matrix',n,0);
          mesh.thinInstancePartialBufferUpdate(kind,n,0);
          assert.deepEqual(engine.uploads.slice(-2),[n*64,n*stride*4]);
        }
        engine.restore(mesh);
        assert.equal(mesh.thinInstanceCount,n);
        assert.equal(mesh.isEnabled(),n>0);
        for(const [key,data] of [['world0',matrices],[kind,extra]] as const){
          const vb=mesh.getVertexBuffer(key)!;
          assert.equal(vb.getBuffer()!.capacity,data.byteLength);
          assert.equal(vb.getData(),data);
          assert.equal(vb.getInstanceDivisor(),1);
        }
      }
      mesh.dispose();
    }
  }finally{scene.dispose();engine.dispose();}
});

test('粒子扩容后按最新数组恢复，销毁后的批次不再重绑',()=>{
  const engine=new SizedEngine(),scene=new Scene(engine);
  try{
    const particles=new ValleyParticles(scene,()=>scene.defaultMaterial);
    const mesh=scene.getMeshByName('回响碎片 A #ffdf93') as Mesh;
    for(let i=0;i<45;i++)particles.emit(0,'#ffdf93',i,0,0,1,i<3?5:.1);
    particles.advance(.01);
    assert.equal(mesh.thinInstanceCount,45);
    particles.advance(.2);
    engine.restore(mesh);
    assert.equal(mesh.thinInstanceCount,3);
    const data=mesh.getVertexBuffer('world0')!.getData() as Float32Array;
    assert.equal(data.length,64*16);
    assert.equal(data[16*2+12],2);
    for(let i=0;i<60;i++)particles.emit(0,'#ffdf93',i,0,0,1,1);
    particles.advance(.01);
    assert.equal(mesh.thinInstanceCount,63);
    mesh.dispose();
    mesh.thinInstanceSetBuffer=()=>assert.fail('已销毁的批次收到恢复事件');
    engine.onContextRestoredObservable.notifyObservers(engine);
  }finally{scene.dispose();engine.dispose();}
});
