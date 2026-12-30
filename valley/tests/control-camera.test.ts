import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {climbAnchor,climbHeading,followCamera,portraitBlend,markerInLens} from '../src/followCamera.ts';
import {Valley,obstacleHeight,type Prop,type WorldData} from '../src/world.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')) as WorldData);
const pointOnArm=(pivot:{x:number;y:number;z:number},yaw:number,pitch:number,length:number)=>({
  x:pivot.x-Math.sin(yaw)*Math.cos(pitch)*length,
  y:pivot.y+Math.sin(pitch)*length,
  z:pivot.z-Math.cos(yaw)*Math.cos(pitch)*length
});

test('风口旗杆完整避开镜头，远侧、上方和视线外的路标仍在',()=>{
  const eye={x:169.54,y:11.67,z:-224.19},focus={x:176,y:10.18,z:-226.41};
  assert.ok(markerInLens(eye,focus,172.42,9.77,-225.12,1.74));
  assert.equal(markerInLens(eye,focus,178,10,-227,1.74),false);
  assert.equal(markerInLens(eye,focus,172,17,-225,1.74),false);
  assert.equal(markerInLens(eye,focus,172,10,-230,1.74),false);
  assert.equal(markerInLens(eye,focus,168,11,-223,1.74),false);
});

test('贴近时移向全身中心，原先的跟拍距离保留向前观察角度',()=>{
  assert.equal(portraitBlend(3.1),1);
  assert.equal(portraitBlend(7),0);
  assert.equal(portraitBlend(12),0);
  let last=1;
  for(let i=0;i<=100;i++){
    const t=portraitBlend(3.1+.023*i);
    assert.ok(t<=last&&t>=0&&last-t<.016);
    last=t;
  }
  assert.ok(last<1e-8);
});

test('开阔钟庭和已修吊桥旁保留玩家的镜头角度及距离',()=>{
  for(const [x,z,yaw] of [[3,414,Math.PI],[-2.598,233,Math.PI/2]]){
    const pivot={x,z,y:world.floor(x,z,Infinity,true)+1.05};
    assert.deepEqual(followCamera(world,pivot,yaw,.22,7,true),{pitch:.22,length:7,steep:false,obstructed:false});
  }
});

test('攀爬南面旋转越过切线，镜头不再瞬间缩至 18 厘米或穿入两处岩壁',()=>{
  for(const wall of world.data.platforms.filter(p=>p.climb)){
    const pivot={...climbAnchor(wall,Math.PI),y:wall.base+2.1};
    for(const yaw of [.5*Math.PI,.51*Math.PI,Math.PI,-Math.PI]){
      const safe=climbHeading(yaw,Math.PI);
      const fit=followCamera(world,pivot,safe,.22,7,false);
      assert.equal(fit.length,7,wall.id+' '+yaw);
      const eye=pointOnArm(pivot,safe,fit.pitch,fit.length);
      assert.ok(Math.hypot(eye.x-wall.x,eye.z-wall.z)>wall.r+1);
    }
  }
});
test('沿岩壁绕一圈并大幅左右拖动，视角始终在外侧，镜头中心不落入台面',()=>{
  for(const wall of world.data.platforms.filter(p=>p.climb)){
    for(const delta of [-6,0,6]){
      let yaw=0;
      for(let i=0;i<=96;i++){
        const outward=i*Math.PI/48,pivot={...climbAnchor(wall,outward),y:wall.base+2.1};
        yaw=climbHeading(yaw,outward,delta);
        assert.ok(Math.cos(outward+Math.PI-yaw)>.32);
        const fit=followCamera(world,pivot,yaw,.22,7,false);
        assert.ok(fit.length>=3.1,wall.id+' '+i+' '+JSON.stringify(fit));
        for(let d=0;d<=fit.length;d+=.12){
          const p=pointOnArm(pivot,yaw,fit.pitch,d);
          assert.ok(Math.hypot(p.x-wall.x,p.z-wall.z)>wall.r+.14);
        }
      }
    }
  }
});

test('实际裂岩和瀑布岩壁旁提高镜头后没有穿进地形和岩柱',()=>{
  for(const [x,z] of [[-29,15],[-200,89.2],[-18,265.8]]){
    const pivot={x,z,y:world.floor(x,z,Infinity,true)+1.05},yaw=Math.PI;
    const fit=followCamera(world,pivot,yaw,.22,7,true);
    assert.ok(fit.obstructed&&fit.steep&&fit.length>=3.65);
    for(let d=.035;d<=fit.length;d+=.035){
      const view=pointOnArm(pivot,yaw,fit.pitch,d);
      assert.ok(view.y>=world.floor(view.x,view.z,Infinity,true)+.31,JSON.stringify(view));
      for(const rock of world.nearby(view.x,view.z).filter(o=>o.k==='CragPillar')){
        assert.ok(
          view.y>=rock.y+obstacleHeight(rock)+.06||view.y<=rock.y-.33||
          Math.hypot(view.x-rock.x,view.z-rock.z)>=rock.c+.064,
          JSON.stringify({view,rock})
        );
      }
    }
  }
});

test('贴墙无长臂可用时缩短到可见范围，检查精确的缩放终点',()=>{
  const pivot={x:0,y:1.05,z:0};
  const steepWall={floor:(_x:number,z:number)=>z>=.03?20:0,nearby:()=>[]} as unknown as Valley;
  const narrow=followCamera(steepWall,pivot,Math.PI,.22,7,true,true);
  assert.ok(narrow.obstructed&&narrow.steep&&narrow.length>1&&narrow.length<3.65);
  const eye=pointOnArm(pivot,Math.PI,narrow.pitch,narrow.length);
  assert.ok(eye.z<.03);

  const end:Prop={k:'CourtPillar',x:0,y:0,z:-6.93,c:.04,s:1,a:0,q:0,tag:''};
  const endOnly={floor:()=>0,nearby:()=>[end]} as unknown as Valley;
  const short=followCamera(endOnly,pivot,0,.22,6.9,false);
  assert.ok(short.obstructed&&short.length<6.82);
  assert.equal(short.pitch,.22);
});
