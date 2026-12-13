import type {Adventure, Controls} from './simulation.ts';
import {clamp, facing, riverX, waterY, type Place, type Point} from './world.ts';

export type Species = 0 | 1 | 2;
export const fishKinds = [
  {name: '银肚泡尾', color: '#a2d7d0', tail: '#567e83', min: 150, max: 460, cycle: 2.24},
  {name: '红灯鳍', color: '#e38c51', tail: '#af6045', min: 210, max: 760, cycle: 2.07},
  {name: '长叶青', color: '#8caa66', tail: '#4b7a69', min: 300, max: 1120, cycle: 2.40}
] as const;

export interface FishingPlace extends Place {
  id: 'fishCamp' | 'fishMarket' | 'fishBridge';
  kind: 'fishing';
  species: Species;
  cast: Point & {y: number};
}

const banks = [
  {id: 'fishCamp', title: '踏石旁的浅滩', x: -4.25, z: -36.8, species: 0},
  {id: 'fishMarket', title: '暖汤埠的水湾', x: -3, z: 104.8, species: 1},
  {id: 'fishBridge', title: '北桥下的静水', x: 1.4, z: 238, species: 2}
] as const;

export type FishingPhase = 'idle' | 'cast' | 'wait' | 'bite' | 'reel' | 'result';
export type FishingResult = {message: string; species?: Species; weight?: number; best?: boolean; saved?: boolean};

const castTime = .61;
const biteTime = 1.02;
const reelLimit = 16.5;
const retryDelay = .52;
const resultTime = 3.7;

export class Fishing {
  readonly places: FishingPlace[];
  phase: FishingPhase = 'idle';
  site: FishingPlace | undefined;
  age = 0;
  elapsed = 0;
  species: Species = 0;
  tension = .37;
  progress = 0;
  rush = false;
  pulling = false;
  ripple = 0;
  falseBite = false;
  result: FishingResult | undefined;

  private readonly g: Adventure;
  private readonly random: () => number;
  private grip = false;
  private tap = false;
  private previousHeld = false;
  private waitUntil = 0;
  private nibbles: number[] = [];
  private nextNibble = 0;
  private latestNibble = -Infinity;
  private premature = 0;
  private jerk = 0;
  private noTension = 0;
  private tooTight = 0;
  private hookTime = 0;

  constructor(g: Adventure, random = Math.random) {
    this.g = g;
    this.random = random;
    this.places = banks.map(bank => ({
      ...bank, kind: 'fishing',
      y: g.world.ground(bank.x, bank.z),
      cast: {x: riverX(bank.z) + 1.1, z: bank.z, y: waterY(bank.z)}
    }));
  }

  get active() { return this.phase !== 'idle'; }

  get records() { return this.g.save.picnic; }

  get instruction() {
    switch (this.phase) {
      case 'cast': return '甩竿入水';
      case 'wait':
        if (this.premature > 0) return '还没沉稳 · 先别提竿';
        return this.falseBite ? '小抖动 · 再等一等' : '盯住漂 · 沉下去再提竿';
      case 'bite': return '真咬口 · 现在提竿！';
      case 'reel':
        if (this.tension >= .73 || this.rush && this.tension > .19) return '松手放线';
        return this.tension < .19 ? '线太松 · 收线' : '稳住，短按或按住收线';
      case 'result': return this.result?.message ?? '';
      default: return '';
    }
  }

  /** Rising presses also count when a short touch starts and ends between simulation steps. */
  setGrip(on: boolean) {
    if (!this.active) return;
    if (on && !this.grip) this.tap = true;
    this.grip = on;
  }

  start(place: Place) {
    if (this.active || this.g.pending.has('catch')) return false;
    const site = this.places.find(p => p.id === place.id);
    if (!site) return false;
    const hero = this.g.hero;
    const threats = this.g.foes.some(e => this.g.targetable(e) && Math.hypot(e.x - site.x, e.z - site.z) < 10);
    const standingInProp = this.g.world.nearby(site.x, site.z).some(p => Math.hypot(p.x - site.x, p.z - site.z) < p.c + .28);
    if (this.g.inBattle || threats || this.g.busy || this.g.festival?.race || hero.mode !== 'ground' ||
      Math.hypot(hero.x - site.x, hero.z - site.z) > 2.83 || this.g.world.deep(hero.x, hero.z) ||
      this.g.world.deep(site.x, site.z) || standingInProp) {
      this.g.sound('note', hero, '先站稳在钓位旁，等四周安全再甩竿');
      return false;
    }
    this.g.teleport(site);
    hero.yaw = facing(site.cast.x - site.x, site.cast.z - site.z);
    hero.speed = 0;
    hero.clip = 'Idle';
    this.g.dancing = false;
    this.site = site;
    this.begin();
    return true;
  }

  private begin() {
    const site = this.site!;
    const roll = this.random();
    this.species = ((site.species + (roll < .60 ? 0 : roll < .86 ? 1 : 2)) % fishKinds.length) as Species;
    this.waitUntil = 2.05 + this.random() * 1.62;
    this.nibbles = [.52 + this.random() * .32];
    if (this.random() > .44) this.nibbles.push(this.waitUntil - .56);
    this.nextNibble = 0;
    this.latestNibble = -Infinity;
    this.elapsed = 0;
    this.progress = 0;
    this.tension = .37;
    this.hookTime = 0;
    this.noTension = 0;
    this.tooTight = 0;
    this.premature = 0;
    this.jerk = 0;
    this.rush = false;
    this.pulling = false;
    this.ripple = 0;
    this.falseBite = false;
    this.result = undefined;
    this.tap = false;
    this.enter('cast');
    this.g.sound('fishCast', site);
  }

  private enter(phase: FishingPhase) {
    this.phase = phase;
    this.age = 0;
  }

  private miss(message: string) {
    this.result = {message};
    this.pulling = false;
    this.rush = false;
    this.enter('result');
    this.g.sound('fishMiss', this.site!.cast, message);
  }

  private landed() {
    const species = this.species;
    const kind = fishKinds[species];
    const quality = clamp(1 - this.age / reelLimit, 0, 1);
    const timing = clamp(1 - this.hookTime / biteTime, 0, 1);
    const weight = Math.round(kind.min + (kind.max - kind.min) * (.27 * quality + .27 * timing + .46 * this.random()));
    const best = weight > (this.records.largest?.[species] ?? 0);
    const outcome: FishingResult = {message: `钓到${kind.name} · ${weight} 克`, species, weight, best};
    this.result = outcome;
    this.pulling = false;
    this.rush = false;
    this.ripple = 1;
    this.enter('result');
    this.g.sound('fishCatch', this.site!.cast, kind.name, weight);
    this.g.commit('catch', {type: 'catch', species, weight}, accepted => {
      outcome.saved = accepted.ok;
      if (!accepted.ok) {
        outcome.best = false;
        outcome.message = '已钓上岸 · 记录写入失败';
      }
    });
  }

  private turnReel() {
    this.hookTime = this.age;
    this.tension = .37;
    this.jerk = .31;
    this.ripple = 1;
    this.enter('reel');
    this.g.sound('fishHook', this.site!.cast);
  }

  private reel(dt: number, held: boolean, pulse: boolean) {
    if (pulse) this.jerk = .33;
    this.pulling = held || this.jerk > 0;
    this.jerk = Math.max(0, this.jerk - dt);
    const cycle = this.age % fishKinds[this.species].cycle / fishKinds[this.species].cycle;
    this.rush = cycle > .61;
    const tide = this.pulling ? this.rush ? .69 : .28 : this.rush ? -.31 : -.37;
    this.tension = clamp(this.tension + tide * dt, 0, 1);
    this.tooTight = this.tension > .92 ? this.tooTight + dt : Math.max(0, this.tooTight - dt * 2.9);
    this.noTension = this.tension < .092 ? this.noTension + dt : Math.max(0, this.noTension - dt * 2.3);
    if (this.tooTight > .24) { this.miss('拉得太紧 · 鱼线断了'); return; }
    if (this.noTension > 1.35) { this.miss('线松得太久 · 鱼游走了'); return; }
    if (this.age >= reelLimit) { this.miss('来回拉扯太久 · 鱼甩脱了钩'); return; }
    if (this.pulling && this.tension > .15 && this.tension < .90) {
      const effort = this.rush ? .072 : .202 - Math.abs(this.tension - .52) * .11;
      this.progress = Math.min(1, this.progress + effort * dt);
    }
    if (this.progress >= 1) this.landed();
  }

  tick(dt: number, input: Controls) {
    if (!this.active || !(dt > 0)) return;
    if (input.press.has('jump') || input.press.has('dodge')) { this.cancel(); return; }
    dt = Math.min(dt, .10);
    const prior = this.previousHeld;
    const held = this.grip || !!input.held?.has('attack');
    const pulse = this.tap && !held || input.press.has('use') ||
      !held && !prior && (input.press.has('attack') || input.press.has('charged'));
    const press = this.tap || pulse || held && !prior;
    this.previousHeld = held;
    this.tap = false;
    this.age += dt;
    this.elapsed += dt;
    this.ripple = Math.max(0, this.ripple - dt * 2);
    this.premature = Math.max(0, this.premature - dt);
    if (this.phase === 'cast') {
      if (this.age >= castTime) {
        this.ripple = .74;
        this.enter('wait');
      }
    } else if (this.phase === 'wait') {
      const cast = this.site!.cast;
      if (this.age >= this.waitUntil) {
        this.falseBite = false;
        this.enter('bite');
        this.ripple = 1;
        this.g.sound('fishBite', cast);
        if (press) this.turnReel();
      } else {
        if (this.age >= this.nibbles[this.nextNibble]) {
          this.nextNibble++;
          this.latestNibble = this.age;
          this.ripple = .48;
          this.g.sound('fishNibble', cast);
        }
        this.falseBite = this.age - this.latestNibble < .36;
        if (press) this.premature = .66;
      }
    } else if (this.phase === 'bite') {
      if (this.age > biteTime) this.miss('漂又浮起来了 · 下次沉稳就提竿');
      else if (press) this.turnReel();
    } else if (this.phase === 'reel') this.reel(dt, held, pulse);
    else if (this.phase === 'result' && !this.g.pending.has('catch')) {
      if (press && this.age >= retryDelay) this.begin();
      else if (this.age >= resultTime) this.cancel();
    }
  }

  cancel() {
    this.enter('idle');
    this.site = undefined;
    this.result = undefined;
    this.grip = this.tap = this.previousHeld = false;
    this.pulling = this.rush = this.falseBite = false;
  }
}
