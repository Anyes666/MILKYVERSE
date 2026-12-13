import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {cliffGroups,isCliffPillar,type CliffMeshData} from '../src/cliffGeometry.ts';
import {Valley,type WorldData} from '../src/world.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const authored=JSON.stringify(data);
const valley=new Valley(data);
const build=()=>cliffGroups(data,(x,z)=>valley.ground(x,z));
const groups=build();

function ray(mesh:CliffMeshData,axis:0|2,y:number,plane:number){
  const other=2-axis,r=[];
  const {positions:p,indices}=mesh;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const uy=p[b+1]-p[a+1],uz=p[b+other]-p[a+other];
    const vy=p[c+1]-p[a+1],vz=p[c+other]-p[a+other];
    const det=uy*vz-uz*vy;
    if(Math.abs(det)<.0000001)continue;
    const qy=y-p[a+1],qz=plane-p[a+other];
    const u=(qy*vz-qz*vy)/det,v=(uy*qz-uz*qy)/det;
    if(u>=0&&v>=0&&u+v<=1)r.push(p[a+axis]*(1-u-v)+p[b+axis]*u+p[c+axis]*v);
  }
  return r;
}

test('岩层、岩生草木合批可复现，地图规则数据无写入',()=>{
  assert.deepEqual(build(),groups);
  assert.equal(JSON.stringify(data),authored);
  assert.equal(groups.length,8);
  assert.equal(data.props.filter(isCliffPillar).length,45);
  const totals={triangles:0,vertices:0};
  for(const group of groups){
    for(const mesh of [group.stone,group.plants]){
      const count=mesh.positions.length/3;
      assert.ok(Number.isInteger(count)&&count>0);
      assert.equal(mesh.colors.length,4*count);
      assert.ok(mesh.positions.every(Number.isFinite)&&mesh.colors.every(Number.isFinite));
      assert.ok(mesh.indices.every(i=>Number.isInteger(i)&&i>=0&&i<count));
      assert.equal(mesh.indices.length%3,0);
      totals.triangles+=mesh.indices.length/3;
      totals.vertices+=count;
    }
  }
  assert.ok(totals.triangles<70000,JSON.stringify(totals));
  console.log(totals);
});

test('水帘邮路沿实际脚底标高抽样，人物通过区净空至少 1.8 米',()=>{
  const corridorX=-21.44;
  const post=groups.filter(g=>g.name.startsWith('水帘邮路')).flatMap(g=>[g.stone,g.plants]);
  let closest=Infinity;
  for(let z=12;z<=24;z+=.25){
    const floor=valley.ground(corridorX,z);
    for(let h=.15;h<=2.5;h+=.25){
      for(const mesh of post){
        for(const x of ray(mesh,0,floor+h,-z))closest=Math.min(closest,Math.abs(x-corridorX));
      }
    }
  }
  assert.ok(closest>=.90,closest);
  console.log('水帘邮路抽样最近侧方网格',closest.toFixed(3),'m');
});

test('攀爬处标高和抓点接触',()=>{
  for(const platform of data.platforms.filter(p=>p.climb)){
    const region=groups.find(g=>g.name===(platform.id==='low'?'西岸瞭望台':'风口悬台'))!;
    const pillar=data.props.filter(isCliffPillar).find(p=>Math.hypot(p.x-platform.x,p.z-platform.z)<.015)!;
    assert.ok(Math.abs(pillar.y+pillar.s[1]-platform.top)<.003);
    const holds=data.props.filter(p=>p.k==='Hold'&&Math.hypot(p.x-platform.x,p.z-platform.z)<7);
    assert.ok(holds.length>=4);
    let furthest=0;
    for(const hold of holds){
      const front=Math.max(...ray(region.stone,2,hold.y,hold.x));
      assert.ok(Number.isFinite(front),hold);
      const gap=-hold.z-front;
      furthest=Math.max(furthest,Math.abs(gap));
      assert.ok(Math.abs(gap)<.18,JSON.stringify({platform:platform.id,hold,gap}));
    }
    console.log(platform.id,'抓点中心与岩面最大抽样距离',furthest.toFixed(3),'m');
  }
});
