import {readMix,type Mix} from './mix.ts';
import {renderTune, sampleRate, type Beat, type Partner} from './song.ts';
import type {Adventure, Signal} from './simulation.ts';
import {isCharacter, type CharacterId} from './characters.ts';
import {beatSeconds, frequency, listeningNotes, musicNotes, phraseLength, phraseRest, type Mood, type Note, type Timbre} from './music.ts';
import {dialogueSpeaker, replyNotes, type Speaker} from './milktone.ts';

const hurtPitch: Record<CharacterId, number> = {frog: 130, mouse: 262, egg: 98, aban: 196, ember: 208, brook: 175, gale: 294, moss: 247, volt: 330, frost: 370, dune: 110, luna: 220,
  sunny: 453, eve: 285, verna: 168, peach: 387, aster: 208, shiori: 325, mio: 239, milu: 412, serenna: 182};
const layers = {
  music: {gain: .36, voices: 8, peak: .085},
  ambience: {gain: .35, voices: 4, peak: .055},
  effects: {gain: .30, voices: 9, peak: .135},
  cue: {gain: .56, voices: 9, peak: .145},
  finale: {gain: .34, voices: 8, peak: .095}
} as const;
type Layer = keyof typeof layers;
const masterLevel = .72;
const waterPeak = .20;
const waterMax = .23;
const cueGap = .18;
const released = .0001;
type Voice = {source: AudioScheduledSourceNode; layer: Layer; start: number; end: number; bowl?: GainNode};

function smooth(param: AudioParam, value: number, now: number, time = .025) {
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
  else param.cancelScheduledValues(now);
  param.setTargetAtTime(value, now, time);
}

// A couple of isolated falling drops. No continuous noise on the ambience bus.
function creek(context: AudioContext) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, rate * 15, rate);
  const samples = buffer.getChannelData(0);
  for (const [at, hz, endHz, level] of [[2.46,465,704,1],[2.85,643,876,.6],[9.41,530,834,.84]]) {
    const start = Math.round(at * rate);
    const n = Math.round(.235 * rate);
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const phase = 2 * Math.PI * i / rate * (hz + .5 * (endHz - hz) * u);
      const envelope = Math.sin(Math.PI * Math.min(1,u * 11) / 2) ** 2 * (1 - u) ** 4;
      samples[start + i] = waterPeak * level * envelope * Math.sin(phase);
    }
  }
  return buffer;
}

function noise(context: AudioContext, seconds: number, seed: number, follow: number, peak: number) {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let low = 0;
  let lowest = Infinity;
  let highest = -Infinity;
  // The first pass supplies the filter history for a seamless wrap on the second.
  for (let pass = 0; pass < 2; pass++) {
    let random = seed;
    for (let i = 0; i < length; i++) {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
      low += follow * (random / 2147483648 - 1 - low);
      if (pass === 1) {
        samples[i] = low;
        lowest = Math.min(lowest, low);
        highest = Math.max(highest, low);
      }
    }
  }
  const center = (lowest + highest) * .5;
  const scale = peak / Math.max(.0001, (highest - lowest) * .5);
  for (let i = 0; i < length; i++) samples[i] = (samples[i] - center) * scale;
  return buffer;
}

export class ValleyAudio {
  enabled = false;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private gameplay!: GainNode;
  private speech!: GainNode;
  private foley!: GainNode;
  private finaleVolume!: GainNode;
  private levels=readMix();
  get mix():Readonly<Mix>{return this.levels;}
  adjust(mix:Mix){
    this.levels=readMix(JSON.stringify(mix));
    if(this.ctx)this.setLevels(this.ctx);
  }
  private setLevels(context:AudioContext,initial=false){
    const set=(node:GainNode,value:number)=>{
      if(initial)node.gain.value=value;
      else smooth(node.gain,value,context.currentTime,.013);
    };
    const m=this.levels;
    set(this.speech,m.speech/100);
    set(this.foley,m.effects/100);
    set(this.buses.effects,layers.effects.gain*m.effects/100);
    set(this.buses.cue,layers.cue.gain*m.effects/100);
    set(this.buses.ambience,layers.ambience.gain*m.ambience/100);
    set(this.buses.music,layers.music.gain*m.music/100);
    set(this.finaleVolume,m.music/100);
  }
  private underlay!: GainNode;
  private buses!: Record<Layer, GainNode>;
  private waterGain!: GainNode;
  private waterBuffer!: AudioBuffer;
  private gritBuffer!: AudioBuffer;
  private stream: AudioBufferSourceNode | null = null;
  private waterDistance = Infinity;
  private lastWaterLevel = -1;
  private voices = new Set<Voice>();
  private hidden = false;
  private paused = false;
  private duetting = false;
  private operation = 0;
  private activating: Promise<void> | null = null;
  private suspending: Promise<void> | null = null;
  private cueEnd = 0;
  private finaleEnd = 0;
  private finale: 'meal' | 'victory' | null = null;
  private beat = 0;
  private phrase = 0;
  private nextBeat = 0;
  private nextBird = 0;
  private bird = 0;
  private mood: Mood = 'camp';
  private targetMood: Mood = 'camp';
  private moodSince = 0;
  private lastX = NaN;
  private lastZ = NaN;
  private walked = 0;
  private step = 0;
  private adventure: Adventure | undefined;
  private lastReply = -Infinity;
  private variation = new Map<Speaker, number>();
  private lastEffect = new Map<string, number>();
  private lastCart = false;
  private lastBoost = false;
  private lastTravel = NaN;
  private wheel = 0;
  private axles = 0;
  private lastSail = false;
  private lastAlong = NaN;
  private wake = 0;
  private flies: number | undefined;
  private lampPending = false;
  onSupper?: () => boolean;
  private bowlSamples = new Map<number, AudioBuffer>();
  private readonly createContext: () => AudioContext;

  constructor(createContext = () => new AudioContext()) {
    this.createContext = createContext;
  }

  // Dialogue bypasses the paused gameplay bus, but always observes the
  // player's master switch, tab visibility, and AudioContext lifecycle.
  get dialogueBus(){
    if(this.enabled&&!this.hidden&&this.ctx?.state==='running')return {context:this.ctx,output:this.speech};
    return undefined;
  }
  get foleyBus(){
    if(this.enabled&&!this.hidden&&this.ctx?.state==='running')return {context:this.ctx,output:this.foley};
    return undefined;
  }

  private open() {
    const context = this.createContext();
    this.master = context.createGain();
    this.master.gain.value = 0;
    this.master.connect(context.destination);
    this.speech=context.createGain();this.speech.connect(this.master);
    this.foley=context.createGain();this.foley.connect(this.master);
    this.finaleVolume=context.createGain();this.finaleVolume.connect(this.master);
    this.gameplay = context.createGain();
    this.gameplay.gain.value = 0;
    this.gameplay.connect(this.master);
    this.underlay = context.createGain();
    this.underlay.connect(this.gameplay);
    this.buses = {
      music: context.createGain(), ambience: context.createGain(), effects: context.createGain(),
      cue: context.createGain(), finale: context.createGain()
    };
    for (const layer of Object.keys(layers) as Layer[]) {
      const bus = this.buses[layer];
      bus.gain.value = layers[layer].gain;
      bus.connect(layer === 'finale' ? this.finaleVolume : layer === 'cue' ? this.gameplay : this.underlay);
    }
    this.setLevels(context,true);
    this.waterGain = context.createGain();
    this.waterGain.gain.value = 0;
    this.waterGain.connect(this.buses.ambience);
    this.waterBuffer = creek(context);
    this.gritBuffer = noise(context, .95, 5323, .38, .92);
    if (typeof document !== 'undefined') {
      this.hidden = document.hidden;
      document.addEventListener('visibilitychange', () => {
        this.hidden = document.hidden;
        if (!this.hidden) {
          if (this.enabled) void this.set(true).catch(() => {});
          return;
        }
        this.operation++;
        this.activating = null;
        this.silence(true);
        if (context.state === 'running') void this.suspend(context).catch(() => {});
      });
    }
    this.ctx = context;
    return context;
  }

  private suspend(context: AudioContext) {
    const pending = context.suspend();
    this.suspending = pending;
    const clear = () => { if (this.suspending === pending) this.suspending = null; };
    void pending.then(clear, clear);
    return pending;
  }

  async set(on: boolean): Promise<void> {
    if (!on) {
      this.enabled = false;
      this.operation++;
      this.activating = null;
      this.silence(true);
      if (this.ctx?.state === 'running') await this.suspend(this.ctx);
      return;
    }
    if (this.activating) return this.activating;
    if (this.enabled && !this.hidden && this.ctx?.state === 'running' && !this.suspending && (this.stream || this.paused)) return;
    const context = this.ctx ?? this.open();
    const wasEnabled = this.enabled;
    this.enabled = true;
    if (this.hidden) return Promise.resolve();
    const request = ++this.operation;
    const activate = async () => {
      try {
        if (context.state !== 'running' || this.suspending) await context.resume();
        if (request !== this.operation) {
          if ((!this.enabled || this.hidden) && context.state === 'running') await this.suspend(context);
          return;
        }
        smooth(this.master.gain, masterLevel, context.currentTime);
        smooth(this.gameplay.gain, this.paused ? 0 : 1, context.currentTime);
        if (!this.paused) this.startWater();
      } catch (error) {
        if (request === this.operation) {
          this.enabled = wasEnabled;
          this.silence(true);
        }
        throw error;
      }
    };
    const pending = activate().finally(() => {
      if (this.activating === pending) this.activating = null;
    });
    this.activating = pending;
    return pending;
  }

  private startWater() {
    if (this.stream || !this.ctx) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.waterBuffer;
    source.loop = true;
    source.connect(this.waterGain);
    source.onended = () => source.disconnect();
    source.start();
    this.stream = source;
    this.lastWaterLevel = -1;
    this.waterside(this.waterDistance);
  }

  waterside(distance: number) {
    this.waterDistance = distance;
    if (!this.ctx || !this.stream) return;
    const level = waterMax * Math.exp(-Math.max(0, distance) / 8.4);
    if (!Number.isFinite(level) || Math.abs(level - this.lastWaterLevel) < .004) return;
    this.lastWaterLevel = level;
    smooth(this.waterGain.gain, level, this.ctx.currentTime, .28);
  }

  private silence(all: boolean) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    smooth(this.gameplay.gain, 0, now, .009);
    smooth(this.waterGain.gain, 0, now, .008);
    smooth(this.underlay.gain, 1, now, .04);
    smooth(this.buses.finale.gain, layers.finale.gain, now, .04);
    if (all) {
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(0, now);
      this.finaleEnd = 0;
      this.finale = null;
    }
    if (this.stream) {
      this.stream.stop(now + (all ? 0 : .045));
      this.stream = null;
    }
    for (const voice of this.voices) {
      if (!all && voice.layer === 'finale') continue;
      const end = Math.min(voice.end, all || voice.start > now ? now : now + .045);
      if (end < voice.end) {
        voice.source.stop(end);
        voice.end = end;
      }
    }
    this.cueEnd = 0;
    this.duetting = false;
    this.nextBeat = this.nextBird = 0;
    this.walked = 0;
    this.lastX = this.lastZ = NaN;
    this.lastTravel = this.lastAlong = NaN;
    this.wheel = this.wake = 0;
    this.lampPending = false;
    if (all) this.lastEffect.clear();
  }

  private voice(layer: Layer, start: number, note: Note, sample?: AudioBuffer, bowl = !!sample) {
    const context = this.ctx!;
    const end = start + note.seconds;
    let active = 0;
    for (const voice of this.voices) {
      if (voice.end <= context.currentTime) this.voices.delete(voice);
      else if (voice.layer === layer && voice.start < end && voice.end > start) active++;
    }
    if (active >= layers[layer].voices) {
      // Keep the new attack on a fast slide. Fade only the oldest bowl tail.
      const oldest = sample && [...this.voices].find(v => v.bowl && v.end > start && v.start <= start);
      if (!oldest) return;
      this.releaseBowl(oldest, context.currentTime);
    }
    const level = context.createGain();
    level.gain.setValueAtTime(released, start);
    level.gain.linearRampToValueAtTime(Math.min(note.peak, layers[layer].peak), start + (note.attack ?? .012));
    if (sample) level.gain.setValueAtTime(released, end);
    else level.gain.exponentialRampToValueAtTime(released, end);
    let source: AudioScheduledSourceNode;
    if (sample) {
      const bowl = context.createBufferSource();
      bowl.buffer = sample;
      source = bowl;
    } else if (note.timbre === 'noise') {
      const grit = context.createBufferSource();
      grit.buffer = this.gritBuffer;
      grit.playbackRate.value = note.hz / 650;
      source = grit;
    } else {
      const oscillator = context.createOscillator();
      oscillator.type = note.timbre;
      oscillator.frequency.setValueAtTime(note.hz, start);
      if (note.endHz) oscillator.frequency.exponentialRampToValueAtTime(note.endHz, end);
      source = oscillator;
    }
    source.connect(level);
    level.connect(this.buses[layer]);
    const voice = {source, layer, start, end, bowl: bowl ? level : undefined};
    this.voices.add(voice);
    source.onended = () => {
      source.disconnect();
      level.disconnect();
      this.voices.delete(voice);
    };
    source.start(start);
    source.stop(end);
  }

  private play(layer: Layer, start: number, notes: readonly Note[]) {
    for (const note of notes) this.voice(layer, start + (note.delay ?? 0), note);
  }

  private spacing(key: string, now: number, interval: number) {
    if (now - (this.lastEffect.get(key) ?? -Infinity) < interval) return false;
    this.lastEffect.set(key, now);
    return true;
  }

  // A short paper rustle and the weight of the stamp. Uses the same mute
  // and visibility controls as the other foreground interactions.
  postmark(kind:'centre'|'miss'|'stamp'|'wind'|'photo'){
    const context=this.ctx;
    if(!this.enabled||this.hidden||context?.state!=='running')return;
    const t=context.currentTime;
    if(!this.spacing('postmark-'+kind,t,.09))return;
    if(kind==='wind'){
      this.voice('finale',t,{hz:307,seconds:.81,attack:.13,peak:.079,timbre:'noise'});return;
    }
    this.voice('finale',t,{hz:kind==='photo'?1210:613,seconds:.126,attack:.002,peak:.09,timbre:'noise'});
    if(kind==='miss')return;
    this.voice('finale',t+.012,{hz:kind==='photo'?432:259,endHz:79,seconds:.17,peak:.114,attack:.003,timbre:'sine'});
    if(kind==='centre')this.voice('finale',t+.034,{hz:1441,endHz:1327,seconds:.35,peak:.033,attack:.001,timbre:'sine'});
  }

  // Explicit dialogue turns can sound while the field is paused.
  letter(name: string, warm = false) {
    const speaker = dialogueSpeaker(name), context = this.ctx;
    if (!speaker || !this.enabled || this.hidden || context?.state !== 'running') return;
    const now = context.currentTime;
    if (now < this.finaleEnd || now < this.cueEnd || !this.spacing('letter', now, .48)) return;
    const variant = this.variation.get(speaker) ?? 0;
    this.play('finale', now + .015, replyNotes(speaker, variant, warm));
    this.variation.set(speaker, (variant + 1) % 4);
  }

  private reply(speaker: Speaker | undefined, now: number, warm = false) {
    if (!speaker || this.duetting || now < this.cueEnd || now < this.finaleEnd ||
      now - this.lastReply < .40 || !this.spacing('reply:' + speaker, now, 1.6)) return;
    const variant = this.variation.get(speaker) ?? 0;
    this.play('effects', now + .015, replyNotes(speaker, variant, warm));
    this.variation.set(speaker, (variant + 1) % 4);
    this.lastReply = now;
  }

  private listen(value: number) {
    const notes = listeningNotes[value];
    if (!notes) return;
    const now = this.ctx!.currentTime;
    const start = Math.max(now + .04, this.cueEnd);
    if (start - now > 1.65) return;
    const length = Math.max(...notes.map(note => note.seconds + (note.delay ?? 0)));
    this.cueEnd = start + length + cueGap;
    smooth(this.underlay.gain, .11, now, .014);
    this.underlay.gain.setTargetAtTime(1, this.cueEnd, .15);
    smooth(this.buses.finale.gain, .035, now, .014);
    this.buses.finale.gain.setTargetAtTime(layers.finale.gain, this.cueEnd, .15);
    this.play('cue', start, notes);
  }

  // While the player is at the bowls the world is paused. Reuse the finale
  // bus, so both the piano and dinner obey the same mute and visibility rules.
  playBowls(tone: number, beats: Beat[], partner: Partner, supper = false) {
    const ctx = this.ctx;
    if (!this.enabled || this.hidden || ctx?.state !== 'running' || !beats.length) return 0;
    const solo = beats.length === 1 && !beats[0].reply;
    const id = tone * 6 + beats[0].key;
    let sample = solo ? this.bowlSamples.get(id) : undefined;
    if (!sample) {
      const samples = renderTune(tone, beats);
      sample = ctx.createBuffer(1, samples.length, sampleRate);
      sample.getChannelData(0).set(samples);
      if (solo) this.bowlSamples.set(id, sample);
    }
    const now = ctx.currentTime;
    const start = supper ? Math.max(now + .20, this.cueEnd) : now;
    this.voice('finale', start, {hz: 0, seconds: sample.duration, peak: .095, timbre: 'sine', attack: .002}, sample);
    const answer = beats.find(beat => beat.reply);
    if (answer) {
      for (const note of replyNotes(partner, answer.key, true)) {
        this.voice('finale', start + answer.ms / 1000 + (note.delay ?? 0), {...note, peak: note.peak * .68}, undefined, true);
      }
    }
    if (supper) {
      this.finaleEnd = start + sample.duration;
      this.finale = 'meal';
    }
    return (start - now) * 1000;
  }

  private releaseBowl(voice: Voice, now: number) {
    smooth(voice.bowl!.gain, 0, now, .003);
    voice.end = Math.min(voice.end, voice.start > now ? now : now + .015);
    voice.source.stop(voice.end);
    voice.bowl = undefined;
  }

  stopBowls() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (const voice of this.voices) if (voice.bowl && voice.end > now) this.releaseBowl(voice, now);
  }

  private ending(kind: 'meal' | 'victory', pitches: readonly number[], seconds: number, space: number) {
    const now = this.ctx!.currentTime;
    if (now < this.finaleEnd - .12) {
      if (kind !== 'meal' || this.finale === 'meal') return;
      for (const voice of this.voices) {
        if (voice.layer !== 'finale' || voice.end <= now) continue;
        voice.end = Math.min(voice.end, voice.start > now ? now : now + .045);
        voice.source.stop(voice.end);
      }
      smooth(this.buses.finale.gain, 0, now, .010);
      this.buses.finale.gain.setTargetAtTime(layers.finale.gain, Math.max(now + .055, this.cueEnd), .030);
    }
    this.finale = kind;
    const start = Math.max(now + .06, this.cueEnd);
    this.finaleEnd = start + (pitches.length - 1) * space + seconds;
    pitches.forEach((midi, index) => {
      const hz = frequency(midi);
      this.voice('finale', start + index * space, {hz, seconds, peak: .085, timbre: 'triangle', attack: .027});
      if (index === 0 || index === pitches.length - 1) {
        this.voice('finale', start + index * space + .045, {hz: hz * 2, seconds: seconds * .78, peak: .036, timbre: 'sine'});
      }
    });
  }

  score(sim: Adventure, dt: number, paused: boolean): void {
    this.adventure = sim;
    const changedPause = this.paused !== paused;
    this.paused = paused;
    const context = this.ctx;
    if (!this.enabled || !context || this.hidden) return;
    if (paused) {
      if (changedPause) this.silence(false);
      return;
    }
    if (context.state !== 'running') return;
    const now = context.currentTime;
    if (changedPause || !this.stream) {
      smooth(this.gameplay.gain, 1, now);
      this.startWater();
    }
    const duetting = !!sim.duet?.active;
    if (duetting !== this.duetting) {
      this.duetting = duetting;
      // The old score stand may still have queued tones when a duet starts.
      if (duetting) {
        for (const voice of this.voices) {
          if (voice.layer === 'cue' && voice.start > now) {
            voice.source.stop(now);
            voice.end = now;
          }
        }
        this.cueEnd = 0;
      }
      smooth(this.underlay.gain, duetting ? .09 : 1, now, .08);
      smooth(this.buses.finale.gain, duetting ? .035 : layers.finale.gain, now, .08);
      this.nextBeat = this.nextBird = 0;
    }
    if (duetting) return;
    const region = Object.hasOwn(beatSeconds, sim.area) ? sim.area as Mood : 'camp';
    const desired: Mood = sim.inBattle ? 'battle' : sim.cart?.active ? 'cart' : sim.sail?.active ? 'sail' :
      sim.hero.mode === 'glide' ? 'glide' : sim.fishing?.active || sim.office?.active ? 'hush' : region;
    const dusk = !!sim.save?.picnic?.dusk;
    if (desired !== this.targetMood) {
      this.targetMood = desired;
      this.moodSince = now;
    }
    if (!this.nextBeat || this.nextBeat < now - .18) {
      if (!this.nextBeat) this.mood = desired;
      this.nextBeat = now + .12;
    }
    if (desired !== this.mood && now - this.moodSince > .62 && this.nextBeat - now > 2.1) {
      this.mood = desired;
      this.nextBeat = now + .42;
    }
    if (this.nextBeat < now + .15) {
      if (now - this.moodSince > .50 && (this.beat % 4 === 0 || desired === 'glide')) this.mood = desired;
      if (now >= this.cueEnd && now >= this.finaleEnd) {
        this.play('music', this.nextBeat, musicNotes(this.mood, this.beat, this.phrase, dusk));
      }
      this.nextBeat += beatSeconds[this.mood] * (dusk && this.mood !== 'battle' ? 1.08 : 1);
      if (++this.beat === phraseLength) {
        this.nextBeat += phraseRest(this.mood, this.phrase, dusk);
        this.phrase++;
        this.beat = 0;
      }
    }
    this.transport(sim, now);
    this.ambience(sim, dt, now, dusk);
  }

  private transport(sim: Adventure, now: number) {
    const cart = sim.cart;
    const sail = sim.sail;
    const moving = !!cart?.active;
    const afloat = !!sail?.active;
    const boost = !!cart?.boost;
    const quiet = now >= this.cueEnd && now >= this.finaleEnd;
    if (moving !== this.lastCart && quiet) {
      this.play('effects', now, [
        {hz: moving ? 194 : 169, endHz: moving ? 257 : 105, seconds: .17, peak: .048, timbre: 'triangle'},
        {hz: 355, seconds: .12, peak: .028, timbre: 'noise', delay: .042}
      ]);
    }
    if (moving && boost && !this.lastBoost && quiet) {
      this.play('effects', now + .048, [
        {hz: 292, endHz: 495, seconds: .23, peak: .046, timbre: 'sine', attack: .057},
        {hz: 493, seconds: .22, peak: .028, timbre: 'noise', attack: .052}
      ]);
    }
    if (moving && cart) {
      const delta = Math.abs(cart.travel - this.lastTravel);
      this.lastTravel = cart.travel;
      if (quiet && Math.abs(cart.speed) > .6 && delta < 2.3) this.wheel += delta;
      else this.wheel = 0;
      if (this.wheel >= (boost ? 2.4 : 2.75) && quiet && this.spacing('wheel', now, .20)) {
        this.wheel = 0;
        const spoke = this.axles++ % 5;
        this.play('ambience', now, [
          {hz: 177 + spoke * 18, endHz: 113 + spoke * 12, seconds: .095, peak: .033, timbre: 'triangle'},
          {hz: 300 + spoke * 26, seconds: .15, peak: .025, timbre: 'noise', delay: .023}
        ]);
      }
    } else { this.wheel = 0; this.lastTravel = NaN; }
    if (afloat !== this.lastSail && quiet) {
      this.play('effects', now, [
        {hz: 277, seconds: .29, peak: .044, timbre: 'noise', attack: .048},
        {hz: afloat ? 281 : 335, endHz: afloat ? 154 : 216, seconds: .20, peak: .040, timbre: 'sine'}
      ]);
    }
    if (afloat && sail) {
      const delta = Math.abs(sail.along - this.lastAlong);
      this.lastAlong = sail.along;
      if (quiet && delta < 3.1) this.wake += delta;
      else this.wake = 0;
      if (this.wake >= 8.4 && quiet && this.spacing('wake', now, .84)) {
        this.wake = 0;
        this.voice('ambience', now, {hz: sail.push > 0 ? 486 : 322, seconds: .30, peak: .037,
          timbre: 'noise', attack: .069});
      }
    } else { this.wake = 0; this.lastAlong = NaN; }
    this.lastCart = moving;
    this.lastBoost = boost;
    this.lastSail = afloat;
  }

  private ambience(sim: Adventure, dt: number, now: number, dusk: boolean) {
    const hero = sim.hero;
    const traveled = Number.isFinite(this.lastX) ? Math.hypot(hero.x - this.lastX, hero.z - this.lastZ) : 0;
    this.lastX = hero.x;
    this.lastZ = hero.z;
    const listening = now < this.cueEnd || now < this.finaleEnd;
    if (traveled > 1.5 || dt > .16 || hero.mode !== 'ground' || hero.clip !== 'Run' ||
      listening || sim.cart?.active || sim.sail?.active) this.walked = 0;
    else this.walked += traveled;
    if (this.walked >= (hero.speed > .8 ? 1.55 : 1.08)) {
      this.walked = 0;
      const onWater = this.waterDistance < 3.9;
      const rocky = sim.area === 'crag' || sim.area === 'bell';
      const hz = (onWater ? 580 : rocky ? 420 : 310) + this.step++ % 2 * 90;
      this.voice('ambience', now, {hz, seconds: .13, peak: onWater ? .051 : .042, timbre: 'noise'});
    }
    const flies = sim.save?.picnic?.flies?.length ?? 0;
    if (this.flies !== undefined && flies > this.flies) this.lampPending = true;
    if (this.lampPending && !listening) {
      this.lampPending = false;
      this.play('ambience', now + .09, [
        {hz: 1108, endHz: 988, seconds: .19, peak: .035, timbre: 'sine', attack: .039},
        {hz: 1479, seconds: .17, peak: .023, timbre: 'sine', attack: .045, delay: .13}
      ]);
    }
    this.flies = flies;
    if (!this.nextBird) this.nextBird = now + (dusk ? 6.25 : 4.2);
    if (now < this.nextBird || listening || sim.inBattle || hero.mode === 'glide' || sim.office?.active) return;
    const bird = this.bird++;
    const hz = (dusk ? 1430 : sim.area === 'grove' ? 1140 : 930) * [1, 1.11, .96, 1.17, 1.04][bird % 5];
    this.play('ambience', now, [
      {hz, endHz: hz * (dusk ? 1.029 : 1.36), seconds: .10, peak: dusk ? .017 : .029, timbre: 'sine', attack: dusk ? .029 : .013},
      {hz: hz * (dusk ? 1.03 : 1.28), endHz: hz * .93, seconds: .16, peak: dusk ? .012 : .021,
        timbre: 'sine', delay: dusk ? .28 : .16}
    ]);
    this.nextBird = now + [8.1, 12.3, 9.4, 14.1, 16.7][bird % 5] + (dusk ? 3.3 : 0);
  }

  event(e: Signal) {
    if (e.type === 'meal' && this.adventure?.festival?.feast && this.onSupper?.()) return;
    if (!this.enabled || this.hidden || this.ctx?.state !== 'running') return;
    if (e.type === 'credits') {
      this.ending('meal', [69, 66, 64, 62], .93, .38);
      return;
    }
    if (e.type === 'meal' && (this.adventure?.festival?.feast || !this.adventure?.festival)) {
      this.ending('meal', [62, 66, 69, 71, 69, 66, 64, 62], .78, .24);
      return;
    }
    if (e.type === 'victory') {
      this.ending('victory', [62, 66, 69, 74, 71, 74], .74, .22);
      return;
    }
    if (this.paused) return;
    if (e.type === 'listenTone') {
      this.listen(e.value);
      return;
    }
    const now = this.ctx.currentTime;
    // Rhythm inputs need an immediate attack, without the puzzle cue queue.
    if (e.type === 'duetTone') {
      const notes = listeningNotes[e.value];
      if (notes && this.spacing('duetTone', now, .035)) this.play('cue', now, notes);
      return;
    }
    if (e.type === 'duetCount') {
      this.voice('cue', now, {hz: e.value ? 294 : 220, endHz: 140, seconds: .12, peak: .10, timbre: 'triangle', attack: .004});
      return;
    }
    if (e.type === 'duetWin') {
      [74, 79, 83, 86].forEach((midi, i) => this.voice('cue', now + i * .11, {hz: frequency(midi), seconds: .5, peak: .088, timbre: 'sine'}));
      return;
    }
    if (e.type === 'dialogue' || e.type === 'join') {
      const joining = e.type === 'join';
      const speaker = e.source ?? dialogueSpeaker(e.label, joining);
      this.reply(speaker, now, joining);
      if (!joining) return;
    }
    if (e.type === 'beastPet') {
      this.reply('beast', now, true);
      return;
    }
    if (e.type === 'shareFruit') {
      this.reply('beast', now, true);
      if (now >= this.cueEnd && this.spacing('shareFruit', now, .52)) {
        this.play('effects', now + .22, [
          {hz: 426, seconds: .09, peak: .038, timbre: 'noise'},
          {hz: 349, endHz: 494, seconds: .26, peak: .048, timbre: 'sine', delay: .074, attack: .060}
        ]);
      }
      return;
    }
    if (e.type === 'otter') {
      if (!this.spacing('otter', now, .8)) return;
      this.reply('otter', now);
      return;
    }
    if (e.type === 'fishBite' && now >= this.cueEnd && this.spacing('fishBite', now, .45)) {
      this.play('cue', now, [
        {hz: 418, endHz: 625, seconds: .15, peak: .103, timbre: 'sine'},
        {hz: 831, endHz: 634, seconds: .22, peak: .087, delay: .09, timbre: 'sine'}
      ]);
      return;
    }
    const cooldown =
      e.type === 'hit' ? .075 : e.type === 'land' ? .13 : e.type === 'swing' ? .11 :
      e.type === 'raceGate' ? .15 : e.type === 'chime' ? .14 : e.type === 'collect' ? .16 :
      e.type === 'cookMiss' ? .32 : e.type === 'bowl' ? .23 : e.type === 'fishNibble' ? .25 : 0;
    if (cooldown && !this.spacing(e.type, now, cooldown)) return;
    const postage = !!this.adventure?.office?.active;
    const afloat = !!this.adventure?.sail?.active;
    const tone = (hz: number, seconds: number, timbre: Timbre = 'sine', peak = .096, delay = 0, endHz?: number, attack?: number) => {
      this.voice('effects', now + delay, {hz, seconds, timbre, peak, endHz, attack});
    };
    const melody = (midis: readonly number[], space = .10, length = .34) => {
      midis.forEach((midi, i) => tone(frequency(midi), length, 'sine', .085, i * space));
    };
    const bell = (deep = false) => {
      const hz = deep ? 196 : 330;
      tone(hz, .76, 'sine', .13);
      tone(hz * 2.14, .36, 'sine', .038, .008);
    };

    switch (e.type) {
      case 'fishCast': tone(418,.21,'noise',.047,.24);tone(375,.13,'sine',.068,.53,122);break;
      case 'fishNibble': tone(377,.10,'sine',.04,0,327);break;
      case 'fishHook': tone(196,.19,'triangle',.06,0,549);break;
      case 'fishCatch': melody([66,71,78,83],.067,.35);break;
      case 'fishMiss': case 'cookMiss':case 'springMiss':melody([67,62],.139,.21);break;
      case 'cookStart': tone(201,.24,'noise',.051);tone(443,.11,'triangle',.047,.1,217);break;
      case 'spring': tone(116+32*e.value,.34,'triangle',.086,0,540+90*e.value);break;
      case 'bowl':
        if (postage) {
          tone(390, .14, 'noise', .052);
          tone(253, .14, 'triangle', .064, .036, 167);
          break;
        }
        bell();
        tone(494, .39, 'sine', .049, .16);
        break;
      case 'reply':
        tone(238, .15, 'triangle', .123, 0, 177);
        tone(659, .27, 'sine', .098, .065, 784);
        break;
      case 'raceGate':
        if (afloat) {
          tone(490, .19, 'noise', .047, 0, undefined, .035);
          melody([74, 78], .081, .19);
        } else melody([76, 81], .07, .20);
        break;
      case 'routeWin':
        melody(postage ? [62, 66, 69] : [69, 71, 74, 78], .095);
        break;
      case 'tell':
        tone(168, .18, 'triangle', .114, 0, 99);
        tone(142, .20, 'triangle', .096, .145, 80);
        break;
      case 'reaction':
        melody(e.label === '扩散回响' ? [67, 74, 79] : e.label === '折光共鸣' ? [74, 78, 83] : [50, 57, 62]);
        break;
      case 'swap': tone(494, .10, 'sine', .075, 0, 620); break;
      case 'prism': tone(740, .25, 'sine', .080, 0, 925); break;
      case 'burst': tone(196, .32, 'triangle', .127, 0, 329); break;
      case 'join':
        tone(frequency(62), .52, 'sine', .057, .24, undefined, .080);
        tone(frequency(69), .43, 'sine', .035, .32, undefined, .064);
        break;
      case 'slam': case 'quake':
        tone(131, .38, 'triangle', .135, 0, 54);
        tone(84, .35, 'sine', .093, .019, 57);
        break;
      case 'tide':
        tone(e.value === 2 ? 154 : 210, .32, 'triangle', .13, 0, 92);
        tone(410, .21, 'sine', .049, .035, 580);
        break;
      case 'listen': melody([81, 88], .10, .19); break;
      case 'dash': tone(385, .19, 'noise', .087); break;
      case 'dashEnd': tone(784, .18, 'sine', .073, 0, 565); break;
      case 'shellLand':
        tone(101, .42, 'triangle', .128, 0, 55);
        tone(560, .38, 'sine', .043, .03);
        break;
      case 'block':
        tone(740, .19, 'sine', .091);
        tone(1130, .23, 'sine', .049, .022);
        break;
      case 'hit': tone(213, .11, 'triangle', .115, 0, 91); break;
      case 'hurt': tone(isCharacter(e.label) ? hurtPitch[e.label] : 130, .14, 'triangle', .108, 0, 83); break;
      case 'swing': case 'dodge': tone(520, .14, 'noise', .095); break;
      case 'charge': tone(e.label === 'mouse' ? 370 : e.label === 'frog' ? 135 : 84, .27, 'sine', .074, 0, 530); break;
      case 'jump': tone(302, .17, 'sine', .077, 0, 440); break;
      case 'glide':
        tone(440, .51, 'noise', .068, 0, undefined, .095);
        tone(392, .40, 'sine', .047, .08, 494, .075);
        break;
      case 'land': tone(280, .16, 'noise', .052); break;
      case 'chime':
        if (postage) {
          tone(176, .11, 'triangle', .077, 0, 108);
          tone(569, .21, 'sine', .059, .071, 522);
        } else melody([67, 71, 74], .11, .58);
        break;
      case 'collect': case 'discover': melody([67, 72, 76], .085); break;
      case 'travel':
        tone(430, .43, 'noise', .060, 0, undefined, .080);
        tone(293, .31, 'sine', .053, .06, 394, .063);
        break;
      case 'keepsake': melody([66, 69, 74], .105, .43); break;
      case 'meal':
        tone(300, .39, 'sine', .068, 0, 219, .052);
        tone(451, .44, 'sine', .045, .132, 393, .074);
        break;
      case 'resonate':
        bell(true);
        if (e.value === 3) melody([57, 62, 66, 74], .16, .63);
        break;
      case 'bell': bell(true); break;
      case 'defeat': melody([59, 55, 50], .19, .49); break;
    }
  }
}
