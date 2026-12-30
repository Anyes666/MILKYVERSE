"""Exercise Night Voyage in the existing EchoValleyQA Android Chrome.

The new tab uses a unique trial slot. Interactions are Chrome touch contacts.
Diagnostic page output, browser audio events and system screenshots are read-only.
Run from the repository root with the local game service and device bridge up.
"""

import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import re
import struct
import subprocess
import time
from urllib.parse import urlsplit
import uuid

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2]
ADB = Path(r'D:\anzhuo\platform-tools\adb.exe')
SERIAL = 'emulator-5574'
CDP = 'http://127.0.0.1:9227'
ORIGIN = 'http://127.0.0.1:8765/game/'
OUT = ROOT / 'verification' / 'valley' / 'starfall' / '夜渡安卓'
WORK = ROOT / 'valley' / 'node_modules' / '.starfall' / 'device'
READ = '() => JSON.parse(document.getElementById("playState").textContent)'


def adb(*args):
    return subprocess.check_output([str(ADB), '-s', SERIAL, *args], timeout=15)


def device():
    def get(*args):
        return adb(*args).decode('utf-8').strip()

    name = get('emu', 'avd', 'name').splitlines()[0]
    assert name == 'EchoValleyQA', name
    assert get('shell', 'settings', 'get', 'global', 'airplane_mode_on') == '1'
    assert f'{SERIAL} tcp:9227 localabstract:chrome_devtools_remote' in get('forward', '--list')
    assert 'tcp:8765 tcp:8765' in get('reverse', '--list')
    return dict(name=name, android=get('shell', 'getprop', 'ro.build.version.release'),
                api=get('shell', 'getprop', 'ro.build.version.sdk'),
                abi=get('shell', 'getprop', 'ro.product.cpu.abi'),
                display=get('shell', 'wm', 'size'), density=get('shell', 'wm', 'density'),
                airplane=True)


def model_asset(path):
    with path.open('rb') as glb:
        glb.seek(12)
        length, kind = struct.unpack('<I4s', glb.read(8))
        assert kind == b'JSON', path
        data = json.loads(glb.read(length))
    positions = data['accessors']
    primitives = [p for mesh in data['meshes'] for p in mesh['primitives'] if p.get('mode', 4) == 4]
    indices = sum(positions[p['indices']]['count'] if 'indices' in p
                  else positions[p['attributes']['POSITION']]['count'] for p in primitives)
    return dict(bytes=path.stat().st_size, triangles=indices // 3, sha256=hashlib.sha256(path.read_bytes()).hexdigest())


def build(game=None):
    game = game or ROOT / 'game'
    html = (game / 'adventure.html').read_text(encoding='utf-8')
    paths = ['adventure.html', 'runtime/valley.js', 'valley.css']
    return dict(script=re.search(r'runtime/valley\.js\?v=([a-f0-9]+)', html)[1],
                sha256={name: hashlib.sha256((game / name).read_bytes()).hexdigest() for name in paths},
                models={actor: model_asset(game / 'assets' / f'party-{actor}.glb')
                        for actor in ['sunny', 'shiori', 'milu']})


class Touch:
    def __init__(self, page, client):
        self.page = page
        self.client = client

    def locate(self, selector):
        info = self.page.evaluate('''selector => {
          const nodes = [...document.querySelectorAll(selector)];
          const node = nodes.find(el => el.getClientRects().length &&
            !el.closest('[hidden], [inert]'));
          if (!node) return {missing: true};
          const b = node.getBoundingClientRect();
          const x = b.x + b.width / 2, y = b.y + b.height / 2;
          const hit = document.elementFromPoint(x,y);
          return {x,y,left:b.left,top:b.top,right:b.right,bottom:b.bottom,
            w:b.width,h:b.height,under:hit?.closest('button')?.dataset.vdo ?? hit?.className?.baseVal ?? hit?.className,
            reachable:!!hit && (node.contains(hit) || node === hit)};
        }''', selector)
        return info

    def send(self, kind, x=0, y=0):
        points = [] if kind in ('touchEnd', 'touchCancel') else [dict(x=x, y=y, id=0)]
        self.client.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=points))

    def tap(self, selector):
        box = self.locate(selector)
        assert box.get('reachable'), (selector, box)
        self.send('touchStart', box['x'], box['y'])
        self.page.wait_for_timeout(45)
        self.send('touchEnd')

    def button(self, code, scope='#voyage'):
        self.tap(f'{scope} button[data-vdo="{code}"]')

    def drag(self, x, y, dx, dy, steps=7, hold_ms=0):
        self.send('touchStart', x, y)
        try:
            for n in range(1, steps + 1):
                self.send('touchMove', x + dx * n / steps, y + dy * n / steps)
                self.page.wait_for_timeout(31)
            if hold_ms:
                self.page.wait_for_timeout(hold_ms)
        finally:
            self.send('touchEnd')

    def scroll_to(self, selector, viewport, horizontal=False):
        for _ in range(14):
            target = self.locate(selector)
            if target.get('reachable'):
                return
            clip = self.locate(viewport)
            assert 'x' in target and clip.get('reachable'), (selector, target, viewport, clip)
            if horizontal:
                size = clip['w'] * .36
                direction = 1 if target['x'] < clip['x'] else -1
                self.drag(clip['x'] - direction * size, clip['y'], direction * size * 2, 0)
            else:
                size = clip['h'] * .36
                direction = 1 if target['y'] < clip['y'] else -1
                self.drag(clip['x'], clip['y'] - direction * size, 0, direction * size * 2)
            self.page.wait_for_timeout(450)
        raise AssertionError((selector, viewport, self.locate(selector), self.locate(viewport)))


class Evidence:
    def __init__(self, page, client, dest, report):
        self.page = page
        self.client = client
        self.dest = dest
        self.report = report
        self.touch = Touch(page, client)
        self.stage = 'load'
        self.audio_contexts = {}
        self.client.on('WebAudio.contextCreated', self._audio_context)
        self.client.on('WebAudio.contextChanged', self._audio_context)
        try:
            self.client.send('WebAudio.enable')
        except Exception as exc:
            report['audioObservation'] = str(exc)

    def _audio_context(self, event):
        context = event['context']
        self.audio_contexts[context['contextId']] = context['contextState']

    def wait(self, condition, timeout=50000):
        self.page.wait_for_function('() => {const s = (' + READ + ')(); return ' + condition + ';}',
                                    timeout=timeout)

    def map_state(self, page='map'):
        self.wait(f's.voyage.open && s.voyage.page === "{page}"')
        return self.page.evaluate(READ)['voyage']

    def capture(self, label):
        raw = adb('exec-out', 'screencap', '-p')
        assert raw.startswith(b'\x89PNG')
        filename = self.dest / (label + '.png')
        filename.write_bytes(raw)
        self.report['screenshots'].append(filename.name)
        return filename

    def mark(self, label, selectors=None):
        self.stage = label
        images = self.page.evaluate("""async () => {
          const portraits=[...document.querySelectorAll('#voyage img.vd-face')].filter(x=>x.getClientRects().length);
          const before=portraits.filter(x=>x.complete&&x.naturalWidth>0).length;
          const start=performance.now();
          await Promise.all(portraits.map(x=>x.decode()));
          await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
          return {total:portraits.length,before,ms:Math.round(performance.now()-start),
                  missing:portraits.filter(x=>!x.complete||x.naturalWidth<=0).map(x=>x.alt)};
        }""")
        assert not images['missing'],images
        self.page.wait_for_timeout(185)
        data = self.page.evaluate(READ)
        point = dict(name=label, voyage=data['voyage'], graphics=data['graphics'], portraits=images)
        if selectors:
            point['controls'] = {selector: self.touch.locate(selector) for selector in selectors}
            misses = [selector for selector, box in point['controls'].items() if not box.get('reachable')]
            point['blockedControls'] = misses
        self.report['steps'].append(point)
        self.capture(label)
        print(label, data['voyage']['page'], data['voyage']['actor'], flush=True)
        return point

    def frames(self, label, ms=3400):
        result = self.page.evaluate('''ms => new Promise(resolve => {
          const read = ''' + READ + ''';
          const before = read();
          const samples = []; let start, last;
          const tick = now => {
            start ??= now;
            if (last !== undefined) samples.push(now-last);
            last = now;
            if (now-start < ms) {requestAnimationFrame(tick); return;}
            const after = read(), ordered = samples.slice().sort((a,b) => a-b);
            const round = n => +n.toFixed(2);
            resolve({ms:round(now-start), callbacks:samples.length,
              rafPerSecond:round(samples.length*1000/(now-start)),
              p50ms:round(ordered[Math.floor(samples.length*.5)]),p95ms:round(ordered[Math.floor(samples.length*.95)]),
              over50ms:samples.filter(d => d>50).length,
              valleyFrames:Number.isFinite(after.frame)&&Number.isFinite(before.frame)?after.frame-before.frame:null,
              courseTicks:Number.isFinite(after.voyage?.run?.ticks)&&Number.isFinite(before.voyage?.run?.ticks)?after.voyage.run.ticks-before.voyage.run.ticks:null});
          };
          requestAnimationFrame(tick);
        })''', ms)
        self.report['frames'][label] = result
        print('RAF', label, result['rafPerSecond'], result['p95ms'], flush=True)
        return result

    def touch_guide(self, label):
        instructions = self.page.locator('#voyage .vd-instructions:visible')
        data = dict(text=instructions.locator('p').inner_text(),
                    keys=instructions.locator('.vd-keyline kbd').all_inner_texts())
        self.report.setdefault('touchGuides', {})[label] = data
        assert '左摇杆' in data['keys'] and 'WASD' not in data['keys'], data

    def audio(self, label):
        self.wait('s.voyage.playing.length > 0', timeout=12000)
        voice = self.page.evaluate(READ)['voyage']
        data = dict(cue=voice['voice'], playing=voice['playing'], faults=voice['badAudio'], contexts=[])
        for cid, state in self.audio_contexts.items():
            if state != 'running':
                continue
            try:
                first = self.client.send('WebAudio.getRealtimeData', dict(contextId=cid))['realtimeData']
                self.page.wait_for_timeout(130)
                last = self.client.send('WebAudio.getRealtimeData', dict(contextId=cid))['realtimeData']
                data['contexts'].append(dict(state=state, clockDelta=round(last['currentTime']-first['currentTime'], 4)))
            except Exception as exc:
                data['contexts'].append(dict(state=state, observation=str(exc)))
        self.report['audio'][label] = data
        assert not data['faults'], data
        assert any(item.get('clockDelta', 0) > 0 for item in data['contexts']), data

    def verify_layout(self):
        width, height = [self.report['viewport'][key] for key in ('width', 'height')]
        blocked = [(point['name'], point['blockedControls']) for point in self.report['steps']
                   if point.get('blockedControls')]
        cropped = []
        intersecting = []
        for point in self.report['steps']:
            controls = list(point.get('controls', {}).items())
            for index, (name, box) in enumerate(controls):
                if not box.get('reachable'):
                    continue
                if box['left'] < -1 or box['top'] < -1 or box['right'] > width + 1 or box['bottom'] > height + 1:
                    cropped.append((point['name'], name))
                for other, rectangle in controls[index+1:]:
                    if not rectangle.get('reachable'):
                        continue
                    w = min(box['right'], rectangle['right']) - max(box['left'], rectangle['left'])
                    h = min(box['bottom'], rectangle['bottom']) - max(box['top'], rectangle['top'])
                    if w > 2 and h > 2:
                        intersecting.append((point['name'], name, other, round(w*h, 2)))
        self.report['layout'] = dict(blocked=blocked, cropped=cropped, intersecting=intersecting)
        assert not blocked, blocked
        assert not cropped, cropped
        assert not intersecting, intersecting


def check(page, client, evidence, slot):
    e = evidence
    t = e.touch
    report = e.report
    started = time.perf_counter()
    page.goto(ORIGIN + 'adventure.html?event=voyage&trial=play&slot=' + slot, timeout=90000)
    page.wait_for_function('() => !!document.getElementById("playState")?.textContent', timeout=90000)
    first = e.map_state()
    assert first['station'] == 1 and first['revision'] == 0, first
    report['firstMapSeconds'] = round(time.perf_counter() - started, 2)
    report['firstScene'] = page.evaluate("""() => {
      const s=JSON.parse(document.querySelector('#playState').textContent);
      const r=performance.getEntriesByType('resource');
      return {worldReady:s.worldReady,resources:r.length,bytes:r.reduce((a,x)=>a+x.encodedBodySize,0),
        glbs:r.filter(x=>x.name.includes('.glb')).map(x=>new URL(x.name).pathname),
        timing:r.map(x=>[new URL(x.name).pathname,x.encodedBodySize,x.decodedBodySize,Math.round(x.startTime),Math.round(x.responseEnd)])};
    }""")
    print('首屏',report['firstMapSeconds'],report['firstScene'],flush=True)
    report['viewport'] = view = page.evaluate('''() => ({ width:innerWidth, height:innerHeight,
      dpr:devicePixelRatio, touchPoints:navigator.maxTouchPoints,
      coarse:matchMedia('(pointer:coarse)').matches, agent:navigator.userAgent, hidden:document.hidden })''')
    assert view['width'] > view['height'] and view['coarse'] and view['touchPoints'] > 0 and not view['hidden'], view
    assert page.locator('#voyage .vd-temporary').is_hidden()
    e.mark('01-航线', ['.vd-nav [data-vdo="exit"]', '.vd-nav [data-vdo="tab:crew"]',
                    '.vd-nav [data-vdo="audio"]', '.vd-chapter [data-vdo="station:1"]', '.vd-stops [data-vdo="station:1"]',
                    '.vd-rail [data-vdo="chapter:2"]'])
    t.button('chapter:2', '.vd-rail')
    e.wait('s.voyage.chapter === 2')
    t.button('home')
    e.wait('s.voyage.chapter === 1')
    t.button('tab:album')
    e.map_state('album')
    t.button('tab:crew')
    e.map_state('crew')

    def model(actor):
        e.stage = 'model-' + actor
        t0 = time.perf_counter()
        if actor != 'sunny':
            selector = f'.vd-portraits [data-vdo="who:{actor}"]'
            t.scroll_to(selector, '.vd-portraits', horizontal=True)
            t.tap(selector)
        page.locator(f'[data-doll][data-model="{actor}"] canvas').wait_for(timeout=60000)
        report['modelWaitSeconds'][actor] = round(time.perf_counter() - t0, 2)
        point = e.mark('02-旅伴-' + actor, ['.vd-scope [data-vdo="zoom"]',
                     '.vd-scope [data-vdo="speak"]', '.vd-catalog [data-vdo="category:1"]',
                     '.vd-catalog [data-vdo="formation"]', '.vd-ribbon [data-vdo="crew-next"]'])
        assert point['voyage']['actor'] == actor, point

    model('sunny')
    model('shiori')
    e.frames('旅伴-雾岛栞')
    model('milu')
    box = t.locate('[data-doll] canvas')
    assert box.get('reachable'), box
    before = e.dest / '02-旅伴-milu.png'
    t.drag(box['x'] - box['w'] * .17, box['y'], box['w'] * .34, 0)
    page.wait_for_timeout(450)
    after = e.capture('03-米露旋转后')
    with Image.open(before) as a, Image.open(after) as b:
        scale = a.width / view['width']
        crop = tuple(round(value * scale) for value in (
            box['x'] - box['w'] * .17, max(box['top'], box['y'] - box['h'] * .22),
            box['x'] + box['w'] * .17, min(box['bottom'], box['y'] + box['h'] * .22)))
        diff = ImageChops.difference(a.convert('RGB').crop(crop), b.convert('RGB').crop(crop))
        count = (diff.convert('L').point(lambda n: 255 if n > 35 else 0).histogram()[255])
        report['rotation'] = dict(cropPixels=diff.width * diff.height, changedOver35=count)
        assert count > 1000, report['rotation']
    t.button('zoom')
    assert page.locator('[data-vdo="zoom"]').get_attribute('aria-pressed') == 'true'
    page.wait_for_timeout(650)
    e.capture('04-米露近景')
    e.stage = 'training'
    t.button('category:1')
    e.wait('s.voyage.actor === "milu" && s.voyage.category === 1')
    rank = 'footer.vd-scale [data-vdo="rank:1"]'
    assert t.locate(rank).get('reachable'), 'Rank must be visible before scrolling'
    assert page.locator('.vd-bio').evaluate('e=>e.scrollTop')==0
    t.tap(rank)
    e.wait('s.voyage.training.rank === 1 && s.voyage.revision === 1 && !s.voyage.pending')
    page.wait_for_function('() => document.querySelector(".vd-identity .vd-lv b").textContent === "01"')
    trained=e.mark('05-米露培养', ['.vd-catalog [data-vdo="category:1"]',
                  'footer.vd-scale [data-vdo="refund"]','footer.vd-scale [data-vdo="rank:2"]',
                  'footer.vd-scale [data-vdo^="fill:"]'])
    assert trained['portraits']['total'] >= 21

    e.stage = 'reload'
    renewed = time.perf_counter()
    page.reload(timeout=90000)
    page.wait_for_function('() => !!document.getElementById("playState")?.textContent', timeout=90000)
    report['reloadMapSeconds'] = round(time.perf_counter() - renewed, 2)
    assert e.map_state()['revision'] == 1
    t.button('tab:crew')
    e.map_state('crew')
    target = '.vd-portraits [data-vdo="who:milu"]'
    t.scroll_to(target, '.vd-portraits', horizontal=True)
    t.tap(target)
    e.wait('s.voyage.actor === "milu" && s.voyage.training.rank === 1')
    page.locator('[data-doll][data-model="milu"] canvas').wait_for(timeout=60000)
    page.wait_for_function('() => document.querySelector(".vd-identity .vd-lv b").textContent === "01"')
    e.mark('06-读档保留培养')

    e.stage = 'voice-shelf'
    audio_toggle = page.locator('.vd-nav [data-vdo="audio"]')
    if audio_toggle.get_attribute('aria-label') == '打开声音和配音':
        t.button('audio', '.vd-nav')
    page.wait_for_function('() => document.querySelector(".vd-nav [data-vdo=audio]").ariaLabel === "关闭游戏声音"')
    t.button('category:4')
    e.wait('s.voyage.actor === "milu" && s.voyage.category === 4 && !s.voyage.playing && !s.voyage.voice')
    voice_titles = page.locator('.vd-records .vd-song strong').all_inner_texts()
    report['voiceShelf'] = dict(actor='milu', titles=voice_titles)
    assert len(voice_titles) == 9, voice_titles
    song = '.vd-records [data-vdo="line:1"]'
    t.scroll_to(song, '.vd-bio')
    t.tap(song)
    page.wait_for_function('''selector => {
      const b = document.querySelector(selector);
      return b?.getAttribute('aria-pressed') === 'true' && +b.style.getPropertyValue('--at') > 0;
    }''', arg=song, timeout=12000)
    line = page.locator(song)
    before = line.evaluate("b => Number(b.style.getPropertyValue('--at'))")
    page.wait_for_function('''({selector,start}) => {
      return +document.querySelector(selector)?.style.getPropertyValue('--at') > start + .025;
    }''', arg=dict(selector=song, start=before), timeout=2500)
    after = line.evaluate("b => Number(b.style.getPropertyValue('--at'))")
    report['voiceShelf'].update(line='line:1', title=voice_titles[1], progressBefore=before, progressAfter=after)
    e.audio('米露留声')
    assert report['audio']['米露留声']['playing'].startswith('milu-')
    e.mark('06a-米露留声', ['.vd-catalog [data-vdo="category:4"]',
                        '.vd-catalog [data-vdo="queue"]', '.vd-catalog [data-vdo="skip-song"]'])

    e.stage = 'first-dialogue'
    t.button('tab:map')
    e.map_state()
    t.button('station:1', '.vd-chapter')
    e.map_state('lines')
    e.wait('s.voyage.scene.ready')
    audio = page.locator('.vd-speech-nav [data-vdo="audio"]')
    report['audio']['initialButton'] = audio.get_attribute('aria-label')
    if report['audio']['initialButton'] == '关闭游戏声音':
        t.button('audio')
        page.wait_for_function('() => document.querySelector(".vd-speech-nav [data-vdo=audio]").ariaLabel === "打开声音和配音"')
    t.button('audio')
    page.wait_for_function('() => document.querySelector(".vd-speech-nav [data-vdo=audio]").ariaLabel === "关闭游戏声音"')
    e.audio('首次开启配音')
    e.mark('07-首站配音', ['.vd-speech-nav [data-vdo="audio"]', '.vd-speech-nav [data-vdo="history"]',
                      '.vd-caption [data-vdo="repeat"]', '.vd-caption footer button'])
    t.button('audio')
    e.wait('!s.voyage.playing && !s.voyage.voice')
    assert audio.get_attribute('aria-label') == '打开声音和配音'
    e.mark('07a-声音关闭')
    t.button('audio')
    e.audio('恢复配音')
    e.wait('!s.voyage.playing && !s.voyage.voice', timeout=20000)
    t.button('repeat')
    e.audio('点击重听')
    e.wait('!s.voyage.playing && !s.voyage.voice', timeout=20000)
    t.button('history')
    e.wait('s.voyage.dialog === "history"')
    t.button('listen:0')
    e.audio('对话记录重听')
    t.button('back', '.vd-modal')
    e.wait('!s.voyage.dialog')
    t.tap('.vd-caption footer button[data-vdo="advance"]')
    e.wait('s.voyage.scene.index === 1 && s.voyage.scene.ready')
    e.audio('下一句')
    assert report['audio']['下一句']['playing'] != report['audio']['点击重听']['playing']
    e.frames('剧情')
    e.mark('08-剧情下一句')
    t.button('auto')
    e.wait('s.voyage.scene.auto && s.voyage.scene.index >= 2', timeout=20000)
    t.button('auto')
    e.wait('!s.voyage.scene.auto')
    e.mark('08a-剧情自动播放')
    t.button('jump')
    e.map_state('ticket')
    e.mark('09-第一关出发页', ['.vd-board [data-vdo="begin"]', '.vd-board [data-vdo="steps"]'])
    e.touch_guide('出发')
    e.stage = 'first-course-loading'
    t.button('begin')
    e.wait('s.voyage.run?.ready && !s.voyage.run.paused', timeout=60000)
    first_run = e.mark('10-寻迹关卡', ['.vd-bar [data-vdo="pause"]', '.vd-stick',
                                   '.vd-keys [data-key="act"]', '.vd-keys [data-key="skill"]',
                                   '.vd-keys [data-key="dash"]'])['voyage']['run']
    joystick = t.locate('.vd-stick')
    start = first_run['details']
    distance = math.hypot(start['xGoal']-start['x'], start['zGoal']-start['z'])
    if distance:
        radius = joystick['w'] * .36
        dx = radius * (start['xGoal']-start['x']) / distance
        dy = -radius * (start['zGoal']-start['z']) / distance
    else:
        dx, dy = 0, -joystick['w'] * .36
    t.drag(joystick['x'], joystick['y'], dx, dy, hold_ms=900)
    page.wait_for_timeout(230)
    moved = e.mark('11-摇杆移动')['voyage']['run']
    delta = math.hypot(moved['details']['x']-start['x'], moved['details']['z']-start['z'])
    report['courseMovement'] = round(delta, 3)
    assert delta > .3, (start, moved)
    e.frames('寻迹')
    t.button('pause')
    e.wait('s.voyage.dialog === "pause" && s.voyage.run.paused')
    held = e.mark('12-关卡暂停', ['.vd-modal [data-vdo="leave"]', '.vd-modal [data-vdo="retry"]',
                               '.vd-modal [data-vdo="resume"]'])['voyage']['run']['ticks']
    e.touch_guide('暂停')
    page.wait_for_timeout(370)
    assert page.evaluate(READ)['voyage']['run']['ticks'] == held
    t.button('resume')
    e.wait(f'!s.voyage.run.paused && s.voyage.run.ticks > {held}')
    t.button('pause')
    e.wait('s.voyage.dialog === "pause"')
    t.button('retry')
    e.wait(f's.voyage.run?.ready && !s.voyage.run.paused && s.voyage.run.ticks < {held}')
    restarted = e.mark('13-关卡重开')['voyage']['run']
    report['restart'] = dict(pausedTicks=held, restartedTicks=restarted['ticks'])
    assert math.hypot(restarted['details']['x']-start['x'], restarted['details']['z']-start['z']) < .01
    t.button('pause')
    e.wait('s.voyage.dialog === "pause"')
    t.button('leave')
    e.map_state()
    start_return = time.perf_counter()
    t.button('exit')
    e.wait('!s.voyage.open && s.worldReady !== false',timeout=145000)
    report['worldReturnSeconds'] = round(time.perf_counter() - start_return, 2)
    assert page.locator('#world').is_visible() and page.locator('#hud').is_visible()
    assert page.locator('#hud').get_attribute('inert') is None
    e.frames('刚返谷')
    e.frames('返谷后')
    e.mark('14-退出返回山谷', ['#voyageBtn'])
    e.verify_layout()


def main(work=False):
    stamp = datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')
    run_id = uuid.uuid4().hex[:12]
    slot = 'voyage-android-' + run_id
    dest = (WORK if work else OUT) / (stamp + '-' + run_id)
    dest.mkdir(parents=True, exist_ok=False)
    report = dict(passed=False, utc=stamp, slot=slot, build=build(), device=device(), steps=[],
                  screenshots=[], frames={}, modelWaitSeconds={}, audio={}, console=[], requests=[], pageErrors=[],
                  method='Android emulator Chrome. New tab and unique slot. CDP touch and passive observation. System screenshots.',
                  frameMethod='Foreground requestAnimationFrame callbacks for 3.4 seconds. These are browser callbacks, not compositor presentation timestamps.')
    with sync_playwright() as pw:
        browser = pw.chromium.connect_over_cdp(CDP, timeout=20000)
        report['device']['chrome'] = browser.version
        page = browser.contexts[0].new_page()
        client = page.context.new_cdp_session(page)
        client.send('Network.enable')
        client.send('Network.setCacheDisabled', dict(cacheDisabled=True))
        e = Evidence(page, client, dest, report)
        page.on('pageerror', lambda error: report['pageErrors'].append(str(error)))

        def console(message):
            if message.type in ('warning', 'error') or re.search(r'WebGL|Babylon', message.text, re.I):
                report['console'].append(dict(step=e.stage, kind=message.type, text=message.text))

        def response(res):
            path = urlsplit(res.url).path
            if path == '/game/runtime/valley.js':
                report['servedScript'] = res.url.partition('?')[2]
            if res.status >= 400 or path.endswith('.mp3'):
                report['requests'].append(dict(step=e.stage, status=res.status, path=path))

        page.on('console', console)
        page.on('response', response)
        try:
            page.bring_to_front()
            check(page, client, e, slot)
            assert build() == report['build'], 'Game build changed during the device run'
            assert report.get('servedScript') == 'v=' + report['build']['script'], report.get('servedScript')
            report['webglErrors'] = [line for line in report['console'] if re.search(
                r'INVALID_(?:OPERATION|ENUM|VALUE|FRAMEBUFFER_OPERATION)|CONTEXT_LOST|GL_OUT_OF_MEMORY|'
                r'context\s+(?:lost|creation failed)|webgl.*(?:failed|error)', line['text'], re.I)]
            assert not report['pageErrors'] and not report['webglErrors'], (report['pageErrors'], report['webglErrors'])
            report['passed'] = True
        except Exception as exc:
            report['failure'] = dict(stage=e.stage, type=type(exc).__name__, message=str(exc))
            try:
                e.capture('失败现场')
            except Exception as capture_error:
                report['captureError'] = str(capture_error)
            raise
        finally:
            try:
                page.close()
            finally:
                (dest / 'report.json').write_text(json.dumps(report, ensure_ascii=False, allow_nan=False, indent=2), encoding='utf-8')
                print(dest, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--work', action='store_true', help='Keep a preliminary run under node_modules.')
    main(parser.parse_args().work)
