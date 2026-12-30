import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Valley} from '../src/world.ts';
import {circuits,lanternHills,skyTrails} from '../src/skyTrails.ts';
import {lookLimit,armLimit,skyElevation,settleLook} from '../src/followCamera.ts';
import {milkDrop,plotStars,starTilt} from '../src/constellation.ts';
import {lanternOrder} from '../src/characters.ts';

const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf-8')));
const paths=skyTrails(w);
const repeat=(times:number,work:(i:number)=>void)=>{for(let i=0;i<times;i++)work(i);};
test('归燕和寄愿纸灯共用小批次、顶点完整、玻璃晕光紧随灯身',()=>{
  let triangles=0;
  for(const sky of Object.values(paths)){
    const n=sky.positions.length/3;
    assert.ok(n>0&&n<65536);
    for(const buffer of [sky.colors,sky.motion,sky.routes]){
      assert.equal(buffer.length,n*4);
      assert.ok(buffer.every(Number.isFinite));
    }
    assert.equal(sky.indices.length%3,0);
    assert.ok(sky.indices.every(i=>Number.isInteger(i)&&i>=0&&i<n));
    triangles+=sky.indices.length/3;
  }
  assert.ok(triangles<11000);
  const count=lanternHills.reduce((n,g)=>n+g[2],0);
  const lamps=paths.wishes,halo=paths.halos;
  assert.equal(halo.positions.length,12*count);
  const bodyStep=lamps.routes.length/count;
  repeat(count,i=>{
    for(const k of ['motion','routes'] as const){
      assert.deepEqual(halo[k].slice(i*16,i*16+4),lamps[k].slice(i*bodyStep,i*bodyStep+4));
    }
  });
});
test('九条燕群路线在实际地形上盘旋，全周期不穿坡、不切过瀑布石柱',()=>{
  const n=circuits.reduce((s,p)=>s+p[3],0);
  const route=paths.birds.routes,step=route.length/n;
  const cliffs=w.data.props.filter(p=>p.k==='CragPillar');
  repeat(n,i=>{
    const [cx,cy,cz,r]=route.slice(i*step,i*step+4);
    repeat(180,j=>{
      const a=j*Math.PI/90,x=cx+r*Math.cos(a),z=-cz+.71*r*Math.sin(a);
      const floor=cy-2.34;
      assert.ok(floor>w.ground(x,z)+5,'flight '+i+' at '+[x,z,floor].join('/'));
      for(const o of cliffs)if(typeof o.s!=='number'&&Math.hypot(x-o.x,z-o.z)<o.s[0]+1)
        assert.ok(floor>o.y+2*o.s[1]);
    });
  });
});
test('镜头避障仍限制摇臂角，抬头可看完整北天，停步和滑动时不抢方向',()=>{
  for(const base of [-.7,-.25,0,.15,.21]){
    for(const p of [1.13,.22,0,armLimit])assert.equal(skyElevation(base,p),base);
    let previous=base;
    for(let i=1;i<=100;i++){
      const p=armLimit+(lookLimit-armLimit)*i/100,elevation=skyElevation(base,p);
      assert.ok(elevation>=previous-1e-6&&elevation-previous<.052);
      previous=elevation;
    }
    assert.ok(previous>starTilt+Math.asin(milkDrop[0][1]));
  }
  let p=lookLimit;
  assert.equal(settleLook(p,1/60,20,false),p);
  assert.equal(settleLook(p,1/60,.45,true),p);
  repeat(60,()=>{p=settleLook(p,1/60,2,true);});
  assert.equal(p,armLimit);
});
test('奶滴座投影和真实星点方向一致，旋转横屏和缩放后没有点挤在同一目标上',()=>{
  assert.equal(milkDrop.length,lanternOrder.length);
  for(const [w,h] of [[640,360],[866,308],[844,390],[1024,768],[1920,1080]]){
    for(const zoom of [.81,1,1.16]){
      const {points,fov}=plotStars(w,h,w*.95-132,h-(h<400?103:124),zoom);
      points.forEach(([x,y],i)=>{
        const u=(2*x-w)/h*Math.tan(fov/2),v=(h-2*y)/h*Math.tan(fov/2);
        const d=Math.hypot(u,v,1);
        assert.ok(Math.abs(u/d-milkDrop[i][0])+Math.abs(v/d-milkDrop[i][1])<1e-8);
        assert.ok(x>40&&x<w-113&&y>50&&y<h-53);
        points.slice(i+1).forEach(([s,t])=>assert.ok(Math.hypot(x-s,y-t)>26));
      });
    }
  }
});
