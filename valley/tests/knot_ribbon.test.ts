import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {partyOrder,type CharacterId} from '../src/characters.ts';
import {weave} from '../src/knot/ribbon.ts';
import {SpellMesh} from '../src/spellMesh.ts';

test('袖结 · 双线准点落在受击点或两肩，低画质保留纹样，不占用额外网格',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),draw=new SpellMesh(scene);
  const eye=new Vector3(10,6,-3);
  scene.activeCamera=new FreeCamera('袖结测试',eye,scene);
  type Point=Readonly<{x:number;y:number;z:number}>;
  const a:Point=Object.freeze({x:7,y:1.05,z:7}),b:Point=Object.freeze({x:10,y:1.83,z:11});
  function frame(id:CharacterId,which:'strike'|'cover',t:number,low:boolean,from=a){
    draw.begin(eye);
    weave(draw,id,which,from,b,t,low);
    draw.finish();
    const n=draw['vertices'];
    assert.ok(n<1024);
    assert.equal(draw.mesh.isEnabled(),n>0);
    assert.equal(draw['points'],0);
    assert.ok(draw['xyz'].subarray(0,3*n).every(Number.isFinite));
    assert.ok(draw['rgba'].subarray(0,4*n).every(v=>v>=0&&v<=1));
    return n;
  }
  // Recover the center of each stroke endpoint from its two edge vertices,
  // including SpellMesh's sign change on the Z axis.
  function reaches(x:number,y:number,z:number){
    const xyz=draw['xyz'];
    for(let i=6;i<draw['vertices']*3;i+=12){
      if(Math.abs(xyz[i]+xyz[i+3]-2*x)<.001&&Math.abs(xyz[i+1]+xyz[i+4]-2*y)<.001&&
        Math.abs(xyz[i+2]+xyz[i+5]+2*z)<.001)return true;
    }
    return false;
  }
  try{
    for(const which of ['strike','cover'] as const){
      const marks=new Set<string>();
      for(const id of partyOrder){
        assert.equal(frame(id,which,0,false),0);
        const before=frame(id,which,.43,true);
        for(const t of [.08,.27,.44,.59,.75,.91]){
          const high=frame(id,which,t,false);
          const low=frame(id,which,t,true);
          assert.ok(low>0&&low<high);
          if(t!==.44)continue;
          assert.ok(low>before+32);
          if(which==='strike')assert.ok(reaches(b.x,b.y,b.z));
          else{
            assert.ok(reaches(b.x-.5,b.y+.06,b.z-.42));
            assert.ok(reaches(b.x+.5,b.y+.06,b.z-.42));
          }
          // Geometry alone must distinguish partners, even without colour.
          marks.add(draw['xyz'].subarray(3*(low-28),3*low).join());
        }
        assert.ok(frame(id,which,.44,false,b)>0);
        assert.equal(frame(id,which,1,false),0);
      }
      assert.equal(marks.size,partyOrder.length);
    }
    scene.activeCamera.position.set(18,6,-11);
    frame('peach','cover',.59,false);
    assert.ok(reaches(b.x+.42,b.y+.06,b.z-.5));
    assert.ok(reaches(b.x+.42,b.y+.06,b.z+.5));
    assert.equal(scene.meshes.length,1);
  }finally{scene.dispose();engine.dispose();}
});
