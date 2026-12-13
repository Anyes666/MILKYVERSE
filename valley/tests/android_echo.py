"""Check the adventure with Android system touch on the isolated EchoValleyQA AVD."""

import argparse
from datetime import datetime, timezone
import io
import json
import math
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

from PIL import Image
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2]
GAME = 'http://127.0.0.1:8765/game/'
OUT = ROOT / 'verification/valley/echo-3/android'
READ_STATE = "JSON.parse(document.querySelector('#playState')?.textContent || '{}')"
POINTER_LOG = """(() => {
  window.echoAndroidPointers = [];
  for (const event of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click']) {
    document.addEventListener(event, p => {
      if (event === 'pointermove' && !(p.target instanceof Element && p.target.closest('#layoutField'))) return;
      const e = p.target.closest('[data-control-id], button, #world');
      window.echoAndroidPointers.push([event, p.pointerType, e?.id || e?.dataset.controlId || e?.textContent.trim(),
                                    p.clientX, p.clientY]);
    }, true);
  }
})();"""


class AndroidCheck:
    def __init__(self, browser, args):
        self.adb = [args.adb, '-s', args.serial]
        assert self.device('emu', 'avd', 'name').splitlines()[0] == 'EchoValleyQA'
        now = datetime.now(timezone.utc)
        slot = 'android-echo-' + now.strftime('%Y%m%d%H%M%S%f')
        self.directory = OUT / now.strftime('%Y%m%dT%H%M%S.%fZ')
        self.directory.mkdir(parents=True)
        self.page = browser.contexts[0].new_page()
        self.page.bring_to_front()
        self.page.add_init_script(POINTER_LOG)
        self.errors = []
        self.actions = []
        self.report = {
            'utc': now.isoformat(),
            'url': GAME + f'?trial=play&quality=low&fps={args.fps}&slot=' + slot,
            'browser': browser.version,
            'input': 'Android Debug Bridge (adb) shell input touchscreen',
            'device': {
                'avd': 'EchoValleyQA',
                'serial': args.serial,
                'android': self.device('shell', 'getprop', 'ro.build.version.release'),
                'api': self.device('shell', 'getprop', 'ro.build.version.sdk'),
                'size': self.device('shell', 'wm', 'size'),
                'density': self.device('shell', 'wm', 'density'),
                'airplaneMode': self.device('shell', 'settings', 'get', 'global', 'airplane_mode_on'),
                'wifi': self.device('shell', 'settings', 'get', 'global', 'wifi_on'),
                'defaultRouteIpv4': self.device('shell', 'ip', '-4', 'route', 'show', 'default'),
            },
            'actions': self.actions, 'consoleErrors': self.errors, 'status': 'running',
        }
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('console', lambda message: self.errors.append(message.text) if message.type == 'error' else None)
        self.page.on('response', self.response)

    def device(self, *args, binary=False):
        value = subprocess.check_output(self.adb + list(args), timeout=20, text=not binary)
        return value if binary else value.strip()

    def response(self, response):
        if response.status >= 400 and urlsplit(response.url).hostname == '127.0.0.1':
            self.errors.append(f'{response.status} {response.url}')

    def build_hashes(self):
        return self.page.evaluate("""async () => Object.fromEntries(await Promise.all(
          ['runtime/valley.js', 'assets/valley.json', 'valley.css'].map(async path => {
            const response = await fetch(path);
            if (!response.ok) throw Error('Failed to read ' + path);
            const hash = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
            return [path, Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, '0')).join('')];
          })
        ))""")

    def q(self):
        return self.page.evaluate(READ_STATE)

    def wait(self, expression, seconds=12):
        try:
            self.page.wait_for_function(f'() => {{ const q = {READ_STATE}; return {expression}; }}',
                                        timeout=seconds * 1000, polling=55)
        except TimeoutError:
            raise RuntimeError('Timed out waiting for ' + expression) from None

    def ready(self):
        self.page.locator('#hud').wait_for(timeout=90000)
        self.wait("q.model === 'frog' && q.visibleActors?.length === 1", 45)

    def hardware_viewport(self):
        xml = '/data/local/tmp/echo-android-window.xml'
        self.device('shell', 'uiautomator', 'dump', xml)
        root = ET.fromstring(self.device('exec-out', 'cat', xml, binary=True))
        width, height, dpr, scale = self.page.evaluate(
            '[innerWidth, innerHeight, devicePixelRatio, visualViewport.scale]'
        )
        assert scale == 1, (width, height, dpr, scale)
        for resource_id in ('world', 'com.android.chrome:id/compositor_view_holder'):
            node = root.find(f".//node[@resource-id='{resource_id}']")
            if node is None:
                continue
            left, top, right, bottom = map(int, re.findall(r'-?\d+', node.get('bounds')))
            pixel_height = round(height * dpr)
            if abs(right - left - width * dpr) < 4 and pixel_height <= bottom - top + 3:
                return {'css': [width, height], 'bounds': [left, max(top, bottom - pixel_height), right, bottom],
                        'devicePixelRatio': dpr, 'source': resource_id}
        raise AssertionError(f'Android Chrome viewport could not be matched to {width} × {height} at {dpr}')

    def center(self, selector, offset=(0, 0)):
        element = self.page.locator(selector)
        element.scroll_into_view_if_needed(timeout=12000)
        box = element.bounding_box()
        assert box, selector
        x = box['x'] + box['width'] / 2 + offset[0]
        y = box['y'] + box['height'] / 2 + offset[1]
        assert element.evaluate('(e, p) => e.contains(document.elementFromPoint(...p))', [x, y]), (selector, x, y)
        return x, y

    def pixels(self, point):
        width, height = self.viewport['css']
        left, top, right, bottom = self.viewport['bounds']
        x, y = point
        return round(left + x * (right - left) / width), round(top + y * (bottom - top) / height)

    def touch(self, command, *values):
        self.device('shell', 'input', 'touchscreen', command, *map(str, values))
        self.actions.append([command, *values])

    def tap(self, selector):
        self.touch('tap', *self.pixels(self.center(selector)))

    def swipe(self, start, end, duration):
        self.touch('swipe', *self.pixels(start), *self.pixels(end), duration)

    def picture(self, name):
        image = self.device('exec-out', 'screencap', '-p', binary=True)
        with Image.open(io.BytesIO(image)) as shot:
            shot.convert('RGB').save(self.directory / (name + '.jpg'), quality=89)

    def state_snapshot(self):
        q = self.q()
        return {key: q.get(key) for key in ('x', 'y', 'z', 'near', 'time', 'actions', 'cameraYaw', 'target',
                                           'character', 'model', 'party', 'supper', 'mode', 'echo', 'effects',
                                           'busy', 'actionAge', 'stamina')}

    def rotate(self, value):
        self.device('shell', 'cmd', 'window', 'user-rotation', 'lock', str(value))
        self.wait('innerWidth > innerHeight' if value == 1 else 'innerWidth < innerHeight', 30)

    def opening(self):
        self.rotate(1)
        self.ready()
        self.viewport = self.hardware_viewport()
        self.report['landscape'] = self.viewport
        assert self.page.locator('#movePad').is_visible()
        assert not self.page.locator('#rotate').is_visible()
        assert self.q()['party']['order'] == ['frog']
        assert self.page.locator('#quickParty button:disabled').count() == 3
        assert not self.q()['supper']['intro']
        self.report['actionButtons'] = self.page.evaluate("""() => Object.fromEntries(
          [...document.querySelectorAll('#actions button')].map(b => {
            const r = b.getBoundingClientRect();
            return [b.dataset.controlId, {x:r.x, y:r.y, w:r.width, h:r.height,
              centerHit:b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))}];
          })
        )""")
        assert all(box['centerHit'] for box in self.report['actionButtons'].values())
        self.picture('01-camp')

        before = self.q()
        start = self.center('#movePad', (29, 0))
        self.swipe(start, start, 720)
        self.wait(f"Math.hypot(q.x - {before['x']}, q.z - {before['z']}) > 1.3")
        after = self.q()
        assert after['x'] > before['x'] + 1.2
        self.report['stick'] = {'before': [before['x'], before['z']], 'after': [after['x'], after['z']]}
        if after['near'] != 'moomoo':
            for _ in range(4):
                sign = 1 if self.q()['x'] < 5.6 else -1
                start = self.center('#movePad', (sign * 28, 0))
                self.swipe(start, start, 240)
                if self.q()['near'] == 'moomoo':
                    break
        self.wait("q.near === 'moomoo'")
        self.tap('#context button')
        self.wait('q.supper.intro')
        self.picture('02-moomoo')

        before = self.q()
        point = self.page.evaluate("""() => {
          for (const y of [0.38, 0.44, 0.30, 0.48, 0.55, 0.65]) {
            for (const x of [0.55, 0.63, 0.46, 0.39]) {
              const p = [innerWidth * x, innerHeight * y];
              if (document.elementFromPoint(...p)?.id === 'world') return p;
            }
          }
        }""")
        assert point, 'No free canvas point for camera drag'
        self.swipe(point, (point[0] + 100, point[1] + 14), 430)
        self.wait(f"Math.abs(q.cameraYaw - {before['cameraYaw']}) > 0.25")
        self.report['camera'] = {'before': before['cameraYaw'], 'after': self.q()['cameraYaw']}
        for selector, predicate in (
            ('[data-act=bowl]', 'q.echo > 0'),
            ('[data-act=jump]', "q.mode === 'air' || q.actions.some(a => a.startsWith('air/'))"),
        ):
            self.tap(selector)
            self.wait(predicate)
        self.wait("q.mode === 'ground' && !q.busy")
        point = self.center('[data-act=attack]')
        self.swipe(point, point, 590)
        self.wait("q.actions.some(a => a.endsWith('/Charged'))")
        self.wait('!q.busy')
        self.tap('[data-act=dodge]')
        self.wait("q.actions.some(a => a.endsWith('/Evade'))")
        self.wait('!q.busy')
        self.report['firstCampBeforeReload'] = self.state_snapshot()

    def map(self):
        self.tap('#mapBtn')
        self.page.locator('#panel[data-which=map]').wait_for()
        self.picture('03-map')
        self.tap('.ledger nav button:nth-child(2)')
        self.picture('04-fieldbook')
        self.tap('#entries button[aria-label="钓鱼"]')
        self.tap('#entries button:has-text("踏石旁")')
        self.wait("q.target === 'fishCamp'")
        self.tap('#mapBtn')
        self.tap('.ledger nav button:last-child')
        self.tap('#entries button:has-text("回到溪边营地")')
        self.wait("!q.target && Math.hypot(q.x - 3, q.z + 44) < .3")
        self.report['map'] = {'selected': 'fishCamp', 'returned': [self.q()['x'], self.q()['z']]}

    def layout(self):
        self.tap('#settingsBtn')
        self.tap('#editTouchLayout')
        self.page.locator('#touchEditor').wait_for()
        self.tap('#layoutDefault')
        bowl = '#layoutField [data-control-id=bowl]'
        original = self.center(bowl)
        dodge = self.center('#layoutField [data-control-id=dodge]')
        self.swipe(original, dodge, 600)
        self.report['layoutOverlapTrial'] = {'original': original, 'target': dodge, 'after': self.center(bowl)}
        self.page.wait_for_selector(bowl + '.clash', timeout=5000)
        self.tap('#layoutSave')
        assert self.page.locator('#touchEditor').is_visible()
        self.report['overlapHint'] = self.page.locator('#layoutHint').inner_text()
        self.picture('05-layout-overlap')
        self.tap('#layoutDefault')
        x, y = self.center(bowl)
        self.swipe((x, y), (x - 55, y - 12), 420)
        self.page.wait_for_selector(bowl + '.clash', state='detached', timeout=5000)
        self.picture('06-layout-adjusted')
        self.tap('#layoutSave')
        self.page.locator('#touchEditor').wait_for(state='hidden', timeout=8000)
        pos = self.center('#touchDeck [data-control-id=bowl]')
        self.report['bowlPositionBeforeReload'] = pos
        self.report['pointersBeforeReload'] = self.page.evaluate('window.echoAndroidPointers')
        pointer_types = {event[1] for event in self.report['pointersBeforeReload'] if event[0] == 'pointerdown'}
        assert pointer_types == {'touch'}, pointer_types
        self.page.reload(timeout=90000)
        self.ready()
        self.viewport = self.hardware_viewport()
        new_pos = self.center('#touchDeck [data-control-id=bowl]')
        assert math.dist(pos, new_pos) < 2
        assert self.q()['supper']['intro']
        assert math.hypot(self.q()['x'] - 3, self.q()['z'] + 44) < .3
        self.report['bowlPositionAfterReload'] = new_pos
        self.report['firstCampAfterReload'] = self.state_snapshot()
        self.tap('#settingsBtn')
        self.tap('#editTouchLayout')
        self.tap('#layoutDefault')
        self.tap('#layoutSave')

    def run(self):
        self.page.goto(self.report['url'], timeout=90000)
        self.ready()
        self.report['startAssetHashes'] = self.build_hashes()
        self.rotate(0)
        self.page.locator('#rotate').wait_for()
        self.report['portrait'] = self.page.evaluate('[innerWidth, innerHeight]')
        self.picture('00-portrait')
        self.opening()
        self.map()
        self.layout()
        self.report['endAssetHashes'] = self.build_hashes()
        assert self.report['endAssetHashes'] == self.report['startAssetHashes']
        assert not self.errors, self.errors
        self.report['status'] = 'passed'

    def finish(self):
        (self.directory / 'controls.json').write_text(
            json.dumps(self.report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
        )
        print(self.directory, flush=True)
        self.page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--adb', default='adb')
    parser.add_argument('--serial', default='emulator-5574')
    parser.add_argument('--cdp', default='http://127.0.0.1:9227')
    parser.add_argument('--fps', type=int, choices=(30, 60), default=60)
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.connect_over_cdp(args.cdp)
        check = AndroidCheck(browser, args)
        try:
            check.run()
        except Exception as error:
            check.report['status'] = 'failed'
            check.report['failure'] = f'{type(error).__name__}: {error}'
            try:
                check.report['stateAtFailure'] = check.state_snapshot()
                check.report['pointersAtFailure'] = check.page.evaluate('window.echoAndroidPointers')
                check.picture('error')
            except Exception as capture_error:
                check.report['captureError'] = str(capture_error)
            raise
        finally:
            check.finish()


if __name__ == '__main__':
    main()
