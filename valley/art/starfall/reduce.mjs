// The simplifier is a build-only tool. No codec, external URL or script ships with a character.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const work=fileURLToPath(new URL('../../node_modules/.starfall/',import.meta.url));
const {MeshoptSimplifier:simplify}=await import(process.env.MILKWA_MESHOPT || '../../node_modules/.starfall/package/meshopt_simplifier.js');
await simplify.ready;
const [input,out,target,keep]=process.argv.slice(2);
const bytes=fs.readFileSync(input);
const j=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
const bin=28+bytes.readUInt32LE(12);
const prim=j.meshes[0].primitives[0];
function read(idx,size) {
  const a=j.accessors[idx], b=j.bufferViews[a.bufferView];
  if(b.byteStride||![5125,5126].includes(a.componentType))throw Error('Expected dense source mesh');
  const T=a.componentType===5126?Float32Array:Uint32Array;
  return new T(bytes.buffer,bytes.byteOffset+bin+(b.byteOffset||0)+(a.byteOffset||0),a.count*size);
}
const ix=read(prim.indices,1),p=read(prim.attributes.POSITION,3),n=read(prim.attributes.NORMAL,3),uv=read(prim.attributes.TEXCOORD_0,2);
const count=p.length/3,attrs=new Float32Array(count*5);
for(let i=0;i<count;i++){
  attrs[5*i]=n[3*i];attrs[5*i+1]=n[3*i+1];attrs[5*i+2]=n[3*i+2];
  attrs[5*i+3]=uv[2*i];attrs[5*i+4]=uv[2*i+1];
}
// Restrict edge collapses to the author's continuous UV islands. Never
// collapse through a seam merely to achieve a nominal triangle count.
const lock=keep?new Uint8Array(fs.readFileSync(keep)):null;
if(lock&&lock.length!==count)throw Error('Mismatched vertex mask');
const [index,error]=simplify.simplifyWithAttributes(ix,p,3,attrs,5,[.18,.18,.18,2.5,2.5],lock,Number(target)*3,.022,['Regularize']);
fs.writeFileSync(path.join(work,out+'.idx'),index);
console.log(out,ix.length/3,'=>',index.length/3,'triangles, relative error',error);
