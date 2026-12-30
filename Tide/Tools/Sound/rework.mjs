// Legacy stereo cuts for comparison only. attack.py owns the runtime signatures.
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve, relative, isAbsolute} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const music = join(root, 'Tide', 'Assets', 'Resources', 'Music');
const output = process.argv[2] ? resolve(process.argv[2]) : join(tmpdir(), 'milkwa-legacy-cuts', 'Rework');
const dest = relative(join(root, 'Tide', 'Assets'), output);
if (!isAbsolute(dest) && !/^\.\.(?:[\\/]|$)/.test(dest))
  throw new Error('Legacy comparison cuts must be exported outside Tide/Assets. Use attack.py for the game.');
const report = [];

function guid(name) {
  return createHash('sha256').update('milkwa/tide/sound/rework/' + name).digest('hex').slice(0, 32);
}

function writeClip(name, track, rate, looping) {
  const peak = track.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  if (!peak || peak >= 1) throw new Error('Unexpected peak in ' + name + ': ' + peak);
  // PCM16 stereo. Even the short signature edits retain the original channels.
  const data = Buffer.alloc(44 + track.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(data.length - 8, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(track.length * 2, 40);
  for (let i = 0; i < track.length; i++) data.writeInt16LE(Math.round(track[i] * 32767), 44 + i * 2);
  const seam = Math.max(Math.abs(track[0] - track.at(-2)), Math.abs(track[1] - track.at(-1)));
  if (seam > 1 / 32767) throw new Error('Discontinuous PCM boundary in ' + name);
  const filename = name + '.wav';
  writeFileSync(join(output, filename), data);
  writeFileSync(join(output, filename + '.meta'), `fileFormatVersion: 2
guid: ${guid(filename)}
AudioImporter:
  externalObjects: {}
  serializedVersion: 8
  defaultSettings:
    serializedVersion: 2
    loadType: ${looping ? 1 : 0}
    sampleRateSetting: 0
    sampleRateOverride: 44100
    compressionFormat: 1
    quality: ${looping ? 0.72 : 0.85}
    conversionMode: 0
    preloadAudioData: 1
  platformSettingOverrides: {}
  forceToMono: 0
  normalize: 0
  loadInBackground: 0
  ambisonic: 0
  3D: 0
  userData:
  assetBundleName:
  assetBundleVariant:
`);
  report.push({
    name, seconds: track.length / (2 * rate), rate, peak: Number(peak.toFixed(4)),
    pcmSeam: Number(seam.toFixed(6)), sha256: createHash('sha256').update(data).digest('hex')
  });
}

function scaleTrack(track, targetRms, peakLimit) {
  let power = 0;
  let peak = 0;
  for (const sample of track) {
    power += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  const gain = Math.min(peakLimit / peak, targetRms / Math.sqrt(power / track.length));
  for (let i = 0; i < track.length; i++) track[i] *= gain;
}

function readStereo(file) {
  const wav = readFileSync(file);
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE')
    throw new Error('Expected WAV: ' + file);
  let rate;
  let samples;
  for (let offset = 12; offset + 8 <= wav.length;) {
    const type = wav.toString('ascii', offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (type === 'fmt ') {
      if (wav.readUInt16LE(start) !== 1 || wav.readUInt16LE(start + 2) !== 2 ||
          wav.readUInt16LE(start + 14) !== 16)
        throw new Error('Expected PCM16 stereo: ' + file);
      rate = wav.readUInt32LE(start + 4);
    } else if (type === 'data') samples = wav.subarray(start, start + size);
    offset = start + size + (size % 2);
  }
  if (!rate || !samples) throw new Error('Missing soundtrack header or data: ' + file);
  return {rate, samples};
}

function slice(master, from, to, fadeIn, fadeOut) {
  const start = Math.round(from * master.rate);
  const frames = Math.round(to * master.rate) - start;
  const values = new Float32Array(frames * 2);
  for (let j = 0; j < frames; j++) {
    const level = Math.min(1, j / (fadeIn * master.rate), (frames - j - 1) / (fadeOut * master.rate));
    const byte = (j + start) * 4;
    values[j * 2] = level * master.samples.readInt16LE(byte) / 32768;
    values[j * 2 + 1] = level * master.samples.readInt16LE(byte + 2) / 32768;
  }
  return values;
}

mkdirSync(output, {recursive: true});
writeFileSync(join(dirname(output), output.split(/[\\/]/).at(-1) + '.meta'), `fileFormatVersion: 2
guid: ${guid('Rework')}
folderAsset: yes
DefaultImporter:
  externalObjects: {}
  userData:
  assetBundleName:
  assetBundleVariant:
`);
// Cut around the actual transient in each original mix. Any contact reverberation
// stays on the contact file so an unchecked projectile cannot play a false hit.
for (const [name, prepare, release, contact] of [
  ['hammer', [.223, .280], [.279, .305], [.307, .955]],
  ['swift', [.112, .204], [.352, .499], [.517, .814]],
  ['petal', [.018, .292], [.460, .732], [.815, 1.633]],
  ['reel', [.112, .229], [.236, .484], [.535, 1.365]]
]) {
  const master = readStereo(join(music, name + '.wav'));
  for (const [phase, bounds, fadeOut] of [
    ['prepare', prepare, .024], ['release', release, .024], ['contact', contact, .065]
  ]) {
    const track = slice(master, ...bounds, .005, fadeOut);
    scaleTrack(track, phase === 'contact' ? .135 : .104, .72);
    writeClip(name + '_' + phase, track, master.rate, false);
  }
}
console.log(JSON.stringify(report, null, 2));
