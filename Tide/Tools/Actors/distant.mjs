/** node Tide/Tools/Actors/distant.mjs [--check] [--combat]
 * Build a skinned mesh carrier only. Never instantiate this prefab in play.
 * Source rigs, original textures and local bounds remain owned by TideCast.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {inflateRawSync, deflateRawSync} from 'node:zlib';
const {MeshoptSimplifier:opt}=await import(process.env.MILKWA_MESHOPT || '../../../valley/node_modules/.starfall/package/meshopt_simplifier.js');
await opt.ready;
const assets=fileURLToPath(new URL('../../Assets/',import.meta.url));
const folder=path.join(assets,'Resources/Distant');
const checking=process.argv.includes('--check');
const combatOnly=process.argv.includes('--combat');
const hash=b=>createHash('sha256').update(b).digest('hex');
const guid=id=>hash('Milk.Tide/Distant/'+id).slice(0,32);
function emit(file,data){
  const old=fs.existsSync(file)&&fs.readFileSync(file);
  if(old && old.equals(data)) return;
  assert(!checking,'Stale or missing '+file);
  fs.writeFileSync(file,data);
}
const word=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b};
const array=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);

// Scanned meshes contain thousands of tiny independent UV islands. A permissive
// collapse often leaves the corners on unrelated tiles. Project each reduced
// face onto ONE neighbouring source triangle, matching winding and orientation.
// Ordinary contiguous charts (the 20xx residents) use seam-aware reduction.
function restoreCharts(xyz,src,dst){
  const root=opt.generatePositionRemap(xyz,3), adjacent=Array(root.length);
  for(let k=0;k<src.length;k++) (adjacent[root[src[k]]]??=[]).push(k-k%3);
  const tex=new Uint32Array(dst.length);
  for(let k=0;k<dst.length;k+=3){
    let best=Infinity;
    for(let i=0;i<3;i++)for(const t of adjacent[root[dst[k+i]]]){
      for(let shift=0;shift<3;shift++){
        let cost=0;
        for(let j=0;j<3;j++){
          const a=dst[k+j]*3,b=src[t+(j+shift)%3]*3;
          for(let d=0;d<3;d++) cost+=(xyz[a+d]-xyz[b+d])**2;
        }
        if(cost>=best)continue;
        best=cost;
        for(let j=0;j<3;j++)tex[k+j]=src[t+(j+shift)%3];
      }
    }
    assert(Number.isFinite(best));
  }
  return tex;
}

function convert(id){
  const source=fs.readFileSync(path.join(assets,'Resources/Actors',id+'.tideactor'));
  assert.equal(source.toString('ascii',0,8),'TIDEACT1');
  const data=inflateRawSync(source.subarray(8));
  let offset=4+data.readUInt32LE();
  const model=JSON.parse(data.toString('utf8',4,offset));
  const [g]=model.meshes, [p]=g.parts, n=p.count;
  assert(model.meshes.length===1 && g.parts.length===1 && !g.shapes.length && g.joints.length);
  assert(!model.portrait && !p.detail && p.colors!==p.uv);
  const take=len=>{const start=offset; offset+=len;assert(offset<=data.length);return data.subarray(start,offset)};
  const floats=len=>new Float32Array(Uint8Array.from(take(len*4)).buffer);
  const bind=take(g.joints.length*64),xyz=floats(n*3),normal=floats(n*3);
  const tex=take(n*(p.uv?8:4)),uv=p.uv?new Float32Array(Uint8Array.from(tex).buffer):null;
  const sizes=take(n), weights=[], attr=new Float32Array(9*n);
  const scanned=Number(id)<2000;
  for(let i=0;i<n;i++){
    const w=take(6*sizes[i]);weights.push(w);
    for(let d=0;d<3;d++)attr[9*i+d]=normal[3*i+d];
    if(uv){
      attr[9*i+3]=uv[2*i];attr[9*i+4]=uv[2*i+1];
    }else for(let d=0;d<3;d++)attr[9*i+3+d]=tex[4*i+d]/255;
    for(let j=0;j<w.length;j+=6){
      const bone=w.readUInt16LE(j), influence=w.readFloatLE(j+2);
      assert(bone<g.joints.length && influence>=0);
      for(let d=0;d<3;d++)attr[9*i+6+d]+=influence*Math.sin((bone+1)*[1.01,2.17,4.43][d]);
    }
  }
  const src=new Uint32Array(Uint8Array.from(take(p.indices*4)).buffer);
  assert(src.every(i=>i<n));
  // Pin the support points along the axes and diagonals to keep thin tips.
  const pins=new Uint8Array(n);
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
    if(!x&&!y&&!z)continue;
    let best=-Infinity, index=0;
    for(const i of src){
      const d=xyz[i*3]*x+xyz[i*3+1]*y+xyz[i*3+2]*z;
      if(d>best){best=d;index=i}
    }
    pins[index]=1;
  }
  const canonical=opt.generatePositionRemap(xyz,3);
  const tips=new Set();
  for(let i=0;i<n;i++)if(pins[i])tips.add(canonical[i]);
  for(let k=0;k<src.length;k+=3){
    const a=canonical[src[k]],b=canonical[src[k+1]],c=canonical[src[k+2]];
    if(tips.has(a)||tips.has(b)||tips.has(c))pins[a]=pins[b]=pins[c]=1;
  }
  for(let i=0;i<n;i++)pins[i]=pins[canonical[i]];
  const [dst,error]=opt.simplifyWithAttributes(src,xyz,3,attr,9,
    [.04,.04,.04,scanned?0:.5,scanned?0:.5,.3,.12,.12,.12],pins,
    Math.ceil(src.length*(scanned ? .17 : .30)/3)*3,.016,scanned?['Permissive','Regularize']:['Regularize']);
  assert(dst.length>0 && dst.length%3===0 && dst.every(i=>i<n));
  const charts=scanned?restoreCharts(xyz,src,dst):dst;
  const lookup=new Map(), kept=[], textures=[], indices=new Uint32Array(dst.length);
  for(let j=0;j<dst.length;j++){
    const key=dst[j]*n+charts[j];
    if(!lookup.has(key)){
      lookup.set(key,kept.length);kept.push(dst[j]);textures.push(charts[j]);
    }
    indices[j]=lookup.get(key);
  }
  const count=kept.length;
  let drift=0;
  for(let d=0;d<3;d++){
    const original=xyz.filter((_,i)=>i%3===d), reduced=kept.map(i=>xyz[3*i+d]);
    drift=Math.max(drift,Math.min(...reduced)-Math.min(...original),Math.max(...original)-Math.max(...reduced));
  }
  drift/=opt.getScale(xyz,3);
  assert(drift===0 && count<n && indices.every(i=>i<count),id+' bounds or vertex budget');
  const pick=(a,stride,ids=kept)=>Buffer.concat(ids.map(i=>a.subarray(stride*i,stride*(i+1))));
  model.clips=[];
  model.sourceDigest=hash(source);
  p.count=count;p.indices=indices.length;
  const header=Buffer.from(JSON.stringify(model));
  const packed=Buffer.concat([word(header.length),header,bind,pick(array(xyz),12),pick(array(normal),12),
    pick(tex,uv?8:4,textures),pick(sizes,1),Buffer.concat(kept.map(i=>weights[i])),array(indices)]);
  const file=Buffer.concat([source.subarray(0,8),deflateRawSync(packed)]);
  const target=path.join(folder,id+'.tideactor');
  emit(target,file);
  const meta=fs.readFileSync(path.join(assets,'Resources/Actors',id+'.tideactor.meta'),'utf8');
  emit(target+'.meta',Buffer.from(meta.replace(/^guid: .+$/m,'guid: '+guid(id))));
  return {id,n,count,original:src.length/3,faces:indices.length/3,drift,error,bytes:file.length};
}
if(!checking)fs.mkdirSync(folder,{recursive:true});
emit(folder+'.meta',Buffer.from(fs.readFileSync(path.join(assets,'Resources/Travel.meta'),'utf8')
  .replace(/^guid: .+$/m,'guid: '+guid('folder'))));
const runtime=path.join(assets,'Tide/Runtime');
const results=[];
for(const f of fs.readdirSync(runtime).filter(f=>f.endsWith('.cs'))){
  const scene=fs.readFileSync(path.join(runtime,f),'utf8');
  for(const [,id,kind] of scene.matchAll(/\.At\(\s*(\d+)\s*,\s*Site\.(\w+)/g)){
    if(combatOnly&&!['Enemy','Boss','Practice'].includes(kind))continue;
    const row=convert(id);
    results.push({...row,scene:f});
  }
}
assert.equal(new Set(results.map(r=>r.id)).size,combatOnly?11:75);
for(const scene of [...new Set(results.map(r=>r.scene)),'all']){
  const rows=results.filter(r=>scene==='all'||r.scene===scene);
  const sum=k=>rows.reduce((a,b)=>a+b[k],0);
  console.log(scene,rows.length,sum('n'),'=>',sum('count'),'vertices,',sum('original'),'=>',sum('faces'),
    'triangles, max bounds drift',Math.max(...rows.map(r=>r.drift)),'bytes',sum('bytes'));
}
