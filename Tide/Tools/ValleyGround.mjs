/** node Tide/Tools/ValleyGround.mjs   (Node 24, local WebP decoder via imageio_ffmpeg).
 * Mesh coordinates are stored east, up, north. Shared source masks have top-left origins.
 * All indices use the original high-detail diagonal, including the irregular skyline fan. */
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {Valley,riverX,waterY} from '../../valley/src/world.ts';
import {terrainGeometry} from '../../valley/src/terrainTiles.ts';
import {riverSurface,paintSand,riverGarden,riverLevel} from '../../valley/src/riverside.ts';
import {ridgeScenery} from '../../valley/src/ridgeSettlements.ts';
import {lakeLandscape} from '../../valley/src/northLakeLand.ts';
import {makeShore,shoreline} from '../../valley/src/inletShore.ts';
import {insideRange} from '../../valley/src/frontier/land.ts';
import {Z} from '../../valley/src/space.ts';

const root=fileURLToPath(new URL('../../',import.meta.url)),dest=root+'Tide/Assets/Resources/ValleyGround/';
const source=root+'game/assets/', data=JSON.parse(fs.readFileSync(source+'valley.json')),w=new Valley(data);
const {min,max,sin,cos,hypot,abs,floor,round,PI}=Math;
const sat=x=>min(1,max(0,x)),smooth=x=>sat(x)**2*(3-2*sat(x));
const {patches,buildings}=ridgeScenery(w),{lake,bluff,falls}=lakeLandscape(patches);
const shore=makeShore(shoreline(patches)),core=terrainGeometry(w);
paintSand(w,core.col);
const write=(name,buf)=>fs.writeFileSync(dest+name+'.bytes',buf);
const int=(...vals)=>Buffer.from(new Int32Array(vals).buffer);
const floats=vals=>Buffer.from(new Float32Array(vals).buffer);
const shorts=vals=>Buffer.from(new Uint16Array(vals).buffer);
const palette=(r,g,b,a=1)=>[r,g,b,a].map(c=>round(sat(c)*255));
// Level the first timber landing across the width of the road. The outer
// fan has large oblique triangles, so grade a shoulder beyond the rail.
function grade(x,y,z){
  const landing=smooth((x-382)/5)*smooth((13-abs(z-268))/7);
  y+=(26.32-y)*landing;
  const mouth=smooth((x-397)/10)*smooth((24-abs(z-268))/12);
  const bay=smooth((x-404)/33)*smooth((98-abs(z-268))/26)*smooth((605-x)/29);
  return y-max(mouth,bay)*max(0,y-16);
}
const Earth=0,Ridge=1,Stone=2,Paint=3,Stream=4,Wall=5;
const cells=new Map();
function tile(type,x,z){
  const span=type===Wall?340:type===Paint?109:112;
  const seabed=type===Ridge&&x>=412&&abs(z-268)<=108;
  const id=[type,floor((x+238)/span),floor((z+66)/span),seabed].join('/');
  if(!cells.has(id))cells.set(id,{type,seabed,v:[],i:[],used:new Map()});
  return cells.get(id);
}
let serial=0;
function submit(pos,faces,colors,kind,encode,originalNormals=null){
  const n=pos.length/3,verts=Array(n),normals=new Float32Array(pos.length);
  const tag=++serial*1000000;
  for(let i=0;i<n;i++){
    const x=pos[i*3],y=pos[i*3+1],z=-pos[i*3+2],c=colors.slice(i*4,i*4+4);
    const t=typeof kind==='number'?kind:kind(c);
    if(t<0)continue;
    verts[i]={x,y:t===Ridge?grade(x,y,z):y,z,c:encode(c,t),t};
  }
  for(let i=0;i<faces.length;i+=3){
    let a=faces[i],b=faces[i+1],c=faces[i+2];
    const p=verts[a],q=verts[b],r=verts[c];
    if(!p||!q||!r)continue;
    const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,ex=r.x-p.x,ey=r.y-p.y,ez=r.z-p.z;
    let nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
    if(hypot(nx,ny,nz)<1e-7)continue;
    if(p.t<=Ridge&&abs(ny)<1e-6)continue; // skip the old camera skirts
    if(ny<0){[b,c]=[c,b];nx=-nx;ny=-ny;nz=-nz;}
    const cell=tile(p.t,(p.x+q.x+r.x)/3,(p.z+q.z+r.z)/3);
    for(const k of [a,b,c]){
      normals[k*3]+=nx;normals[k*3+1]+=ny;normals[k*3+2]+=nz;
      if(!cell.used.has(tag+k)){cell.used.set(tag+k,cell.v.length);cell.v.push(verts[k]);}
      cell.i.push(cell.used.get(tag+k));
    }
  }
  for(let i=0;i<n;i++){
    const v=verts[i];if(!v)continue;
    let [x,y,z]=normals.subarray(i*3,i*3+3);
    if(originalNormals&&v.t===Ridge&&v.x<390)
      [x,y,z]=[originalNormals[i*3],originalNormals[i*3+1],-originalNormals[i*3+2]];
    const scale=127/(hypot(x,y,z)||1);
    v.n=[x,y,z].map(t=>128+round(t*scale));
  }
}
const pigment=c=>palette(c[0],c[1],c[2],0),water=c=>palette(c[0]/1.65,0,0);
submit(core.p,core.ii,core.col,Earth,c=>palette(c[0],c[1],(1+c[3])/2));
for(const p of patches)submit(p.positions,p.indices.high,p.ink,
  c=>c[3]===0?Ridge:c[3]===2?Stream:c[3]===5?-1:Paint,
  (c,t)=>t===Stream?water(c):pigment(c),p.normals);
submit(bluff.positions,bluff.indices.high,bluff.ink,c=>c[3]===0?Stone:c[3]<=2?Paint:-1,pigment);
submit(shore.positions,shore.indices,shore.colors,c=>c[3]===0?Stone:Paint,pigment);
submit(lake.positions,lake.indices.high,lake.ink,Stream,water);
submit(falls.positions,falls.indices.high,falls.ink,Stream,c=>palette(.47,1,c[1]));
const river=riverSurface(w);
submit(river.points,river.indices,river.colors,Stream,water);
for(const b of riverGarden(w).batches)
  submit(b.points,b.indices,b.colors,Paint,c=>palette(c[0],c[1],c[2],max(0,-1-c[3])));

// The five ribbons follow the original spring mouths and parabolic fall.
// Each pool and outlet sinks into its own sampled bed at the wet edge.
for(const [idx,f] of data.falls.entries()){
  const p=f.pool,pos=[],ink=[],ids=[];
  function point(x,y,z,curtain=0,phase=0){
    const i=pos.length/3;pos.push(x,y,-z);ink.push(y-w.ground(x,z),curtain,phase,1);return i;
  }
  function band(cols,rows,fn){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const a=fn(i/cols,j/rows);
      if(i&&j)ids.push(a-cols-2,a-1,a,a-cols-2,a,a-cols-1);
    }
  }
  const crest=max(p.y+1,f.base+f.rise),sign=idx===1?-1:1,open=min(1.34,max(.62,f.width*.19));
  for(const [left,right,drift,reach] of [[-.49,-.435,-.095,.27],[-.424,-.16,-.026,.09],[-.15,.219,.017,-.19],[.228,.41,.044,.07],[.429,.5,.098,.31]]){
    band(7,16,(u,t)=>{
      const s=left+(right-left)*u,v=s*f.width;
      const x=f.x+sign*(v*(.74+.29*t*t)+f.width*drift*t)+.077*sin(v*2.7+t*3);
      const z=f.z+open+(p.z+reach-f.z-open)*t+.15*sin(v*2.4+t*3);
      return point(x,crest+.14*sin(v*1.42)-(crest-p.y+.28)*t*t,z,1,t);
    });
  }
  band(48,8,(u,t)=>{
    const a=u*PI*2,r=t*1.15*(1+.064*sin(3*a+.8)+.035*sin(a*7));
    const x=p.x+cos(a)*r*p.rx,z=p.z+sin(a)*r*p.rz,h=w.ground(x,z);
    return point(x,min(p.y,h+(t===1?-.13:t>.78?.18:2)),z);
  });
  for(let j=1;j<f.outlet.length;j++){
    const a=f.outlet[j-1],b=f.outlet[j],dx=b.x-a.x,dz=b.z-a.z,len=hypot(dx,dz);
    band(8,Math.ceil(len/.56),(u,t)=>{
      const r=(u*2-1)*1.28,width=r*(a.halfWidth+(b.halfWidth-a.halfWidth)*t);
      const x=a.x+t*dx-dz*width/len,z=a.z+t*dz+dx*width/len,h=w.ground(x,z);
      const floor=max(h,riverLevel(x,z,h)),y=a.y+t*(b.y-a.y)+.011-.046*r*r;
      return point(x,min(y,floor+(abs(r)>1?-.14:.18)-.28*smooth((1.23-abs(z-Z(32)))/.62)),z);
    });
  }
  submit(pos,ids,ink,Stream,c=>palette(c[1]?.56:c[0]/1.65,c[1],c[2]));
}
// Match the traversable perimeter, leaving an opening into the eastern road.
// Deep areas of the lake/estuary also have a shoreline barrier. The shallow
// river remains fordable and has no wall under the bridge.
const wallPos=[],wallIndices=[];
function fence(x,z,u,v,base=-9,top=239){
  const i=wallPos.length/3;
  wallPos.push(x,base,-z,u,base,-v,x,top,-z,u,top,-v);
  wallIndices.push(i,i+1,i+2,i+1,i+3,i+2);
}
let last;
for(let i=0;i<=1800;i++){
  const a=i*PI/900,dx=cos(a),dz=sin(a);
  let lo=0,hi=615;
  for(let j=0;j<16;j++){
    const s=(lo+hi)/2;
    if(insideRange(-3+s*dx,195+s*dz))lo=s;else hi=s;
  }
  const x=-3+lo*dx,z=195+lo*dz;
  if(last&&!(x>390&&abs(z-268)<9))fence(...last,x,z);
  last=[x,z];
}
for(const c of cells.values())if(c.type===Ridge){
  for(let i=0;i<c.i.length;i+=3){
    const tri=c.i.slice(i,i+3).map(k=>c.v[k]),edges=[];
    for(let j=0;j<3;j++){
      const a=tri[j],b=tri[(j+1)%3];
      if(abs(a.x)>150||a.z>=-66&&a.z<=479)continue;
      const depth=p=>w.frontierWater(p.x,p.z)-p.y-.42;
      const m=depth(a),n=depth(b);
      if(!Number.isFinite(m+n)||(m>0)===(n>0))continue;
      const f=m/(m-n);
      edges.push([a.x+f*(b.x-a.x),a.z+f*(b.z-a.z)]);
    }
    if(edges.length===2)fence(...edges[0],...edges[1],-10,25);
  }
}
submit(wallPos,wallIndices,[],Wall,()=>[0,0,0,0]);
const ground=[int(0x56473131,cells.size)],samples=[shorts(data.grid.heights)];
const surface=[...cells.values()].filter(c=>c.type===Ridge||c.type===Stone);
samples.push(int(surface.length));
let total=0;
for(const c of cells.values()){
  assert(c.v.length<65536);
  total+=c.i.length/3;
  const vertex=Buffer.alloc(c.v.length*20);
  const points=[];
  c.v.forEach(({x,y,z,n,c},i)=>{
    assert(Number.isFinite(x+y+z+n[0]+n[1]+n[2]+c[0]+c[1]+c[2]+c[3]));
    points.push(x,y,z);
    const start=i*20;
    vertex.writeFloatLE(x,start);vertex.writeFloatLE(y,start+4);vertex.writeFloatLE(z,start+8);
    vertex.set(n,start+12);vertex.set(c,start+16);
  });
  ground.push(int(c.seabed?6:c.type,c.v.length,c.i.length),vertex,shorts(c.i));
  if(c.type===Ridge||c.type===Stone)samples.push(int(c.v.length,c.i.length),floats(points),shorts(c.i));
}
const ford=data.village.filter(p=>p.k==='FordStone');
ground.push(int(buildings.length),floats(buildings.flatMap(p=>[p.x,p.y,p.z,p.c,p.s[1]])),
            floats([data.bridge.x,data.bridge.y,data.bridge.z]),int(ford.length),floats(ford.flatMap(p=>[p.x,p.y,p.z])));
write('Relief',Buffer.concat(ground));write('Heights',Buffer.concat(samples));
fs.copyFileSync(source+'valley-ground.jpg',dest+'Ground.jpg');
const ffmpeg=execFileSync('python',['-c','import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'],{encoding:'utf8'}).trim();
for(const style of ['Trail','Stone']){
  execFileSync(ffmpeg,['-loglevel','error','-y','-i',source+'valley-brush-'+style.toLowerCase()+'.webp','-pix_fmt','rgb24',dest+style+'.png']);
}
console.log({tiles:cells.size,triangles:total,buildings:buildings.length,ford:ford.length});
