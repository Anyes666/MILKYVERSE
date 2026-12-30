// The goose has solid palette regions. Decimate per material, fully retaining seams.
import fs from 'node:fs';
import { MeshoptSimplifier as reducer } from '../../../node_modules/.starfall/package/meshopt_simplifier.js';
const file = suffix => new URL('../../../node_modules/.tide/catalog/goose.'+suffix,import.meta.url);
const read = (suffix, Type) => {
  const bytes = fs.readFileSync(file(suffix));
  return new Type(bytes.buffer,bytes.byteOffset,bytes.length/4);
};
await reducer.ready;
const p=read('p',Float32Array), n=read('n',Float32Array), ix=read('i',Uint32Array);
const goal=Math.min(ix.length,Math.max(144,3*Math.floor(ix.length*.043)));
const [out] = reducer.simplifyWithAttributes(ix,p,3,n,3,[.03,.03,.03],null,goal,.04,['Regularize']);
fs.writeFileSync(file('o'),out);
