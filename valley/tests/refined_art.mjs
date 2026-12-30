/** Confirm the game Babylon loader interprets the independently decoded GLB poses. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import '@babylonjs/core/Animations/animatable.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import '@babylonjs/loaders/glTF/index.js';

registerHooks({resolve(specifier, context, next) {
  return next(specifier.startsWith('@babylonjs/core/') && !specifier.endsWith('.js') ? specifier + '.js' : specifier, context);
}});
const {characterModel, clipName, partyOrder} = await import('../src/characters.ts');
const {fitLens} = await import('../src/acting.ts');
const evidence = new URL('../../verification/valley/lantern/rig/', import.meta.url);
const report = JSON.parse(await readFile(process.argv[2] ?? new URL('game-glb.json', evidence), 'utf8'));
assert.deepEqual(Object.keys(report.actors), [...partyOrder]);

const engine = new NullEngine();
const scene = new Scene(engine);
scene.useRightHandedSystem = true;
const results = {};
try {
  for (const id of partyOrder) {
    const expected = report.actors[id];
    const bytes = await readFile(new URL('../../game/' + characterModel(id), import.meta.url));
    const hash = createHash('sha256').update(bytes).digest('hex');
    assert.equal(hash, expected.sha256, `${id}: audit refers to different GLB bytes`);
    const asset = await LoadAssetContainerAsync(bytes, scene, {pluginExtension: '.glb'});
    try {
      asset.addAllToScene();
      assert.equal(asset.skeletons.length, 1, id);
      assert.equal(asset.skeletons[0].bones.length, expected.bones, id);
      assert.equal(asset.meshes.reduce((sum, mesh) => sum + mesh.getTotalIndices(), 0), 3 * expected.geometry.triangles, id);
      assert.equal(asset.meshes.filter(mesh => mesh.skeleton).length, expected.geometry.skinnedPrimitives, id);
      assert.deepEqual(asset.animationGroups.map(group => group.name), Object.keys(expected.clips), id);
      const clips = new Set(asset.animationGroups.map(group => group.name));
      for (const slot of ['Idle', 'Run', 'JabL', 'JabR', 'Bash', 'Charged', 'Slam', 'Burst', 'Groove']) {
        assert(clips.has(clipName(id, slot)), `${id}: missing runtime ${slot} animation`);
      }
      const nodes = new Map(asset.transformNodes.map(node => [node.name, node]));
      assert(expected.anchorNames.every(name => nodes.has(name)), `${id}: at least one glTF attachment node missing after import`);
      const probes = expected.engineProbes.names.map(name => nodes.get(name));
      if (id === 'aban') {
        fitLens(asset);
        for (const name of ['手镜握柄', '黄铜镜圈', '折光镜片', '镜片高光']) {
          const mesh = asset.meshes.find(piece => piece.name === name);
          assert.equal(mesh.parent, nodes.get('Hand.R'), name);
          assert(Math.abs(mesh.position.z - .469977773) < 1e-6, `${name}: fitted grip offset`);
        }
      }
      const rest = asset.transformNodes.map(node => ({node, position:node.position.clone(),
        rotation:node.rotationQuaternion?.clone(), scale:node.scaling.clone()}));
      let maxAnchorDelta = 0;
      let poses = 0;
      for (const group of asset.animationGroups) group.stop();
      for (const group of asset.animationGroups) {
        for (const {node, position, rotation, scale} of rest) {
          node.position.copyFrom(position);
          if (rotation) node.rotationQuaternion.copyFrom(rotation);
          node.scaling.copyFrom(scale);
        }
        const fps = group.targetedAnimations[0].animation.framePerSecond;
        const duration = (group.to - group.from) / fps;
        assert(Math.abs(duration - expected.clips[group.name].seconds) < 1e-5, `${id}/${group.name}: group duration`);
        group.start(false, 1);
        group.pause();
        for (const [i, fraction] of report.engineProbeFractions.entries()) {
          group.goToFrame(group.from + (group.to - group.from) * fraction);
          for (const node of asset.transformNodes) {
            assert(node.computeWorldMatrix(true).asArray().every(Number.isFinite), `${id}/${group.name}/${node.name}: nonfinite transform`);
          }
          for (const [j, probe] of probes.entries()) {
            const actual = probe.getAbsolutePosition().asArray();
            const reference = expected.engineProbes.positions[group.name][i][j];
            const error = Math.hypot(...actual.map((value, index) => value - reference[index]));
            assert(error < 1e-4, `${id}/${group.name}/${probe.name} at ${fraction}: ${actual} vs ${reference}, delta ${error}`);
            maxAnchorDelta = Math.max(maxAnchorDelta, error);
          }
          poses++;
        }
        group.stop();
      }
      console.log(id, poses, 'Babylon poses', maxAnchorDelta, 'max probe difference (m)');
      results[id] = {sha256:hash, clips:clips.size, poses, maxAnchorDelta};
    } finally {
      asset.dispose();
    }
  }
  await writeFile(process.argv[3] ?? new URL('babylon.json', evidence), JSON.stringify({actors:results}, null, 2) + '\n');
} finally {
  scene.dispose();
  engine.dispose();
}
