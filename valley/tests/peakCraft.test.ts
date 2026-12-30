import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {skyRings} from '../src/guidance.ts';
import {peakCraft} from '../src/peakCraft.ts';
import {climbingRadius,type WorldData} from '../src/world.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const before=JSON.stringify(data);
const batches=data.platforms.map(site=>({site,...peakCraft(site,skyRings[0])}));

test('三台装饰各一批，生成可复现，浮点网格无退化面，总计少于五万三角面',()=>{
  assert.deepEqual(batches.map(b=>b.site.id).sort(),['isle','low','wall']);
  let total=0;
  for(const {site,positions,colors,indices} of batches){
    assert.deepEqual(peakCraft(site,skyRings[0]),{positions,colors,indices});
    const p=Float32Array.from(positions);
    assert.ok(p.every(Number.isFinite)&&colors.every(Number.isFinite));
    assert.ok(p.length/3<65536&&p.length%3===0&&colors.length===p.length/3*4);
    assert.ok(indices.length>0&&indices.length%3===0);
    assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&3*i<p.length));
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
      const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2];
      const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2];
      const ny=w*x-u*z;
      assert.ok(Math.hypot(v*z-w*y,ny,u*y-v*x)>1e-6);
      if(p[a+1]>site.top)assert.ok(ny>0,'台面图案法线必须朝上');
    }
    total+=indices.length/3;
  }
  assert.ok(total<50000,String(total));
  assert.equal(JSON.stringify(data),before);
});

test('保留中央净空、台沿和南侧攀爬通道，薄嵌饰与原台面分离',()=>{
  for(const {site:p,positions,indices} of batches){
    const holds=data.props.filter(q=>q.k==='Hold'&&Math.hypot(q.x-p.x,q.z-p.z)<p.r+1);
    assert.equal(holds.length>0,p.climb);
    for(let i=0;i<indices.length;i+=3){
      const tri=indices.slice(i,i+3).map(k=>({
        x:positions[k*3]-p.x,y:positions[k*3+1]-p.top,z:-positions[k*3+2]-p.z
      }));
      if(tri[0].y>0){
        // Project the entire triangle onto its centroid direction to bound the inner disk.
        const x=tri.reduce((s,q)=>s+q.x,0),z=tri.reduce((s,q)=>s+q.z,0);
        for(const q of tri){
          assert.ok(q.y>.004&&q.y<=.024);
          assert.ok((x*q.x+z*q.z)/Math.hypot(x,z)>1.9&&Math.hypot(q.x,q.z)<p.r-.3);
        }
      }else{
        assert.ok(tri.every(q=>q.y<-.04&&Math.hypot(q.x,q.z)<climbingRadius(p)-.19));
        for(const hold of holds){
          assert.ok(tri.every(q=>q.z>0)||tri.every(q=>q.x<hold.x-p.x-1)||tri.every(q=>q.x>hold.x-p.x+1));
        }
      }
    }
  }
});

test('起跳台长针根据第一道风环定向，随风环位置转动',()=>{
  const p=data.platforms.find(p=>p.id==='wall')!;
  for(const gate of [skyRings[0],{x:p.x-5,z:p.z+1}]){
    const {positions}=peakCraft(p,gate);
    let nearest=Infinity,axis=0;
    for(let i=0;i<positions.length;i+=3){
      if(positions[i+1]<p.top)continue;
      const x=positions[i]-p.x,z=-positions[i+2]-p.z,d=Math.hypot(x,z);
      if(d<nearest){nearest=d;axis=Math.atan2(z,x);}
    }
    assert.ok(nearest<p.r*.45);
    assert.ok(Math.abs(axis-Math.atan2(gate.z-p.z,gate.x-p.x))<1e-9);
  }
});
