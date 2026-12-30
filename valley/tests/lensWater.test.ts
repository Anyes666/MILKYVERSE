import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {followCamera} from '../src/followCamera.ts';
import {lensFloor,riverSurface} from '../src/riverside.ts';
import {Valley,riverX,waterY,type Point,type WorldData} from '../src/world.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const world=new Valley(data);
const floor=(x:number,z:number)=>world.floor(x,z,Infinity,true);
const cameraFloor=(x:number,z:number)=>lensFloor(world,x,z,floor(x,z));

function near(actual:number,expected:number,label:string){
  assert.ok(Math.abs(actual-expected)<1e-8,`${label}: ${actual} ≠ ${expected}`);
}

test('溪面镜头下限与可见水面一致，两岸退回地形，桥面不受河底水位影响',()=>{
  const {points}=riverSurface(world);
  const camp=data.props.find(p=>p.k==='Fire');
  assert.ok(camp);
  // 取营地下游一条无支流的横断面，同时覆盖航道、浅滩和外缘。
  const row=points.findIndex((value,i)=>i%3===2&&-value>=camp.z-5);
  assert.ok(row>=0);
  const section=-points[row];
  for(const side of [-1,1]){
    let wet=0,shallows=0,dry=0;
    for(let i=0;i<points.length;i+=3){
      const x=points[i],y=points[i+1],z=-points[i+2];
      if(z!==section||Math.sign(x-riverX(z))!==side)continue;
      const bed=floor(x,z);
      near(cameraFloor(x,z),Math.max(bed,y),`溪岸 ${x}, ${z}`);
      if(y<=bed)dry++;
      else if(y<waterY(z)-.005)shallows++;
      else wet++;
    }
    assert.ok(wet&&shallows&&dry,`溪岸 ${side} 应同时覆盖航道、浅滩和陆地`);
  }
  const x=riverX(section);
  assert.ok(world.deep(x,section));
  assert.ok(floor(x,section)<waterY(section)-.6);
  near(cameraFloor(x,section),waterY(section),'主航道的镜头下限');

  const {x:bx,z:bz,y:bridgeY}=data.bridge;
  const bed=world.floor(bx,bz,Infinity,false);
  assert.ok(bed<waterY(bz)&&waterY(bz)<bridgeY);
  near(lensFloor(world,bx,bz,bed),waterY(bz),'断桥下仍是河面');
  near(cameraFloor(bx,bz),bridgeY,'修复后镜头在桥面以上');
});

test('主溪南端连上溪口水面，北端止于网格，镜头仍尊重两侧干岸',()=>{
  const {points}=riverSurface(world);
  const south=-points[2],north=-points.at(-1)!;
  for(const z of [south,north]){
    const x=riverX(z);
    assert.ok(floor(x,z)<waterY(z));
    const center=points.findIndex((value,i)=>i%3===0&&value===x&&points[i+2]===-z);
    assert.ok(center>=0,`主溪边界缺少中线顶点 ${z}`);
    near(cameraFloor(x,z),points[center+1],`主溪边界内 ${z}`);
  }
  for(const z of [south-.05,south-14]){
    const x=riverX(z);
    const inlet=world.frontierWater(x,z);
    assert.ok(floor(x,z)<inlet,`溪口中线有实体水面 ${z}`);
    near(cameraFloor(x,z),inlet,`溪口镜头按外围网格水位 ${z}`);
  }
  assert.ok(Math.abs(cameraFloor(riverX(south-.05),south-.05)-cameraFloor(riverX(south),south))<.002);
  assert.ok(world.frontierWater(riverX(south-14),south-14)<waterY(south-14)-.05);
  for(const side of [-1,1]){
    const z=south-.05,x=riverX(z)+side*9;
    assert.equal(world.frontierWater(x,z),-Infinity);
    near(cameraFloor(x,z),floor(x,z),`溪口干岸 ${side}`);
  }
  const z=north+.05,x=riverX(z);
  assert.ok(floor(x,z)<waterY(z),'主溪北缘外的河床仍低于外推的水位');
  near(cameraFloor(x,z),floor(x,z),`主溪北端外 ${z}`);
});

test('三处瀑布潭的中心、浅水和外岸各有对应高度，出水口受床面与本段水位限制',()=>{
  assert.ok(data.falls.length>=3);
  for(const {pool,outlet} of data.falls){
    const poolName=`潭 ${pool.x}, ${pool.z}`;
    assert.ok(floor(pool.x,pool.z)<pool.y-.3,poolName);
    near(cameraFloor(pool.x,pool.z),pool.y,poolName);
    for(const [dx,dz] of [[-pool.rx,0],[0,-pool.rz],[0,pool.rz]]){
      const point=(fraction:number)=>({x:pool.x+fraction*dx,z:pool.z+fraction*dz});
      const inner=point(.65),shelf=point(.9),dry=point(1.18);
      near(cameraFloor(inner.x,inner.z),pool.y,`${poolName} 内潭`);
      const shelfBed=floor(shelf.x,shelf.z);
      near(cameraFloor(shelf.x,shelf.z),Math.max(shelfBed,Math.min(pool.y,shelfBed+.36)),`${poolName} 浅水`);
      near(cameraFloor(dry.x,dry.z),floor(dry.x,dry.z),`${poolName} 外岸`);
    }

    const a=outlet.at(-3),b=outlet.at(-2);
    assert.ok(a&&b,poolName);
    const dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz);
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    const halfWidth=(a.halfWidth+b.halfWidth)/2,streamY=(a.y+b.y)/2;
    for(const side of [-1,1]){
      const channelPoint=(offset:number)=>({
        x:x+side*dz/span*halfWidth*offset,
        z:z-side*dx/span*halfWidth*offset,
      });
      const wet=channelPoint(1.12),dry=channelPoint(1.32);
      const bed=floor(wet.x,wet.z);
      assert.ok(streamY>bed+.18,`${poolName} 支流测试点应触发 18 厘米上限`);
      near(cameraFloor(wet.x,wet.z),bed+.18,`${poolName} 支流边缘`);
      near(cameraFloor(dry.x,dry.z),floor(dry.x,dry.z),`${poolName} 支流外侧`);
    }
  }

  // 磨坊末端水很浅，不能统一把整个支流抬到河床以上 18 厘米。
  const mill=data.village.find(p=>p.tag==='mill');
  assert.ok(mill);
  const fall=data.falls.reduce((a,b)=>
    Math.hypot(a.x-mill.x,a.z-mill.z)<Math.hypot(b.x-mill.x,b.z-mill.z)?a:b);
  const tip=fall.outlet.at(-1);
  assert.ok(tip);
  const bed=floor(tip.x,tip.z);
  assert.ok(tip.y>bed&&tip.y<bed+.15);
  const shallow=cameraFloor(tip.x,tip.z);
  assert.ok(shallow>bed&&Math.abs(shallow-tip.y)<.02,'磨坊浅支流终点应贴近水位');

  const mouths=data.falls.flatMap(({outlet})=>outlet.slice(-1))
    .filter(p=>Math.abs(p.x-riverX(p.z))<1);
  assert.ok(mouths.length>=2);
  for(const {x,z} of mouths){
    assert.ok(floor(x,z)+.18<waterY(z));
    near(cameraFloor(x,z),waterY(z),`支流汇入主溪 ${x}, ${z}`);
  }
});

type CameraPoint=Point&{y:number};
function armPoint(pivot:CameraPoint,yaw:number,pitch:number,length:number){
  const run=Math.cos(pitch)*length;
  return {
    x:pivot.x-run*Math.sin(yaw),
    y:pivot.y+length*Math.sin(pitch),
    z:pivot.z-run*Math.cos(yaw),
  };
}

test('低角度沿着溪面或从潭边向内扫时，跟拍抬高视线且保留拉远距离',()=>{
  const camp=data.props.find(p=>p.k==='Fire');
  assert.ok(camp);
  const z=camp.z-5;
  const cases=[
    {pivot:{x:riverX(z),z,y:waterY(z)+.75},yaw:0,pitch:-.15,label:'营地下游'},
    ...data.falls.map(({pool})=>({
      pivot:{x:pool.x-.95*pool.rx,y:pool.y+.48,z:pool.z},
      yaw:-Math.PI/2,pitch:-.05,label:`潭西岸 ${pool.x}, ${pool.z}`,
    })),
  ];
  const zoom=7;
  // 对照沿用同一张地图的地形及道具碰撞，仅让 lensFloor 退回原始地面。
  const withoutWater={floor:world.floor.bind(world),nearby:world.nearby.bind(world)} as unknown as Valley;
  for(const {pivot,yaw,pitch,label} of cases){
    const dryPath=followCamera(withoutWater,pivot,yaw,pitch,zoom,true);
    assert.ok(!dryPath.obstructed&&dryPath.pitch===pitch&&dryPath.length===zoom,label);

    const fit=followCamera(world,pivot,yaw,pitch,zoom,true);
    assert.ok(fit.obstructed&&fit.pitch>pitch,label);
    assert.equal(fit.length,zoom,label);
    for(let i=0;i<=140;i++){
      const p=armPoint(pivot,yaw,fit.pitch,fit.length*i/140);
      assert.ok(p.y-cameraFloor(p.x,p.z)>=.30,`${label} 镜头轨迹在 ${p.x}, ${p.z} 低于安全净空`);
    }

    const highPath=followCamera(world,{...pivot,y:pivot.y+1.3},yaw,pitch,zoom,true);
    assert.ok(!highPath.obstructed&&highPath.pitch===pitch&&highPath.length===zoom,label);
  }
});
