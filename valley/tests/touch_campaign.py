"""Known-route campaign using only Chrome touch contacts, in a new QA save."""
import argparse
import hashlib
import json
import math
import subprocess
import time
import uuid
from datetime import datetime
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen

from playwright.sync_api import sync_playwright
from adventure_browser import CHROME, FOUNDERS, PROFILES, ROOT, Expedition, dist, require

OUT = ROOT / 'verification/valley/echo-3/touch-campaign'
ORIGIN = 'http://127.0.0.1:8768/game/'
# Expedition's action names are internal to the route. All actual input goes through touch().
ACTIONS = {'f': 'use', 'g': 'bowl', 'e': 'wave', 'q': 'burst', 'j': 'attack',
           'v': 'eat', 'Space': 'jump'}
HIT = """selector => {
  const e = document.querySelector(selector)
  if (!e) return null
  const b = e.getBoundingClientRect(), x = b.x+b.width/2, y = b.y+b.height/2
  if (!b.width || !b.height || !e.contains(document.elementFromPoint(x,y))) return null
  return {x,y,width:b.width}
}"""


def avd_info(adb):
    def get(*args):
        return subprocess.check_output([adb, '-s', 'emulator-5574', *args], text=True, timeout=12).strip()
    name = get('emu', 'avd', 'name').splitlines()[0]
    require(name == 'EchoValleyQA', '仅限专用 EchoValleyQA 模拟器')
    require(get('shell', 'settings', 'get', 'global', 'airplane_mode_on') == '1', '飞行模式未开启')
    require('tcp:8768 tcp:8768' in get('reverse', '--list'), '缺少反向转发 8768')
    return dict(avd=name, serial='emulator-5574', android=get('shell', 'getprop', 'ro.build.version.release'),
                api=get('shell', 'getprop', 'ro.build.version.sdk'), resolution=get('shell', 'wm', 'size'),
                density=get('shell', 'wm', 'density'), airplane=True)


class TouchCampaign(Expedition):
    def __init__(self, browser, device):
        self.started = time.monotonic()
        self.slot = 'touch-' + uuid.uuid4().hex[:12]
        stamp = datetime.now().astimezone()
        platform = 'android' if device else 'desktop'
        self.directory = OUT / (stamp.strftime('%Y%m%d-%H%M%S-') + platform + '-' + self.slot[-6:])
        self.directory.mkdir(parents=True)
        if device:
            self.page = browser.contexts[0].new_page()
            self.page.bring_to_front()
        else:
            self.page = browser.new_page(viewport={'width': 866, 'height': 308}, has_touch=True, is_mobile=True)
        self.cdp = self.page.context.new_cdp_session(self.page)
        if not device:
            self.cdp.send('Emulation.setTouchEmulationEnabled', dict(enabled=True, maxTouchPoints=5))
        self.cdp.send('Network.enable', dict(maxTotalBufferSize=80_000_000, maxResourceBufferSize=8_000_000))
        self.cdp.send('Network.setCacheDisabled', dict(cacheDisabled=True))
        self.s = {}
        self.router = None
        self.stick = None
        self.running = False
        self.events, self.errors, self.responses = [], [], {}
        self.effect_time = -1
        drivers = {name: hashlib.sha256(Path(__file__).with_name(name).read_bytes()).hexdigest()
                   for name in ('touch_campaign.py', 'adventure_browser.py', 'browser_route.ts')}
        self.report = dict(started=stamp.isoformat(), chrome=browser.version, platform=platform, device=device,
                           url=ORIGIN + 'adventure.html?trial=play&quality=low&fps=30&slot=' + self.slot, loads=[],
                           events=self.events, errors=self.errors, passed=False, driverSha256=drivers,
                           method='Chrome CDP Input.dispatchTouchEvent，空白试验档，读取 #playState，地图寻路 findTrail')
        self.inputs = (self.directory / 'inputs.jsonl').open('w', encoding='utf8')
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        self.page.on('response', self.response)

    def record_load(self, reload):
        hashes, bodies, urls, statuses, sources = {}, {}, {}, {}, {}
        for name in ('valley.js', 'valley.json', 'valley.css'):
            response = self.responses[name]
            require(response.ok and response.url.startswith(ORIGIN), '资源读取失败 ' + name)
            urls[name], statuses[name] = response.url, response.status
            try:
                bodies[name] = response.body()
                sources[name] = 'browser'
            except Exception as exc:
                if 'evicted from inspector cache' not in str(exc):
                    raise
                # Android Chrome can drop large resources before the first playable frame.
                with urlopen(response.url, timeout=8) as fresh:
                    for field in ('last-modified', 'content-length'):
                        require(response.headers[field] == fresh.headers[field], '本地资源变化 ' + name)
                    bodies[name] = fresh.read()
                sources[name] = 'same URL, length and last-modified; browser body evicted'
            hashes[name] = hashlib.sha256(bodies[name]).hexdigest()
            token = parse_qs(urlsplit(response.url).query).get('v', [''])[0]
            require(len(token) >= 12 and hashes[name].startswith(token), '资源摘要与构建版本不符 ' + name)
        self.report['loads'].append(dict(url=self.page.url, wall=self.elapsed(), sha256=hashes,
                                         resources=urls, status=statuses, sources=sources))
        self.mark('reload' if reload else 'start', photo=True, hashes=hashes)
        return bodies

    def response(self, response):
        super().response(response)
        if response.url.split('?')[0] == ORIGIN + 'valley.css':
            self.responses['valley.css'] = response

    def open(self, reload=False):
        super().open(reload)
        self.report['viewport'] = self.page.evaluate("""() => ({
          width: innerWidth, height: innerHeight, dpr:devicePixelRatio, touch:navigator.maxTouchPoints,
          coarse:matchMedia('(pointer:coarse)').matches, userAgent:navigator.userAgent
        })""")
        require(self.report['viewport']['touch'] > 0, '缺少触屏')
        self.pad = self.center('#movePad')
        self.running = False

    def mark(self, name, photo=False, **details):
        photo = photo or name.startswith('spout')
        if 'key' in details:
            details['control'] = ACTIONS[details.pop('key')]
            if photo:
                # Let the HUD paint the result of the completed interaction.
                self.page.wait_for_timeout(120)
        super().mark(name, photo, **details)

    def center(self, selector):
        deadline = time.monotonic() + (.25 if self.s.get('battle') else 1)
        rect = self.page.evaluate(HIT, selector)
        while not rect and time.monotonic() < deadline:
            self.page.wait_for_timeout(32)
            rect = self.page.evaluate(HIT, selector)
        # The HUD and the QA sample refresh at different times. If a hit
        # pushed us out of a pad, let the combat loop approach it again.
        if not rect and self.s.get('battle') and selector == '#context button':
            return None
        require(rect, '按钮不可触及 ' + selector)
        return rect

    def touch(self, kind, points, label):
        self.cdp.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=points))
        self.log_input(kind, dict(target=label, points=points))

    def tap(self, selector, label):
        r = self.center(selector)
        if not r:
            return
        contact = dict(x=r['x'], y=r['y'], id=1)
        self.touch('touchStart', [self.stick, contact] if self.stick else [contact], label)
        # In Chromium, an explicit contact on touchEnd releases that finger alone.
        self.touch('touchEnd', [contact] if self.stick else [], label)

    def press(self, key):
        # On a slower device the last sample before the first tap can predate
        # take-off. Opening the wing too low makes us land back on the cliff.
        if key == 'Space' and self.s['mode'] == 'air':
            top = self.platforms[1]['top']
            self.wait(lambda q: q['mode'] == 'air' and q['y'] >= top + 1.2, '确认离开风口台面', 2)
            self.mark('open-wing', clearance=round(self.s['y'] - top, 3))
        if key.isdigit():
            self.hold()
            self.tap(f'#quickParty button:nth-child({key})', 'party-' + key)
        else:
            act = ACTIONS[key]
            self.tap('#context button' if act == 'use' else f'[data-act="{act}"]', act)

    def move(self, angle, scale=1):
        r = self.pad['width'] * .42 * scale
        finger = dict(id=0, x=self.pad['x'] + math.sin(angle)*r, y=self.pad['y'] - math.cos(angle)*r)
        if self.stick and math.hypot(self.stick['x']-finger['x'], self.stick['y']-finger['y']) < .55:
            return
        self.touch('touchMove' if self.stick else 'touchStart', [finger], 'move')
        self.stick = finger

    def hold(self, keys=''):
        if keys:
            self.move({'w': 0, 'wd': math.pi/4}[keys])
        elif self.stick:
            self.touch('touchEnd', [], 'move')
            self.stick = None

    def steer(self, goal, sprint=False):
        q = self.s
        if self.running != sprint and q['mode'] == 'ground':
            self.hold()
            self.tap('#sprint', 'sprint')
            self.running = self.page.evaluate("document.querySelector('#sprint').classList.contains('active')")
        yaw = math.atan2(goal['x'] - q['x'], goal['z'] - q['z']) - q['cameraYaw']
        scale = 1 if q['battle'] or q['mode'] != 'ground' else min(1, dist(q, goal) / .85)
        self.move(yaw, scale)

    def look(self, dx, dy):
        self.hold()
        w, h = (self.report['viewport'][axis] for axis in ('width', 'height'))
        before = self.s['cameraYaw']
        for i in range(7):
            p = dict(id=0, x=w*.5+dx*(i/6-.5), y=h*.45+dy*(i/6-.5))
            self.touch('touchStart' if i == 0 else 'touchMove', [p], 'camera')
        self.touch('touchEnd', [], 'camera')
        self.wait(lambda s: abs(s['cameraYaw']-before) > .1, '镜头拖动')
        self.mark('camera', before=before, after=self.s['cameraYaw'])

    def reveal_action(self, name):
        """Scroll the actual sheet when a short landscape viewport clips its button."""
        self.report.setdefault('initialPanel', {})[name] = self.page.evaluate("""() => {
          const panel = document.querySelector('#panel .sheet')
          const button = document.querySelector('#panelBody .primary')
          const r = button.getBoundingClientRect(), b = panel.getBoundingClientRect()
          return {top:r.top, bottom:r.bottom, scrollTop:panel.scrollTop,
                  visible:r.top >= Math.max(0,b.top) && r.bottom <= Math.min(innerHeight,b.bottom),
                  hit:button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}
        }""")
        for _ in range(3):
            if self.page.evaluate(HIT, '#panelBody .primary'):
                return
            rect = self.page.locator('#panel .sheet').bounding_box()
            require(rect, '未显示结算面板')
            self.mark(name + '-swipe', photo=True, rect=rect)
            for i in range(8):
                p = dict(id=0, x=rect['x'] + rect['width']*.6,
                         y=rect['y'] + rect['height']*(.85 - i*.1))
                self.touch('touchStart' if i == 0 else 'touchMove', [p], 'sheet')
                self.page.wait_for_timeout(22)
            self.touch('touchEnd', [], 'sheet')
            self.page.wait_for_timeout(420)
        self.center('#panelBody .primary')

    def finale(self):
        require(set(self.s['stones']) == {'crag', 'grove', 'wind'} and
                set(self.s['party']['unlocked']) == FOUNDERS, '三石四人不齐')
        if not self.s['won']:
            # From the eastern orchard the court is off to the left. Drag to frame the guardian.
            self.look(-175, 86)
            self.walk(dict(x=5, z=418), 2)
        self.wait(lambda s: s['won'] and 'boss' in s['fallen'] and self.panel, '首领胜利面板')
        primary = self.page.locator('#panelBody .primary')
        require(primary.inner_text() == '去敲饭铃', '胜利后缺少饭铃指引')
        self.reveal_action('victory')
        self.mark('victory', True, panel=self.page.locator('#panel').inner_text())
        self.tap('#panelBody .primary', 'continue')
        self.wait(lambda s: not self.panel and not s['battle'], '退出胜利面板')
        self.look(175, -86)
        self.use('chest5')
        self.use('bell', True)
        self.use('table', True)
        start = self.s['time']
        for i in range(1, 6):
            self.wait(lambda s: s['meal'] and s['time'] > start + 3.8 * i + .65, '晚饭对话', 15)
            self.mark('dinner-' + str(i), True, line=self.page.locator('#speech').inner_text())
        self.wait(lambda s: not s['meal'] and self.panel, '结局面板', 15)
        require(self.s['supper']['dinner'], '结局未写入存档')
        self.verify_credits(primary)
        self.reveal_action('credits')
        self.mark('credits', True, panel=self.page.locator('#panel').inner_text(), supper=self.s['supper'])
        old = self.s
        self.open(reload=True)
        require(self.report['loads'][0]['sha256'] == self.report['loads'][1]['sha256'], '刷新时构建变化')
        require(self.stick is None, '退出时仍有摇杆触点')
        self.verify_reload(old)

    def play(self):
        super().play(family=False)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--android', action='store_true')
    parser.add_argument('--adb', default='adb')
    args = parser.parse_args()
    device = avd_info(args.adb) if args.android else None
    with sync_playwright() as pw:
        if device:
            browser = pw.chromium.connect_over_cdp('http://127.0.0.1:9227')
        else:
            browser = pw.chromium.launch(executable_path=CHROME, args=['--enable-gpu', '--use-angle=d3d11'])
        game = TouchCampaign(browser, device)
        try:
            game.play()
        finally:
            game.close()
            if not device:
                browser.close()


if __name__ == '__main__':
    main()
