import test from 'node:test';
import assert from 'node:assert/strict';
import type {Adventure, Signal} from '../src/simulation.ts';
import {readMix} from '../src/mix.ts';
import {ValleyAudio} from '../src/audio.ts';
import {arrangementLength, beatSeconds, frequency, listeningNotes, musicNotes, phraseLength, phraseRest} from '../src/music.ts';
import {dialogueSpeaker, replyNotes, type Speaker} from '../src/milktone.ts';

class Parameter {
  value = 1;
  values: {kind: string; value: number; at: number}[] = [];
  setValueAtTime(value: number, at: number) { this.values.push({kind: 'set', value, at}); }
  setTargetAtTime(value: number, at: number) { this.values.push({kind: 'target', value, at}); }
  linearRampToValueAtTime(value: number, at: number) { this.values.push({kind: 'linear', value, at}); }
  exponentialRampToValueAtTime(value: number, at: number) { this.values.push({kind: 'exp', value, at}); }
  cancelAndHoldAtTime(at: number) { this.cancelScheduledValues(at); }
  cancelScheduledValues(at: number) { this.values = this.values.filter(value => value.at < at); }
}

class Gain {
  gain = new Parameter();
  output: Gain | null = null;
  connect(output: Gain) { this.output = output; return output; }
  disconnect() { this.output = null; }
}

class Buffer {
  samples: Float32Array;
  constructor(length: number) { this.samples = new Float32Array(length); }
  getChannelData() { return this.samples; }
}

class Source {
  frequency = new Parameter();
  playbackRate = new Parameter();
  type = 'sine';
  buffer: Buffer | null = null;
  loop = false;
  began = Infinity;
  ends = Infinity;
  output: Gain | null = null;
  onended: (() => void) | null = null;
  private context: Context;
  constructor(context: Context) { this.context = context; }
  connect(output: Gain) { this.output = output; return output; }
  disconnect() { this.output = null; }
  start(at = this.context.currentTime) { this.began = at; }
  stop(at = this.context.currentTime) { this.ends = at; }
}

class Context {
  currentTime = 0;
  sampleRate = 22050;
  destination = new Gain();
  sources: Source[] = [];
  state = 'suspended';
  resumes = 0;
  suspends = 0;
  refuse = false;
  async suspend() { this.suspends++; this.state = 'suspended'; }
  async resume() {
    this.resumes++;
    if (this.refuse) throw Error('resume blocked');
    this.state = 'running';
  }
  createGain() { return new Gain(); }
  createBuffer(_channels: number, length: number) { return new Buffer(length); }
  createBufferSource() {
    const source = new Source(this);
    this.sources.push(source);
    return source;
  }
  createOscillator() { return this.createBufferSource(); }
}

const signal = (type: string, value = 0): Signal => ({type, x: 0, y: 0, z: 0, label: '', value});
const active = (source: Source, t: number) => source.began <= t && source.ends > t;
const pitch = (source: Source) => source.frequency.values[0]?.value;

function fixture() {
  const context = new Context();
  const audio = new ValleyAudio(() => context as unknown as AudioContext);
  const scene = {
    area: 'camp', inBattle: false,
    hero: {x: 0, z: 0, mode: 'ground', clip: 'Idle', speed: 0}
  };
  const frame = (at: number, paused = false) => {
    context.currentTime = at;
    audio.score(scene as unknown as Adventure, 1 / 60, paused);
  };
  return {audio, context, scene, frame};
}

test('音频只在启声时创建，失败能靠下一次手势恢复，静音时不会播放旧事件', async () => {
  const {audio, context, frame} = fixture();
  audio.event(signal('bowl'));
  frame(0);
  assert.equal(context.sources.length, 0);
  context.refuse = true;
  await assert.rejects(audio.set(true), /resume blocked/);
  assert.equal(audio.enabled, false);
  context.refuse = false;
  await Promise.all([audio.set(true), audio.set(true)]);
  assert.equal(audio.enabled, true);
  assert.equal(context.resumes, 2);
  assert.ok(context.sources.some(source => source.loop));
  audio.event(signal('tell'));
  assert.ok(context.sources.some(source => pitch(source) === 168));

  await audio.set(false);
  assert.equal(audio.enabled, false);
  assert.equal(context.state, 'suspended');
  assert.ok(context.sources.every(source => !active(source, context.currentTime)));
  const count = context.sources.length;
  audio.event(signal('reply'));
  frame(15);
  assert.equal(context.sources.length, count);
  await audio.set(true);
  assert.equal(context.sources.slice(count).filter(source => source.loop).length, 1);
  assert.ok(context.sources.slice(count).every(source => pitch(source) !== 168));
});

test('页面迅速回到前台时会越过尚未完成的挂起，并重建水声一次', async () => {
  class DeferredContext extends Context {
    private pending: Promise<void> | undefined;
    finish: (() => void) | undefined;
    override suspend() {
      this.suspends++;
      this.pending = new Promise(resolve => {
        this.finish = () => {
          this.state = 'suspended';
          this.pending = undefined;
          resolve();
        };
      });
      return this.pending;
    }
    override async resume() {
      this.resumes++;
      await this.pending;
      this.state = 'running';
    }
  }
  const page = Object.assign(new EventTarget(), {hidden: false});
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {configurable: true, value: page});
  try {
    const context = new DeferredContext();
    const audio = new ValleyAudio(() => context as unknown as AudioContext);
    await audio.set(true);
    context.currentTime = 1;
    audio.event(signal('tell'));
    page.hidden = true;
    page.dispatchEvent(new Event('visibilitychange'));
    assert.equal(context.suspends, 1);
    assert.ok(context.sources.every(source => !active(source, 1)));
    page.hidden = false;
    page.dispatchEvent(new Event('visibilitychange'));
    assert.equal(context.resumes, 2);
    context.finish?.();
    await audio.set(true);
    assert.equal(context.state, 'running');
    assert.equal(context.sources.filter(source => source.loop && active(source, 1)).length, 1);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

test('谜题三声有独立频段和包络，同帧到达依序排开并先压低配乐和战斗层', async () => {
  const {audio, context} = fixture();
  await audio.set(true);
  const first = context.sources.length;
  for (const index of [0, 1, 2]) audio.event(signal('listenTone', index));
  const tones = context.sources.slice(first);
  assert.equal(tones.length, 8);
  const [water, wood, wind] = [tones[0], tones[2], tones[5]];
  assert.equal(pitch(water), 515);
  assert.equal(pitch(wood), frequency(79));
  assert.equal(pitch(wind), frequency(83));
  assert.ok(water.ends < wood.began);
  assert.ok(tones[4].ends < wind.began);
  assert.equal(wood.type, 'triangle');
  assert.ok(wind.output!.gain.values.some(event => event.kind === 'linear' && event.at - wind.began > .09));
  audio.event(signal('tell'));
  const hit = context.sources.find(source => pitch(source) === 168)!;
  const underlay = hit.output!.output!.output!;
  assert.ok(underlay.gain.values.some(event => event.value === .11 && event.at < water.began));
  assert.ok(underlay.gain.values.some(event => event.value === 1 && event.at > wind.ends));
});

test('暂停取消已排音乐、环境声和解谜声，静音取消尾声，菜单可完整播放结局', async () => {
  const {audio, context, frame} = fixture();
  await audio.set(true);
  frame(.2);
  audio.event(signal('listenTone', 2));
  audio.event(signal('victory'));
  audio.event(signal('meal'));
  const final = context.sources.filter(source => !source.loop && source.began > .78 && source.ends > source.began);
  assert.ok(final.some(source => pitch(source) === frequency(62) && source.began > 2));
  const total = context.sources.length;
  frame(.23, true);
  frame(.4, true);
  audio.event(signal('routeWin'));
  assert.equal(context.sources.length, total);
  assert.equal(context.sources.find(source => source.loop)!.ends, .23 + .045);
  assert.ok(context.sources.slice(1).some(source => source.ends <= .23 + .045));
  assert.ok(final.some(source => active(source, 2.6)));
  await audio.set(false);
  assert.ok(context.sources.every(source => !active(source, .4) && source.ends <= .4));
});

test('区域共享主题且有留白，步声跟随实际地面位移，滑翔阶段不发步声', async () => {
  for (const mood of Object.keys(beatSeconds) as (keyof typeof beatSeconds)[]) {
    assert.equal(musicNotes(mood, 26).length, 0);
    assert.equal(musicNotes(mood, 31).length, 0);
    assert.deepEqual(musicNotes(mood, 0), musicNotes(mood, phraseLength));
  }
  assert.equal(musicNotes('camp', 0)[0].hz, musicNotes('wind', 0)[0].hz);
  assert.ok(musicNotes('wind', 0)[0].attack! > musicNotes('camp', 0)[0].attack!);
  const {audio, context, frame, scene} = fixture();
  await audio.set(true);
  scene.hero.clip = 'Run';
  scene.hero.speed = 1;
  frame(.1);
  for (let i = 1; i <= 6; i++) {
    scene.hero.x += .3;
    frame(.1 + i / 60);
  }
  assert.equal(context.sources.filter(source => source.buffer && !source.loop).length, 1);
  scene.hero.mode = 'glide';
  for (let i = 7; i <= 18; i++) {
    scene.hero.x += .3;
    frame(.1 + i / 60);
  }
  assert.equal(context.sources.filter(source => source.buffer && !source.loop).length, 1);
});

test('战斗、解谜、结局叠放的保守幅度上界留有余量', async () => {
  const {audio, context, frame} = fixture();
  const peakGain = (gain: Gain) => Math.max(gain.gain.value, ...gain.gain.values.map(event => event.value));
  await audio.set(true);
  audio.waterside(0);
  frame(.2);
  for (let i = 0; i < 14; i++) {
    audio.event(signal('quake'));
    audio.event(signal('raceGate', i));
  }
  for (const index of [0, 1, 2]) audio.event(signal('listenTone', index));
  audio.event(signal('meal'));
  const river = context.sources.find(source => source.loop)!.buffer!;
  const samplePeak = river.samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  assert.ok(samplePeak > .05 && samplePeak <= .20001);
  const occupied = river.samples.reduce((count, x) => count + Number(x !== 0), 0);
  assert.ok(occupied < river.samples.length * .06, '溪流之间应保留静音');
  assert.equal(river.samples[0], 0);
  assert.equal(river.samples.at(-1), 0);
  const bound = (source: Source) => {
    let amplitude = source.loop ? samplePeak : 1;
    for (let gain = source.output; gain && gain !== context.destination; gain = gain.output) {
      const events = gain.gain.values;
      amplitude *= gain === source.output && !source.loop ? Math.max(...events.map(event => event.value)) : peakGain(gain);
    }
    return amplitude;
  };
  const times = context.sources.flatMap(source => Number.isFinite(source.ends) ? [source.began, source.ends] : [source.began]);
  const max = Math.max(...times.map(t => context.sources.filter(source => active(source, t)).reduce((sum, source) => sum + bound(source), 0)));
  assert.ok(max > .1 && max < .8, String(max));
  assert.equal(listeningNotes.length, 3);
});

test('同地连续配乐先经过三十二种乐句，黄昏的音色、密度和空白随场景变化', () => {
  const signatures = new Set<string>();
  let daytime = 0;
  let dusk = 0;
  for (let phrase = 0; phrase < arrangementLength; phrase++) {
    const phraseBeats = Array.from({length: phraseLength}, (_, beat) => musicNotes('camp', beat, phrase));
    signatures.add(JSON.stringify(phraseBeats));
    daytime += phraseLength * beatSeconds.camp + phraseRest('camp', phrase, false);
    dusk += phraseLength * beatSeconds.camp * 1.08 + phraseRest('camp', phrase, true);
    assert.deepEqual(phraseBeats.slice(-6), [[], [], [], [], [], []]);
  }
  assert.equal(signatures.size, 32);
  assert.ok(daytime > 14 * 60, String(daytime));
  assert.ok(dusk > daytime + 100);
  const opening = [0, 1, 2, 4].map(beat => musicNotes('camp', beat)[0].hz);
  assert.deepEqual(opening, [62, 66, 69, 71].map(frequency));
  assert.equal(musicNotes('camp', 0, 0, true)[0].timbre, 'sine');
  assert.notDeepEqual(musicNotes('sail', 12, 0), musicNotes('cart', 12, 0));
});

test('星灯会翻页拟声区分八人，快速连按与静音不叠放', async () => {
  const {audio, context, frame} = fixture();
  const cast = ['绯灯','泠汐','逐羽','栗芽','鸣弦','雪绒','砂砾','月眠'];
  assert.deepEqual(cast.map(name=>dialogueSpeaker(name)), ['ember','brook','gale','moss','volt','frost','dune','luna']);
  audio.letter('绯灯');
  assert.equal(context.sources.length, 0);
  await audio.set(true);
  frame(.5,true);
  for(const [i,name] of cast.entries()){
    frame(1+i*.6,true);
    const before=context.sources.length;
    for(let j=0;j<4;j++)audio.letter(name, true);
    assert.equal(context.sources.length-before,replyNotes(dialogueSpeaker(name)!,0,true).length);
  }
  await audio.set(false);
  const off=context.sources.length;
  frame(9,true);
  audio.letter('奶蛙');
  assert.equal(context.sources.length,off);
});

test('原创角色拟声各异，重复对话受限，解谜与双人合奏提示优先', async () => {
  const party: Speaker[] = ['frog', 'mouse', 'egg', 'aban', 'beast', 'warden'];
  const contours = party.map(speaker => replyNotes(speaker, 0).map(note => [note.hz, note.seconds]));
  assert.equal(new Set(contours.map(value => JSON.stringify(value))).size, party.length);
  assert.equal(dialogueSpeaker('栗子｜呼噜'), 'beast');
  assert.equal(dialogueSpeaker('奶蛋｜碰巧修好了', true), 'egg');
  assert.equal(dialogueSpeaker('阿鼠的歪字｜有封信'), undefined);
  const {audio, context, scene, frame} = fixture();
  await audio.set(true);
  const before = context.sources.length;
  const talk = {...signal('dialogue'), label: '奶蛙｜走吧'};
  for (let i = 0; i < 20; i++) audio.event(talk);
  assert.equal(context.sources.length - before, replyNotes('frog', 0).length);
  frame(.8);
  audio.event(signal('listenTone', 1));
  const cue = context.sources.length;
  audio.event({...signal('beastPet'), label: '栗子'});
  assert.equal(context.sources.length, cue);
  Object.assign(scene, {duet: {active: true}});
  frame(1);
  const rhythm = context.sources.length;
  audio.event(signal('duetTone', 2));
  audio.event(signal('duetTone', 2));
  audio.event(signal('duetTone', 98));
  assert.equal(context.sources.length - rhythm, listeningNotes[2].length);
});

test('车轮按行驶距离发声，急走和水路反馈单独起落，静止和暂停不连发', async () => {
  const {audio, context, scene, frame} = fixture();
  await audio.set(true);
  const cart = {active: true, travel: 0, speed: 0, boost: false};
  const sail = {active: false, along: 0, push: 0};
  Object.assign(scene, {cart, sail});
  frame(.2);
  assert.ok(context.sources.some(source => pitch(source) === 194));
  for (let i = 1; i <= 90; i++) frame(.2 + i / 60);
  assert.ok(context.sources.every(source => pitch(source) !== 177));
  cart.speed = 8;
  for (let i = 1; i <= 42; i++) {
    cart.travel += .14;
    frame(1.7 + i / 60);
  }
  assert.ok(context.sources.some(source => pitch(source) === 177));
  cart.boost = true;
  frame(2.43);
  assert.equal(context.sources.filter(source => pitch(source) === 292).length, 1);
  frame(2.46);
  assert.equal(context.sources.filter(source => pitch(source) === 292).length, 1);
  cart.active = false;
  sail.active = true;
  frame(2.5);
  assert.ok(context.sources.some(source => pitch(source) === 281));
  frame(2.6, true);
  const stopped = context.sources.length;
  for (let i = 1; i <= 20; i++) {
    sail.along += .6;
    frame(2.6 + i / 60, true);
  }
  assert.equal(context.sources.length, stopped);
});

test('解谜音仍在播放时先保留点灯反馈，待提示结束以后再补上', async () => {
  const {audio, context, scene, frame} = fixture();
  const picnic = {dusk: true, flies: [] as number[]};
  Object.assign(scene, {save: {picnic}});
  await audio.set(true);
  frame(.1);
  audio.event(signal('listenTone', 2));
  picnic.flies.push(0);
  frame(.2);
  assert.ok(context.sources.every(source => pitch(source) !== 1108));
  frame(.9);
  assert.equal(context.sources.filter(source => pitch(source) === 1108).length, 1);
  frame(1.1);
  assert.equal(context.sources.filter(source => pitch(source) === 1108).length, 1);
});

test('a damaged preference cannot mute the cast, and saved channels are independent',()=>{
  const defaults={speech:100,effects:100,music:100,ambience:100,calls:true};
  for(const invalid of [undefined,null,'null','{}','false','[1]','{','{"speech":"0","calls":"off"}'])
    assert.deepEqual(readMix(invalid),defaults);
  assert.deepEqual(readMix('{"speech":32.5,"effects":108,"music":-20,"ambience":66,"calls":false}'),
    {speech:33,effects:100,music:0,ambience:66,calls:false});
});

test('cinematic and field audio remain distinct through pause, global mute and resume',async()=>{
  const {audio,frame,context}=fixture();
  audio.adjust({speech:74,effects:0,music:87,ambience:15,calls:false});
  assert.equal(audio.dialogueBus,undefined);
  assert.equal(audio.foleyBus,undefined);
  assert.equal(context.resumes,0);
  await audio.set(true);
  const speech=audio.dialogueBus!.output as unknown as Gain;
  const effects=audio.foleyBus!.output as unknown as Gain;
  assert.notEqual(speech,effects);
  assert.equal(speech.gain.value,.74);
  assert.equal(effects.gain.value,0);
  const water=context.sources.find(s=>s.loop)!;
  assert.ok(Math.abs(water.output!.output!.gain.value-.35*.15)<1e-7);
  frame(1,true);
  audio.adjust({...audio.mix,effects:61});
  assert.equal(audio.mix.calls,false);
  assert.equal(effects.gain.values.at(-1)?.value,.61);
  assert.equal(speech.gain.values.at(-1)?.value,.74);
  await audio.set(false);
  assert.equal(audio.foleyBus,undefined);
  assert.equal(audio.dialogueBus,undefined);
  await audio.set(true);
  assert.equal(audio.mix.speech,74);
  assert.equal(audio.mix.effects,61);
  assert.equal(audio.dialogueBus!.output as unknown as Gain,speech);
  assert.equal(audio.foleyBus!.output as unknown as Gain,effects);
});
