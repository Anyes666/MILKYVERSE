import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Valley,riverX,waterY} from '../src/world.ts';
import {CreekShoals,creekFishModel,creekRange,type CreekFish} from '../src/creekFish.ts';

const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const dry={x:3,y:2,z:44};
const ignore=()=>{};

test('锦鳞的躯干、鳍、眼和底影均有有效三角形，尾叶和胸鳍可独立摆动',()=>{
  const {positions:p,normals,detail,indices}=creekFishModel();
  const n=p.length/3,parts=new Set<number>();
  assert.equal(normals.length,p.length);
  assert.equal(detail.length,4*n);
  assert.ok([...p,...normals,...detail].every(Number.isFinite));
  assert.equal(indices.length%3,0);
  assert.ok(indices.length/3<500);
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=indices.slice(i,i+3).map(v=>3*v);
    const u=p[b]-p[a],v=p[b+1]-p[a+1],s=p[b+2]-p[a+2];
    const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2];
    assert.ok(Math.hypot(v*z-s*y,s*x-u*z,u*y-v*x)>1e-8,'面 '+i/3);
    parts.add(detail[indices[i]*4]);
  }
  assert.deepEqual(parts,new Set([-1,0,1,2,3,4]));
  for(const part of [1,2,3])assert.ok(detail.some((d,i)=>i%4===0&&d===part&&detail[i+3]===1));
});

test('平游及涉水受惊后，首尾留在水中，避开岸草、踏石与停船处',()=>{
  const fish=new CreekShoals(w).fish;
  const docks=w.data.items.filter(p=>p.kind==='dock');
  const fords=w.data.village.filter(p=>p.k==='FordStone');
  assert.ok(fords.length&&docks.length);
  for(const home of new Set(fish.map(a=>a.z0))){
    const lens={x:riverX(home),z:-home,y:3},foot={...lens};
    const shoal=new CreekShoals(w),members=shoal.fish.filter(a=>a.z0===home);
    for(let i=0;i<720;i++){
      const t=i/30;
      if(t>=8){
        foot.x=lens.x+3.8*Math.sin(t*2.02);
        foot.z=-home+2.6*Math.cos(t*3.33);
        foot.y=waterY(home)-.3;
      }
      let count=0;
      shoal.update(foot,lens,t,1/30,'high',a=>{
        if(a.z0!==home)return;
        count++;
        assert.ok(a.y+.17*a.size<waterY(a.z)&&a.bed>a.depth+.17*a.size);
        assert.ok(Math.abs(a.x-riverX(a.z))+.65*a.size<3.67);
        assert.ok(fords.every(p=>Math.abs(p.z-a.z)>1.18+.65*a.size));
        assert.ok(docks.every(p=>Math.abs(p.z-a.z)>2.5));
        for(const v of [-.6,-.3,0,.21,.41]){
          const x=a.x+Math.sin(a.heading)*v*a.size,z=a.z+Math.cos(a.heading)*v*a.size;
          assert.ok(a.y-.14*a.size>w.ground(x,z));
        }
      });
      assert.equal(count,members.length);
      for(let j=1;j<members.length;j++)for(let k=0;k<j;k++){
        const a=members[j],b=members[k];
        assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.17*(a.size+b.size));
      }
    }
  }
});

test('近水惊散下潜，人在上方不触发，离开后归群',()=>{
  const lens={x:-9,y:3,z:41},a=new CreekShoals(w),b=new CreekShoals(w);
  a.update(dry,lens,0,0,'high',ignore);b.update(dry,lens,0,0,'high',ignore);
  const lead=(s:CreekShoals)=>s.fish.find(m=>m.z0===-41.5)!;
  const p=lead(a),q=lead(b),foot={x:p.x+.4,y:waterY(p.z)-.22,z:-p.z};
  for(let i=1;i<=900;i++){
    a.update(i<=45?foot:dry,lens,i/60,1/60,'high',ignore);
    b.update({...foot,y:foot.y+2},lens,i/60,1/60,'high',ignore);
    if(i===17){
      assert.equal(q.alert,0);
      assert.ok(p.x<q.x-.5&&p.alert>.5&&p.depth>q.depth+.08);
    }
  }
  assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.005&&p.alert<.001);
});

test('按镜头距离和画质剔除，远离奶河时不绘制',()=>{
  const shoals=new CreekShoals(w);
  const lens={x:-11,y:3,z:32};
  const sample=(quality:keyof typeof creekRange)=>{
    const visible:CreekFish[]=[];
    shoals.update(dry,lens,28,0,quality,p=>visible.push(p));
    for(const p of visible)assert.ok(Math.hypot(p.x-lens.x,p.z+lens.z,waterY(p.z)-lens.y)<creekRange[quality]);
    return visible;
  };
  const high=sample('high'),medium=sample('medium'),low=sample('low');
  assert.ok(low.length>0&&medium.length>low.length&&high.length>medium.length);
  assert.ok(low.every(f=>high.includes(f)));
  assert.deepEqual(new Set(high.map(p=>p.variety)),new Set([0,1,2]));
  assert.ok(high.filter(p=>p.lantern).length<=2);
  lens.x=176;
  assert.equal(sample('high').length,0);
  lens.x=-11;lens.y=40;
  assert.equal(sample('high').length,0);
});
