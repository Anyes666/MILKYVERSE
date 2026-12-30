import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const cache = fileURLToPath(new URL('../../../node_modules/.tide/catalog/', import.meta.url));
const {MeshoptSimplifier: tool} = await import('../../../node_modules/.starfall/package/meshopt_simplifier.js');
await tool.ready;
const [input, id, goal] = process.argv.slice(2);
const bytes = fs.readFileSync(input);
const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
const base = 28 + bytes.readUInt32LE(12);
const prim = doc.meshes[0].primitives[0];
function values(i, length) {
  const a = doc.accessors[i], b = doc.bufferViews[a.bufferView];
  if (b.byteStride || ![5125,5126].includes(a.componentType)) throw Error('Non-dense vertex buffer');
  const T = a.componentType === 5126 ? Float32Array : Uint32Array;
  return new T(bytes.buffer, bytes.byteOffset + base + (b.byteOffset||0) + (a.byteOffset||0), a.count*length);
}
const ix = values(prim.indices,1), p = values(prim.attributes.POSITION,3), n = values(prim.attributes.NORMAL,3), uv = values(prim.attributes.TEXCOORD_0,2);
const count = p.length / 3, attrs = new Float32Array(count*5);
for (let i=0; i<count; i++) {
  for (let j=0;j<3;j++) attrs[5*i+j] = n[3*i+j];
  attrs[5*i+3] = uv[2*i]; attrs[5*i+4] = uv[2*i+1];
}
{
 const flags = ['Regularize','Prune','Permissive'];
 const [index, error] = tool.simplifyWithAttributes(ix,p,3,attrs,5,[.025,.025,.025,1,1],null,Number(goal)*3,.08,flags);
 fs.writeFileSync(path.join(cache,id+'.idx'),index);
 console.log(id, ix.length/3, '=>',index.length/3, flags, error);
}

