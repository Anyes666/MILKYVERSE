import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {AssetContainer} from '@babylonjs/core/assetContainer.js';
import {Scene} from '@babylonjs/core/scene.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {starOrder} from '../src/characters.ts';
import {Daylight} from '../src/light.ts';
import {dressStar} from '../src/starSilk.ts';
import {portraits,starBlink,starExpression,dialogueEyes} from '../src/starSilkFace.ts';
import type {WeatherClock} from '../src/weather.ts';

test('九人的虹膜中心落在各自眼睑内，开合的唇线始终留在面部区域',()=>{
  for(const id of starOrder){
    const {right,left,iris,face,mouth,articulation}=portraits[id];
    const cx=(right[0]+left[0])*.5,cy=(right[1]+left[1])*.5;
    assert.ok(right[0]+right[2]<cx&&left[0]-left[2]>cx,id);
    for(const eye of [right,left]){
      assert.ok(Math.hypot(iris[0]/eye[2],iris[1]/eye[3])<1,id);
      assert.ok(iris[2]>0&&iris[3]>0,id);
    }
    const [offset,tilt,curve,drop]=articulation;
    for(const level of [0,.5,1]){
      for(const x of [-1,-.5,0,.5,1]){
        const px=mouth[0]+mouth[2]*x;
        const py=mouth[1]+mouth[3]*(offset+x*(tilt+curve))-level*drop;
        assert.ok(py<Math.min(right[1]-right[3],left[1]-left[3]),id);
        assert.ok(Math.hypot((px-cx)/face[0],(py-cy)/face[1])<.94,id);
      }
    }
  }
});

test('九人眨眼错峰，30 帧下可完整闭眼，长间隔后回到睁眼状态',()=>{
  const firsts=new Set<number>();
  for(const id of starOrder){
    const [first,interval]=portraits[id].rhythm;
    firsts.add(first);
    assert.equal(starBlink(id,0),0);
    assert.equal(starBlink(id,first),0);
    assert.equal(starBlink(id,first+.1),1);
    assert.equal(starBlink(id,first+.28),0);
    let closed=false,strokes=0;
    for(let i=0;i<(first+4.5*interval)*30;i++){
      const amount=starBlink(id,i/30);
      assert.ok(amount>=0&&amount<=1);
      if(!closed&&amount>.985){closed=true;strokes++;}
      if(amount===0)closed=false;
    }
    assert.equal(strokes,6,id); // Includes one double blink.
  }
  assert.equal(firsts.size,starOrder.length);
});

test('表情跟随关节动作的相位，循环两端自然回到中性表情',()=>{
  const neutral={lid:0,smile:0};
  for(const clip of ['Greet','Welcome','Hurt','Taste','Offer','Groove']){
    for(const phase of [-1,0,1,2])assert.deepEqual(starExpression(clip,phase),neutral);
    for(let i=0;i<=100;i++){
      const {lid,smile}=starExpression(clip,i/100);
      assert.ok(lid>=0&&lid<=1&&smile>=0&&smile<=1);
    }
  }
  assert.deepEqual(starExpression('Idle',.5),neutral);
  assert.deepEqual(starExpression('Hurt',.3),{lid:1,smile:0});
  assert.equal(starExpression('Taste',.5).lid,1);
  assert.ok(starExpression('Greet',.41).smile>.5);
});

test('听者注视对方，高低不同的同伴彼此俯仰，镜头静止时没有视线抖动',()=>{
  const side={speaking:false,facing:1,incline:-.138,still:false,solo:false};
  for(const id of starOrder){
    const low=dialogueEyes(id,side,.44,false,false);
    const high=dialogueEyes(id,{...side,facing:-1,incline:.138},.44,false,false);
    assert.ok(low.x>.21&&low.y>.12&&high.x<-.21&&high.y<-.12);
    const still={...side,speaking:true,still:true};
    assert.deepEqual(dialogueEyes(id,still,.156,true,true),dialogueEyes(id,still,.896,true,true));
    for(const incline of [-.6,0,.6])for(let i=0;i<120;i++){
      const q=dialogueEyes(id,{...side,incline,speaking:true},i/60,true,true);
      assert.ok(Math.abs(q.x)<=.33&&Math.abs(q.y)<=.184);
    }
  }
  const shiori={...side,speaking:true,incline:0};
  assert.ok(dialogueEyes('shiori',shiori,.62,true,false).x<0);
  assert.ok(dialogueEyes('shiori',shiori,1.22,true,false).x>0);
  assert.ok(dialogueEyes('milu',shiori,.52,true,false).y<-.1);
});

test('九人的口型默认静止，语音强度可独立控制，眨眼和笑容不重置口型',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const roles=new Set<number>();
    for(const id of starOrder){
      const asset=new AssetContainer(scene);
      const mesh=MeshBuilder.CreatePlane(id,{},scene);
      const pbr=new PBRMaterial(id,scene);
      pbr.albedoTexture=RawTexture.CreateRGBATexture(new Uint8Array([255,255,255,255]),1,1,scene);
      pbr.metallicTexture=RawTexture.CreateRGBATexture(new Uint8Array([0,198,0,255]),1,1,scene);
      mesh.material=pbr;
      asset.meshes.push(mesh);
      asset.materials.push(pbr);
      asset.textures.push(pbr.albedoTexture,pbr.metallicTexture);
      const mat=dressStar(asset,id);
      roles.add(mat['_ints'].role);
      assert.equal(mat['_floats'].talk,0);
      assert.equal(mat['_floats'].lipCurve,0);
      assert.deepEqual(mat['_vectors4'].leftEye.asArray(),portraits[id].left);
      assert.deepEqual(mat['_vectors4'].rightEye.asArray(),portraits[id].right);
      assert.deepEqual(mat['_vectors4'].mouth.asArray(),portraits[id].mouth);
      assert.deepEqual(mat['_vectors4'].articulation.asArray(),portraits[id].articulation);
      assert.ok(portraits[id].articulation[3]>0&&portraits[id].articulation[3]<portraits[id].mouth[3]);
      mat.setFloat('smile',.46).setFloat('lid',.62);
      for(const talk of id==='sunny'?[-1,-.4,.2,.5,1,0]:[.21,.5,.75,1,0]){
        mat.setFloat('talk',talk).setFloat('lipCurve',talk-.24);
        mesh.onBeforeBindObservable.notifyObservers(mesh);
        assert.equal(mat['_floats'].talk,talk);
        assert.equal(mat['_floats'].lipCurve,talk-.24);
        assert.equal(mat['_floats'].lid,.62);
        assert.equal(mat['_floats'].smile,.46);
      }
      asset.dispose();
    }
    assert.equal(roles.size,starOrder.length);
  }finally{scene.dispose();engine.dispose();}
});

test('星雨材质复用原贴图，重复穿戴无额外绑定，场景统一控制雨雪和昼夜',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),day=new Daylight(scene);
  try{
    const asset=new AssetContainer(scene);
    assert.throws(()=>dressStar(asset,'eve'),/缺少网格/);
    const mesh=MeshBuilder.CreatePlane('试衣',{},scene);
    const original=new PBRMaterial('原装',scene);
    mesh.material=original;
    asset.meshes.push(mesh);
    asset.materials.push(original);
    assert.throws(()=>dressStar(asset,'eve'),/缺少颜色或衣料贴图/);
    const swatch=()=>RawTexture.CreateRGBATexture(new Uint8Array([224,193,178,255]),1,1,scene);
    original.albedoTexture=swatch();original.metallicTexture=swatch();
    asset.textures.push(original.albedoTexture,original.metallicTexture);
    const mat=dressStar(asset,'eve');
    assert.equal(mesh.material,mat);
    assert.equal(dressStar(asset,'eve'),mat);
    assert.equal(mesh.onBeforeBindObservable.observers.length,1);
    assert.deepEqual(mat.getActiveTextures(),[original.albedoTexture,original.metallicTexture]);
    day.collect(scene);day.collect(scene);
    day.update(.92,.76,{rain:.4,bow:.13,snow:0} as WeatherClock);
    assert.equal(day.materials.filter(m=>m===mat).length,1);
    assert.deepEqual(mat['_vectors3'].weatherBand.asArray(),[.4,.13,0]);
    assert.equal(mat['_floats'].dusk,.92);
    assert.equal(mat['_floats'].starlit,.76);
    asset.dispose();
    assert.ok(!scene.materials.includes(mat));
  }finally{scene.dispose();engine.dispose();}
});
