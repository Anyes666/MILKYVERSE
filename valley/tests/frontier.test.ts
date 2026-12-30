import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Valley,solidAt,distance} from '../src/world.ts';
import {bounds,traversableBounds} from '../src/space.ts';
import {ridgeScenery} from '../src/ridgeSettlements.ts';
import {frontier,insideRange} from '../src/frontier/land.ts';
import {lensFloor} from '../src/riverside.ts';
import {findTrail} from '../src/trail.ts';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {ValleyRidges} from '../src/valleyRidges.ts';

const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const ridges=ridgeScenery(w),rim=frontier(w,ridges);

test('原谷标高和范围保留，外围三角面在扇区边界及四角连续衔接',()=>{
  assert.deepEqual(bounds,{x0:-230,x1:224,z0:-58,z1:446});
  const g=w.data.grid;
  for(let j=0;j<g.nz;j++)for(let i=0;i<g.nx;i++){
    const x=g.x+i*g.step,z=g.z+j*g.step;
    assert.equal(w.ground(x,z),g.heights[j*g.nx+i]/100);
    if(!i||!j||i===g.nx-1||j===g.nz-1){
      assert.ok(Math.abs(rim.land.height(x,z)-w.ground(x,z))<1e-5);
    }
  }
  let samples=0;
  for(const {positions:p,indices:{high:f},ink} of ridges.patches){
    for(let k=0;k<f.length;k+=3){
      if(ink[f[k]*4+3]!==0)break;
      const a=f[k]*3,b=f[k+1]*3,c=f[k+2]*3;
      const at=(i:number)=>(p[a+i]+p[b+i]+p[c+i])/3;
      const x=at(0),z=-at(2);
      if(!insideRange(x,z)||x>=-238&&x<=232&&z>=-66&&z<=456)continue;
      assert.ok(Math.abs(at(1)-rim.land.height(x,z))<1e-4,[x,z].join(','));
      samples++;
    }
  }
  assert.ok(samples>60000);
});

test('湖湾水面止步、镜头在水面上，取景包围框不等于可走的山脊',()=>{
  const {x0,x1,z0,z1}=traversableBounds;
  for(const x of [x0,x1])for(const z of [z0,z1])assert.equal(w.canTraverse(x,z),false);
  for(const [x,z] of [[-20,540],[1,-128]]){
    const h=w.ground(x,z),surface=w.frontierWater(x,z);
    assert.ok(surface>h);
    assert.equal(lensFloor(w,x,z,h),surface);
    assert.ok(w.deep(x,z)&&!w.canTraverse(x,z));
    assert.deepEqual(findTrail(w,{x:3,z:-44},{x,z},{bridge:true,rift:true}),[]);
  }
  let sampled=0;
  for(let x=x0;x<=x1;x+=2)for(let z=z0;z<=z1;z+=2){
    if(!insideRange(x,z)||x>=-238&&x<=232&&z>=-66&&z<=456)continue;
    assert.ok(Number.isFinite(rim.land.height(x,z)));
    if(w.canTraverse(x,z))assert.ok(w.frontierWater(x,z)<=w.ground(x,z));
    sampled++;
  }
  assert.ok(sampled>110000);
});

test('远景林木切换为同根的实树，四处聚落的塔基与村屋均阻挡移动',()=>{
  assert.equal(ridges.buildings.length,31);
  assert.ok(ridges.trees.length>2900);
  for(const p of [...ridges.buildings,...ridges.trees]){
    const y=w.ground(p.x,p.z);
    assert.ok(w.nearby(p.x,p.z).includes(p));
    assert.ok(y>=p.y&&solidAt(p,y));
  }
  assert.ok(w.frontierProps().every(p=>p.x<15||p.x>122||p.z< -102||p.z> -84));
});

test('营地步行通往四角、两岸与四个聚落，沿路线每十厘米核查地面和净距',()=>{
  for(const [x,z] of [[-340,568],[340,568],[-340,-172],[340,-172],
    [-112,-170],[342,296],[-345,65],[75,572],[-80,475],[64,535],[30.75,-92],
    [285,116],[-301,302],[-332,58],[320,259],[-280,165],[-177,519],[89,537]]){
    const route=findTrail(w,{x:3,z:-44},{x,z},{bridge:true,rift:true});
    assert.ok(route.length>1,[x,z].join(','));
    assert.ok(distance(route.at(-1)!,{x,z})<.001);
    for(let i=1;i<route.length;i++){
      const a=route[i-1],b=route[i],n=Math.ceil(distance(a,b)*10);
      let y=w.ground(a.x,a.z);
      for(let j=1;j<=n;j++){
        const u=a.x+(b.x-a.x)*j/n,v=a.z+(b.z-a.z)*j/n;
        const prev=y;
        y=w.ground(u,v);
        if(u>=-238&&u<=232&&v>=-66&&v<=456)continue;
        assert.ok(w.canTraverse(u,v)&&Math.abs(y-prev)<.3,[u,v].join(','));
        assert.ok(w.nearby(u,v).every(p=>!solidAt(p,y)||Math.hypot(u-p.x,v-p.z)>=p.c+.27999));
      }
    }
  }
});

test('玩家走入各外坡，三档绘制共用脚下三角面和湖岸水线',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const view=new ValleyRidges(scene,w,undefined,true);
    assert.ok(view.border.length>=ridges.trees.length+ridges.verge.length);
    for(const q of ['low','medium','high'] as const){
      for(const [x,z] of [[285,116],[-301,302],[-80,475],[64,535],[30.75,-92]]){
        const y=w.ground(x,z);
        view.update(new Vector3(x+5,y+3,-z+6),1,0,q);
        let found=false;
        for(const [id,{indices:{high:f},positions:p,ink}] of ridges.patches.entries()){
          if(found)break;
          for(let i=0;i<f.length;i+=3){
            if(ink[f[i]*4+3]!==0)break;
            const a=3*f[i],b=3*f[i+1],c=3*f[i+2];
            if(Math.abs(p[a]-x)>16||Math.abs(p[a+2]+z)>16)continue;
            const dx=p[b]-p[a],dz=p[a+2]-p[b+2],tx=p[c]-p[a],tz=p[a+2]-p[c+2],det=dx*tz-dz*tx;
            if(!det)continue;
            const u=((x-p[a])*tz-(z+p[a+2])*tx)/det,v=(dx*(z+p[a+2])-dz*(x-p[a]))/det;
            if(u<0||v<0||u+v>1)continue;
            const sub=scene.getMeshByName('谷外山水 '+id)!.subMeshes[0];
            assert.equal(sub.indexStart,0);
            assert.equal(sub.indexCount,f.length);
            assert.ok(Math.abs(y-p[a+1]*(1-u-v)-p[b+1]*u-p[c+1]*v)<1e-4);
            found=true;break;
          }
        }
        assert.ok(found);
        if(z>470)assert.equal(scene.getMeshByName('玄月湖 · 山影')!.subMeshes[0].indexStart,0);
      }
    }
  }finally{scene.dispose();engine.dispose();}
});
