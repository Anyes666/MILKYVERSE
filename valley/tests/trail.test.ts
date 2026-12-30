import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Valley,distance,type Point} from '../src/world.ts';
import {Z} from '../src/space.ts';
import {findTrail} from '../src/trail.ts';
import {MemoryJournal} from '../src/save.ts';
import {Adventure} from '../src/simulation.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const journal=new MemoryJournal(),game=new Adventure(world,journal.state,journal);
const at=(id:string)=>world.places.get(id)!;
const length=(path:Point[])=>path.slice(1).reduce((d,p,i)=>d+distance(path[i],p),0);

function walk(path:Point[],bridge:boolean,rift:boolean){
  game.save.groveBridge=bridge;game.save.rift=rift;
  const p={...path[0],mode:'ground' as const,y:world.floor(path[0].x,path[0].z,-Infinity,bridge)};
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],n=Math.ceil(distance(a,b)/.045);
    assert.ok(n>0,'相邻点重复');
    for(let j=1;j<=n;j++){
      const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n;
      // Use the real collision solver, not the planner's passability check.
      game.move(x-p.x,z-p.z,p);
      if(Math.hypot(p.x-x,p.z-z)>1e-5)assert.fail('被阻挡 '+JSON.stringify({a,b,x,z}));
      p.y=world.floor(p.x,p.z,p.y,bridge);
    }
  }
}
function check(a:string,b:string,bridge=false,rift=false,times?:number[]){
  const start=at(a),goal=at(b),t=performance.now();
  const path=findTrail(world,start,goal,{bridge,rift});
  times?.push(performance.now()-t);
  assert.ok(path.length,a+' 到 '+b+' 无路径');
  assert.deepEqual(path[0],{x:start.x,z:start.z});assert.notEqual(path[0],start);
  assert.ok(distance(path.at(-1)!,goal)<=1.321);
  walk(path,bridge,rift);return path;
}
test('红顶小屋外贴住摊脚后仍可从原位置向外绕，不能穿过摊子',()=>{
  const p={x:10.260706873415911,z:-37.55983657641048},goal={x:20,z:-20};
  const path=findTrail(world,p,goal,{bridge:false,rift:false});
  assert.deepEqual(path[0],p);
  assert.deepEqual(path.at(-1),goal);
  assert.ok(path[1].z<p.z,'先离开屋檐，再折向东北');
  walk(path,false,false);
  const inside={x:10.808248787699798,z:-36.69035935649542};
  assert.deepEqual(findTrail(world,inside,goal,{bridge:false,rift:false}),[]);
});
test('断桥靠浅滩过溪，修复后走桥，回到未修存档不沿用旧路线',()=>{
  const detour=check('bridge-e','bridge-w');
  assert.ok(detour.some(p=>Math.abs(p.z-Z(32))<1.25));
  const direct=check('bridge-e','bridge-w',true);
  assert.ok(length(detour)>length(direct));
  assert.ok(Math.abs(length(direct)-14)<.01);
  assert.deepEqual(check('bridge-e','bridge-w'),detour);
  for(const [a,b] of [['vine5','bridge-e'],['bridge-w','shelter6'],['vine5','launch']])check(a,b,true);
});
test('裂岩关闭时停在战技范围，开启后目标可以到达，其他交互物也保留净空',()=>{
  const p=check('camp','rift').at(-1)!;
  assert.ok(distance(p,at('rift'))>=1.22);
  assert.ok(distance(check('camp','rift',false,true).at(-1)!,at('rift'))<1e-6);
  for(const id of ['homePost','table','spout0','mill','score','voice0','shelter0'])check('camp',id);
});
test('长线与风口山脚可走，孤台、瞭望台、深水中心和非法位置不返回穿模直线',()=>{
  for(const id of ['chest0','crag','grove','launch','bell'])check('camp',id);
  for(const end of [at('wind'),at('lookout'),world.data.bridge,{x:Infinity,z:0}]){
    assert.deepEqual(findTrail(world,at('camp'),end,{rift:false,bridge:false}),[]);
  }
  assert.equal(findTrail(world,at('camp'),at('camp'),{rift:true,bridge:false}).length,1);
});
test('贴树出发可以向外离开，沿途不穿越树干或高台',()=>{
  const prop=world.data.props.find(p=>p.k==='Tree0'&&Math.abs(p.x+149.59)<.01&&Math.abs(p.z-103.14)<.01)!;
  const start={x:prop.x+prop.c+.28,z:prop.z};
  const path=findTrail(world,start,at('launch'),{bridge:false,rift:false});
  assert.ok(path.length>1);walk(path,false,false);
});

// Optional deterministic sweep. Measure route construction separately from
// replay. Timings are reported, never used to gate slower developer devices.
if(process.env.ECHO_TRAIL_BENCH==='1')test('全谷多起点走查与寻路耗时',()=>{
  const ids=['camp','rift','crag','grove','chime-west','chime-east','bridge-e','bridge-w','bell',
    'chest0','chest1','chest2','chest3','chest4','chest5','fruit4','fruit7','vine1','launch',
    'fruit0','fruit1','fruit2','fruit3','fruit5','fruit6','vine0','vine2','vine3','vine4','vine5'];
  const times:number[]=[];
  for(const [i,a] of ids.entries())for(const [n,p] of world.data.items.entries()){
    if(['wind','lookout'].includes(p.id)||a===p.id||(n+i)%3)continue;
    check(a,p.id,i%2===1,a==='rift',times);
  }
  times.sort((a,b)=>a-b);
  console.log({routes:times.length,medianMs:times[Math.floor(times.length*.5)],p95Ms:times[Math.floor(times.length*.95)],
    maxMs:times.at(-1),above30ms:times.filter(t=>t>30).length});
});
