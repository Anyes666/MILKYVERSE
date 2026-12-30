"""Play all three rounds of the lantern patrol through the shipped Chrome UI."""

import hashlib
import json
import math
import os
import tempfile
import time
import uuid
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'verification/valley/lantern/night'
CHROME = os.environ.get('ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
ORIGIN = 'http://127.0.0.1:8765/game/'
PROFILE = json.loads((ROOT / 'valley/art/party-moves.json').read_text('utf8'))['frog']
READ_STATE = "() => JSON.parse(document.querySelector('#playState')?.textContent || '{}')"
PROGRESS_KEYS = ('stones', 'opened', 'fallen', 'discovered', 'won', 'fruit', 'supper')


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def distance(a, b):
    return math.hypot(a['x'] - b['x'], a['z'] - b['z'])


class NightPatrol:
    def __init__(self, browser, directory):
        self.directory = directory
        self.page = browser.new_page(viewport={'width': 1440, 'height': 900})
        self.keys = self.page.keyboard
        self.held = set()
        self.responses = {}
        self.state = {}
        self.started = time.monotonic()
        self.slot = 'night-' + uuid.uuid4().hex[:12]
        self.url = f'{ORIGIN}?trial=play&quality=high&slot={self.slot}'
        self.menu = self.page.locator('#lanternMenu')
        self.hud = self.page.locator('#nightRun')
        self.report = dict(
            started=datetime.now().astimezone().isoformat(), chrome=browser.version,
            viewport=self.page.viewport_size, url=self.url, slot=self.slot,
            method='系统 Chrome 独立空白存档，仅正常键盘输入。读取界面与 #playState 验证。',
            driverSha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            loads=[], events=[], inputs=[], errors=[], passed=False,
        )
        self.page.on('pageerror', lambda error: self.report['errors'].append(str(error)))
        self.page.on('console', lambda message: self.report['errors'].append(message.text)
                     if message.type == 'error' else None)
        self.page.on('response', self.response)

    def response(self, response):
        if response.status >= 400:
            self.report['errors'].append(f'{response.status} {response.url}')
        path = urlsplit(response.url).path
        if path in ('/game/runtime/valley.js', '/game/assets/valley.json', '/game/valley.css'):
            self.responses[path.rsplit('/', 1)[-1]] = response

    def read(self):
        self.state = self.page.evaluate(READ_STATE)
        return self.state

    def wait(self, predicate, label, timeout=8):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            state = self.read()
            if predicate(state):
                return state
            self.page.wait_for_timeout(25)
        raise TimeoutError(f'{label}。最后状态 {self.summary()}')

    def elapsed(self):
        return round(time.monotonic() - self.started, 3)

    def summary(self):
        s = self.state
        return dict(game=round(s.get('time', 0), 3), pos={k: s.get(k) for k in 'xyz'},
                    character=s.get('character'), battle=s.get('battle'),
                    night=s.get('night'), lantern=s.get('lantern'))

    def mark(self, name, photo=False, **details):
        event = dict(name=name, wall=self.elapsed(), **self.summary(), **details)
        if photo:
            event['photo'] = f'{len(self.report["events"]):02d}-{name}.jpg'
            self.page.screenshot(path=self.directory / event['photo'], quality=94, timeout=15000)
        self.report['events'].append(event)
        print(event, flush=True)

    def input(self, action, key):
        getattr(self.keys, action)(key)
        self.report['inputs'].append([self.elapsed(), round(self.state.get('time', 0), 3), action, key])

    def hold(self, keys=''):
        target = set(keys)
        for key in sorted(self.held - target):
            self.input('up', key)
        for key in sorted(target - self.held):
            self.input('down', key)
        self.held = target

    def focus_with_tab(self, locator):
        for _ in range(42):
            if locator.evaluate('(button) => document.activeElement === button'):
                return
            self.input('press', 'Tab')
        raise AssertionError(f'Tab 无法聚焦 {locator}')

    def steer(self, goal, reach):
        if distance(self.state, goal) <= reach:
            self.hold()
            return
        yaw = math.atan2(goal['x'] - self.state['x'], goal['z'] - self.state['z'])
        relative_yaw = yaw - self.state['cameraYaw']
        keys = ('w', 'wd', 'd', 'ds', 's', 'sa', 'a', 'aw')
        self.hold(keys[round(relative_yaw * 4 / math.pi) % 8])

    def open(self, reload=False):
        self.responses.clear()
        if reload:
            self.page.reload(timeout=90000)
        else:
            self.page.goto(self.url, timeout=90000)
        expect(self.page.locator('#hud')).to_be_visible(timeout=90000)
        self.wait(lambda s: s.get('night') and s.get('model') == 'frog' and
                  s.get('visibleActors') == ['frog'], '等待奶蛙和夜航状态加载', 75)
        assets = {}
        for name in ('valley.js', 'valley.json', 'valley.css'):
            response = self.responses[name]
            if response.status == 304:
                previous = self.report['loads'][-1]['assets'][name]
                require(previous['url'] == response.url, f'{name} 重载资源地址不同')
                sha = previous['sha256']
            else:
                require(response.ok, f'{name} 加载失败')
                sha = hashlib.sha256(response.body()).hexdigest()
            assets[name] = dict(url=response.url, status=response.status, sha256=sha)
        self.report['loads'].append(dict(url=self.page.url, assets=assets))

    def show_patrol_menu(self):
        self.input('press', 'l')
        expect(self.menu).to_be_visible()
        tab = self.menu.get_by_role('button', name='巡灯夜航')
        self.focus_with_tab(tab)
        self.input('press', 'Enter')
        expect(self.menu.get_by_role('heading', name='巡灯夜航')).to_be_visible()
        tickets = int(self.menu.locator('.lm-total b').inner_text())
        record = self.menu.locator('.lm-record').inner_text()
        return tickets, record

    def start_patrol(self):
        start = self.menu.get_by_role('button', name='开始夜航')
        self.focus_with_tab(start)
        self.input('press', 'Enter')
        expect(self.menu).to_be_hidden()
        self.wait(lambda s: s['night']['active'], '夜航启动')

    def play_rounds(self):
        self.wait(lambda s: s['night']['canRing'], '首轮出现金圈', 25)
        before = self.state['night']['score']
        self.input('press', 'g')
        self.wait(lambda s: s['night']['score'] > before and s['echo'] > 0, '首轮金圈反击加分')
        self.mark('gold-counter', True, scoreDelta=self.state['night']['score'] - before)
        round_photos, flights = {1}, []
        flight_photo = False
        deadline = time.monotonic() + 150
        previous = self.state['time']
        while self.state['night']['active']:
            require(time.monotonic() < deadline, f'夜航未完成 {self.summary()}')
            s = self.state
            night = s['night']
            target = night.get('target')
            if night['flight'] > 0 and night['round'] not in flights:
                flights.append(night['round'])
                self.mark(f'flight-to-{night["round"]}')
            if night['round'] == 2 and 0 < night['flight'] <= 1.35 and not flight_photo:
                self.mark('follow-the-lamp', True)
                flight_photo = True
            if target and night['round'] not in round_photos:
                self.mark(f'round-{night["round"]}', True)
                round_photos.add(night['round'])
            reach = max(1.3, PROFILE['light']['reach'] - .68)
            self.steer(target or night['lamp'], reach if target else 1.2)
            if night['canRing']:
                self.input('press', 'g')
            if target and not s['busy']:
                d = distance(s, target)
                member = s['party']['members']['frog']
                if d < 4 and member['energy'] >= PROFILE['cost'] and not member['burstCd']:
                    self.input('press', 'q')
                elif d < 5 and s['ability'] <= 0:
                    self.input('press', 'e')
                elif d <= reach:
                    self.input('press', 'j')
            if not target and night['flight'] == 0:
                # Release a short approach tap before the next sample. The last
                # light automatically teleports the character to the launch point.
                self.page.wait_for_timeout(30)
                self.hold()
            self.wait(lambda s: s['time'] != previous, '夜航时钟')
            previous = self.state['time']
        self.hold()
        require(flights == [2, 3] and round_photos == {1, 2, 3}, f'没有依次到达三轮 {flights}')

    def verify_return(self, departure):
        require(not self.state['night']['active'] and not self.state['battle'], '返程后仍处于夜航或战斗')
        require(distance(self.state, departure) <= .45, f'返程位置与起飞地点不一致 {self.summary()}')
        require(abs(self.state['y'] - departure['y']) <= .2, '返程高度与起飞地点不一致')
        for field in PROGRESS_KEYS:
            require(self.state[field] == departure[field], f'主线或物品状态意外变化 {field}')

    def verify_early_return(self):
        departure = self.read()
        self.start_patrol()
        button = self.hud.locator('button')
        self.focus_with_tab(button)
        self.input('press', 'Enter')
        expect(button).to_have_text('确认返程', timeout=2000)
        require(self.read()['night']['active'], '首次按返程应当等待确认')
        self.input('press', 'Enter')
        self.wait(lambda s: not s['night']['active'], '提前返程')
        expect(self.hud.locator('header b')).to_have_text('提前返程')
        expect(self.hud.locator('.nr-line strong')).to_have_text('未护送到站')
        self.verify_return(departure)
        require(self.state['lantern'] == departure['lantern'], '未完成轮次时提前返程不应改变奖励')
        self.mark('early-return', result=self.hud.locator('.nr-score').inner_text())

    def play(self):
        self.open()
        initial = self.state
        require(initial['lantern'] == dict(draws=[], letters=[], stormBest=0, runs=0, best=0, earned=0), '测试槽并非空白')
        try:
            self.hold('w')
            self.wait(lambda s: distance(s, initial) >= 1.8, '离开默认出生点')
        finally:
            self.hold()
        tickets, record = self.show_patrol_menu()
        require(tickets == 3 and '最高 0 分' in record and '累计获得 0 枚' in record, '新档灯签或纪录异常')
        departure = self.read()
        require(distance(initial, departure) >= 1.5, '起飞地点应与默认出生点可区分')
        self.mark('night-menu', True, tickets=tickets, record=record)
        self.start_patrol()
        require(self.state['night']['round'] == 1 and self.state['night']['left'] == 2, '首轮灯蛾数量异常')
        self.wait(lambda s: s['light'] > .94, '入夜光照过渡')
        self.mark('round-1', True)
        self.play_rounds()
        self.wait(lambda s: s['lantern']['earned'] == 3, '三枚灯签到账')
        expect(self.hud.locator('header b')).to_have_text('团圆灯到家了')
        expect(self.hud.locator('.nr-line span')).to_contain_text('护送 3/3')
        expect(self.hud.locator('.nr-line strong')).to_have_text('奶花灯签 ×3')
        score = self.state['night']['score']
        require(score > 500 and self.state['lantern']['best'] == score and
                self.state['lantern']['runs'] == 1, '最高分或完成次数未写入')
        self.verify_return(departure)
        self.wait(lambda s: s['light'] < .24, '营地光照恢复')
        self.mark('reward-and-return', True, result=self.hud.locator('.nr-score').inner_text())

        self.open(reload=True)
        self.verify_return(departure)
        require(self.state['lantern'] == dict(draws=[], letters=[], stormBest=0, runs=1, best=score, earned=3), '刷新后奖励或纪录丢失')
        first, second = self.report['loads']
        require(all(data['sha256'] == second['assets'][name]['sha256']
                    for name, data in first['assets'].items()), '刷新前后构建不一致')
        balance, record = self.show_patrol_menu()
        require(balance == tickets + 3 and f'最高 {score} 分' in record and
                '累计获得 3 枚' in record, '刷新后活动页的奖励或最高分不符')
        self.mark('reloaded-menu', True, tickets=balance, record=record)
        self.verify_early_return()
        require(not self.report['errors'], f'Chrome 报错 {self.report["errors"]}')
        self.report['passed'] = True


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='night-patrol-') as temporary, sync_playwright() as pw:
        trial_directory = Path(temporary)
        browser = pw.chromium.launch(executable_path=CHROME, args=['--enable-gpu', '--use-angle=d3d11'])
        trial = NightPatrol(browser, trial_directory)
        try:
            trial.play()
        finally:
            browser.close()
        final_directory = OUT / (datetime.now().astimezone().strftime('%Y%m%d-%H%M%S-') + trial.slot[-6:])
        final_directory.mkdir()
        for photo in trial_directory.glob('*.jpg'):
            (final_directory / photo.name).write_bytes(photo.read_bytes())
        (final_directory / 'report.json').write_text(
            json.dumps(trial.report, indent=2, ensure_ascii=False) + '\n', encoding='utf8')
        print(final_directory, flush=True)


if __name__ == '__main__':
    main()
