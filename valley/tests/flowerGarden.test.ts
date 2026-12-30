import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Valley} from '../src/world.ts';

const hook=registerHooks({resolve(id,context,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,context);
}});
const {flowerGarden}=await import('../src/flowerGarden.ts');
hook.deregister();

test('蜜果与阔叶灌木沿用原名和可见尺度，实例共享顶点色网格',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const garden=flowerGarden(scene);
    assert.deepEqual(garden.map(m=>m.name).sort(),['Fruit','Shrub1','Shrub3']);
    for(const m of garden){
      assert.ok(!m.isEnabled());
      assert.equal(m.clone('地景 '+m.name).geometry,m.geometry);
      const fruit=m.name==='Fruit',box=m.getBoundingInfo().boundingBox;
      assert.ok(box.minimum.y<0&&box.maximum.y>(fruit?1:.83)&&box.maximum.y<(fruit?1.13:.97));
      assert.ok(Math.max(-box.minimum.x,-box.minimum.z,box.maximum.x,box.maximum.z)<(fruit?.69:.88));
      const p=m.getVerticesData('position')!,n=m.getVerticesData('normal')!,c=m.getVerticesData('color')!;
      const tri=m.getIndices()!;
      assert.equal(n.length,p.length);
      assert.equal(c.length,4*p.length/3);
      assert.ok(tri.length<=3*(fruit?5300:1100));
      let orange=0,pollen=0,greens=0;
      for(let i=0;i<p.length/3;i++){
        const a=i*3,b=i*4;
        assert.ok(Math.abs(Math.hypot(n[a],n[a+1],n[a+2])-1)<1e-6);
        for(let j=0;j<3;j++)assert.ok(c[b+j]>=0&&c[b+j]<=1);
        assert.equal(c[b+3],1);
        if(c[b]>.86&&c[b+1]<.70&&c[b+2]<.25)orange++;
        if(c[b]>.94&&c[b+1]>.77&&c[b+2]>.28)pollen++;
        if(c[b+1]>c[b]&&c[b+1]>c[b+2])greens++;
      }
      assert.ok(greens>400);
      assert.equal(orange>100&&pollen>50,fruit);
      // A leaf accidentally inserted between two stem rings used to make
      // long triangles with a shared, identically wound edge.
      const edges=new Set<number>();
      for(let i=0;i<tri.length;i+=3){
        const a=tri[i]*3,b=tri[i+1]*3,d=tri[i+2]*3;
        const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
        const u=p[d]-p[a],v=p[d+1]-p[a+1],w=p[d+2]-p[a+2];
        assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-8);
        assert.ok(Math.max(Math.hypot(x,y,z),Math.hypot(u,v,w),Math.hypot(u-x,v-y,w-z))<.3);
        for(const [from,to] of [[a,b],[b,d],[d,a]]){
          const key=from*p.length+to;
          assert.ok(!edges.has(key));
          edges.add(key);
        }
      }
    }
  }finally{scene.dispose();engine.dispose();}
});

test('全谷的蜜果和灌木根部在现有实例缩放和旋转下保持入土',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
    for(const m of flowerGarden(scene)){
      const places=m.name==='Fruit'?
        world.data.items.filter(p=>p.kind==='fruit').map(p=>({...p,a:0,s:1})):
        world.data.props.filter(p=>p.k===m.name);
      const p=m.getVerticesData('position')!;
      const roots=[];
      for(let k=0;k<p.length;k+=3)if(p[k+1]<-.09)roots.push(k);
      assert.ok(places.length&&roots.length);
      for(const place of places){
        const {a,s}=place;
        assert.ok(typeof s==='number');
        for(const k of roots){
          const x=place.x+s*(Math.cos(a)*p[k]-Math.sin(a)*p[k+2]);
          const z=place.z-s*(Math.sin(a)*p[k]+Math.cos(a)*p[k+2]);
          assert.ok(place.y+s*p[k+1]<=world.ground(x,z),'悬空根部 '+m.name+' '+x+' '+z);
        }
      }
    }
  }finally{scene.dispose();engine.dispose();}
});
