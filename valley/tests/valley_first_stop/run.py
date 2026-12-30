"""Chrome first stop. Run from valley/ with python -B tests/valley_first_stop/run.py."""
import argparse
import hashlib
import json
import math
import os
import shutil
import sys
import time
import uuid
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
import controls

if hasattr(sys.stdout,'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

ROOT = Path(__file__).resolve().parents[3]
TEMP = ROOT / 'valley/node_modules/.starfall/browser-walk'
OUT = ROOT / 'verification/valley/unified-1/first-stop'
CHROME = os.environ.get('ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
ROUTES = 'trail tide loom trace wind rail watch toll'.split()
MODES = ROUTES[:-1] + ['carry']
READ = """() => {
 const q = JSON.parse(document.getElementById('playState').textContent)
 return {x:q.x,z:q.z,near:q.near,cameraYaw:q.cameraYaw,frame:q.frame,field:q.field,
         model:q.model,intro:q.supper.intro,graphics:q.graphics,version:q.worldVersion,
         record:q.voyage.record,mark:q.voyage.pageMark,revision:q.revision,
         hud:['goalTitle','goalHint','taskAction'].map(id=>document.getElementById(id).innerText)}
}"""


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


class Walk:
    def __init__(self, browser, args):
        self.slot = 'first-' + uuid.uuid4().hex[:12]
        self.path = TEMP / self.slot
        self.evidence = args.evidence
        self.path.mkdir(parents=True)
        viewport = dict(width=1366, height=768)
        self.context = browser.new_context(viewport=viewport)
        self.page = None
        self.held = set()
        self.s = {}
        self.began = time.monotonic()
        self.url = f'http://127.0.0.1:{args.port}/game/adventure.html?trial=play&slot=' + self.slot
        self.actions = []
        self.events = []
        self.errors = []
        self.shots = set()
        self.report = dict(url=self.url, chrome=browser.version, loads=[], shots=[], navigation=[],
                           events=self.events, errors=self.errors, inputs=self.actions, passed=False,
                           started=time.strftime('%Y-%m-%dT%H:%M:%S%z'), routes=ROUTES, modes=MODES,
                           method='独立空档，正常时钟，Playwright 键鼠，已知路线，读取 #playState 与任务栏，不写入游戏状态。',
                           limits='桌面版自动键盘。跳过部分朗读等待，无法代表真人试玩速度、手机或其他站点。',
                           driver=self.sources(), viewport=viewport)

    @staticmethod
    def sources():
        return {f.name:digest(f.read_bytes()) for f in Path(__file__).parent.glob('*.py')}

    def elapsed(self):
        return round(time.monotonic()-self.began, 3)

    def log(self, kind, **values):
        row = dict(at=self.elapsed(), kind=kind, **values)
        print(json.dumps(row, ensure_ascii=False), flush=True)
        self.events.append(row)

    def read(self):
        self.s = self.page.evaluate(READ)
        require(self.page.url == self.url, '页面发生跳转')
        return self.s

    def capture(self, name):
        if name in self.shots:
            return
        self.shots.add(name)
        shot = self.path / (name + '.jpg')
        self.page.screenshot(path=shot, quality=86)
        self.report['shots'].append(dict(name=name, at=self.elapsed(), state=self.s, sha256=digest(shot.read_bytes())))

    def open(self):
        if self.page:
            self.page.close()
        p = self.page = self.context.new_page()
        p.on('framenavigated', lambda f: self.report['navigation'].append(f.url) if f == p.main_frame else None)
        p.on('pageerror', lambda e: self.errors.append(str(e)))
        p.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        responses = {}
        required = ('adventure.html', 'valley.js', 'valley.json', 'valley.css')

        def response(r):
            if r.status >= 400:
                self.errors.append(f'{r.status} {r.url}')
            name = urlsplit(r.url).path.rsplit('/', 1)[-1]
            if name in required:
                responses[name] = r
        p.on('response', response)
        p.goto(self.url, timeout=90000)
        p.wait_for_function("() => JSON.parse(document.querySelector('#playState')?.textContent || '{}').model", timeout=90000)
        hashes = {}
        for name in required:
            r = responses[name]
            hashes[name] = digest(r.body()) if r.status != 304 else self.report['loads'][0][name]
        self.report['loads'].append(hashes)
        require(hashes == self.report['loads'][0], '重开后游戏文件改变')
        p.wait_for_timeout(700)
        q = self.read()
        require(q['version'] == '1.0', q.get('version'))
        self.log('open', sha=hashes['valley.js'], record=q['record'], hud=q['hud'], goal=q['field'].get('goal'))

    def hold(self, keys=''):
        for k in sorted(self.held - set(keys)):
            self.page.keyboard.up(k)
            self.actions.append([self.elapsed(), 'up', k])
        for k in sorted(set(keys)-self.held):
            self.page.keyboard.down(k)
            self.actions.append([self.elapsed(), 'down', k])
        self.held = set(keys)

    def hit(self, key):
        self.page.keyboard.press(key)
        self.actions.append([self.elapsed(), 'press', key])

    def approach(self, site, points):
        for x, z in points:
            start = self.elapsed()
            while True:
                q = self.read()
                dx, dz = x-q['x'], z-q['z']
                if q.get('near') == site or math.hypot(dx, dz) < .56:
                    break
                require(self.elapsed()-start < 15, f'步行卡住 {site} {x} {z} {q["x"]} {q["z"]}')
                angle = math.atan2(dx, dz)-q['cameraYaw']
                self.hold(('w','wd','d','ds','s','sa','a','aw')[round(angle*4/math.pi)%8])
                self.page.wait_for_timeout(48)
        self.hold()
        self.page.wait_for_timeout(340)
        q = self.read()
        self.log('walk', target=site, near=q.get('near'), x=q['x'], z=q['z'])
        require(q.get('near') == site, q.get('near'))
        self.capture(site)
        self.hit('f')
        self.page.wait_for_timeout(520)

    def play(self):
        self.open()
        require(self.s['record']['legs'] == self.s['record']['answers'] == 0 and not self.s['intro'], '不是空档')
        require(self.s['field']['goal']=='table', self.s)
        self.capture('spawn')
        self.approach('table', [(5.5,-40)])
        q = self.read()
        require(q['intro'] and q['field']['goal']=='story-1', q)
        self.capture('fifth-bowl')
        self.approach('story-1', [(6,-41), (14,-36), (23.5,-29.75)])
        anchor = (self.s['x'], self.s['z'])
        phases, visited, pilot, last, last_tick = [], [], None, None, -1
        while self.elapsed() < 950:
            q = self.read()
            where = q['field'].get('location')
            if not where:
                break
            require(where == 'story-1' and (q['x'],q['z']) == anchor, '离开首站或基础角色意外位移')
            a = q['field']['activity']
            phase = a.get('phase')
            if not phase or a['pending']:
                self.page.wait_for_timeout(65)
                continue
            require(not a['review'] and phase not in ('retry','conflict','locked','memory'), a)
            if phase == 'course':
                r = a['run']
                require(not r['paused'], r)
                if not r['ready'] or r['ticks']==last_tick:
                    self.page.wait_for_timeout(22)
                    continue
                if not pilot:
                    require(r['station']==1 and a['station']==1, '站点改变')
                    require(r['route'] == ROUTES[len(visited)] and r['index'] == len(visited), r)
                    require(q['record']['legs'] == len(visited), '先前路段没有记录')
                    visited.append(r['route'])
                    self.log('start', route=r['route'], mode=MODES[r['index']], record=q['record'])
                    phases.append(phase)
                    pilot = controls.Pilot()
                last_tick = r['ticks']
                if r['status'] == 'playing':
                    pilot.drive(self, r)
                    if last_tick > 270:
                        self.capture(f"{len(visited)}-{MODES[r['index']]}")
                    if last_tick > 1360:
                        self.capture(f"{len(visited)}-{MODES[r['index']]}-late")
                self.page.wait_for_timeout(25)
            else:
                self.hold()
                pilot = None
                last_tick = -1
                if phase != last:
                    phases.append(phase)
                    self.log(phase, text=a['text'], next=a.get('next'), record=q['record'])
                    self.page.wait_for_timeout(540)
                    self.capture(phase + ('-'+str(len(visited)+1) if phase=='crossing' else ''))
                require(phase=='choice' or a.get('next'), a)
                self.hit('1' if phase=='choice' else 'f')
                self.page.wait_for_timeout(330)
            last = phase
        self.hold()
        require(ROUTES == visited and all(x in phases for x in ['choice','reply','letter']), phases)
        self.page.wait_for_timeout(1200)
        back = self.read()
        self.capture('return-to-valley')
        require(not back['field'].get('location') and (back['x'], back['z']) == anchor, back)
        require(back['record']['legs']==8 and back['record']['answers']==1, back)
        marks = back['mark']['result']
        require(len(marks)==8 and back['mark']['reply']==1 and not back['mark'].get('pendingReply'), back)
        require(all(m['frames']>0 and 1<=m['stars']<=3 for m in marks), marks)
        require(all(sum(m[k] for m in marks)==back['record'][k] for k in ['frames','stars']), marks)
        self.log('back', record=back['record'], hud=back['hud'], goal=back['field'].get('goal'))
        self.open()
        self.capture('reopened')
        require(self.s['record']==back['record'] and self.s.get('mark')==back.get('mark'), self.s)
        require(self.s['field']['goal']==back['field']['goal']=='chest0', self.s)
        require(self.s['hud'][0] == back['hud'][0] and '信' in self.s['hud'][0], self.s)
        require(math.hypot(self.s['x']-anchor[0],self.s['z']-anchor[1])<.01, self.s)
        self.inspect_goal(back['hud'][0])
        require(self.report['navigation']==[self.url,self.url] and len(self.context.pages)==1, '出现额外页面')
        require(not self.errors, self.errors)
        require(self.report['driver']==self.sources(), '测试途中驱动文件发生变化')
        self.report.update(passed=True, phases=phases, record=self.s['record'], goal=self.s['field']['goal'],
                           results=dict(zip(MODES, marks)), answer=back['mark']['reply'])
        self.log('PASS', seconds=self.elapsed(), record=self.s['record'])

    def inspect_goal(self, title):
        self.hit('m')
        button = self.page.locator('.ink-goals [data-map=goal]')
        button.wait_for(timeout=9000)
        require(title in button.inner_text(), '地图摘要与主线任务不同')
        self.page.wait_for_timeout(800)
        self.read()
        self.capture('next-map')
        button.click()
        self.actions.append([self.elapsed(), 'click', '主线'])
        self.page.wait_for_timeout(950)
        chart = self.read()['field']['chart']
        self.capture('next-goal')
        self.log('map', focus=chart.get('focus'), title=title)
        require(chart.get('open') and chart.get('focus')=='chest0', chart)
        self.report['mapFocus'] = chart['focus']

    def finish(self):
        self.report['seconds'] = self.elapsed()
        (self.path / 'report.json').write_text(json.dumps(self.report, ensure_ascii=False, indent=1)+'\n', encoding='utf8')
        self.context.close()
        if self.evidence and self.report['passed']:
            print(shutil.copytree(self.path, OUT / self.slot))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8765, help='本机游戏服务端口，默认 8765')
    parser.add_argument('--evidence', action='store_true', help='通过后将报告及截图复制到 verification/valley/unified-1/first-stop')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=['--enable-gpu','--use-angle=d3d11'])
        walk = Walk(browser, args)
        print(walk.path)
        try:
            walk.play()
        except Exception as exc:
            walk.report['failure'] = str(exc)
            if walk.page and not walk.page.is_closed():
                walk.capture('failure')
            print(json.dumps(walk.s, ensure_ascii=False))
            raise
        finally:
            walk.finish()
            browser.close()
