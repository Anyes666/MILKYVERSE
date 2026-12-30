// A narrowly scoped, lossless GLB packer for the original valley scenery.
// Only independent, untextured Draco primitives are supported. New dependencies
// must be handled explicitly instead of silently losing a material or a rig.
import assert from 'node:assert/strict';
import {filterBackdrop} from '../src/kitRoots.ts';

const draco='KHR_draco_mesh_compression';
function checkKeys(obj,allowed){
  for(const key of Object.keys(obj))assert(allowed.includes(key),'Unexpected field in valley-kit.glb: '+key);
}
function remap(rows,ids){
  const keys=[...new Set(ids)].sort((a,b)=>a-b);
  const map=new Map(keys.map((v,i)=>[v,i]));
  return {
    rows:keys.map(i=>{assert(Number.isInteger(i)&&rows[i]);return rows[i];}),
    at:i=>{assert(map.has(i));return map.get(i);}
  };
}
function chunk(tag,bytes,pad=0){
  const len=Math.ceil(bytes.length/4)*4;
  const buffer=Buffer.alloc(len+8,pad);
  buffer.writeUInt32LE(len);
  buffer.write(tag,4,'ascii');
  bytes.copy(buffer,8);
  return buffer;
}
export function prepareRoamKit(src){
  assert(src.toString('ascii',0,4)==='glTF'&&src.readUInt32LE(4)===2&&src.readUInt32LE(8)===src.length);
  const end=20+src.readUInt32LE(12),bin=end+8;
  assert(src.toString('ascii',16,20)==='JSON'&&src.toString('ascii',end+4,bin)==='BIN\0');
  assert.equal(bin+src.readUInt32LE(end),src.length);
  const doc=JSON.parse(src.toString('utf8',20,end));
  const {asset,extensionsRequired,extensionsUsed,scene,scenes}=doc;
  checkKeys(doc,['asset','extensionsUsed','extensionsRequired','scene','scenes','nodes','materials','meshes',
    'textures','images','accessors','bufferViews','samplers','buffers']);
  assert.deepEqual(extensionsUsed,[draco]);assert.deepEqual(extensionsRequired,[draco]);
  assert(doc.buffers.length===1&&doc.buffers[0].uri===undefined);
  filterBackdrop(doc);
  const nodes=remap(doc.nodes,scenes.flatMap(s=>s.nodes));
  assert(nodes.rows.length>0);
  for(const s of scenes)s.nodes=s.nodes.map(nodes.at);
  for(const n of nodes.rows)checkKeys(n,['name','mesh','matrix','translation','rotation','scale','extras']);
  const meshes=remap(doc.meshes,nodes.rows.map(n=>n.mesh));
  for(const n of nodes.rows)n.mesh=meshes.at(n.mesh);
  for(const m of meshes.rows)checkKeys(m,['name','primitives','extras']);
  const faces=meshes.rows.flatMap(m=>m.primitives);
  for(const p of faces){
    checkKeys(p,['indices','extensions','material','attributes','mode']);
    assert.deepEqual(Object.keys(p.extensions),[draco]);
  }
  const attrs=remap(doc.accessors,faces.flatMap(p=>[p.indices,...Object.values(p.attributes)]));
  for(const a of attrs.rows)checkKeys(a,['type','max','min','componentType','normalized','count']);
  const mats=remap(doc.materials,faces.map(p=>p.material));
  for(const m of mats.rows){
    checkKeys(m,['doubleSided','name','pbrMetallicRoughness']);
    checkKeys(m.pbrMetallicRoughness,['metallicFactor','roughnessFactor','baseColorFactor']);
  }
  const views=remap(doc.bufferViews,faces.map(p=>p.extensions[draco].bufferView));
  for(const p of faces){
    p.indices=attrs.at(p.indices);
    for(const [key,i] of Object.entries(p.attributes))p.attributes[key]=attrs.at(i);
    p.material=mats.at(p.material);
    const ext=p.extensions[draco];ext.bufferView=views.at(ext.bufferView);
  }
  let size=0;
  const slices=[];
  for(const v of views.rows){
    const start=bin+(v.byteOffset??0),stop=start+v.byteLength;
    assert(v.buffer===0&&start>=bin&&v.byteLength>0&&stop<=src.length);
    const pad=(4-v.byteLength%4)%4;
    v.byteOffset=size;
    slices.push(src.subarray(start,stop),Buffer.alloc(pad));
    size+=v.byteLength+pad;
  }
  const out={asset,extensionsUsed,extensionsRequired,scene,scenes,nodes:nodes.rows,meshes:meshes.rows,
    materials:mats.rows,accessors:attrs.rows,bufferViews:views.rows,buffers:[{byteLength:size}]};
  const header=Buffer.from(src.subarray(0,12)),json=chunk('JSON',Buffer.from(JSON.stringify(out)),32);
  const body=chunk('BIN\0',Buffer.concat(slices));
  header.writeUInt32LE(12+json.length+body.length,8);
  return Buffer.concat([header,json,body]);
}
