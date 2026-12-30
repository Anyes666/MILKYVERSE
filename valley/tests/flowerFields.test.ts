import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Valley,solidAt} from '../src/world.ts';
import {terrainGeometry} from '../src/terrainTiles.ts';
import {nectarRuns,petalModel,petalPose} from '../src/petalFlight.ts';
import {bedPixels,bedSpan,shadeBed} from '../src/meadowShade.ts';
import type {FieldPlant} from '../src/flowerFields.ts';
import {paintSand} from '../src/riverside.ts';

const hook=registerHooks({resolve(id,context,next){
 return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,context);
}});
const {bloomLimits,flowerFields,flowerPlant,flowerRibbons}=await import('../src/flowerFields.ts');
hook.deregister();
const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const {col}=terrainGeometry(w);
paintSand(w,col);

test('花带跨越六片地貌，根部贴地且不与河心、墙体重叠',()=>{
  const cells=flowerFields(w,col),all=Array.from(cells.values()).flat();
  const terrain=new Set<string>(),unique=new Set<number>();
  const collisions=[],wet=[];
  for(const [id,plants] of cells)for(const p of plants){
    const {x,y,z}=p,key=Math.floor(x*4)+4096*Math.floor(z*4);
    assert.ok(!unique.has(key));unique.add(key);
    terrain.add((z>276?'北':z>95?'中':'南')+(x>0?'东':'西'));
    assert.equal(id,Math.floor(x/16)+1024*Math.floor(z/16));
    assert.equal(y,w.ground(x,z));
    assert.ok(p.size>0&&p.size<1);
    if(w.deep(x,z))wet.push([x,z]);
    const other=w.nearby(x,z).find(o=>solidAt(o,y)&&Math.hypot(o.x-x,o.z-z)<o.c);
    if(other)collisions.push(other.k);
  }
  assert.equal(terrain.size,6);
  assert.ok(flowerRibbons>=54&&cells.size>220&&all.length>45000&&all.length<55000);
  assert.ok(new Set(all.map(p=>p.tone)).size>=16);
  assert.equal(wet.length,0,JSON.stringify(wet.slice(0,2)));
  assert.equal(collisions.length,0,collisions.slice(0,6).join(' '));
});

function upperBound(plants:FieldPlant[],radius:number,kind:number){
  // Horizontal occupancy is an upper bound for the actual spheres. Raster
  // each disc outwards by half a grid diagonal, then prefix-sum each row.
  const step=2,R=radius+Math.SQRT2,side=456,delta=new Int32Array(side*side);
  for(const p of plants){
    if(p.kind!==kind)continue;
    const x=p.x+404,z=p.z+260;
    for(let j=Math.ceil((z-R)/step);j<=(z+R)/step;j++){
      const dx=Math.sqrt(Math.max(0,R*R-(step*j-z)**2));
      const a=j*side+Math.ceil((x-dx)/step),b=j*side+Math.floor((x+dx)/step)+1;
      if(a>=b)continue;
      delta[a]++;delta[b]--;
    }
  }
  let peak=0,v=0;
  for(const d of delta){v+=d;if(v>peak)peak=v;}
  return peak;
}

test('任意机位的花海都能放进缓冲区，同一地块不会因平移而被截断',()=>{
  const plants=Array.from(flowerFields(w,col).values()).flat();
  assert.ok(plants.every(p=>Math.abs(p.x)<280&&p.z>-135&&p.z<510));
  const peaks=[upperBound(plants,25,0),upperBound(plants,25,1),upperBound(plants,112,0),upperBound(plants,112,1)];
  for(const [i,p] of peaks.entries())assert.ok(p<=bloomLimits[i],peaks.join(' '));
  assert.ok(bloomLimits.reduce<number>((sum,x)=>sum+x,0)*20*4<=1.5*1024**2);
});

test('花根的接触影按世界坐标落下，换地块、换画质不留旧影',()=>{
  const one=new Float32Array(16),map=new Uint8Array(bedPixels**2);
  one[5]=.215;one[12]=3;one[14]=-32;
  const sites=flowerFields(w,col);
  shadeBed(map,0,32,one,1,sites,true);
  const px=(x:number)=>Math.floor(bedPixels*(.5+x/bedSpan));
  assert.ok(map[px(0)*bedPixels+px(3)]>150);
  shadeBed(map,4,32,one,1,sites,true);
  assert.ok(map[px(0)*bedPixels+px(-1)]>150);
  shadeBed(map,-92,0,one,0,new Map(),false);
  assert.equal(map.some(v=>v!==0),false);
});

test('双翼分别绕胸部开合，低画质保留落脚的花，走近时升空',()=>{
  const model=petalModel(),d=model.detail;
  assert.equal(model.positions.length/3,d.length/4);
  assert.ok(model.positions.every(Number.isFinite)&&model.indices.every(j=>j>=0&&j<d.length/4));
  assert.deepEqual(new Set(d.filter((_,i)=>i%4===2)),new Set([0,-1,1]));
  assert.deepEqual(new Set(d.filter((_,i)=>i%4===3)),new Set([0,1]));
  const runs=nectarRuns(w,flowerFields(w,col));
  assert.ok(runs.length>=580&&runs.length<820);
  const far={x:-500,z:-500,y:0};
  for(const r of runs){
    assert.ok(r.a.float<=.34&&r.b.float<=.34);
    const t=(Math.ceil(r.phase)+.076-r.phase)/r.tempo;
    const still=petalPose(w,r,t,far),startled=petalPose(w,r,t,r.a);
    assert.equal(still.fly,0);
    assert.ok(startled.fly>.9&&startled.y-still.y>.69);
    for(let j=0;j<48;j++){
      const clock=t+j/(48*r.tempo),p=petalPose(w,r,clock,far),q=petalPose(w,r,clock+.005,far);
      assert.ok(p.y>=w.ground(p.x,p.z)+.26);
      assert.ok(Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)<.042);
      assert.ok(Math.cos(q.heading-p.heading)>.975);
    }
  }
});

test('近看有花芯、立瓣、折叶，远处每株不超过十面',()=>{
  for(const kind of [0,1] as const)for(const near of [false,true]){
    const {positions:v,indices:f,colors:c}=flowerPlant(kind,near);
    assert.ok(c.length/4===v.length/3&&c.every(Number.isFinite)&&v.every(Number.isFinite));
    assert.ok(near?f.length>=180&&f.length<=510:f.length<=30);
    const point=(i:number)=>v.slice(f[i]*3,f[i]*3+3);
    for(let k=0;k<f.length;k+=3){
      const a=point(k),b=point(k+1),d=point(k+2);
      const [x,y,z]=a.map((value,i)=>value-b[i]),[u,t,s]=a.map((value,i)=>value-d[i]);
      assert.ok(Math.hypot(y*s-z*t,z*u-x*s,x*t-y*u)>1e-8);
    }
  }
});
