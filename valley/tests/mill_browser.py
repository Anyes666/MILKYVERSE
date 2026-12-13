"""Isolated browser checkpoints with real keyboard, mouse and touch inputs."""
from __future__ import annotations
import argparse
import hashlib
import json
import math
import os
import time
from playwright.sync_api import sync_playwright
from field_browser import BASE, ROOT, SEED, Field

ORIGIN = 'http://127.0.0.1:8769/game/'
BOWLS = [(-187, 82), (-179, 82), (-179, 90)]
SOLUTION = [1, 0, 3]


class Mill(Field):
    def __init__(self, pw, args):
        self.args = args
        self.dir = BASE / 'mill' / ('touch' if args.touch else 'desktop')
        self.dir.mkdir(parents=True, exist_ok=True)
        self.browser = pw.chromium.launch(
            executable_path=os.getenv('ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe'),
            args=['--enable-gpu', '--use-angle=d3d11'])
        viewport = {'width': 844, 'height': 390} if args.touch else {'width': 1280, 'height': 720}
        self.ctx = self.browser.new_context(viewport=viewport, has_touch=args.touch, is_mobile=args.touch)
        self.page = self.ctx.new_page()
        self.touch_session = self.ctx.new_cdp_session(self.page) if args.touch else None
        self.held, self.point_down, self.snapshots, self.errors = set(), False, {}, []
        self.page.on('pageerror', lambda e: self.errors.append(e.stack or str(e)))
        self.page.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        self.page.on('response', lambda r: self.errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        self.report = dict(
            method='预置磨坊检查点，进入后使用真实按键、鼠标、摇杆和触屏按钮',
            input='touch' if args.touch else 'keyboard-mouse', browser=self.browser.version,
            viewport=viewport, quality=args.quality, origin=ORIGIN,
            bundle=hashlib.sha256((ROOT/'valley/node_modules/.mill-preview/game/runtime/valley.js').read_bytes()).hexdigest(),
            captures=self.snapshots, errors=self.errors)

    def close(self):
        (self.dir / 'checks.json').write_text(json.dumps(self.report, ensure_ascii=False, indent=2), encoding='utf8')
        self.browser.close()

    def seed(self, name, x, z, actor='mouse', **save):
        self.page.goto(ORIGIN)
        self.slot = name + '-' + str(time.time_ns())
        state = dict(mapRevision=2, seconds=60, checkpoint=dict(x=x, z=z),
                     supper=dict(intro=True), opened=['chest0'],
                     party=dict(unlocked=['frog', 'mouse'], order=['frog', 'mouse'], active=actor))
        state.update(save)
        self.page.evaluate(SEED, [self.slot, state])
        self.page.goto(ORIGIN+f'?trial=play&slot={self.slot}&quality={self.args.quality}&fps=60')
        self.ready()
        self.wait(f"q.character==='{actor}'")
        self.frame_view(-.52, .25)

    def frame_view(self, yaw, pitch):
        if not self.args.touch:
            self.drag(yaw, pitch)
            return
        x, y = 485, 162
        dx, dy = yaw/.006, pitch/.004
        for i in range(8):
            sample = [{'x': x+dx*(i/7-.5), 'y': y+dy*(i/7-.5), 'id': 9}]
            self.touch_session.send('Input.dispatchTouchEvent', {
                'type': 'touchMove' if i else 'touchStart', 'touchPoints': sample})
        self.touch_session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

    def save_frame(self, name):
        state = self.q()
        self.snap(name)
        self.snapshots[name].update(
            bowls=state['supper']['spouts'],
            context=self.page.locator('#context span').text_content(),
            clue=self.page.locator('#taskAction').text_content())

    def side(self, i, side):
        x, z = BOWLS[i]
        dx, dz = math.sin(side*math.pi/2), math.cos(side*math.pi/2)
        self.walk(x+2.04*dx+.79*dz, z+2.04*dz-.79*dx, .46)
        self.wait(f"q.near==='spout{i}'&&q.mode==='ground'&&!q.busy")

    def check_bowls(self, expected):
        self.wait('JSON.stringify(q.supper.spouts)==='+json.dumps(json.dumps(expected, separators=(',', ':'))))

    def manual(self):
        self.seed('mill-manual', -185.7, 78.8)
        assert self.page.locator('#audioBtn').get_attribute('aria-label') == '开启环境声'
        self.save_frame('01-approach')
        self.side(0, 3)
        self.page.locator('#context span').filter(has_text='朝西').wait_for()
        self.use()
        self.check_bowls([3, 3, 1])
        self.save_frame('02-wrong-way')
        for _ in range(2):
            self.use()
        self.check_bowls([3, 3, 1])
        self.side(0, 1)
        self.page.locator('#context span').filter(has_text='朝东').wait_for()
        self.save_frame('03-east-handle')
        self.use()
        self.check_bowls([1, 3, 1])
        self.save_frame('04-first-channel')
        self.page.reload()
        self.ready()
        self.check_bowls([1, 3, 1])
        self.side(1, 0)
        self.use()
        self.check_bowls([1, 0, 1])
        self.side(2, 3)
        self.use()
        self.check_bowls(SOLUTION)
        self.frame_view(-.96-self.q()['cameraYaw'], .04)
        self.page.wait_for_timeout(500)
        self.save_frame('05-water-to-wheel')
        self.page.reload()
        self.ready()
        self.check_bowls(SOLUTION)
        self.report['manualReloaded'] = self.q()['supper']['spouts']

    def skill(self):
        self.seed('mill-skill', -187.4, 79.7, actor='frog')
        self.wait("q.near==='spout0'&&!q.busy&&!q.ability")
        if self.args.touch:
            self.tap('[data-act=wave]')
        else:
            self.key('e')
        self.check_bowls([1, 3, 1])
        self.save_frame('06-frog-skill')
        self.report['frogSkill'] = self.q()['supper']['spouts']

    def legacy(self):
        self.seed('mill-legacy', -182.5, 88.8, stones=['crag'], rift=True, fallen=['warden'])
        self.check_bowls(SOLUTION)
        self.report['legacyWithCrag'] = self.q()['supper']['spouts']

    def run(self):
        try:
            self.manual()
            self.skill()
            self.legacy()
            assert not self.errors, self.errors
            self.report['passed'] = True
        except Exception as exc:
            self.report['passed'] = False
            self.errors.append(str(exc))
            self.save_frame('error')
            raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--touch', action='store_true')
    parser.add_argument('--quality', choices=['low', 'medium', 'high'], default='high')
    args = parser.parse_args()
    with sync_playwright() as playwright:
        mill = Mill(playwright, args)
        try:
            mill.run()
        finally:
            mill.close()
