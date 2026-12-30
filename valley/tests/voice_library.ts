// Standalone browser probe. esbuild bundles this entry in memory, never into game/.
import {ValleyAudio} from '../src/audio.ts';
import {readMix} from '../src/mix.ts';
import {StarVoices} from '../src/starDubbing.ts';
import {rainScript} from '../src/starWords.ts';

const script = rainScript();
const audio = new ValleyAudio();
const voices = new StarVoices(audio);
// Observe the real graph and decoded takes without replacing fetch, start or onended.
const player = voices as unknown as {
  sound?: {source: AudioBufferSourceNode; actor: string; start: number};
  takes: {cache: Map<string, Promise<{buffer: AudioBuffer}>>};
};

export async function enable() {
  audio.adjust({...readMix(), ambience: 0, music: 0, effects: 0});
  await audio.set(true);
  if (!audio.dialogueBus) throw Error('Web Audio not running');
  return audio.dialogueBus.context.sampleRate;
}

function rms(buffer: AudioBuffer) {
  const samples = buffer.getChannelData(0);
  let energy = 0;
  for (const value of samples) energy += value * value;
  return Math.sqrt(energy / samples.length);
}

function matchesMix(buffer: AudioBuffer, lead: AudioBuffer, second: AudioBuffer, reply: boolean) {
  const offset = reply ? lead.length + Math.round(.19 * buffer.sampleRate) : Math.round(.052 * buffer.sampleRate);
  if (buffer.length !== Math.max(lead.length, offset + second.length)) return false;
  const a = lead.getChannelData(0), b = second.getChannelData(0), mix = buffer.getChannelData(0);
  for (let i = 0; i < mix.length; i++) {
    const expected = (a[i] ?? 0) * (reply ? 1 : .65) + (b[i - offset] ?? 0) * (reply ? .83 : .55);
    if (!(Math.abs(mix[i] - expected) < .000001)) return false;
  }
  return true;
}

export async function play({key, who, partner, reply}: {key: string; who: string; partner?: string; reply: boolean}) {
  const {actor, text} = script.cues[key];
  const inputs = partner ? [key, partner] : [key];
  if (voices.key(who, text) !== key || !await voices.say(who, text))
    throw Error('Cannot start ' + key + ': ' + voices.faults.join(','));
  const sound = player.sound;
  if (!sound || voices.playing !== key || sound.actor !== actor) throw Error('Wrong playback');
  const {source, start} = sound, {context} = source, buffer = source.buffer!;
  const wallStart = performance.now();
  const master = (audio as unknown as {master: GainNode}).master;
  const meter = context.createAnalyser();
  const wave = new Float32Array(meter.fftSize);
  master.connect(meter);
  let partnerMouth = 0, partnerCurve = 0;
  let round = 0, spread = 0, minJaw = Infinity, maxJaw = -Infinity;
  let peak = 0, mouth = 0, progress = 0, samples = 0, running = true;
  const inspect = () => {
    running &&= context.state === 'running' && !document.hidden && !source.loop
      && source.playbackRate.value === 1 && source.detune.value === 0;
    progress = Math.max(progress, voices.playhead);
    const jaw = voices.mouthFor(who);
    minJaw = Math.min(minJaw, jaw);
    maxJaw = Math.max(maxJaw, jaw);
    mouth = Math.max(mouth, Math.abs(jaw));
    const c = voices.mouthFor(who, 'curve');
    round = Math.max(round, c);
    spread = Math.max(spread, -c);
    if (partner && !reply) {
      const other = who === '两个人' ? '奶蛙' : '奶蛋';
      partnerMouth = Math.max(partnerMouth, voices.mouthFor(other));
      partnerCurve = Math.max(partnerCurve, Math.abs(voices.mouthFor(other, 'curve')));
    }
    meter.getFloatTimeDomainData(wave);
    for (const v of wave) peak = Math.max(peak, Math.abs(v));
    samples++;
  };
  const {duration} = buffer;
  const ended = await new Promise<boolean>(resolve => {
    const timer = setInterval(inspect, 20);
    const timeout = setTimeout(() => finish(false), duration * 1000 + 8000);
    function finish(natural: boolean) {
      clearInterval(timer);
      clearTimeout(timeout);
      master.disconnect(meter);
      resolve(natural);
    }
    source.addEventListener('ended', e => finish(e.isTrusted), {once: true});
    inspect();
  });
  const elapsed = context.currentTime - start, wall = (performance.now() - wallStart) / 1000;
  const takes = await Promise.all(inputs.map(id => player.takes.cache.get(id)!));
  const decoded = takes.map(({buffer}, i) => ({key: inputs[i], rms: rms(buffer), duration: buffer.duration}));
  // Check every sample of the combined turns, including the overlapping voices.
  const [lead, second] = takes;
  const complete = second ? matchesMix(buffer, lead.buffer, second.buffer, reply)
    : buffer === lead.buffer;
  const rate = source.playbackRate.value;
  const passed = ended && running && complete && !voices.speaking && !voices.faults.length
    && mouth > 0 && maxJaw - minJaw > .02 && Math.max(spread, round) > .01 && Math.max(spread, round) <= 1
    && (!partner || reply || (partnerMouth > 0 && partnerCurve > .01))
    && rate === 1 && elapsed >= duration - .035 && Math.abs(wall - duration) <= .5
    && wall >= duration - .1 && samples > 1 && progress > .5 && peak > .001
    && decoded.every(d => d.duration > 0 && d.rms > .00001 && Number.isFinite(d.rms));
  return {passed, actor, decoded, duration, rate, elapsed, wall, running, ended, complete,
    samples, peak, mouth, minJaw, maxJaw, round, spread, partnerMouth, partnerCurve, progress, faults: voices.faults};
}
