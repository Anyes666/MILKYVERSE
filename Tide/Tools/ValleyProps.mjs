/** Run with Node 24. The only decoder is the local WASM shipped with the valley. */
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {Valley,solidFootprints,obstacleHeight} from '../../valley/src/world.ts';
import {cliffGroups,isCliffPillar} from '../../valley/src/cliffGeometry.ts';
import {ridgeScenery} from '../../valley/src/ridgeSettlements.ts';
import {frontier} from '../../valley/src/frontier/land.ts';
import {footprints,masonry} from '../../valley/src/plinths.ts';
import {clearBouquets} from '../../valley/src/flowerClearance.ts';
import makeDecoder from '../../game/runtime/draco/draco_wasm_wrapper_gltf.js';

const assets=resolve(import.meta.dirname,'../../game/assets');
const dest=resolve(import.meta.dirname,'../Assets/Resources/ValleyProps');
const load=name=>readFileSync(resolve(assets,name));
const draco=await makeDecoder({wasmBinary:load('../runtime/draco/draco_decoder_gltf.wasm')});
const data=JSON.parse(load('valley.json')),world=new Valley(data),ridge=ridgeScenery(world);
const land=frontier(world,ridge);
const files=new Map(),models=new Map(),raw=new Map();
function index(file){
  const b=load(file+'.glb'),len=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+len));
  assert.equal(b.readUInt32LE(0),0x46546c67);
  const view=id=>{
    const v=g.bufferViews[id],off=28+len+(v.byteOffset??0);
    return b.subarray(off,off+v.byteLength);
  };
  function array(id){
    const a=g.accessors[id],s=view(a.bufferView),type=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType];
    assert(!g.bufferViews[a.bufferView].byteStride && !a.normalized);
    return new type(s.buffer,s.byteOffset+(a.byteOffset??0),a.count*({VEC2:2,VEC3:3,VEC4:4,SCALAR:1})[a.type]);
  }
  if(file==='valley-canopy')files.set('Canopy.png',view(g.images[0].bufferView));
  for(const n of g.nodes){
    const m=g.meshes[n.mesh];
    if(!m)continue;
    assert(!n.matrix&&!n.rotation&&!n.scale&&!n.translation&&m.primitives.length===1);
    const p=m.primitives[0],ext=p.extensions?.KHR_draco_mesh_compression;
    if(file==='valley-canopy'&&n.name.startsWith('TreeFar')){
      const tile=Number(n.name.at(-1)),uv=array(p.attributes.TEXCOORD_0),pos=array(p.attributes.POSITION);
      for(let i=0;i<4;i++){
        const right=i===1||i===2,top=i>=2;
        assert(Math.abs(pos[i*3]-(right?4.3:-4.3))<1e-5&&Math.abs(pos[i*3+1]-(top?9.25:-.2))<1e-5);
        assert(Math.abs(uv[i*2]-(tile%3+Number(right))/3)<1e-5&&Math.abs(uv[i*2+1]-(Math.floor(tile/3)+Number(!top))/2)<1e-5);
      }
      continue;
    }
    const name=n.name;
    if(raw.has(name))raw.set('Wide'+name,raw.get(name));
    raw.set(name,()=>{
      assert.equal(g.accessors[p.attributes.COLOR_0].type,'VEC3',name);
      if(!ext)return {positions:array(p.attributes.POSITION),normals:array(p.attributes.NORMAL),
        colors:array(p.attributes.COLOR_0),indices:array(p.indices)};
      const dec=new draco.Decoder(),mesh=new draco.Mesh(),buf=new draco.DecoderBuffer();
      const bytes=view(ext.bufferView);
      buf.Init(bytes,bytes.length);
      const status=dec.DecodeBufferToMesh(buf,mesh);
      assert(status.ok(),status.error_msg());
      function unpack(key){
        const a=dec.GetAttributeByUniqueId(mesh,ext.attributes[key]),values=new draco.DracoFloat32Array();
        assert(dec.GetAttributeFloatForAllPoints(mesh,a,values));
        const out=new Float32Array(values.size());
        for(let i=0;i<out.length;i++)out[i]=values.GetValue(i);
        draco.destroy(values);return out;
      }
      const indices=new Uint32Array(mesh.num_faces()*3),tri=new draco.DracoInt32Array();
      for(let i=0;i<indices.length;i+=3){
        dec.GetFaceFromMesh(mesh,i/3,tri);
        for(let j=0;j<3;j++)indices[i+j]=tri.GetValue(j);
      }
      const result={positions:unpack('POSITION'),normals:unpack('NORMAL'),colors:unpack('COLOR_0'),indices};
      for(const obj of [tri,mesh,buf,dec])draco.destroy(obj);
      return result;
    });
  }
}
for(const file of ['supper-kit','supper-picnic','supper-post','supper-song','supper-echo','supper-orchard',
    'valley-kit','valley-homes','valley-monuments','valley-canopy','valley-camp','valley-highworks',
    'valley-siller','valley-milktree','valley-relics','valley-snowlook','valley-ford','valley-pantry'])index(file);
function normalsOf(p,indices){
  const n=new Float32Array(p.length);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    for(const k of [a,b,c]){n[k]+=y*w-z*v;n[k+1]+=z*u-x*w;n[k+2]+=x*v-y*u;}
  }
  return n;
}
// Mesh streams are consumed as-is. GLB colours are linear, procedural colours
// already use display RGB. The z reflection also reverses triangle winding.
function bake(name,geometry,origin=[0,0,0]){
  if(models.has(name))return models.get(name);
  assert(geometry||raw.has(name),name);
  const {positions:p,indices,colors,normals=normalsOf(p,indices)}=geometry??raw.get(name)();
  const count=p.length/3,channels=colors.length/count,stride=count>65535?4:2;
  assert(count&&indices.length%3===0&&normals.length===p.length&&[3,4].includes(channels),name);
  const bytes=Buffer.alloc(20*count+indices.length*stride),lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
  for(let i=0;i<count;i++){
    const norm=Math.hypot(normals[3*i],normals[3*i+1],normals[3*i+2]);
    for(let k=0;k<3;k++){
      const sign=k===2?-1:1,x=sign*p[i*3+k]-origin[k];
      lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x);
      bytes.writeFloatLE(x,20*i+4*k);
      bytes.writeInt8(Math.round(127*(norm>1e-9?sign*normals[3*i+k]/norm:Number(k===1))),20*i+12+k);
      const f=colors[i*channels+k];
      assert(Number.isFinite(f+x+norm),name);
      bytes[i*20+16+k]=Math.round(Math.min(1,geometry?f:Math.max(.00001,f)**(1/2.2))*255);
    }
    bytes[i*20+19]=255;
  }
  for(let i=0;i<indices.length;i++){
    const v=indices[i-i%3+[0,2,1][i%3]];
    assert(v<count);
    bytes.writeUIntLE(v,20*count+i*stride,stride);
  }
  files.set(name+'.bytes',bytes);
  const result={id:models.size,name,count,indices:indices.length,lo,hi,p};
  models.set(name,result);return result;
}
const scene=[],walls=[],feet=[],outskirts=[...ridge.verge.map(p=>({...p,c:p.k.startsWith('Tree')?.34*p.s:p.k.startsWith('Rock')?.49*p.s:0})),...ridge.trees,...land.crags];
const useRoad=p=>p.x>388&&p.z>=251&&p.z<=285;
const admitted=outskirts.filter(p=>!useRoad(p));
for(const p of data.village)feet.push(...footprints(world,p,bake(p.k).p));
const moved=clearBouquets(world,feet);
const picnic=JSON.parse(load('supper-picnic.json'));
function stamp(p,kind,near,mid,end,split,limit,variant=-1){
  const scale=Array.isArray(p.s)?p.s:[p.s,p.s,p.s];
  scene.push([near.id,mid.id,variant,kind,p.x,p.y,p.z,p.a,...scale,end,split,limit]);
}
for(const source of [...data.village,...data.props,...admitted]){
  const p=moved.get(source)??source,k=p.k;
  if(k.startsWith('Spire'))continue; // Replaced by the actual traversable ridge in 1.0.
  for(const q of solidFootprints(p))walls.push([q.x,q.y,q.z,q.c,obstacleHeight(q)]);
  if(isCliffPillar(p))continue;
  const tree=k.startsWith('Tree'),rock=k.startsWith('Rock'),plant=/^(Shrub|Meadow|Flowers)/.test(k);
  const lite=k.replace(/(\d+)$/,'Lite$1');
  const near=bake(plant&&raw.has(lite)?lite:k);
  const mid=tree?bake('TreeMid'+k.at(-1)):rock?bake(lite):raw.has(k+'Lod')?bake(k+'Lod'):
    raw.has('Wide'+k)&&!plant?bake('Wide'+k):near;
  const large=raw.has(k+'Lod')||/House$|^Bridge|^Bell|^WindMast/.test(k);
  const range=tree?35:plant?24:rock?(Array.isArray(p.s)?116:48):large?220:115;
  stamp(p,tree?1:plant?2:k==='Fire'?3:0,near,mid,range,tree?15:rock?15:large?46:28,0,tree?Number(k.at(-1)):-1);
  if(['MillHouse','WindMast','Bounce','Stove'].includes(k)){
    const child=({MillHouse:'MillWheel',WindMast:'WindRotor',Bounce:'BounceCap',Stove:'StoveSoup'})[k];
    const [x,z,y]=k==='MillHouse'?[1.45,-2.05,1.6]:k==='WindMast'?[0,-1.35,7.15]:picnic[k][child].pivot;
    const c=Math.cos(p.a)*p.s,s=Math.sin(p.a)*p.s;
    const g=bake(child);
    stamp({...p,x:p.x+x*c+z*s,y:p.y+y*p.s,z:p.z+z*c-x*s},k==='MillHouse'?4:k==='WindMast'?5:0,g,g,range,range,0);
  }
}
for(const [i,group] of cliffGroups(data,(x,z)=>world.ground(x,z)).entries()){
  for(const part of ['stone','plants']){
    const x=group.x,z=group.z,y=world.ground(x,z),g=bake('Cliff'+i+part,group[part],[x,y,z]);
    stamp({x,y,z,a:0,s:1},0,g,g,part==='stone'?205:50,50,0);
  }
}
for(const [i,base] of Object.values(Object.groupBy(feet,p=>Math.floor(p.x/85)+','+Math.floor(p.z/85))).entries()){
  const d=masonry(base);if(!d.indices.length)continue;
  const {x,z,level:y}=base[0],g=bake('Foot'+i,d,[x,y,z]);
  stamp({x,y,z,a:0,s:1},0,g,g,220,220,0);
}
const parts=[];
function int(value){const b=Buffer.alloc(4);b.writeInt32LE(value);parts.push(b);}
function floats(values){assert(values.every(Number.isFinite));parts.push(Buffer.from(Float32Array.from(values).buffer));}
int(0x3150564d);int(models.size);
for(const {name,count,indices,lo,hi} of models.values()){
  const b=Buffer.from(name);assert(b.length<128);parts.push(Buffer.of(b.length),b);
  int(count);int(indices);floats([...lo,...hi]);
}
int(scene.length);
for(const row of scene){assert.equal(row.length,14);row.slice(0,4).forEach(int);floats(row.slice(4));}
int(walls.length);for(const wall of walls)floats(wall);
files.set('Map.bytes',Buffer.concat(parts));
mkdirSync(dest,{recursive:true});
for(const [name,bytes] of files){
  const path=resolve(dest,name);
  if(process.argv.includes('--check'))assert(readFileSync(path).equals(bytes),name);
  else writeFileSync(path,bytes);
}
console.log({models:models.size,placements:scene.length,trees:scene.filter(r=>r[3]===1).length,
    walls:walls.length,excludedAtEastRoad:outskirts.length-admitted.length,
    size:[...files.values()].reduce((total,b)=>total+b.length,0)});
