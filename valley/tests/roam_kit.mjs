import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import {DracoDecoder} from '@babylonjs/core/Meshes/Compression/dracoDecoder.js';
import '@babylonjs/loaders/glTF/index.js';

import {prepareRoamKit} from '../art/roamKit.mjs';
import {filterBackdrop} from '../src/kitRoots.ts';
import {gzipSync} from 'node:zlib';

const root = new URL('../../', import.meta.url);
const wrapper = new URL('game/runtime/draco/draco_wasm_wrapper_gltf.js', root);
const wasm = new URL('game/runtime/draco/draco_decoder_gltf.wasm', root);

const dracoModule = {exports: {}};
const initialize = new Function('module', 'exports', 'require', '__filename', '__dirname', await readFile(wrapper, 'utf8'));
initialize(dracoModule, dracoModule.exports, createRequire(wrapper), fileURLToPath(wrapper), fileURLToPath(new URL('.', wrapper)));
const wasmBytes = await readFile(wasm);
DracoDecoder.DefaultConfiguration = {
  wasmUrl: wrapper.href,
  wasmBinaryUrl: wasm.href,
  wasmBinary: wasmBytes.buffer.slice(wasmBytes.byteOffset, wasmBytes.byteOffset + wasmBytes.byteLength),
  jsModule: dracoModule.exports,
  numWorkers: 0,
};

function digest(values) {
  assert(values);
  const bytes = Buffer.from(values.buffer, values.byteOffset, values.byteLength);
  return createHash('sha256').update(bytes).digest('hex');
}

function parentNames(node) {
  const chain = [];
  for (let parent = node.parent; parent; parent = parent.parent) chain.push(parent.name);
  return chain;
}

function snapshot(mesh) {
  return {
    name: mesh.name,
    parentNames: parentNames(mesh),
    transform: mesh.computeWorldMatrix(true).asArray(),
    index: digest(Uint32Array.from(mesh.getIndices())),
    vertices: mesh.getVerticesDataKinds().sort().map(kind => {
      const data = mesh.getVerticesData(kind, false, true);
      const buffer = mesh.getVertexBuffer(kind);
      return [kind, buffer.getSize(), buffer.normalized, digest(Float32Array.from(data))];
    }),
    material: mesh.material?.name,
    bounds: [mesh.getBoundingInfo().minimum.asArray(), mesh.getBoundingInfo().maximum.asArray()],
  };
}

async function readKit(bytes, engine, filter) {
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  try {
    const asset = await LoadAssetContainerAsync(bytes, scene, {
      pluginExtension: '.glb',
      pluginOptions: {gltf: {onParsed: ({json}) => {
        if(filter)filterBackdrop(json);
      }}},
    });
    asset.addAllToScene();
    const originals = asset.meshes.filter(mesh => mesh.getTotalVertices() > 0);
    const imported = originals.map(snapshot);
    const clones = originals.map(mesh => {
      mesh.parent = null;
      mesh.setEnabled(false);
      const clone = mesh.clone(mesh.name, null, true);
      clone.setEnabled(true);
      clone.rotationQuaternion = null;
      return snapshot(clone);
    });
    return {imported, clones};
  } finally {
    scene.dispose();
  }
}

const engine = new NullEngine();
try {
  const source=await readFile(new URL('game/assets/valley-kit.glb', root));
  const expected=digest(source);
  const reduced=prepareRoamKit(source);
  assert.equal(digest(source),expected);
  assert.equal(digest(prepareRoamKit(source)),digest(reduced));
  assert(reduced.length<source.length/3);
  const packed=new URL('game/assets/valley-roam-kit.glb',root);
  if(process.argv.includes('--pack'))assert.equal(digest(await readFile(packed)),digest(reduced));
  const original = await readKit(source, engine, true);
  const compact = await readKit(reduced, engine, false);
  const gzip=bytes=>gzipSync(bytes,{level:1}).length;
  console.log(JSON.stringify({bytes:[source.length,reduced.length],gzip:[gzip(source),gzip(reduced)],
    original:expected,compact:digest(reduced)}));
  assert.equal(original.imported.length, 37);
  assert.deepEqual(compact, original);
  console.log(`Verified ${original.imported.length} meshes and clones in Babylon ${NullEngine.Version}, local Draco WASM.`);
} finally {
  engine.dispose();
  DracoDecoder.ResetDefault();
}
