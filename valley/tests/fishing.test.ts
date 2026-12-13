import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import 'fake-indexeddb/auto';
import type {Adventure, Controls, Key} from '../src/simulation.ts';
import {LocalJournal} from '../src/save.ts';
import {Fishing, fishKinds} from '../src/fishing.ts';
import {Valley, type Place} from '../src/world.ts';

type Catch = {type: 'catch'; species: 0 | 1 | 2; weight: number};
const scene = new URL('../../game/assets/valley.json', import.meta.url);
const step = 1 / 60;

function setup(siteIndex = 0, rolls: number[] = [.2, .4, .3, .9, .6]) {
  const world = new Valley(JSON.parse(readFileSync(scene, 'utf8')));
  const changes: Catch[] = [];
  const sounds: string[] = [];
  const picnic = {fish: 0, catches: [0, 0, 0], largest: [0, 0, 0]};
  const game = {
    world, picnic, save: {picnic}, foes: [] as {x: number; z: number}[], pending: new Map(),
    inBattle: false, busy: null, festival: {race: null}, dancing: false,
    hero: {x: 0, z: 0, y: 0, yaw: 0, speed: 0, clip: 'Idle', mode: 'ground'},
    targetable: () => true,
    teleport(place: Place) { Object.assign(this.hero, {x: place.x, z: place.z, y: place.y}); },
    sound(type: string) { sounds.push(type); },
    commit(key: string, change: Catch, done: (outcome: {ok: boolean}) => void) {
      assert.equal(key, 'catch');
      changes.push(change);
      picnic.catches[change.species]++;
      picnic.fish++;
      picnic.largest[change.species] = Math.max(picnic.largest[change.species], change.weight);
      done({ok: true});
    }
  };
  let randomIndex = 0;
  const fishing = new Fishing(game as unknown as Adventure, () => rolls[randomIndex++ % rolls.length]);
  const site = fishing.places[siteIndex];
  game.teleport(site);
  function tick(keys: Key[] = [], held = false) {
    const input: Controls = {x: 0, z: 0, sprint: false, press: new Set(keys), held: new Set(held ? ['attack'] : [])};
    fishing.tick(step, input);
  }
  function untilPhase(phase: Fishing['phase'], maxSteps = 1200) {
    for (let i = 0; i < maxSteps; i++) {
      if (fishing.phase === phase) return;
      tick();
    }
    assert.fail(`没有进入 ${phase}，当前 ${fishing.phase}`);
  }
  return {game, fishing, world, site, tick, untilPhase, changes, sounds};
}

test('三个真实岸边站位干燥安全，漂落在水上，各自附近没有出场敌人', () => {
  const {fishing, world} = setup();
  for (const spot of fishing.places) {
    assert.ok(Number.isFinite(spot.y));
    assert.ok(!world.deep(spot.x, spot.z), spot.title);
    assert.ok(spot.y > spot.cast.y, spot.title);
    assert.ok(spot.cast.y - world.ground(spot.cast.x, spot.cast.z) > .60, spot.title);
    assert.ok(!world.nearby(spot.x, spot.z).some(p => Math.hypot(p.x - spot.x, p.z - spot.z) < p.c + .28), spot.title);
    assert.ok(world.data.enemies.every(e => Math.hypot(e.x - spot.x, e.z - spot.z) > 12), spot.title);
  }
  assert.ok(Math.abs(world.data.bridge.z - fishing.places[2].z) > 4);
});

test('离开钓点、战斗或附近有敌人时不开始，取消不会发鱼', () => {
  const {fishing, game, tick, site, changes} = setup();
  game.hero.x += 6;
  assert.equal(fishing.start(site), false);
  game.teleport(site);
  game.inBattle = true;
  assert.equal(fishing.start(site), false);
  game.inBattle = false;
  game.foes.push({x: site.x, z: site.z + 4});
  assert.equal(fishing.start(site), false);
  game.foes.length = 0;
  assert.equal(fishing.start(site), true);
  tick(['jump']);
  assert.equal(fishing.active, false);
  assert.equal(game.picnic.fish, 0);
  assert.deepEqual(changes, []);
});

test('假口提竿仅提醒，真口须及时，错过可以再钓', () => {
  const {fishing, site, tick, untilPhase, sounds, changes} = setup();
  assert.ok(fishing.start(site));
  untilPhase('wait');
  while (!fishing.falseBite) tick();
  assert.ok(sounds.includes('fishNibble'));
  tick(['use']);
  assert.equal(fishing.phase, 'wait');
  assert.match(fishing.instruction, /先别提竿/);
  untilPhase('bite');
  assert.ok(sounds.includes('fishBite'));
  untilPhase('result');
  assert.match(fishing.instruction, /漂又浮/);
  assert.equal(changes.length, 0);
  for (let i = 0; i < 35; i++) tick();
  tick(['use']);
  assert.equal(fishing.phase, 'cast');
  assert.equal(sounds.filter(sound => sound === 'fishCast').length, 2);
});

test('按住和松手、以及连续短拉都能上岸，各站偏好的鱼独立记一条', () => {
  for (const i of [0, 1, 2]) {
    const {fishing, site, tick, untilPhase, sounds, changes, game} = setup(i);
    assert.ok(fishing.start(site));
    untilPhase('bite');
    if (i === 1) {
      fishing.setGrip(true);
      fishing.setGrip(false);
      tick();
    } else tick(['use']);
    assert.equal(fishing.phase, 'reel');
    let held = false;
    let pulse = 0;
    for (let n = 0; n < 1000 && fishing.phase === 'reel'; n++) {
      if (fishing.rush && fishing.tension > .19 || fishing.tension > .70) held = false;
      else if (!fishing.rush && fishing.tension < .52 || fishing.tension < .17) held = true;
      if (i === 1) {
        pulse--;
        if (held && pulse <= 0) {
          tick(['use']);
          pulse = 18;
        } else tick();
      } else tick([], held);
    }
    const fish = fishKinds[i];
    assert.equal(fishing.phase, 'result');
    assert.match(fishing.instruction, new RegExp(fish.name));
    assert.ok(fishing.elapsed > 8 && fishing.elapsed < 20, String(fishing.elapsed));
    assert.equal(game.picnic.fish, 1);
    assert.equal(game.picnic.catches[i], 1);
    assert.equal(changes.length, 1);
    assert.equal(changes[0].species, site.species);
    assert.ok(Number.isInteger(changes[0].weight) && changes[0].weight >= fish.min && changes[0].weight <= fish.max);
    assert.equal(fishing.result?.best, true);
    assert.equal(fishing.result?.saved, true);
    assert.ok(sounds.includes('fishCatch'));
    for (let n = 0; n < 12; n++) tick([], true);
    assert.equal(changes.length, 1);
  }
});

test('一直用力会断线，一直松手会跑鱼，失败均不计入鱼篓', () => {
  for (const grip of [true, false]) {
    const {fishing, site, tick, untilPhase, changes} = setup();
    assert.ok(fishing.start(site));
    untilPhase('bite');
    tick([], true);
    for (let i = 0; i < 300 && fishing.phase !== 'result'; i++) tick([], grip);
    assert.equal(fishing.phase, 'result');
    assert.match(fishing.instruction, grip ? /断了/ : /线松/);
    assert.equal(changes.length, 0);
  }
});

test('实际存档适配器同时保存体重纪录、鱼种计数和库存，重开后保留', async () => {
  const {fishing, game, site, tick, untilPhase} = setup();
  const name = 'milkwa.echo-fishing-test';
  let journal = await LocalJournal.open(name);
  try {
    game.commit = (key, catchEvent, done) => {
      const work = journal.change(catchEvent).then(outcome => {
        game.save = outcome.state;
        done(outcome);
      }).finally(() => game.pending.delete(key));
      game.pending.set(key, work);
    };
    assert.ok(fishing.start(site));
    untilPhase('bite');
    tick(['use']);
    let held = false;
    for (let i = 0; i < 1100 && fishing.phase === 'reel'; i++) {
      if (fishing.rush && fishing.tension > .19 || fishing.tension > .70) held = false;
      else if (!fishing.rush && fishing.tension < .52 || fishing.tension < .17) held = true;
      tick([], held);
    }
    assert.equal(fishing.phase, 'result');
    await Promise.all(game.pending.values());
    assert.ok(fishing.result?.saved);
    const weight = fishing.result?.weight ?? 0;
    await journal.change({type: 'catch', species: 0, weight: fishKinds[0].min});
    journal.close();
    journal = await LocalJournal.open(name);
    const saved = (await journal.read()).picnic;
    assert.equal(saved.fish, 2);
    assert.deepEqual(saved.catches, [2, 0, 0]);
    assert.deepEqual(saved.largest, [weight, 0, 0]);
  } finally {
    journal.close();
  }
});
