"""Drive a fresh, unrecruited party through the real-time Chrome rain courses."""

import argparse
import hashlib
import json
import math
import time
import uuid
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'verification/valley/starfall/course'
TEMP = ROOT / 'valley/node_modules/.starfall/course-check'
ORIGIN = 'http://127.0.0.1:8765/game/?trial=play&quality=high&event=rain&slot=rain-'
PROFILES = json.loads((ROOT / 'valley/art/party-moves.json').read_text('utf8'))
CAST = ['sunny', 'eve', 'verna', 'peach', 'aster', 'shiori', 'mio', 'milu', 'serenna']
CHECK = ['party', 'character', 'visibleActors', 'model', 'fruit', 'opened', 'fallen',
         'stones', 'supper', 'won', 'lantern', 'hp', 'x', 'y', 'z']


def check(ok, message):
    if not ok:
        raise AssertionError(message)


class Course:
    def __init__(self, browser, touch, fps=None):
        self.touch = touch
        self.fps=fps
        self.mode = 'touch' if touch else 'keyboard'
        self.out = TEMP / (self.mode + '-' + uuid.uuid4().hex[:8])
        self.out.mkdir(parents=True)
        self.page = browser.new_page(viewport=dict(width=960, height=540), has_touch=touch)
        self.page.set_default_timeout(20000)
        self.cdp = self.page.context.new_cdp_session(self.page) if touch else None
        self.held = set()
        self.finger = None
        self.resources = {}
        self.errors = []
        self.report = dict(input=self.mode, fpsLimit=self.fps, chrome=browser.version, viewport=self.page.viewport_size,
                           driver=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                           method='独立空白槽，按 #playState 已知路线实时输入，未修改时间、随机数或存档。',
                           loads=[], trials=[], errors=self.errors)
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        self.page.on('response', self.response)
        self.menu = self.page.locator('#starMenu')

    def response(self, r):
        path = urlsplit(r.url).path
        if r.status >= 400:
            self.errors.append(f'{r.status} {path}')
        if path in ('/game/runtime/valley.js', '/game/valley.css', '/game/assets/valley.json'):
            self.resources[path] = r

    def read(self):
        self.s = self.page.evaluate("""() => JSON.parse(document.querySelector('#playState')?.textContent || '{}')""")
        return self.s

    def wait(self, condition, timeout=12):
        until = time.monotonic() + timeout
        while not condition(self.read()):
            if time.monotonic() > until:
                raise TimeoutError(str(self.s.get('rain')))
            self.page.wait_for_timeout(18)

    def shot(self, name):
        path = self.out / f'{self.mode}-{name}.jpg'
        self.page.screenshot(path=path, quality=92)
        return path.name

    def open(self, reload=False):
        self.resources.clear()
        if reload:
            self.page.reload(timeout=65000)
        else:
            self.page.goto(ORIGIN + uuid.uuid4().hex[:12] + ('&fps='+str(self.fps) if self.fps else ''), timeout=65000)
        self.menu.locator('.sf-form[data-model=sunny] canvas').wait_for(timeout=60000)
        self.wait(lambda s: s.get('starBook') and s.get('starUI',{}).get('mode')=='normal')
        check(self.s['worldReady'] is False and self.s['model'] is None and self.s['visibleActors']==[], '直达页面误加载山谷')
        assets = {path: hashlib.sha256(r.body()).hexdigest() if r.status != 304
                  else self.report['loads'][-1][path] for path, r in self.resources.items()}
        check(len(assets) == 3, f'资源缺失 {assets}')
        self.report['loads'].append(assets)
        if reload:
            check(self.s['starBook'] == self.book, '重载后追雨奖励改变')
            self.restored()
        else:
            self.base = self.s
            self.book = self.s['starBook']
            check(self.s['party']['unlocked'] == ['frog'] and not self.book['revision'], '需新档')
        self.select('[data-tab=race]')

    def select(self, selector):
        button = self.menu.locator(selector).first
        button.wait_for()
        if self.touch:
            button.tap()
        else:
            for _ in range(32):
                if button.evaluate('b => b === document.activeElement'):
                    break
                self.page.keyboard.press('Tab')
            else:
                raise AssertionError('Tab 无法到达 ' + selector)
            self.page.keyboard.press('Enter')
        self.page.locator('#starMenu[aria-busy=true]').wait_for(state='hidden')

    def restored(self):
        for key in CHECK:
            if key in ('model','visibleActors') and self.s['worldReady']:
                expected = 'frog' if key=='model' else ['frog']
            else:
                expected = self.base[key]
            if self.s[key]!=expected:
                self.report['returnMismatch']=dict(key=key,before=expected,after=self.s[key],at=self.s['time'])
                raise AssertionError(f'返程 {key} 改变，详见 returnMismatch')
        check(not self.s['battle'] and not self.s['rain']['active'], '返程仍在战斗')

    def points(self, action, *fingers):
        self.cdp.send('Input.dispatchTouchEvent', {'type': 'touch' + action, 'touchPoints': list(fingers)})

    def steer(self, yaw=None):
        if self.touch:
            if yaw is None:
                if self.finger:
                    self.points('End')
                    self.finger = None
                return
            x, y, r = self.pad
            pt = dict(id=1, x=round(x + r * math.sin(yaw)), y=round(y - r * math.cos(yaw)))
            if pt != self.finger:
                self.points('Move' if self.finger else 'Start', pt)
                self.finger = pt
            return
        keys = ['w', 'wd', 'd', 'ds', 's', 'sa', 'a', 'aw']
        move = set(keys[round(yaw * 4 / math.pi) % 8]) if yaw is not None else set()
        for key in sorted(self.held - move):
            self.page.keyboard.up(key)
        for key in sorted(move - self.held):
            self.page.keyboard.down(key)
        self.held = move

    def action(self, key):
        self.trial['actions'].append([round(self.s['rain']['seconds'], 2), key])
        if not self.touch:
            self.page.keyboard.press(key)
            return
        button = self.buttons[key]
        if self.finger:
            self.points('Start', self.finger, button)
            # Chromium releases just the specified contact. Keep the stick down.
            self.points('End', button)
        else:
            self.points('Start', button)
            self.points('End')

    def start(self, who, kind):
        self.trial = dict(who=who, kind=kind, shots=[], actions=[], changes=[])
        self.report['trials'].append(self.trial)
        self.name = f'{len(self.report["trials"]):02d}-{who}-{kind}'
        print(self.mode, self.name, flush=True)
        self.select('[data-who=' + who + ']')
        self.menu.locator('.sf-form[data-model=' + who + '] canvas').wait_for()
        self.select('[data-do=start]')
        self.page.locator('#rainStage').wait_for()
        self.wait(lambda s: s['rain']['active'] and s['visibleActors'] == [who] and s['model'] == who)
        check(self.s['party']['order'] == [who] and self.s['character'] == who, '试用阵容错误')
        self.trial['actor'] = self.s['visibleActors']
        if self.touch:
            pad = self.page.locator('#movePad').bounding_box()
            self.pad = (pad['x'] + pad['width']/2, pad['y'] + pad['height']/2, pad['width']*.445)
            self.buttons = {}
            for key, act in [('Shift', 'dodge'), ('e', 'wave'), ('q', 'burst'), ('j', 'attack')]:
                button = self.page.locator('#hud [data-act=' + act + ']')
                rect = button.bounding_box()
                pt = dict(id=2, x=rect['x'] + rect['width']/2, y=rect['y'] + rect['height']/2)
                check(button.evaluate('(b,p) => b.contains(document.elementFromPoint(p.x,p.y))', pt), key)
                self.buttons[key] = pt
        if kind == 'race' and (self.touch or who == 'sunny'):
            self.page.wait_for_timeout(900)
            self.photo('start')

    def photo(self, label):
        self.trial['shots'].append(self.shot(self.name + '-' + label))

    def play(self, who, kind='race'):
        self.start(who, kind)
        fast = kind == 'race'
        t = self.trial
        if fast:
            if self.touch:
                self.page.locator('#sprint').tap()
            else:
                self.page.keyboard.down('t')
        previous = None
        waves, clips = set(), set()
        deadline = time.monotonic() + 145
        while self.read()['rain']['active']:
            check(time.monotonic() < deadline, '游戏时钟停滞')
            s = self.s
            rain = s['rain']
            check(s['model'] == who and s['visibleActors'] == [who], '演员切换异常')
            goal = rain['target'] or rain['mirror']
            d = math.hypot(goal['x'] - s['x'], goal['z'] - s['z'])
            angle = math.atan2(goal['x'] - s['x'], goal['z'] - s['z']) - s['cameraYaw']
            drops, fight = rain['drops'], bool(rain['target'])
            clips.add(s['clip'])
            marker = (drops, fight, rain['score'])
            if marker != previous:
                previous = marker
                t['changes'].append(dict(left=round(rain['seconds'], 2), drops=drops,
                                         combat=fight, score=rain['score'], dash=rain['dashes']))
            if fight and drops not in waves:
                waves.add(drops)
                self.steer()
                if not fast:
                    self.page.locator('#rainStage.rain-alert').wait_for(timeout=8500)
                    self.photo('warning-' + str(drops))
                    self.wait(lambda x: x['rain']['score'] < rain['score'])
                    check(self.s['hp'] == s['hp'] - 9 and self.s['rain']['score'] == rain['score'] - 45,
                          '站在落点未扣 9 HP 与 45 分')
                    t['penalty'] = 45
                elif drops == 4:
                    self.photo('wave')
                continue
            if rain['home'] and not t.get('home'):
                self.steer()
                t['home'] = True
                if self.touch or who == 'sunny':
                    self.photo('eaves')
                continue
            self.steer(None if (fight and d < 1.75) or (rain['home'] and d < 1.65) else angle)
            if not s['busy']:
                m = s['party']['members'][who]
                if fight:
                    if fast and d < 4 and not s['ability']:
                        self.action('e')
                    elif fast and d < 4 and m['energy'] >= PROFILES[who]['cost'] and not m['burstCd']:
                        self.action('q')
                    elif d < 2.55:
                        self.action('j')
                elif fast and not rain['home'] and 1.7 < d < 4.35:
                    self.action('Shift')
            self.wait(lambda v: v['time'] != s['time'] or not v['rain']['active'])
        self.steer()
        if fast and not self.touch:
            self.page.keyboard.up('t')
        t['clips'] = sorted(clips)
        check(waves == {4, 8} and t.get('home'), f'两波或返程点遗漏 {t}')
        self.finish(who, kind)

    def finish(self, who, kind):
        self.wait(lambda s: not s['rain']['active'] and s['visibleActors'] == ['frog']
                  and s['rain'].get('receipt', {}).get('status') in ('saved', 'missed'))
        self.restored()
        rain = self.s['rain']
        receipt = rain['receipt']
        b = self.s['starBook']
        score = receipt['score']
        stars = 3 if score >= 3000 else 2 if score >= 2400 else 1
        self.trial.update(receipt=receipt, dashes=rain['dashes'], left=round(rain['seconds'], 2),
                          restored=self.s['visibleActors'], prizes=b['prizes'], clears=b['clears'])
        print(receipt, self.trial.get('clips'), flush=True)
        self.menu.locator('.sf-form[data-model=' + who + '] canvas').wait_for()
        self.page.wait_for_timeout(580)
        self.photo('result')
        check(receipt['id'] == who and rain['score'] == score, '结算角色或得分错误')
        check(self.menu.locator('.sf-stars [data-lit=true]').count() == receipt['stars'], '星级显示不符')
        if kind == 'cancel':
            check(receipt['cancelled'] and not any(receipt[x] for x in ['stars', 'passes', 'threads'])
                  and b == self.book, '取消后发奖')
        else:
            award = stars if self.book['clears'][who] else 5
            check(receipt['stars'] == stars and receipt['passes'] == award and receipt['threads'] == 2,
                  '结算奖励错误')
            check(b['prizes'] == self.book['prizes'] + award and b['revision'] == self.book['revision'] + 1
                  and b['clears'][who] == self.book['clears'][who] + 1
                  and b['best'][who] == max(score, self.book['best'][who]), '账目异常')
            check(rain['drops'] == 12 and receipt['status'] == 'saved', '通关未保存')
            self.book = b
        self.select('[data-do=continue]')
        self.balance()

    def balance(self):
        values = list(map(int, self.menu.locator('.sf-balance b').all_text_contents()))
        check(values == [self.book['prizes'], sum(self.book['clears'].values()) * 2], f'余额错误 {values}')
        self.report['balance'] = values

    def run(self):
        self.open()
        if self.touch:
            self.play('peach')
            self.start('aster', 'cancel')
            self.steer(0)
            self.wait(lambda s: s['rain']['drops'] >= 1)
            self.steer()
            leave = self.page.locator('#rainStage button')
            leave.tap()
            self.page.get_by_role('button', name='确认退出').wait_for()
            check(self.read()['rain']['active'], '单击退出未确认')
            leave.tap()
            self.finish('aster', 'cancel')
        else:
            for who in CAST:
                self.play(who)
            self.play('sunny', 'basic')
        self.open(reload=True)
        self.balance()
        self.menu.locator('.sf-form[data-model=sunny] canvas').wait_for()
        self.page.wait_for_timeout(650)
        self.report['reload'] = self.shot('reloaded')
        self.report['sameBuild'] = self.report['loads'][0] == self.report['loads'][1]
        check(any(t['receipt']['stars'] == 3 and t['dashes'] for t in self.report['trials']), '未达三星')
        check(not self.errors, str(self.errors))
        self.report['passed'] = True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--mode', choices=['keyboard', 'touch', 'both'], default='both')
    parser.add_argument('--fps', type=int, choices=(30,60,90,120,144,210))
    options=parser.parse_args()
    mode = options.mode
    archive = OUT / (time.strftime('%Y%m%d-%H%M%S',time.gmtime()) + '-' + uuid.uuid4().hex[:10])
    print(archive,flush=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--enable-gpu', '--use-angle=d3d11'])
        for touch in ([False, True] if mode == 'both' else [mode == 'touch']):
            game = Course(browser, touch, options.fps)
            print(game.out, flush=True)
            try:
                game.run()
            except Exception:
                game.shot('failure')
                raise
            finally:
                (game.out / (game.mode + '.json')).write_text(
                    json.dumps(game.report, indent=2, ensure_ascii=False) + '\n', encoding='utf8')
                game.page.context.close()
            archive.mkdir(parents=True, exist_ok=True)
            for item in game.out.iterdir():
                (archive / item.name).write_bytes(item.read_bytes())
        browser.close()


if __name__ == '__main__':
    main()
