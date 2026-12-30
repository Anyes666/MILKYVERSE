"""Play the three morning scenes through the Chrome UI from synthetic prerequisites.

Use --preview for the existing server on port 8767. --listen requires its full
voice bank. Chrome's device output is muted while native Web Audio is observed.
"""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import time
from urllib.parse import urlencode
from urllib.request import urlopen
from uuid import uuid4

from playwright.sync_api import TimeoutError as PlaywrightTimeout, expect, sync_playwright


VALLEY = Path(__file__).resolve().parents[1]
WORK = VALLEY / 'node_modules/.starfall/morning-visits'
STATE = 'JSON.parse(document.querySelector("#playState")?.textContent || "{}").voyage'
PLACES = ('倒飞的白鹅', '晒被子的小坡', '拐弯的炊烟')
WINDOWS = ('goose', 'quilt', 'smoke')
OPENINGS = {'well': 'moor', 'key': 'early', 'train': 'shift'}
ACTORS = {'well': ['frog'], 'key': ['echo', 'frog'], 'train': ['echo', 'mouse']}
EMPTY_MEMORY = {'well': False, 'key': False, 'train': 0}
COMMON_LINES = (
    'moor old less echo hush road ask early awake caught both welcome back again run '
    'shift blank what goose quilt smoke rush slowly next'
).split()
FAVOR_LINES = {'soup': ['ladle', 'hot', 'cool'], 'hand': ['guess', 'palm', 'left']}
DB = r"""
async ([slot, data]) => {
  if (!/^morning-[a-f0-9]{20}$/.test(slot)) throw Error('Invalid morning QA slot');
  const open = indexedDB.open('milkwa.echo-valley.qa.' + slot);
  const db = await new Promise((resolve, reject) => {
    open.onupgradeneeded = () => open.transaction.abort();
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    const tx = db.transaction('adventure', data ? 'readwrite' : 'readonly');
    const store = tx.objectStore('adventure');
    const request = data ? store.add(data, 'main') : store.get('main');
    return await new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
"""
TRACE = r"""
(() => {
  const trace = window.morningQA = {ring:[], voice:[], foley:[], writes:[], input:[]};
  const bytes = new WeakMap(), buffers = new WeakMap(), next = new WeakMap(), active = new WeakMap();
  const wrap = (proto, method, observe) => {
    const original = proto[method];
    proto[method] = function (...args) {
      const result = original.apply(this, args);
      observe(this, args, result);
      return result;
    };
  };

  let lastScene = '', lastSceneInput = -Infinity;
  for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
    document.addEventListener(type, event => {
      const am = document.querySelector('.am');
      if (!(event.target instanceof Element)) return;
      if (am) {
        lastScene = am.dataset.story;
        lastSceneInput = event.timeStamp;
      } else if (type !== 'click' || event.timeStamp - lastSceneInput > 400) return;
      const button = event.target.closest('button');
      trace.input.push([type, event.pointerType, event.isTrusted, button?.dataset.am ?? button?.dataset.vdo,
        lastScene, am?.dataset.at, am?.dataset.work, Math.round(event.timeStamp),
        document.querySelector('#voyage')?.dataset.view]);
      if (trace.input.length > 48) trace.input.shift();
    }, true);
  }

  // Sample the same published status used by the other trial scripts.
  const attach = new MutationObserver(() => {
    const panel = document.querySelector('#playState');
    if (!panel) return;
    attach.disconnect();
    new MutationObserver(() => {
      const g = JSON.parse(panel.textContent || '{}').voyage?.morning;
      if (g?.chapter === 'key' && g.anim === 'call') {
        const {age, ring, reply} = g.door;
        trace.ring.push([age, ring, reply, g.knocks]);
      }
    }).observe(panel, {childList:true});
  });
  attach.observe(document, {subtree:true, childList:true});
  wrap(IDBObjectStore.prototype, 'put', (store, [data, key]) => {
    if (store.name === 'adventure' && key === 'main') trace.writes.push(data.voyage?.revision);
  });

  // As in voice_stage.OBSERVER, track the fetched take all the way to a native
  // source and its destination. These wrappers never change call arguments.
  wrap(Response.prototype, 'arrayBuffer', (r, args, promise) => {
    const id = /\/voice\/([\w-]+)\.mp3(?:\?|$)/.exec(r.url)?.[1];
    if (id) promise.then(data => bytes.set(data, id), () => {});
  });
  wrap(BaseAudioContext.prototype, 'decodeAudioData', (c, [data], promise) => {
    const id = bytes.get(data);
    if (id) promise.then(buffer => buffers.set(buffer, id), () => {});
  });
  wrap(AudioNode.prototype, 'connect', (source, [dest]) => {
    if (dest instanceof AudioNode) next.set(source, dest);
  });
  const text = am => am.querySelector('.am-read span')?.textContent;
  wrap(AudioBufferSourceNode.prototype, 'start', (source, args) => {
    const am = document.querySelector('.am');
    if (!am) return;
    const id = buffers.get(source.buffer), context = source.context, begin = context.currentTime;
    if (!id) {
      // The first bandpass layer identifies each of the door's two foley cues.
      if (am.dataset.story === 'key' && am.dataset.at === 'ring') {
        const q = next.get(source)?.Q?.value;
        if (Math.abs(q - 1.55) < .0001) trace.foley.push(['tap', args[0] ?? begin]);
        if (Math.abs(q - 1.98) < .0001) trace.foley.push(['answer', args[0] ?? begin]);
      }
      return;
    }
    const buffer = source.buffer, samples = buffer.getChannelData(0);
    let squares = 0, count = 0;
    for (let i = 0; i < samples.length; i += 8) {squares += samples[i] ** 2; count++;}
    const row = {id, chapter:am.dataset.story, caption:text(am),
      speaker:am.querySelector('.am-read strong')?.textContent, duration:buffer.duration,
      rate:source.playbackRate.value, detune:source.detune.value, args, rms:Math.sqrt(squares / count),
      state:context.state, connected:false, stopped:false, ended:false};
    const path = [];
    for (let node = next.get(source), i = 0; node && i < 12; node = next.get(node), i++) {
      if (node.gain) path.push(node.gain);
      if (node === context.destination) {row.connected = true; break;}
    }
    setTimeout(() => {row.gains = path.map(g => g.value);}, 120);
    trace.voice.push(row);
    active.set(source, row);
    source.addEventListener('ended', event => {
      row.elapsed = context.currentTime - begin;
      row.captionHeld = am.isConnected && text(am) === row.caption;
      row.ended = event.isTrusted;
    }, {once:true});
  });
  wrap(AudioBufferSourceNode.prototype, 'stop', source => {
    const row = active.get(source);
    if (row) row.stopped = true;
  });
})();
"""
CENTER = r"""
el => {
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const at = document.elementFromPoint(x, y);
  return {x,y,bounds:[r.left,r.top,r.width,r.height].map(v=>Math.round(v)),
    hit:el.contains(at), cover:at?.className?.baseVal ?? at?.className,
    inView:r.left>=-1 && r.top>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1};
}
"""


def check(condition, *evidence):
    if not condition:
        raise AssertionError(*evidence)


def fingerprints(root):
    files = ('adventure.html', 'valley.css', 'runtime/valley.js')
    values = {}
    for name in files:
        with urlopen(root + name, timeout=20) as response:
            values[name] = sha256(response.read()).hexdigest()
    return values


def reply_peaks(samples):
    times = []
    for index, sample in enumerate(samples):
        before = samples[index - 1][2] if index else 0
        after = samples[index + 1][2] if index + 1 < len(samples) else 0
        if sample[2] > .18 and before < sample[2] >= after:
            times.append(sample[0])
    return times


def spacing(times):
    return [round(b - a, 3) for a, b in zip(times, times[1:])]


class MorningVisit:
    def __init__(self, browser, args, root, out, side, save, lines, report):
        self.args = args
        self.out = out
        self.side = side
        self.save = save
        self.lines = lines
        self.report = report
        self.slot = 'morning-' + uuid4().hex[:20]
        self.label = 'touch' if args.touch else 'mouse+keyboard'
        self.kept = dict(EMPTY_MEMORY)
        self.audio_cursor = 0
        self.finger = None
        self.url = root + 'adventure.html?' + urlencode(dict(
            event='voyage', trial='play', quality='low', slot=self.slot))
        self.context = browser.new_context(viewport={'width': args.width, 'height': args.height},
                                           has_touch=args.touch, service_workers='block')
        self.context.add_init_script(TRACE)
        self.context.on('page', self.watch_page)
        self.context.on('response', self.watch_response)
        self.page = self.context.new_page()
        self.report.update(slot=self.slot, side=side, input=self.label, initialVoyageRevision=save['voyage']['revision'],
                           errors=[], screenshots=[], clippedTargets=[], scenes=[], drags=[], speech=[])

    def watch_page(self, page):
        page.set_default_timeout(14000)
        page.on('pageerror', lambda error: self.report['errors'].append(str(error)))
        page.on('console', self.watch_console)

    def watch_console(self, message):
        if message.type == 'error' or message.type == 'warning' and any(
                key in message.text for key in ('清晨镜头', '我来开门', '夜渡存档')):
            self.report['errors'].append(message.text)

    def watch_response(self, response):
        if response.status >= 400:
            self.report['errors'].append([response.status, response.url])

    def trace(self, name):
        return self.page.evaluate('name => window.morningQA[name]', name)

    def phase(self, name):
        self.report['phase'] = name
        print(self.side, name, flush=True)

    def db(self, data=None):
        return self.page.evaluate(DB, [self.slot, data])

    def disk(self):
        return self.page.evaluate('key => JSON.parse(sessionStorage.getItem(key))',
                                  'echo-valley.morning.v1.milkwa.echo-valley.qa.' + self.slot)

    def state(self):
        return self.page.evaluate(STATE)

    def wait(self, test, timeout=20000):
        try:
            self.page.wait_for_function(
                f'() => {{const v = {STATE}, g = v?.morning; return !!v && ({test});}}', timeout=timeout)
        except PlaywrightTimeout as e:
            raise AssertionError(f'Timed out waiting for {test}') from e
        return self.state()

    def morning(self, test):
        return self.wait(f'g?.ready && ({test})')['morning']

    def btn(self, name):
        return self.page.locator(f'#voyage [data-vdo="{name}"]:visible').first

    def am(self, name):
        return self.page.locator(f'.am [data-am="{name}"]')

    def activate(self, locator):
        return locator.tap() if self.args.touch else locator.click()

    def tap(self, name):
        if self.args.touch:
            self.finger_tap(*self.target(name), duration=65)
        else:
            self.activate(self.am(name))

    def click(self, name):
        self.activate(self.btn(name))

    def shot(self, name):
        file = f'{self.side}-{name}.png'
        self.page.screenshot(path=self.out / file, timeout=20000)
        self.report['screenshots'].append(file)

    def check_save(self):
        check(self.db()['voyage'] == self.save['voyage'], 'The voyage save changed')
        check(self.state()['revision'] == self.save['voyage']['revision'], 'The in-game voyage changed')
        check(not self.trace('writes'), 'Morning performance wrote to the primary journal', self.trace('writes'))
        check(self.disk() == self.kept, 'Unexpected keepsakes on disk', self.disk(), self.kept)

    def setup(self):
        self.phase('isolated slot')
        self.page.goto(self.url, wait_until='domcontentloaded')
        self.wait('v.open', 40000)
        check(self.state()['revision'] == 0 and self.db() is None and self.disk() is None, 'Slot already used')
        self.db(self.save)
        self.page.reload(wait_until='domcontentloaded')
        revision = self.save['voyage']['revision']
        self.wait(f'v.open && v.revision === {revision}', 40000)
        audio = self.btn('audio')
        expect(audio).to_have_attribute('aria-label', '打开声音和配音')
        if self.args.listen:
            self.activate(audio)
            expect(audio).to_have_attribute('aria-label', '关闭游戏声音')

    def album(self, station):
        chapter = (station - 1) // 4 + 1
        if self.state()['page'] != 'album':
            self.click('tab:album')
            self.wait('v.page === "album"')
        if self.state()['chapter'] != chapter:
            self.click(f'shelf:{chapter}')
            self.wait(f'v.page === "album" && v.chapter === {chapter}')
        if self.state()['station'] != station:
            self.click(f'memo:{station}')
        self.wait(f'v.page === "album" && v.station === {station}')

    def enter(self, chapter, remember=True, autoplay=False):
        self.click('sunrise:' + chapter)
        g = self.wait('v.page === "morning" && g?.stage?.frame >= 3 && g.ready', 45000)['morning']
        stage = g['stage']
        check(sorted(a[0] for a in stage['actors']) == ACTORS[chapter] and
              stage['meshes'] > 0 and not stage['lost'], 'Incomplete 3D stage', g)
        expect(self.page.locator('.am-frame canvas')).to_be_visible()
        expect(self.am('auto')).to_have_attribute('aria-pressed', 'true')
        if not autoplay:
            self.tap('auto')
            expect(self.am('auto')).to_have_attribute('aria-pressed', 'false')
        check(g['line'] == OPENINGS[chapter], 'Wrong opening caption', g)
        check(g['kept'] == self.kept, 'The scene loaded the wrong keepsake', g)
        if remember:
            self.report['scenes'].append({'chapter': chapter, 'cast': ACTORS[chapter], 'meshes': g['stage']['meshes']})

    def audio(self, chapter, phrase, relisten=False):
        line = self.lines[phrase]
        start = self.audio_cursor
        try:
            self.page.wait_for_function(r"""([chapter, id, first]) => window.morningQA.voice.slice(first)
                .some(r => r.chapter === chapter && r.id === id && r.ended && r.gains)""",
                arg=[chapter, line['cue'], start], timeout=18000)
        except PlaywrightTimeout as e:
            raise AssertionError(f'No complete Web Audio playback for {chapter}/{phrase} ({line["cue"]})') from e
        index, row = next((i, r) for i, r in enumerate(self.trace('voice')[start:], start)
                          if r['chapter'] == chapter and r['id'] == line['cue'])
        check(row['ended'] and not row['stopped'] and row['captionHeld'] and row['caption'] == line['text'] and
              row['speaker'] == line['who'] and
              row['rate'] == 1 and row['detune'] == 0 and row['args'] == [] and row['state'] == 'running' and
              row['connected'] and row['gains'] and min(row['gains']) > 0 and row['rms'] > .003 and
              abs(row['elapsed'] - row['duration']) < .26, 'Unexpected playback', phrase, row)
        self.audio_cursor = index + 1
        self.report['speech'].append({**row, 'phrase': phrase, 'relisten': relisten})

    def read(self, chapter, *phrases, keyboard=False, replay=False, shot=None):
        for i, phrase in enumerate(phrases):
            g = self.morning(f'g.line === "{phrase}" && g.step === "speech"')
            line = self.lines[phrase]
            expect(self.am('line').locator('strong')).to_have_text(line['who'])
            expect(self.am('line').locator('span')).to_have_text(line['text'])
            if shot and not i:
                self.shot(shot)
            if self.args.listen:
                self.audio(chapter, phrase)
                if replay and not i:
                    self.tap('listen')
                    self.audio(chapter, phrase, relisten=True)
            if keyboard and not self.args.touch:
                self.page.keyboard.press('j')
            else:
                self.tap('line')
            self.morning(f'g.turn > {g["turn"]}')

    def target(self, name):
        locator = self.am(name)
        expect(locator).to_be_visible()
        hit = locator.evaluate(CENTER)
        if not hit['inView']:
            stage = self.state()['morning']
            self.report['clippedTargets'].append([stage['chapter'], stage.get('task'), name, hit['bounds']])
        check(hit['hit'] and hit['inView'], name, hit)
        return hit['x'], hit['y']

    def touch_event(self, event, points):
        if self.finger is None:
            self.finger = self.context.new_cdp_session(self.page)
        self.finger.send('Input.dispatchTouchEvent', {'type': event, 'touchPoints': points})

    def finger_tap(self, x, y, duration):
        self.touch_event('touchStart', [{'x': x, 'y': y}])
        self.page.wait_for_timeout(duration)
        self.touch_event('touchEnd', [])

    def drag(self, task, key, amount, animation):
        self.morning(f'g.task === "{task}" && !g.grasp')
        x, y = self.target('spot')
        d = max(63, min(120, int(self.args.width * .16)))
        dx = d if x < self.args.width / 2 else -d
        pressed = False
        try:
            if self.args.touch:
                self.touch_event('touchStart', [{'x': x, 'y': y}])
            else:
                self.page.mouse.move(x, y)
                self.page.mouse.down()
            pressed = True
            for p in (.35, .7, 1):
                point = {'x': x + dx * p, 'y': y}
                if self.args.touch:
                    self.touch_event('touchMove', [point])
                else:
                    self.page.mouse.move(point['x'], point['y'])
            grabbed = self.morning(f'g.grasp && g.{key} > {amount}')
            check(grabbed['door']['open'] == 0, 'The door opened before release')
            actor, member = key.split('.')
            self.report['drags'].append([task, round(grabbed[actor][member], 3), d])
            if self.args.touch:
                self.touch_event('touchEnd', [])
            else:
                self.page.mouse.up()
            pressed = False
            self.morning(f'!g.grasp && g.anim === "{animation}"')
        finally:
            if pressed:
                if self.args.touch:
                    self.touch_event('touchCancel', [])
                else:
                    self.page.mouse.up()

    def complete(self, chapter, place=0, shot=None):
        self.kept[chapter] = place if chapter == 'train' else True
        g = self.morning('g.step === "finished"')
        check(g['kept'] == self.kept and self.disk() == self.kept, 'Keepsake did not persist', g)
        expect(self.am('again')).to_be_visible()
        expect(self.am('leave')).to_be_visible()
        if shot:
            self.shot(shot)

    def return_to(self, chapter, page, station, *, back=False):
        if back and self.args.touch:
            self.activate(self.page.locator('.am [data-vdo="back"]'))
        elif back:
            self.page.keyboard.press('Escape')
        else:
            self.tap('leave')
        self.wait(f'v.page === "{page}" && v.station === {station} && !g')
        expect(self.btn('sunrise:' + chapter)).to_be_focused()

    def well(self):
        self.phase('station 1 well and ' + self.side)
        self.album(1)
        expect(self.btn('sunrise:well')).to_have_text('井底的门')
        self.enter('well')
        expected_favor = 1 if self.side == 'soup' else 2
        check(self.state()['morning']['favor'] == expected_favor, 'Wrong first-station memory')
        self.read('well', 'moor', keyboard=True, replay=True)
        self.morning('g.task === "ring"')
        self.tap('do')
        self.morning('g.line === "old" && g.knocks === 1 && g.door.bridge < .01')
        self.read('well', 'old', 'less', 'echo', 'hush')
        self.morning('g.task === "pane"')
        expect(self.am('do')).to_have_text('把勺子搁在窗沿' if expected_favor == 1 else '手心贴上圆窗')
        self.tap('spot')
        self.morning(f'g.door.mark === {expected_favor}')
        self.read('well', *FAVOR_LINES[self.side], shot='well-' + self.side)
        self.drag('bridge', 'door.bridge', .4, 'reach')
        self.morning('g.line === "road" && g.door.bridge > .99')
        self.read('well', 'road', 'ask')
        self.complete('well', shot='well-kept')
        self.return_to('well', 'album', 1)

    def ring(self):
        self.morning('g.task === "ring"')
        foley_start = len(self.trace('foley'))
        trace_start = len(self.trace('ring'))
        self.report['knockPoints'] = []
        for pause in (0, 175, 245):
            if pause:
                self.page.wait_for_timeout(pause)
            x, y = self.target('spot')
            self.report['knockPoints'].append([round(x), round(y)])
            if self.args.touch:
                self.finger_tap(x, y, duration=25)
            else:
                self.page.mouse.click(x, y)
        g = self.morning('g.line === "caught"')
        samples = self.trace('ring')[trace_start:]
        self.report['echoSamples'] = [[round(v, 3) for v in row] for row in samples]
        check(g['knocks'] == 3, 'Only some knocks registered', g['knocks'])
        if self.args.listen:
            events = self.trace('foley')[foley_start:]
            check([k for k, _ in events] == ['tap'] * 3 + ['answer'] * 3, 'Unexpected foley sequence', events)
            taps, replies = [t for _, t in events[:3]], [t for _, t in events[3:]]
            basis = 'Web Audio start times'
            tolerance = .14
        else:
            taps = [row[0] for i, row in enumerate(samples) if not i or row[3] > samples[i - 1][3]]
            replies = reply_peaks(samples)
            basis = 'published knock counts and reply pulses'
            tolerance = .17
        self.report['echo'] = {'basis': basis, 'tapGaps': spacing(taps), 'replyGaps': spacing(replies)}
        check(len(taps) == len(replies) == 3 and replies[0] > taps[-1] and
              all(abs(a - b) <= tolerance for a, b in zip(spacing(taps), spacing(replies))),
              'The three replies did not reproduce the knocking rhythm', self.report['echo'])

    def credits(self):
        self.album(48)
        letter = self.page.locator('.vd-letter p').inner_text()
        self.click('credits')
        self.wait('v.page === "credits" && v.station === 48')
        actions = self.page.locator('.vd-dawn button').evaluate_all('els => els.map(e => e.dataset.vdo)')
        first = 'key' if self.side == 'soup' else 'train'
        check(actions == [f'sunrise:{first}', 'sunrise:' + ('train' if first == 'key' else 'key')],
              'Wrong first reply ordering', actions)
        return letter

    def key(self):
        self.phase('station 48 door from credits')
        self.enter('key', autoplay=self.args.listen)
        if self.args.listen:
            self.audio('key', 'early')
            self.audio('key', 'awake')
            self.morning('g.task === "ring"')
            self.tap('auto')
        else:
            self.read('key', 'early', 'awake')
        self.ring()
        self.read('key', 'caught', 'both')
        self.drag('knob', 'door.knob', .5, 'release')
        self.morning('g.line === "welcome" && g.door.open > .99')
        self.read('key', 'welcome', 'back', 'again', 'run', shot='key-open')
        self.complete('key', shot='key-kept')
        self.tap('again')
        g = self.morning('g.line === "early" && g.knocks === 0 && g.door.open === 0')
        check(g['kept']['key'], 'Replaying lost the existing door keepsake')
        self.shot('key-replay')
        if self.args.listen:
            self.audio('key', 'early')
        self.return_to('key', 'credits', 48, back=True)
        expect(self.btn('sunrise:key')).to_have_text('再敲一次门')

    def train(self):
        self.phase('station 48 train and three stamps from credits')
        self.enter('train')
        self.report['stamps'] = []
        for play, place in enumerate((3, 1, 2)):
            if play == 1:
                self.tap('again')
                g = self.morning('g.line === "shift" && g.train.punched === 0 && g.train.stamp === 0')
                check(g['kept'] == self.kept and g['train']['distance'] == 0, 'Train replay did not reset', g)
                self.shot('train-replay')
            if play == 2:
                self.enter('train', remember=False)
            self.read('train', 'shift', 'blank')
            for punch, task in enumerate(('left', 'right'), 1):
                self.morning(f'g.task === "{task}" && g.train.punched === {punch - 1}')
                self.tap('do' if task == 'left' else 'spot')
                self.morning(f'g.train.punched === {punch}')
            self.read('train', 'what')
            if not play:
                self.morning('g.task === "handle"')
                self.shot('train-handle')
            self.drag('handle', 'train.handle', .45, 'ride')
            for index in range(1, place + 1):
                self.morning(f'g.line === "{WINDOWS[index - 1]}" && g.train.distance === {index}')
                self.read('train', WINDOWS[index - 1], shot=f'train-window-{index}' if not play else None)
                self.morning('g.task === "pick" && g.train.stamp === 0')
                expect(self.am('do')).to_have_text('盖章 · ' + PLACES[index - 1])
                if index < place:
                    if index == 1 or self.args.touch:
                        self.tap('more')
                    else:
                        self.page.keyboard.press('ArrowRight')
            self.tap('do')
            self.morning(f'g.task === "post" && g.train.stamp === {place}')
            check(self.disk() == self.kept, 'An unposted stamp changed the saved record')
            self.drag('post', 'train.post', .15, 'send')
            self.morning('g.line === "rush" && g.train.post > .99')
            self.read('train', 'rush', 'slowly', 'next')
            self.complete('train', place, shot=f'train-stamp-{place}')
            expect(self.page.locator('.am-kept p')).to_contain_text(PLACES[place - 1])
            self.report['stamps'].append(PLACES[place - 1])
            if play:
                self.return_to('train', 'credits', 48)
                expect(self.btn('sunrise:train')).to_have_text('票根 · ' + PLACES[place - 1])

    def reopen(self, letter):
        self.phase('fresh page from the test tab')
        self.check_save()
        before = self.page
        # trial=play stores memories in sessionStorage. Chromium clones that
        # session into a new page with the original tab as its opener.
        with before.expect_popup() as popup:
            before.evaluate('() => { window.open("about:blank", "_blank"); }')
        self.page = popup.value
        if self.finger is not None:
            self.finger.detach()
            self.finger = None
        before.close()
        self.page.goto(self.url, wait_until='domcontentloaded')
        self.wait(f'v.open && v.revision === {self.save["voyage"]["revision"]}', 40000)
        self.check_save()
        check(self.credits() == letter, 'The first finale letter changed during replays')
        expect(self.btn('sunrise:key')).to_have_text('再敲一次门')
        expect(self.btn('sunrise:train')).to_have_text('票根 · ' + PLACES[self.kept['train'] - 1])
        self.shot('fresh-credits')
        self.click('open-book')
        self.wait('v.page === "album" && v.station === 48')
        self.album(1)
        self.enter('well', remember=False)
        self.return_to('well', 'album', 1, back=True)
        self.check_save()
        self.report['freshPage'] = dict(self.kept)

    def run(self):
        self.setup()
        self.well()
        letter = self.credits()
        self.shot('credits')
        self.key()
        self.train()
        self.reopen(letter)
        if self.args.listen:
            recorded = self.report['speech']
            expected = set(COMMON_LINES + FAVOR_LINES[self.side])
            actual = {row['phrase'] for row in recorded}
            check(actual == expected, 'Incomplete dialogue coverage', sorted(expected - actual))
            self.report['naturalSpeech'] = {'plays': len(recorded), 'unique': len(actual)}
        check(not self.report['errors'], 'Browser errors', self.report['errors'])
        self.report['passed'] = True


def run(args):
    start = time.monotonic()
    root = f'http://127.0.0.1:{8767 if args.preview else 8765}/game/'
    name = datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%f')
    out = WORK / name
    out.mkdir(parents=True)
    print(out, flush=True)
    report = {'options': vars(args), 'viewport': [args.width, args.height], 'root': root, 'runs': [], 'passed': False}
    try:
        report['build'] = fingerprints(root)
        plan = json.loads(subprocess.check_output(['node', 'tests/morning_fixture.mjs'], cwd=VALLEY, encoding='utf8'))
        sides = ['soup', 'hand'] if args.side == 'both' else [args.side]
        if args.listen:
            required = COMMON_LINES + [line for side in sides for line in FAVOR_LINES[side]]
            missing = [key for key in required if not plan['lines'][key]['cue']]
            check(not missing, 'Voice cues are absent from the current source catalogue', missing)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome', args=['--mute-audio', '--enable-gpu', '--use-angle=d3d11'])
            try:
                for side in sides:
                    row = {'passed': False}
                    report['runs'].append(row)
                    visit = MorningVisit(browser, args, root, out, side, plan['saves'][side], plan['lines'], row)
                    try:
                        visit.run()
                    except Exception:
                        try:
                            row['lastState'] = visit.state()
                            row['lastInputs'] = visit.trace('input')
                            if args.listen:
                                row['recentVoice'] = visit.trace('voice')[-6:]
                                row['recentFoley'] = visit.trace('foley')[-8:]
                            visit.shot('failure')
                        except Exception as evidence_error:
                            row['evidenceError'] = str(evidence_error)
                        raise
                    finally:
                        visit.context.close()
            finally:
                browser.close()
        check(fingerprints(root) == report['build'], 'The server changed during the browser run')
        report['passed'] = True
    except Exception as failure:
        report['failure'] = f'{type(failure).__name__}: {failure}'
        raise
    finally:
        report['seconds'] = round(time.monotonic() - start, 2)
        (out / 'result.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf8')
    print('PASS', report['seconds'], flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', action='store_true')
    parser.add_argument('--listen', action='store_true')
    parser.add_argument('--touch', action='store_true')
    parser.add_argument('--width', type=int, default=1280)
    parser.add_argument('--height', type=int, default=720)
    parser.add_argument('--side', choices=('both', 'soup', 'hand'), default='both')
    run(parser.parse_args())
