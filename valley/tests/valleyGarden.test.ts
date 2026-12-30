import {strict as assert} from 'node:assert';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {Valley} from '../src/world.ts';
import {soilEdges} from '../src/rootSoil.ts';
import {hillsideGeometry,hillsidePlots} from '../src/saxifrage.ts';
import {terrainGeometry} from '../src/terrainTiles.ts';
import {paintSand} from '../src/riverside.ts';
import {clearings} from '../src/meadowBlades.ts';
import {moraine,moraineFloor} from '../src/moraine.ts';
import {ridgeTerrain} from '../src/ridgeTerrain.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const {col}=terrainGeometry(world);
paintSand(world,col);

test('根土纹理每条东西向边保持厘米高程，跨零和极值不丢精度',()=>{
  for(const g of [world.data.grid,{x:0,z:0,step:1,nx:3,nz:2,heights:[-32768,0,32767,-1,17,3]}]){
    const bits=soilEdges(g);
    assert.equal(bits.length,(g.nx-1)*g.nz*4);
    assert.ok(bits.length<=256*1024);
    for(let j=0;j<g.nz;j++)for(let i=0;i<g.nx-1;i++){
      const k=i+j*g.nx,t=(i+j*(g.nx-1))*4;
      assert.equal(bits[t]*256+bits[t+1]-32768,g.heights[k]);
      assert.equal(bits[t+2]*256+bits[t+3]-32768,g.heights[k+1]);
    }
  }
  assert.throws(()=>soilEdges({x:0,z:0,step:1,nx:2,nz:2,heights:[-32769,0,7,32767]}));
});

test('虎耳草落在坡地的空隙，避开道路、水面、庭院、树根和桥柱',()=>{
  const mask=clearings(world),plots=hillsidePlots(world,col);
  assert.ok(plots.length>1000&&plots.length<1800);
  assert.deepEqual(plots,hillsidePlots(world,col));
  const zones=new Set<string>();
  for(const p of plots){
    assert.ok(Math.abs(p.y-world.ground(p.x,p.z))<1e-6);
    assert.ok(p.grade>=.51&&p.road<.09&&p.shore>=.68);
    assert.ok(!world.deep(p.x,p.z)&&Math.abs(Math.hypot(p.dx,p.dz)-1)<1e-6);
    assert.ok(world.ground(p.x+.0002*p.dx,p.z+.0002*p.dz)<p.y);
    for(const o of mask.get(Math.floor(p.x/4)+1024*Math.floor(p.z/4))??[]){
      assert.ok(Math.hypot(p.x-o.x,p.z-o.z)>Math.sqrt(o.r2)+.339);
    }
    zones.add(world.zone(p).id);
  }
  assert.ok(zones.has('bell')&&zones.has('wind')&&zones.has('grove'));
});

test('石片和叶丛在两个景别都有埋地的根部，花心连着茎，几何和绘制量有界',()=>{
  const cells=hillsideGeometry(world,hillsidePlots(world,col));
  let tris=0,legs=0,blossoms=0;
  for(const c of cells){
    const p=c.positions,n=p.length/3;
    assert.ok(n>0&&n<65536&&p.every(Number.isFinite));
    assert.ok(c.normals.length===n*3&&c.normals.every(Number.isFinite));
    assert.ok(c.colors.length===n*4&&c.colors.every(Number.isFinite));
    const full=[...c.core,...c.detail];
    tris+=full.length/3;blossoms+=c.flowers;
    assert.ok(full.length%3===0&&full.every(i=>i>=0&&i<n&&Number.isInteger(i)));
    for(let k=0;k<full.length;k+=3){
      const a=full[k]*3,b=full[k+1]*3,d=full[k+2]*3;
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
      const u=p[d]-p[a],v=p[d+1]-p[a+1],w=p[d+2]-p[a+2];
      assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>.0000001);
    }
    const sets=Int32Array.from({length:n},(_,i)=>i);
    const root=(i:number)=>{while(i!==sets[i])i=sets[i];return i};
    for(let k=0;k<c.core.length;k+=3){
      for(let j=1;j<=2;j++)sets[root(c.core[k+j])]=root(c.core[k]);
    }
    const bottom=new Map<number,number>();
    for(const i of c.core){
      const k=root(i),j=i*3;
      bottom.set(k,Math.min(bottom.get(k)??Infinity,p[j+1]-world.ground(p[j],-p[j+2])));
    }
    assert.equal(bottom.size,c.stones+5*c.rosettes);
    for(const h of bottom.values())assert.ok(h<-.025);
    legs+=bottom.size;
    // A flower consists of 8 stem + 4 centre triangles and 3 per petal.
    const head=new Set<number>();
    for(let j=0;j<n;j++)if(Math.abs(c.colors[4*j]-(0xf4*1.15/255))<1e-6)head.add(j);
    assert.equal(head.size,c.flowers);
    const links=new Map<number,number>();
    for(const i of c.detail)if(head.has(i))links.set(i,(links.get(i)??0)+1);
    for(const i of head)assert.equal(links.get(i),9);
  }
  assert.ok(tris<125000&&legs>5700&&blossoms>400);
});

test('玄月湖南岸十一组岩层所有裙边在三种画质都埋入地面',()=>{
  const {patches}=ridgeTerrain(world);
  const floors=(['high','medium','low'] as const).map(q=>moraineFloor(patches,q));
  const points:number[][]=[];
  moraine(patches,{point:(x,y,z)=>points.push([x,y,z])-1,tri:()=>{},bush:()=>{},contact:()=>{}});
  assert.equal(points.length,(1+9*6)*5*11);
  for(let i=0;i<points.length;i+=55)for(let j=1;j<55;j+=6){
    const [x,y,z]=points[i+j];
    assert.ok(z>=479&&z<=497);
    for(const height of floors)assert.ok(height(x,z)-y>.53);
  }
});
