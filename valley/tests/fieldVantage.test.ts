import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Valley,solidAt,obstacleHeight} from '../src/world.ts';
import {layOut} from '../src/field/survey.ts';
import {planWards} from '../src/field/ward/plan.ts';
import {deskYaw,roofLift} from '../src/field/vantage.ts';
import {tilt} from '../src/voyage/loom/basin.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const sites=layOut(world);
const {solids}=planWards(world,sites);
world.addObstacles(solids);
const range=7.3*Math.cos(tilt-.319),rise=7.3*Math.sin(tilt-.319);

test('全部拾音视线避开天棚和塔身，转动不改变站牌、盘面或相机距离',()=>{
  const stations=sites.filter(s=>s.category==='story');
  assert.equal(stations.length,48);
  for(const site of stations){
    const mark=[site.x,site.y,site.z];
    const yaw=deskYaw(world,site,range,rise);
    assert.equal(yaw,deskYaw(world,site,range,rise));
    const clearance=(angle:number)=>{
      let gap=Infinity;
      for(let i=0;i<=40;i++){
        const t=i/40,x=site.x+Math.sin(angle)*range*t,z=site.z-Math.cos(angle)*range*t;
        const y=site.y+2.55+rise*t;
        assert.ok(Math.abs(Math.hypot(x-site.x,z-site.z,y-site.y-2.55)-7.3*t)<1e-6);
        for(const p of world.nearby(x,z)){
          if(solidAt(p,y))gap=Math.min(gap,Math.hypot(x-p.x,z-p.z)-p.c);
        }
      }
      return gap;
    };
    const gap=clearance(yaw);
    assert.ok(gap>1.3,site.id+' '+gap);
    if(site.index===20||site.index===36){
      assert.ok(clearance(0)<.25);
      assert.ok(gap>2.7);
    }
    assert.deepEqual([site.x,site.y,site.z],mark);
  }
});

test('小长街双桥的镜头越过屋脊，远离屋顶时平滑降回原高度',()=>{
  const lift=roofLift(world);
  const x=-326.8,z=54.3,y=29.9;
  const house=world.nearby(x,z).find(p=>p.k==='RidgeHouse'&&Math.hypot(x-p.x,z-p.z)<p.c)!;
  assert.ok(house);
  const roof=house.y+obstacleHeight(house);
  assert.ok(roof>y&&lift(x,z,y)+y>=roof+.89);
  assert.equal(lift(x,z,roof+2),0);
  // The next ridge house lies to the west. The northern slope is open.
  assert.ok(lift(x-23,z,y)>0);
  let prev=lift(x,z,y);
  for(let i=1;i<=2300;i++){
    const next=lift(x,z+i/100,y);
    assert.ok(Number.isFinite(next)&&next>=0&&Math.abs(next-prev)<.025,String(i));
    prev=next;
  }
  assert.equal(prev,0);
  for(const p of solids){
    const height=p.y+obstacleHeight(p);
    assert.ok(lift(p.x,p.z,height-.5)>=1.39,p.tag);
  }
});
