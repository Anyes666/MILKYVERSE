import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Valley} from '../src/world.ts';

const hook=registerHooks({resolve(id,context,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,context);
}});
Object.assign(globalThis,{__VALLEY_KIT_URL__:'assets/valley-kit.glb'});
const {filterBackdrop}=await import('../src/sceneryKit.ts');
const {meadowCluster,fitMeadowSlope}=await import('../src/meadowClusters.ts');
const {painted}=await import('../src/scenery.ts');
Reflect.deleteProperty(globalThis,'__VALLEY_KIT_URL__');
hook.deregister();

test('过滤已替换的旧近景，保留围栏、远岩、蕨叶和花丛',()=>{
  const glb=readFileSync(new URL('../../game/assets/valley-kit.glb',import.meta.url));
  const kit=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
  const roots=()=>kit.scenes[0].nodes.map((id:number)=>kit.nodes[id].name);
  const old=roots();
  assert.deepEqual(old.filter((name:string)=>/^Meadow[012]$/.test(name)).sort(),['Meadow0','Meadow1','Meadow2']);
  kit.scenes.push({nodes:[kit.nodes.push({name:'MeadowRail'})-1]});
  filterBackdrop(kit);
  assert.deepEqual(roots(),old.filter((name:string)=>!/^(Tree|Spire|Butterfly$|Wing$|Chime$|Vine$|Rune$|Seal$|Crate$|Meadow[012]$|Rock[0-5]$|Shrub[13]$|Fruit$)/.test(name)));
  assert.ok(roots().includes('RockLite0')&&roots().includes('Shrub0')&&roots().includes('Flowers0'));
  assert.equal(kit.nodes[kit.scenes[1].nodes[0]].name,'MeadowRail');
});

test('草簇叶片朝上受光、沿弧线渐亮，图鉴和实例共用网格',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    scene.useRightHandedSystem=true;
    const paint=painted(scene,3);
    assert.equal(paint.backFaceCulling,false);
    for(const kind of [0,1,2] as const){
      const mesh=meadowCluster(scene,kind);
      assert.equal(mesh.name,'Meadow'+kind);
      assert.ok(!mesh.isEnabled());
      mesh.material=paint;
      const clone=mesh.clone('地景 '+mesh.name);
      assert.equal(clone.geometry,mesh.geometry);
      const p=mesh.getVerticesData('position')!,n=mesh.getVerticesData('normal')!;
      const c=mesh.getVerticesData('color')!,tri=mesh.getIndices()!;
      const {minimum,maximum}=mesh.getBoundingInfo().boundingBox;
      assert.ok(minimum.y<0&&maximum.y>.24&&maximum.y*1.65<.78);
      assert.ok(Math.max(maximum.x,maximum.z,-minimum.x,-minimum.z)<.8);
      assert.ok(tri.length<=3*400&&p.length<=3*400);
      assert.equal(n.length,p.length);
      assert.equal(c.length,4*p.length/3);
      const leaves=new Set<number>();
      let blue=0,grain=0;
      for(let i=0;i<p.length/3;i++){
        const a=3*i,b=4*i;
        assert.ok(n[a+1]>.66&&Math.abs(Math.hypot(n[a],n[a+1],n[a+2])-1)<1e-6);
        for(let j=b;j<b+4;j++)assert.ok(c[j]>=0&&c[j]<=1);
        assert.equal(c[b+3],1);
        if(c[b+2]>.9)blue++;
        if(c[b]>.96&&c[b+1]>.9&&c[b+2]<.7)grain++;
        if(p[a+1]<-.102){
          // Root, three rows of two edges and a raised rib, then a tip.
          for(let j=i;j<=i+10;j++)leaves.add(j);
          const run=(j:number)=>Math.hypot(p[a+j*3]-p[a],p[a+j*3+2]-p[a+2]);
          assert.ok(run(5)<run(10)*.33&&p[a+16]>.45*p[a+31]);
          assert.ok(c[b+1]<c[b+9]&&c[b+9]<c[b+21]&&c[b+21]<c[b+33]&&c[b+33]<c[b+41]);
        }
      }
      assert.equal(leaves.size,25*11);
      assert.equal(blue>0,kind===1);
      assert.equal(grain>0,kind===2);
      for(let i=0;i<tri.length;i+=3){
        const a=3*tri[i],b=3*tri[i+1],d=3*tri[i+2];
        const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
        const u=p[d]-p[a],v=p[d+1]-p[a+1],w=p[d+2]-p[a+2];
        assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-8);
        if(leaves.has(tri[i]))assert.ok(z*u-x*w>0);
      }
    }
  }finally{scene.dispose();engine.dispose();}
});

test('全谷草簇按旋转后的两轴贴坡，根入土，水平位置与竖直生长方向保持不变',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
    for(const kind of [0,1,2] as const){
      const mesh=meadowCluster(scene,kind),p=mesh.getVerticesData('position')!;
      const props=world.data.props.filter(q=>q.k===mesh.name);
      assert.ok(props.length>0);
      const matrices=new Float32Array(16*props.length);
      props.forEach((q,i)=>{
        assert.equal(typeof q.s,'number');
        matrices.set(Matrix.Compose(Vector3.One().scale(q.s as number),Quaternion.FromEulerAngles(0,-q.a,0),
          new Vector3(q.x,q.y,-q.z)).asArray(),16*i);
      });
      const original=matrices.slice();
      fitMeadowSlope(world,matrices);
      for(let i=0;i<matrices.length;i+=16){
        for(let j=0;j<16;j++)if(j!==1&&j!==9&&j!==13)assert.equal(matrices[i+j],original[i+j]);
        const drop=original[i+13]-matrices[i+13];
        assert.ok(drop>=0&&drop<=matrices[i+5]*.05+1e-5);
        for(let k=0;k<p.length;k+=3)if(p[k+1]<-.09){
          const x=matrices[i+12]+p[k]*matrices[i]+p[k+2]*matrices[i+8];
          const z=matrices[i+14]+p[k]*matrices[i+2]+p[k+2]*matrices[i+10];
          const y=matrices[i+13]+p[k]*matrices[i+1]+p[k+1]*matrices[i+5]+p[k+2]*matrices[i+9];
          assert.ok(y<=world.ground(x,-z),'悬空草根 '+mesh.name+' '+x+' '+(-z));
        }
      }
    }
  }finally{scene.dispose();engine.dispose();}
});

test('异常坡度不会产生无穷变换，陡坡限制剪切和下沉',()=>{
  const m=Float32Array.from(Matrix.Identity().asArray()),before=m.slice();
  fitMeadowSlope({ground:()=>NaN},m);
  assert.deepEqual(m,before);
  fitMeadowSlope({ground:(x,z)=>x*200-z*100},m);
  assert.ok(Math.hypot(m[1],m[9])<=1.50001);
  assert.equal(m[13],Math.fround(-.05));
});
