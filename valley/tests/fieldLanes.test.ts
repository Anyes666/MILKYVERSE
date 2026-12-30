import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {Valley,distance,solidAt,type Point} from '../src/world.ts';
import {lensFloor} from '../src/riverside.ts';
import {Adventure} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {layOut} from '../src/field/survey.ts';
import {planWards} from '../src/field/ward/plan.ts';
import {lanes} from '../src/field/lanes/plan.ts';
import {tread} from '../src/field/lanes/soil.ts';
import {shopCount,shopStep,shopX,shopZ} from '../src/street/addresses.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const journal=new MemoryJournal();
new Adventure(world,journal.state,journal);
const sites=layOut(world);
world.addObstacles(planWards(world,sites).solids);
const old=structuredClone(world.data.paths),before=structuredClone(sites);
const paths=lanes(world,sites);
const street=[{x:shopX(0)-shopStep/2,z:shopZ+5},{x:shopX(shopCount-1)+shopStep/2,z:shopZ+5}];
const roads=[...old.map(path=>path.map(([x,z])=>({x,z}))),street];

function gap(p:Point,line:Point[]){
  let closest=Infinity;
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    closest=Math.min(closest,Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz));
  }
  return closest;
}

test('原路与站点不被改写，地图中心线和实景路面套印',()=>{
  assert.equal(old.length,21);
  assert.deepEqual(lanes(world,sites),paths);
  assert.deepEqual(world.data.paths,old);
  assert.deepEqual(sites,before);
  assert.deepEqual(lanes(world,[]),[]);
  const {at}=tread(paths);
  for(const p of paths.flat()){
    assert.ok(p.width>=1.7&&p.width<=3.4);
    assert.ok(at(p.x,p.z)>210,'路心无颜料 '+p.x+', '+p.z);
  }
  assert.equal(at(5,422),0,'保留钟庭原铺地');
});

test('支路能接入旧路或明天街，四十八站都在路边',()=>{
  const linked=roads.slice(),unlinked=new Set(paths);
  while(unlinked.size){
    const before=unlinked.size;
    for(const path of unlinked){
      if(linked.some(line=>gap(path[0],line)<1.3||gap(path.at(-1)!,line)<1.3)){
        linked.push(path);
        unlinked.delete(path);
      }
    }
    assert.ok(unlinked.size<before,'没有出口的山径 '+JSON.stringify([...unlinked].map(line=>line[0])));
  }
  const stops=sites.filter(p=>p.category==='story');
  assert.equal(stops.length,48);
  for(const p of stops){
    const dist=Math.min(...linked.map(line=>gap(p,line)));
    assert.ok(dist<(p.index<=4?7:2),p.title+' 距路心 '+dist);
  }
});

test('每十二厘米检查一次，路心和两肩可走、无积水，路幅避开地标和树干',()=>{
  for(const path of paths)for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],d=distance(a,b),n=Math.ceil(d/.12);
    assert.ok(d>0&&d<1.25);
    const dx=b.x-a.x,dz=b.z-a.z;
    let last=world.ground(a.x,a.z);
    for(let k=1;k<=n;k++){
      const x=a.x+dx*k/n,z=a.z+dz*k/n,y=world.ground(x,z);
      const radius=.5*(a.width+(b.width-a.width)*k/n);
      assert.ok(Math.abs(y-last)<=1.08*d/n);
      last=y;
      for(const side of [0,-radius,radius]){
        const u=x+side*dz/d,v=z-side*dx/d,h=world.ground(u,v);
        assert.ok(world.canTraverse(u,v)&&!world.deep(u,v)&&lensFloor(world,u,v,h)<=h+.04);
      }
      for(const p of world.nearby(x,z)){
        if(solidAt(p,y))assert.ok(Math.hypot(x-p.x,z-p.z)>=radius+p.c+.05,p.k+' '+x+', '+z);
      }
      for(const p of world.data.platforms)assert.ok(Math.hypot(x-p.x,z-p.z)>=radius+p.r+.05);
    }
  }
});
