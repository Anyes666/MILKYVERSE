/* Compare the viewer's decoded skeleton and deformed vertices to Blender. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "verification", "rig");
const readJson = (file) =>
  JSON.parse(fs.readFileSync(path.join(output, file), "utf8"));
const context = vm.createContext({ TextDecoder });
for (const file of ["rig-player.js", "renderer.js"])
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "web", file), "utf8"),
    context,
  );
const buffer = fs.readFileSync(
  path.join(root, "model", "character-rigged.glb"),
);
context.raw = buffer.buffer.slice(
  buffer.byteOffset,
  buffer.byteOffset + buffer.length,
);
const model = vm.runInContext("CharacterRenderer.readModel(raw)", context);
const skinMesh = vm.runInContext("CharacterRig.skinMesh", context);
const reference = fs.readFileSync(
  path.join(output, "build", "pose-reference.bin"),
);
const coords = new Float32Array(
  reference.buffer,
  reference.byteOffset,
  reference.length / 4,
);
const joints = readJson("blender-joints.json");
let jointError = 0,
  vertexError = 0,
  bindError = 0,
  jointSamples = 0,
  vertexSamples = 0,
  offset = 0;
for (const [name, frames] of Object.entries(joints))
  for (const [frame, bones] of Object.entries(frames)) {
    model.rig.sample(name, Number(frame) / 24);
    for (const [key, expected] of Object.entries(bones)) {
      const actual = model.rig.joint(key);
      jointError = Math.max(
        jointError,
        Math.hypot(...actual.map((v, i) => v - expected[i])),
      );
      jointSamples++;
    }
  }
for (const [name, frame] of readJson("delivery-check.json").pose_samples) {
  model.rig.sample(name, frame / 24);
  for (const m of model) {
    const pos = new Float32Array(m.pos.length),
      norm = new Float32Array(m.norm.length);
    skinMesh(m, model.rig.skins[m.skin].palette, pos, norm);
    for (let i = 0; i < pos.length; i += 3) {
      vertexError = Math.max(
        vertexError,
        Math.hypot(
          pos[i] - coords[offset + i],
          pos[i + 1] - coords[offset + i + 1],
          pos[i + 2] - coords[offset + i + 2],
        ),
      );
      vertexSamples++;
    }
    offset += pos.length;
  }
}
assert.equal(offset, coords.length);
model.rig.sample(null, 0);
for (const m of model) {
  const p = new Float32Array(m.pos.length),
    n = new Float32Array(m.norm.length);
  skinMesh(m, model.rig.skins[m.skin].palette, p, n);
  for (let i = 0; i < p.length; i++)
    bindError = Math.max(bindError, Math.abs(p[i] - m.pos[i]));
}
assert(jointError < 0.00005 && vertexError < 0.0001 && bindError < 0.00002);
assert.equal(model.rig.lines().length, 18);
const report = {
  jointSamples,
  vertexSamples,
  maxJointError: jointError,
  maxVertexError: vertexError,
  maxBindComponentError: bindError,
  clips: Object.fromEntries(
    [...model.rig.clips].map(([name, c]) => [name, c.duration]),
  ),
};
fs.writeFileSync(
  path.join(output, "playback-check.json"),
  JSON.stringify(report, null, 2),
);
console.log(report);
