"""Walk from the camp checkpoint to the bowl in isolated desktop and touch Chrome.

Run from valley/ using python -B tests/porcelain_camp.py.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
import subprocess
import time
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

from reunion_browser import DB as REUNION_DB, REPO, ROOT, VALLEY

DB = REUNION_DB.replace('reunion-', 'porcelain-')
EVIDENCE = REPO / 'verification/valley/starfall/碗底小车站/营地'
TEMP = VALLEY / 'node_modules/.starfall/pocket-walk'
STATE = 'JSON.parse(document.querySelector("#playState")?.textContent || "{}")'
TABLE_HINT = '看看第五只碗'
BOWL_HINT = '细看碗底小车站'
CAMP = (3, -44)
CORNER = (4.18, -41.03)
DINNER_FRONT = (6.05, -40.85)
KEYS = ('w', 'wd', 'd', 'ds', 's', 'sa', 'a', 'aw')


def position(state):
    return [round(state[key], 4) for key in 'xyz']


def distance(state, goal):
    return math.hypot(goal[0] - state['x'], goal[1] - state['z'])


class Camp:
    def __init__(self, browser, row, out, touch=False):
        self.row = row
        self.out = out
        self.touch = touch
        self.keys = set()
        self.last_stick = None
        w, h = (844, 390) if touch else (1280, 720)
        self.context = browser.new_context(
            viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch,
        )
        self.page = self.context.new_page()
        self.page.set_default_timeout(12000)
        self.cdp = self.context.new_cdp_session(self.page) if touch else None
        self.prompt = self.page.locator('#context button')
        self.slot = 'porcelain-' + uuid4().hex[:20]
        self.url = ROOT + 'adventure.html?trial=play&quality=' + ('low' if touch else 'high') + '&slot=' + self.slot
        self.row.update(viewport=[w, h], input='touchscreen' if touch else 'keyboard', errors=[])
        self.page.on('pageerror', lambda exc: self.row['errors'].append(str(exc)))
        self.page.on('console', self.console)
        self.page.on('response', self.response)

    def console(self, msg):
        if msg.type == 'error' or (msg.type == 'warning' and '碗底小车站' in msg.text):
            self.row['errors'].append(msg.text)

    def response(self, response):
        if response.status >= 400:
            self.row['errors'].append(f'{response.status} {response.url}')
        if '/runtime/valley.js?' in response.url and response.ok:
            self.row['runtime'] = hashlib.sha256(response.body()).hexdigest()

    def ready(self):
        self.wait('s.model === "frog" && s.visibleActors.includes("frog") && s.frame > 8', 55000)
        expect(self.page.locator('#hud')).to_be_visible()
        if self.touch:
            expect(self.page.locator('#movePad')).to_be_visible()

    def start(self, fixture=None):
        self.page.goto(self.url, wait_until='domcontentloaded')
        self.ready()
        assert self.page.evaluate(DB, [self.slot, None]) is None, 'QA slot was not blank'
        assert self.read()['voyage']['revision'] == 0
        if fixture:
            save = fixture['save']
            assert self.page.evaluate(DB, [self.slot, save]) == 'main'
            self.page.reload(wait_until='domcontentloaded')
            self.ready()
            self.wait(f's.voyage.revision === {save["voyage"]["revision"]}')
        state = self.read()
        expected = fixture['save']['checkpoint'] if fixture else dict(x=CAMP[0], z=CAMP[1])
        assert distance(state, (expected['x'], expected['z'])) < .05
        self.row['start'] = position(state)

    def read(self):
        return self.page.evaluate('() => ' + STATE)

    def wait(self, expression, ms=12000):
        self.page.wait_for_function(f'() => {{ const s = {STATE}; return ({expression}); }}', timeout=ms)

    def key_move(self, keys=''):
        desired = set(keys)
        for key in sorted(self.keys - desired):
            self.page.keyboard.up(key)
        for key in sorted(desired - self.keys):
            self.page.keyboard.down(key)
        self.keys = desired

    def touch_event(self, kind, x=None, y=None):
        points = [] if x is None else [{'x': x, 'y': y, 'id': 3, 'radiusX': 2, 'radiusY': 2, 'force': 1}]
        self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})

    def stick_move(self, angle, gain):
        box = self.page.locator('#movePad').bounding_box()
        x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        r = box['width'] * .42 * gain
        next_stick = (round(x + math.sin(angle) * r), round(y - math.cos(angle) * r))
        if self.last_stick is None:
            self.touch_event('touchStart', x, y)
        if next_stick != self.last_stick:
            self.touch_event('touchMove', *next_stick)
            self.last_stick = next_stick

    def stop(self):
        if self.touch and self.last_stick is not None:
            self.touch_event('touchEnd')
            self.last_stick = None
        if not self.touch:
            self.key_move()

    def walk(self, goal, radius=.31):
        start = self.read()
        deadline = time.monotonic() + 12
        try:
            state = start
            while distance(state, goal) > radius:
                if time.monotonic() > deadline:
                    raise AssertionError(f'cannot walk to {goal}, stopped at {position(state)}')
                angle = math.atan2(goal[0] - state['x'], goal[1] - state['z']) - state['cameraYaw']
                keys = KEYS[round(angle * 4 / math.pi) % 8]
                if self.touch:
                    self.stick_move(angle, .70 if distance(state, goal) > .75 else .42)
                elif radius < .25 and distance(state, goal) < .8:
                    self.stop()
                    self.page.keyboard.press(keys[0], delay=24)
                    self.wait(f's.time > {state["time"] + .06}', 2500)
                else:
                    self.key_move(keys)
                self.wait(f's.frame > {state["frame"]}', 2500)
                state = self.read()
        finally:
            self.stop()
        self.wait(f's.time > {state["time"] + .36}')
        self.row.setdefault('walk', []).append({'from': position(start), 'to': position(self.read()), 'goal': goal})

    def using(self):
        if self.touch:
            self.prompt.tap()
        else:
            self.page.keyboard.press('f')

    def expect_prompt(self, hint):
        expect(self.prompt).to_be_visible()
        expect(self.prompt.locator('span')).to_have_text(hint)

    def snap(self, name):
        self.page.screenshot(path=self.out / (name + '.jpg'), quality=92)


def inspect_station(camp, fixture, prefix):
    camp.expect_prompt(BOWL_HINT)
    before = camp.read()
    assert before.get('near') == 'porcelain'
    camp.snap(prefix + '-桌角提示')
    camp.using()
    camp.wait('s.voyage.open && s.voyage.page === "miniatures" && s.voyage.miniature?.station === 1')
    mini = camp.page.locator('#voyage .vd-miniature')
    expect(mini.locator('.vd-po-head h2')).to_have_text('碗底小车站')
    expect(mini.locator('.vd-rail button')).to_have_count(1)
    expect(mini.locator('.vd-rail button')).to_have_attribute('aria-pressed', 'true')
    exhibit = fixture['exhibit']
    expect(mini.locator('.vd-po-page h2')).to_have_text(exhibit['token'])
    expect(mini.locator('.vd-po-page p')).to_have_text(exhibit['letter']['text'])
    expect(mini.locator('.vd-po-page > div')).to_contain_text(exhibit['letter']['who'])
    canvas = mini.locator('canvas')
    expect(canvas).to_be_visible()
    expect(mini.locator('.vd-po-stage > i')).to_be_hidden()
    camp.page.wait_for_function('document.querySelector(".vd-po-stage canvas")?.width > 300')
    camp.page.wait_for_timeout(350)
    camp.snap(prefix + '-第一站留念')
    entry = camp.read()
    close = mini.get_by_role('button', name='收起小车站')
    if camp.touch:
        close.tap()
    else:
        close.click()
    camp.wait(f'!s.voyage.open && s.time > {entry["time"] + .16}')
    after = camp.read()
    assert math.dist(position(before), position(after)) < .06, (position(before), position(after))
    assert after['voyage']['revision'] == before['voyage']['revision']
    saved = camp.page.evaluate(DB, [camp.slot, None])
    assert saved['voyage']['pages']['1']['reply'] == exhibit['choice']
    camp.row.update(reply=exhibit['choice'], token=exhibit['token'], writer=exhibit['letter']['who'],
                    openAt=position(before), closeAt=position(after), letterUnchanged=True)


def bowl(camp, fixture):
    camp.start(fixture)
    prefix = '横屏' if camp.touch else '桌面'
    camp.snap(prefix + '-回营默认')
    camp.walk(CORNER)
    inspect_station(camp, fixture, prefix)
    camp.walk(DINNER_FRONT, .43)
    camp.expect_prompt(TABLE_HINT)
    assert camp.read().get('near') == 'table'
    camp.using()
    camp.wait('!s.voyage.open && s.supper.intro')
    expect(camp.page.locator('#speech')).to_contain_text('四只小的，一只大的')
    camp.row['oldTableWorks'] = True


def blank(camp):
    camp.start()
    camp.walk(CORNER)
    state = camp.read()
    assert state.get('near') != 'porcelain'
    neg = camp.page.locator('#context:visible').get_by_text(BOWL_HINT, exact=True)
    expect(neg).to_have_count(0)
    camp.snap('桌面-新档桌角')
    camp.using()
    camp.wait(f'!s.voyage.open && s.time > {state["time"] + .26}')
    camp.row.update(near=state.get('near'), noStation=True)


def dinner(camp, fixture):
    camp.start(fixture)
    state = camp.read()
    assert state['supper']['invited'] and not state['supper']['dinner']
    assert math.hypot((state['x'] - CORNER[0]) / .73, (state['z'] - CORNER[1]) / .76) < 1
    camp.expect_prompt('敲碗开饭')
    assert camp.read().get('near') == 'table'
    camp.snap('桌面-开饭提示优先')
    camp.walk((3.72, -40.83), .13)
    inspect_station(camp, fixture, '待开饭')
    camp.walk((4.29, -40.83), .15)
    camp.expect_prompt('敲碗开饭')
    assert camp.read().get('near') == 'table'
    camp.using()
    camp.wait('s.meal && !s.voyage.open')
    camp.snap('桌面-实际开饭')
    camp.row['mealStarted'] = True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cases', nargs='+', choices=['desktop', 'touch', 'blank', 'dinner'],
                        default=['desktop', 'touch', 'blank', 'dinner'])
    args = parser.parse_args()
    plan = json.loads(subprocess.check_output(['node', 'tests/porcelain_camp.mjs'], cwd=VALLEY, encoding='utf8'))
    stamp = datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%fZ')
    out = TEMP / stamp
    out.mkdir(parents=True)
    report = {'date': stamp, 'save': '独立 Chrome context 的临时 IndexedDB 测试槽',
              'preconditions': '第一站答复合成。开饭用钟后返营检查点和所需剧情进度。',
              'cases': {}, 'passed': False}
    print(out, flush=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=[
            '--enable-gpu', '--use-angle=d3d11', '--mute-audio',
            '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
        ])
        report['chrome'] = browser.version
        try:
            for case in args.cases:
                row = report['cases'][case] = {}
                camp = Camp(browser, row, out, touch=case == 'touch')
                try:
                    if case in ('desktop', 'touch'):
                        bowl(camp, plan[case])
                    elif case == 'blank':
                        blank(camp)
                    else:
                        dinner(camp, plan[case])
                    assert not row['errors'], row['errors']
                    row['passed'] = True
                    print(case, 'PASS', flush=True)
                except Exception as exc:
                    row['failure'] = str(exc)
                    row['state'] = camp.read()
                    camp.snap(case + '-failure')
                    raise
                finally:
                    camp.context.close()
            assert len({row['runtime'] for row in report['cases'].values()}) == 1
            report['passed'] = True
        finally:
            (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')
            browser.close()
    if set(args.cases) == {'desktop', 'touch', 'blank', 'dinner'}:
        EVIDENCE.mkdir(parents=True, exist_ok=True)
        for name in ('桌面-回营默认', '桌面-桌角提示', '桌面-第一站留念', '横屏-桌角提示',
                     '横屏-第一站留念', '桌面-新档桌角', '桌面-开饭提示优先',
                     '待开饭-桌角提示', '桌面-实际开饭'):
            (EVIDENCE / (name + '.jpg')).write_bytes((out / (name + '.jpg')).read_bytes())
        (EVIDENCE / 'report.json').write_bytes((out / 'report.json').read_bytes())


if __name__ == '__main__':
    main()
