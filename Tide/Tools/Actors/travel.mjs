// Build-only conversion. Preserve actual vertex IDs so every retained sample
// uses the original normals, face data and skinning; never fit a second rig.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {inflateRawSync} from 'node:zlib';
const {MeshoptSimplifier:simplifier}=await import(process.env.MILKWA_MESHOPT || '../../../valley/node_modules/.starfall/package/meshopt_simplifier.js');
await simplifier.ready;
const root=fileURLToPath(new URL('../../../',import.meta.url));
const resources=path.join(root,'Tide/Assets/Resources');
const roster=JSON.parse(fs.readFileSync(path.join(resources,'TideRoster.json'),'utf8'));
const digest=data=>createHash('sha256').update(data).digest();
const folder=path.join(resources,'Travel');
const out=path.join(root,'verification/valley/tide/portrait/travel.json');
function word(n){const buf=Buffer.alloc(4);buf.writeUInt32LE(n);return buf}
const stats={};
for(const {id} of roster.cards){
  const source=fs.readFileSync(path.join(resources,'Actors',id+'.tideactor'));
  assert.equal(source.subarray(0,8).toString(),'TIDEACT1');
  const data=inflateRawSync(source.subarray(8));
  const end=4+data.readUInt32LE(0);
  const model=JSON.parse(data.toString('utf8',4,end));
  const eye=model.portrait;
  if(!eye?.face) continue;
  assert.equal(model.meshes.length,1);
  const g=model.meshes[0];
  assert.equal(g.shapes.length,0);
  assert(g.joints.length>0);
  const first=g.parts[0],n=first.count;
  assert(first.uv&&first.detail&&!first.colors&&n>0);
  // These actors have one shared vertex stream and up to three materials.
  assert(g.parts.slice(1).every(p=>p.count===0));
  let offset=end+g.joints.length*64;
  function take(bytes){
    const start=offset;offset+=bytes;assert(offset<=data.length);
    return data.subarray(start,offset);
  }
  function floats(length){
    const a=take(4*length);return new Float32Array(a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength));
  }
  const xyz=floats(n*3),normal=floats(n*3),uv=floats(n*2);
  take(n*12);
  const sizes=take(n),locked=new Uint8Array(n);
  const channels=8, attr=new Float32Array(n*channels);
  const [rx,ry,z0,z1]=eye.face;
  const cx=(eye.left[0]+eye.right[0])*.5,cy=(eye.left[1]+eye.right[1])*.5;
  let pins=0;
  for(let i=0;i<n;i++){
    const x=-xyz[3*i]*1000,y=xyz[3*i+1]*1000,z=xyz[3*i+2]*1000;
    // Keep the whole moving eye, nose, cheek and jaw, including side angles.
    if(((x-cx)/rx)**2+((y-cy+.23*ry)/(.91*ry))**2<1.08&&z>z0*.71&&z<z1+.38*ry){
      locked[i]=1;pins++;
    }
    const b=channels*i;
    for(let j=0;j<3;j++)attr[b+j]=normal[3*i+j];
    attr[b+3]=uv[2*i];attr[b+4]=uv[2*i+1];
    // Penalise edges crossing a change of bone influence. The descriptor
    // only guides edge selection; retained weights come from the full mesh.
    for(let j=0;j<sizes[i];j++){
      const pair=take(6),bone=pair.readUInt16LE(0),w=pair.readFloatLE(2);
      for(let k=0;k<3;k++)attr[b+5+k]+=Math.sin((bone+1)*[1.01,2.17,4.43][k])*w;
    }
  }
  assert(pins>50&&pins<n*.58,id+' portrait mask');
  const parts=[];
  let full=0,reduced=0,error=0;
  const used=new Uint8Array(n),referenced=new Uint8Array(n);
  for(const sub of g.parts){
    const raw=take(sub.indices*4),src=new Uint32Array(sub.indices);
    const base=sub===first?0:n;
    for(let j=0;j<src.length;j++){
      src[j]=raw.readInt32LE(j*4)+base;
      assert(src[j]<n);
      referenced[src[j]]=1;
    }
    full+=src.length/3;
    // Keep the glass fish and fine line unchanged on the angler.
    const target=Math.max(42000,Math.floor(n*.45))*3;
    let dst=src,err=0;
    if(src.length>target){
      // Bypass simplification for any triangle touching the facial mask.
      // Lock its outer ring as well so the body reduction cannot open a seam.
      const keep=[],body=[],border=locked.slice();
      for(let j=0;j<src.length;j+=3){
        const a=src[j],b=src[j+1],c=src[j+2];
        if(locked[a]||locked[b]||locked[c]){
          keep.push(a,b,c);border[a]=border[b]=border[c]=1;
        }else body.push(a,b,c);
      }
      const budget=Math.max(target-keep.length,3*Math.ceil(body.length*.22/3));
      const [light,metric]=simplifier.simplifyWithAttributes(new Uint32Array(body),xyz,3,attr,channels,
        [.10,.10,.10,1.63,1.63,.13,.13,.13],border,budget,.016,['Regularize']);
      dst=new Uint32Array(keep.length+light.length);
      dst.set(keep);dst.set(light,keep.length);err=metric;
    }
    assert(dst.length%3===0&&dst.length>0);
    reduced+=dst.length/3;error=Math.max(error,err);
    for(const j of dst){assert(j<n);used[j]=1}
    parts.push(word(dst.length),Buffer.from(dst.buffer,dst.byteOffset,dst.byteLength));
  }
  assert.equal(offset<=data.length,true);
  for(let j=0;j<n;j++)assert(!locked[j]||!referenced[j]||used[j],id+' missing portrait index '+j);
  const file=Buffer.concat([Buffer.from('TIDELOD1'),digest(source),word(n),word(g.parts.length),...parts]);
  const target=path.join(folder,id+'.tidelod');
  stats[id]={source:digest(source).toString('hex'),index:digest(file).toString('hex'),
    vertices:n,triangles:full,locked:pins,drawVertices:used.reduce((a,b)=>a+b,0),drawTriangles:reduced,maxAttributeError:error};
  console.log(id,n,pins,full,'=>',reduced,stats[id].drawVertices,Math.round(error*10000)/10000);
  if(process.argv.includes('--check'))assert(file.equals(fs.readFileSync(target)),id+' mesh has changed');
  else if(!process.argv.includes('--dry-run')){
    fs.mkdirSync(folder,{recursive:true});
    if(!fs.existsSync(target)||!file.equals(fs.readFileSync(target)))fs.writeFileSync(target,file);
  }
}
assert.equal(Object.keys(stats).length,13);
const report=JSON.stringify(stats,null,2)+'\n';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(out,'utf8'),report);
else if(!process.argv.includes('--dry-run'))fs.writeFileSync(out,report);
