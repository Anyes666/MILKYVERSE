import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {Valley} from '../src/world.ts';

// Resolve the runtime's extensionless Babylon imports as in waterfalls.mjs.
// The bundle stays in memory. NullEngine inspects geometry and material
// inputs only. Shader compilation and appearance need a real WebGL context.
const {outputFiles}=await build({
  stdin:{resolveDir:fileURLToPath(new URL('../',import.meta.url)),contents:`
    export {NullEngine} from '@babylonjs/core/Engines/nullEngine';
    export {Scene} from '@babylonjs/core/scene';
    export {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
    export {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
    export {FallsView} from './src/waterfalls.ts';
  `},
  bundle:true,platform:'node',format:'esm',write:false
});
const {NullEngine,Scene,Vector3,Vector4,FreeCamera,FallsView}=await import(
  'data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const raw=readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8');

test('三处水帘各用自己的宽度与落差，河底深度通道仍与地形相符',()=>{
  const world=new Valley(JSON.parse(raw)),engine=new NullEngine(),scene=new Scene(engine);
  try{
    new FallsView(scene,world);
    assert.equal(scene.meshes.length,world.data.falls.length*2);
    for(const [i,fall] of world.data.falls.entries()){
      const mesh=scene.getMeshByName('瀑布水景 '+(i+1));
      const pos=mesh.getVerticesData('position'),color=mesh.getVerticesData('color');
      const sections=[0,0,0];
      for(let j=0;j<pos.length/3;j++){
        const section=color[j*4],depth=color[j*4+1],span=color[j*4+2];
        sections[section]++;
        if(section===0){
          assert.ok(Math.abs(depth-fall.width)<1e-4);
          assert.ok(Math.abs(span-(fall.base+fall.rise-fall.pool.y))<1e-4);
        }else{
          const floor=world.ground(pos[3*j],-pos[3*j+2]);
          assert.ok(Math.abs(pos[3*j+1]-floor-depth)<.001);
          assert.ok(span>=0&&span<=1);
        }
      }
      assert.ok(sections.every(n=>n>0));
    }
    assert.deepEqual(world.data,JSON.parse(raw));
  }finally{scene.dispose();engine.dispose();}
});

test('潭面与出水口按渲染坐标接收脚点和水纹，未传动作时清除上帧余波',()=>{
  const world=new Valley(JSON.parse(raw)),engine=new NullEngine(),scene=new Scene(engine);
  try{
    const cam=new FreeCamera('测试',new Vector3(0,3,0),scene);
    cam.getViewMatrix(true);
    const falls=new FallsView(scene,world);
    const wake=new Vector4(1.2,-3,.76,4.68);
    for(const [i,{pool}] of world.data.falls.entries()){
      const hero={x:pool.x,y:pool.y-.12,z:pool.z};
      falls.update(7,hero,false,.45,wake);
      const water=scene.getMeshByName('瀑布水景 '+(i+1));
      assert.ok(water.isEnabled());
      const data=water.material.serialize();
      assert.deepEqual(data.vectors3.walker,[hero.x,hero.y,-hero.z]);
      assert.deepEqual(data.vectors4.wake,[1.2,-3,.76,4.68]);
      falls.update(8,hero,true);
      assert.deepEqual(water.material.serialize().vectors4.wake,[0,0,0,0]);
    }
  }finally{scene.dispose();engine.dispose();}
});
