import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Valley} from '../src/world.ts';
import {terrainGeometry} from '../src/terrainTiles.ts';
import {paintSand} from '../src/riverside.ts';
import {ValleyRidges} from '../src/valleyRidges.ts';

// Node requires the extension on light.ts's imports, unlike the game bundler.
const hook=registerHooks({resolve(id,context,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,context);
}});
const {groundSamplers,groundFragment,bindGround,courtPaint}=await import('../src/valleyGround.ts');
hook.deregister();

test('谷外衔接带与谷内共享地表笔触、树冠、接缝法线和河口湿沙',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const map=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
    const w=new Valley(map),g=w.data.grid,{p,ii,col}=terrainGeometry(w),normals:number[]=[];
    paintSand(w,col);
    VertexData.ComputeNormals(p,ii,normals,{useRightHandedSystem:true});
    const meadow=new Mesh('原野与小径',scene);
    meadow.setVerticesData('position',p,false,3);meadow.setVerticesData('normal',normals,false,3);
    meadow.setVerticesData('color',col,false,4);meadow.setIndices(ii);
    const mat=new ShaderMaterial('ground',scene,{vertexSource:'',fragmentSource:groundFragment('','')});
    meadow.material=mat;bindGround(mat,scene);
    const far=new ShaderMaterial('树冠远景',scene,{vertexSource:'',fragmentSource:''});
    const atlas=new Texture(null,scene);far.setTexture('leaves',atlas);
    new ValleyRidges(scene,w);
    const patches=scene.meshes.filter(m=>m.name.startsWith('谷外山水 '));
    assert.equal(patches.length,25);
    const paint=patches[0].material as ShaderMaterial;
    assert.ok(paint.options.defines.includes('#define RIDGE_APRON'));
    assert.ok(!mat.options.defines.includes('#define RIDGE_APRON'));
    assert.ok(!mat.options.samplers.includes('woodland'));
    for(const tex of [atlas,...mat.getActiveTextures()])assert.ok(paint.hasTexture(tex));
    const seen=new Set<number>();
    for(const patch of patches){
      const pos=patch.getVerticesData('position')!,normal=patch.getVerticesData('normal')!,ink=patch.getVerticesData('color')!;
      for(let i=0;i<ink.length/4&&ink[i*4+2]===0&&ink[i*4+3]===0;i++){
        const k=(pos[3*i]-g.x)/g.step+g.nx*(-pos[3*i+2]-g.z)/g.step;
        seen.add(k);
        for(let c=0;c<3;c++)assert.ok(Math.abs(normal[3*i+c]-normals[3*k+c])<.000001);
        assert.equal(ink[4*i],Math.fround(col[4*k+1]));
        assert.equal(ink[4*i+1],Math.fround(col[4*k+3]));
      }
    }
    assert.equal(seen.size,2*(g.nx+g.nz-2));
  }finally{scene.dispose();engine.dispose();}
});

test('地表两张笔触贴图均为无损 RGB，方向与多级采样一致',()=>{
  const engine=new NullEngine();
  try{
    const scene=new Scene(engine);
    const material=new ShaderMaterial('ground',scene,{vertexSource:'',fragmentSource:groundFragment('','')},
      {samplers:[...groundSamplers]});
    bindGround(material,scene);
    const textures=material.getActiveTextures();
    assert.equal(textures.length,2);
    assert.equal(new Set(textures.map(t=>t.name)).size,2);
    for(const texture of textures){
      assert.ok(texture instanceof Texture);
      assert.equal(texture.invertY,false);
      assert.equal(texture.noMipmap,false);
      assert.equal(texture.samplingMode,Texture.TRILINEAR_SAMPLINGMODE);
      assert.equal(texture.wrapU,Texture.WRAP_ADDRESSMODE);
      assert.equal(texture.wrapV,Texture.WRAP_ADDRESSMODE);
      const file=readFileSync(new URL('../../game/'+texture.name,import.meta.url));
      assert.equal(file.toString('ascii',8,16),'WEBPVP8L');
      assert.equal(file.readUInt32LE(4)+8,file.length);
      assert.equal(file[20],0x2f);
      const header=file.readUInt32LE(21);
      assert.equal((header&16383)+1,1024);
      assert.equal(((header>>>14)&16383)+1,1024);
      assert.equal(header>>>28,0);
    }
  }finally{engine.dispose();}
});

test('绳纹外圈留在六根钟庭石柱内，菱形嵌件对准柱轴',()=>{
  const map=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
  const pillars=map.props.filter((p:{k:string})=>p.k==='CourtPillar');
  assert.equal(pillars.length,6);
  const {x,z,span}=courtPaint;
  const axes=new Set();
  for(const pillar of pillars){
    const dx=pillar.x-x,dz=pillar.z-z;
    const radius=Math.hypot(dx,dz);
    assert.ok(Math.abs(radius-12.4)<.01);
    assert.ok(radius-pillar.c>span*11.61/32);
    const axis=Math.atan2(dz,dx)*3/Math.PI;
    assert.ok(Math.abs(axis-Math.round(axis))<.001);
    axes.add((Math.round(axis)+6)%6);
  }
  assert.equal(axes.size,6);
});
