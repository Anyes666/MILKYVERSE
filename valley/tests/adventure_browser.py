"""Regression-test the archived adventure in a disposable, loopback-only test context."""
import hashlib
import json
import math
import os
import re
import subprocess
import time
import uuid
from datetime import datetime
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'verification/valley/starfall/expedition'
CHROME = os.environ.get('ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
PROFILES = json.loads((ROOT / 'valley/art/party-moves.json').read_text('utf8'))
ORIGIN = 'http://127.0.0.1:8765/game/'
FOUNDERS = {'frog', 'mouse', 'egg', 'aban'}
LAMP_STORIES = (('ember', 6), ('brook', 6), ('gale', 7), ('moss', 7))
LAMP_POOL = {'volt', 'frost', 'dune', 'luna'}
READ_STATE = """() => {
  const q = JSON.parse(document.querySelector('#playState')?.textContent || '{}')
  return [q, document.querySelector('#echoMeter')?.textContent,
          document.querySelector('#panel')?.hidden ? '' : document.querySelector('#panelTitle')?.textContent]
}"""


def dist(a, b):
    return math.hypot(a['x'] - b['x'], a['z'] - b['z'])


def require(ok, message):
    if not ok:
        raise AssertionError(message)


class Expedition:
    def __init__(self, browser):
        self.started = time.monotonic()
        self.slot = 'expedition-' + uuid.uuid4().hex[:12]
        stamp = datetime.now().astimezone()
        self.directory = OUT / (stamp.strftime('%Y%m%d-%H%M%S-') + self.slot[-6:])
        self.directory.mkdir(parents=True)
        self.page = browser.new_page(viewport={'width': 1366, 'height': 768})
        self.keyboard = self.page.keyboard
        self.held = set()
        self.s = {}
        self.router = None
        self.events = []
        self.errors = []
        self.responses = {}
        self.effect_time = -1
        self.report = dict(started=stamp.isoformat(), chrome=browser.version, viewport=self.page.viewport_size,
                           url=ORIGIN + 'adventure.html?trial=play&quality=high&slot=' + self.slot, loads=[],
                           events=self.events, errors=self.errors, passed=False,
                           method='独立 Chrome 新档，键鼠操作，读取 #playState 和正常界面，地图规划使用 findTrail',
                           driverSha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest())
        self.inputs = (self.directory / 'inputs.jsonl').open('w', encoding='utf8')
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        self.page.on('response', self.response)

    def response(self, r):
        if r.status >= 400:
            self.errors.append(f'{r.status} {r.url}')
        path = urlsplit(r.url).path
        if path in ('/game/runtime/valley.js', '/game/assets/valley.json'):
            self.responses[path.split('/')[-1]] = r

    def open(self, reload=False):
        def test_entry(url, allow_apk_redirect=False):
            entry = urlsplit(url)
            query = parse_qs(entry.query)
            apk_entry = (allow_apk_redirect and entry.scheme == 'https' and
                         entry.netloc == 'appassets.androidplatform.net' and entry.path == '/game/' and
                         self.slot.startswith('apk-'))
            return ((entry.path == '/game/adventure.html' or apk_entry) and
                    query.get('trial') == ['play'] and query.get('slot') == [self.slot])

        require(test_entry(self.report['url'], allow_apk_redirect=True), '仅可进入指定的独立测试档')
        self.responses.clear()
        self.effect_time = -1
        if reload:
            self.page.reload(timeout=90000)
        else:
            self.page.goto(self.report['url'], timeout=90000)
        self.page.locator('#hud').wait_for(timeout=100000)
        require(test_entry(self.page.url), '浏览器没有停留在独立测试档')
        self.wait(lambda q: q.get('model') and len(q['visibleActors']) == 1, '角色加载', 50)
        bodies = self.record_load(reload)
        if not reload:
            args = ['node', str(Path(__file__).with_name('browser_route.ts'))]
            if self.s.get('worldVersion') == '1.0':
                args.append('--world-1.0')
            self.router = subprocess.Popen(args, stdin=subprocess.PIPE, stdout=subprocess.PIPE)
            data = self.route_query(bodies['valley.json'].replace(b'\n', b''))
            self.places = data['places']
            self.platforms = data['platforms']

    def record_load(self, reload):
        bodies, hashes, urls, status = {}, {}, {}, {}
        for name in ('valley.js', 'valley.json'):
            response = self.responses[name]
            urls[name], status[name] = response.url, response.status
            if response.status == 304:
                # Chrome revalidated this same URL. A 304 contains no response body.
                previous = self.report['loads'][-1]
                require(previous['resources'][name] == response.url, '缓存地址不一致 ' + name)
                hashes[name] = previous['sha256'][name]
            else:
                require(response.ok, '资源加载失败 ' + name)
                bodies[name] = response.body()
                hashes[name] = hashlib.sha256(bodies[name]).hexdigest()
        self.report['loads'].append(dict(url=self.page.url, wall=self.elapsed(), sha256=hashes,
                                         resources=urls, status=status))
        self.mark('reload' if reload else 'start', photo=True, hashes=hashes)
        return bodies

    def route_query(self, raw):
        self.router.stdin.write(raw + b'\n')
        self.router.stdin.flush()
        return json.loads(self.router.stdout.readline())

    def elapsed(self):
        return round(time.monotonic() - self.started, 3)

    def read(self):
        self.s, self.echo, self.panel = self.page.evaluate(READ_STATE)
        effects = self.s.get('effects', [])
        for effect in effects:
            if effect['time'] > self.effect_time and effect['kind'] in ('reply', 'defeat', 'hurt', 'swap', 'burst'):
                self.events.append(dict(name=effect['kind'], wall=self.elapsed(), **self.summary(), effect=effect))
        if effects:
            self.effect_time = effects[-1]['time']
        return self.s

    def wait(self, predicate, label, timeout=6):
        stop = time.monotonic() + timeout
        while time.monotonic() < stop:
            if predicate(self.read()):
                return
            self.page.wait_for_timeout(35)
        raise TimeoutError(f'{label}，最后状态 {self.summary()}')

    def tick(self):
        before = self.s.get('time')
        self.wait(lambda q: q.get('time') != before or self.panel, '游戏时钟')
        return self.s

    def summary(self):
        q = self.s
        keys = ('character', 'mode', 'hp', 'near', 'fruit', 'stones', 'fallen', 'won', 'meal', 'revision',
                'bridge', 'rift', 'chimes', 'vines', 'gates', 'worldVersion')
        return dict(game=round(q.get('time', 0), 2), pos=[round(q.get(k, 0), 2) for k in 'xyz'],
                    party=q.get('party', {}).get('unlocked'), fieldGoal=q.get('field', {}).get('goal'),
                    fieldLocation=q.get('field', {}).get('location'), **{k: q.get(k) for k in keys})

    def mark(self, name, photo=False, **details):
        event = dict(name=name, wall=self.elapsed(), **self.summary(), **details)
        if photo:
            event['photo'] = f'{len(self.events):02d}-{name}.jpg'
            self.page.screenshot(path=self.directory / event['photo'], quality=88, timeout=30000)
        self.events.append(event)
        self.inputs.flush()
        self.report['elapsed'] = self.elapsed()
        (self.directory / 'report.json').write_text(json.dumps(self.report, indent=2, ensure_ascii=False), 'utf8')
        print(event['wall'], name, event['pos'], self.s.get('near'), details.get('pads', ''), flush=True)

    def log_input(self, action, key):
        self.inputs.write(json.dumps([self.elapsed(), round(self.s['time'], 3), action, key]) + '\n')

    def press(self, key):
        self.keyboard.press(key)
        self.log_input('press', key)

    def hold(self, keys=''):
        target = set(keys)
        for key in sorted(self.held - target):
            self.keyboard.up(key)
            self.log_input('up', key)
        for key in sorted(target - self.held):
            self.keyboard.down(key)
            self.log_input('down', key)
        self.held = target

    def steer(self, goal, sprint=False):
        q = self.s
        yaw = math.atan2(goal['x'] - q['x'], goal['z'] - q['z']) - q['cameraYaw']
        keys = ('w', 'wd', 'd', 'ds', 's', 'sa', 'a', 'aw')[round(yaw * 4 / math.pi) % 8]
        self.hold(keys + ('t' if sprint else ''))

    def look(self, dx, dy):
        mouse = self.page.mouse
        mouse.move(683, 384)
        mouse.down()
        mouse.move(683 + dx, 384 + dy, steps=6)
        mouse.up()
        self.log_input('drag', [683, 384, dx, dy])
        self.tick()

    def fight(self):
        start = self.s['time']
        seen = set()
        active_pads = []
        last_status = -5
        while self.s['battle'] and not self.s['won']:
            q = self.s
            foes = [e for e in q['enemies'] if e['mode'] not in ('idle', 'down')]
            if not foes:
                break
            e = min(foes, key=lambda enemy: dist(q, enemy))
            boss = e['id'] == 'boss'
            age = q['time'] - start
            require(age < 165, '战斗超时 ' + e['id'])
            if e['id'] not in seen or boss and (age - last_status > 5 or e['phase'] not in seen):
                self.mark('combat-' + e['id'], photo=boss and (not seen or e['phase'] not in seen), enemy=e)
                seen.update([e['id'], e['phase']])
                last_status = age
            pads = q.get('drum', {}).get('pads', [])
            pad_ids = [p['id'] for p in pads]
            if pad_ids != active_pads:
                self.mark('drum', photo=True, enemy=e, pads=pad_ids, recent=q['effects'][-6:])
                active_pads = pad_ids
            if pads:
                last_active = q['time']
                # Only press F inside the lit bowl. A golden G reply also removes one seal.
                pad = min(pads, key=lambda p: dist(q, p))
                if q.get('near') == pad['id']:
                    self.hold()
                    self.press('f')
                elif self.echo == '答':
                    self.press('g')
                else:
                    self.steer(pad, dist(q, pad) > 3)
                self.tick()
                continue
            d = dist(q, e)
            actor = q['character']
            member = q['party']['members'][actor]
            order = q['party']['order']
            desired = ('frog', 'aban', 'mouse', 'egg')[int(age / 2.4) % 4] if boss else 'frog'
            self.steer(e, d > 6 and q['stamina'] > 40)
            if self.echo == '答':
                self.press('g')
            if q['fruit'] and q['hp'] < PROFILES[actor]['hp'] * .64:
                self.press('v')
            if actor != desired and not q['switchCd'] and q['party']['members'][desired]['hp'] > 0:
                self.press(str(order.index(desired) + 1))
            elif not q['busy']:
                if d < 5 and not member['burstCd'] and member['energy'] >= PROFILES[actor]['cost']:
                    self.press('q')
                elif not q['ability'] and d < (8 if actor in ('frog', 'aban') else 3.5):
                    self.press('e')
                elif d < (8 if actor == 'aban' else 2.7 if boss else 1.75):
                    self.press('j')
            self.tick()
        self.hold()
        # On the frame a seal breaks, the boss can leave combat before the
        # next sample. Count that transition only if this fight sounded it.
        if active_pads and self.s.get('drum', {}).get('pads') == []:
            recent = self.s['effects'][-6:]
            if any(fx['time'] >= last_active and fx['kind'] == 'routeWin' for fx in recent):
                self.mark('drum', photo=True, pads=[], recent=recent)
        # A final hit removes the guardian before the journal publishes the win.
        # Do not continue walking towards the spawn point under a paused victory panel.
        if 'boss' in seen and not self.s['won'] and not any(f['id'] == 'boss' for f in self.s['enemies']):
            self.wait(lambda s: s['won'] or any(f['id'] == 'boss' for f in s['enemies']), '等待首领击败写入')
        self.mark('combat-end', recent=self.s['effects'][-5:])

    def walk(self, goal, radius=1.65, near=None):
        if isinstance(goal, str):
            goal = self.places[goal]
        self.read()
        remaining = 14
        sprint = True
        deadline = time.monotonic() + 280
        while time.monotonic() < deadline:
            q = self.s
            if self.panel:
                require(q['won'], '行走时出现意外面板 ' + self.panel)
                self.hold()
                return
            if q['battle']:
                self.hold()
                self.fight()
                if self.s['won']:
                    return
                self.tick()
                continue
            if dist(q, goal) <= radius or near and q.get('near') == near and dist(q, goal) < 2:
                self.hold()
                self.tick()
                if not self.s['battle']:
                    return
                continue
            flags = dict(bridge=q['bridge'], rift=q['rift'])
            path = self.route_query(json.dumps({'from': dict(x=q['x'], z=q['z']), 'to': goal,
                                                'flags': flags}).encode())[1:] or [goal]
            for point in path:
                anchor = self.s
                best, last = dist(self.s, point), self.s['time']
                while dist(self.s, point) > .34 and dist(self.s, goal) > radius:
                    q = self.s
                    require(time.monotonic() < deadline, f'步行超时 {goal}')
                    if self.panel or q['battle'] or near and q.get('near') == near and dist(q, goal) < 2:
                        break
                    if q['time'] - last > 1.5:
                        self.hold()
                        remaining -= 1
                        self.mark('replan', point=point, goal=goal.get('id'), remaining=remaining)
                        require(remaining > 0, f'行走受阻 {goal}')
                        if remaining % 3 == 0:
                            self.press('Space')
                            self.steer(point)
                            self.page.wait_for_timeout(420)
                            self.hold()
                            self.tick()
                        break
                    if dist(q, point) < best - .12:
                        best, last = dist(q, point), q['time']
                    if q['stamina'] < 25:
                        sprint = False
                    elif q['stamina'] > 88:
                        sprint = True
                    # Keep close to a long straight trail even when it is between two keyboard headings.
                    d = dist(q, point)
                    scale = min(1, 1.3 / max(.01, d))
                    target = dict(x=point['x'], z=point['z'])
                    if d > 2:
                        dx, dz = point['x'] - anchor['x'], point['z'] - anchor['z']
                        offset = d * (1 - scale) / max(.01, math.hypot(dx, dz))
                        target = dict(x=point['x'] - dx * offset, z=point['z'] - dz * offset)
                    self.steer(target, sprint and d > 2)
                    self.tick()
                if self.panel or self.s['battle'] or dist(self.s, goal) <= radius or dist(self.s, point) > .34:
                    break
            self.hold()
            self.tick()
        raise TimeoutError(f'步行超时 {goal}')

    def use(self, place, photo=False):
        music = place.startswith('voice')
        skill = place == 'rift' or place.startswith('chime')
        # A bubble or a burst can also sound a bell while fighting on the approach.
        def sounded(state):
            return state['rift'] if place == 'rift' else place in state['chimes']

        q = self.read()
        if place.startswith('spout'):
            # Stand on the exit side of each bowl, beside the dry copper channel.
            offsets = {'spout0': (2.04, -.79), 'spout1': (.79, 2.04), 'spout2': (-2.04, .79)}
            x, z = offsets[place]
            bowl = self.places[place]
            self.walk(dict(x=bowl['x'] + x, z=bowl['z'] + z), .49)
        elif q.get('near') != place and not (skill and sounded(q)):
            self.walk(place, near=place)
        if skill and sounded(self.s):
            self.mark('already-' + place, photo=photo, recent=self.s['effects'][-16:])
            return
        if self.s.get('near') != place and not place.startswith('spout'):
            self.walk(place, 1.18, near=place)
        self.wait(lambda s: not s['busy'] and s['mode'] == 'ground' and (not skill or not s['ability']),
                  '等待可交互 ' + place, 18)
        q = self.s
        require(q.get('near') == place, f'交互不符 {place} {self.summary()}')
        key = 'g' if music else 'e' if skill else 'f'
        self.press(key)

        def changed(s):
            if place in PROFILES:
                return place in s['party']['unlocked']
            if place.startswith('fruit'):
                return s['fruit'] > q['fruit']
            if place.startswith('chest'):
                return place in s['opened']
            if place.startswith('vine'):
                return place in s['vines']
            if place.startswith('bridge'):
                return s['bridge']
            if place.startswith('spout'):
                return s['supper']['spouts'] != q['supper']['spouts']
            if place == 'score':
                return s['supper']['heard']
            if music:
                return s['supper']['song'] == q['supper']['song'] + 1
            if skill:
                return sounded(s)
            if place in ('crag', 'grove', 'wind'):
                return place in s['stones']
            if place == 'bell':
                return s['supper']['invited'] and dist(s, self.places['camp']) < 4
            if place == 'table' and q['won']:
                return s['meal'] and s['supper']['invited']
            return any(e['time'] > q['time'] and e['kind'] == 'dialogue' for e in s['effects'])

        if place == 'bell':
            self.wait(lambda s: s['ringing'] and s['home']['t'] > 1.35, '钟下报平安')
            self.mark('return-notes', True, line=self.page.locator('#speech').inner_text())
            self.wait(lambda s: s['ringing'] and s['home']['t'] > 4.36, '石鼓答第五声')
            self.mark('fifth-note', True, line=self.page.locator('#speech').inner_text())
        self.wait(changed, '确认交互 ' + place, 14 if place == 'bell' else 6)
        self.mark(place, photo=photo, key=key, before=round(q['time'], 3), nearBefore=q['near'],
                  supper=self.s['supper'], result=self.s['effects'][-1:])

    def creek(self):
        q = self.s
        require(q['party']['unlocked'] == ['frog'] and q['party']['order'] == ['frog'] and
                not any(q[k] for k in ('stones', 'chimes', 'opened', 'fallen', 'won', 'bridge', 'rift')) and
                not q['supper']['intro'] and not q['supper']['dinner'], '需要全新存档')
        self.use('moomoo')
        self.use('table', True)
        self.use('fruit0')
        self.use('chest0')
        self.use('mouse', True)
        for name in ('spout0', 'spout1', 'spout2'):
            self.use(name)
        require(self.s['supper']['spouts'] == [1, 0, 3], '水路未通')
        self.use('rift', True)
        self.use('crag', True)
        self.use('egg', True)
        self.use('fruit2')

    def grove(self):
        self.use('score', True)
        self.page.wait_for_timeout(3200)
        for i in (0, 2, 1, 0):
            self.use('voice' + str(i))
        require(self.s['supper']['song'] == 4, '回家歌未完成')
        self.use('chime-west')
        self.use('chime-east')
        self.use('grove', True)
        self.use('aban', True)
        for place in ('vine3', 'vine4', 'vine5', 'bridge-w'):
            self.use(place, place == 'bridge-w')
        for x in (-8, 1, 6):
            self.walk(dict(x=x, z=233), .8)
        self.use('fruit4')
        self.use('fruit5', True)

    def wind(self):
        wall, isle = self.platforms[1:]
        base = dict(x=wall['x'], z=wall['z'] - wall['r'] - .72)
        self.walk(base, .45)
        self.wait(lambda s: not s['busy'] and s['mode'] == 'ground' and s['stamina'] > 80, '攀爬准备')
        self.press('Space')
        self.hold('w')
        self.wait(lambda s: s['mode'] == 'climb', '抓住岩壁')
        self.mark('climb', True)
        self.wait(lambda s: s['mode'] == 'ground', '攀上风口', 15)
        self.hold()
        require(abs(self.s['y'] - wall['top']) < .1, '没有站上风口')
        self.steer(isle)
        before = self.s['time']
        self.press('Space')
        self.wait(lambda s: s['mode'] == 'air' and s['time'] > before + .24, '跳起')
        self.press('Space')
        self.wait(lambda s: s['mode'] == 'glide', '打开滑翔翼')
        rings = 0
        while self.s['mode'] == 'glide' and dist(self.s, isle) > 1.35:
            require(self.s['time'] < before + 10, '滑翔时间过长')
            self.steer(isle)
            if self.s['gates'] > rings:
                rings = self.s['gates']
                self.mark(f'ring-{rings}', True)
            self.tick()
        self.hold()
        if self.s['mode'] == 'glide':
            self.press('Space')
        self.wait(lambda s: s['mode'] == 'ground', '落地')
        require(self.s['supper']['wind'] and abs(self.s['y'] - isle['top']) < .1, '穿环或落台失败')
        self.use('wind', True)
        self.hold('wd')
        self.wait(lambda s: s['mode'] == 'air', '离开孤台')
        self.wait(lambda s: s['mode'] == 'ground', '下到山脚')
        self.hold()
        self.use('fruit6')
        self.use('chest4')
        self.use('fruit7')

    def finale(self):
        require(set(self.s['stones']) == {'crag', 'grove', 'wind'} and
                set(self.s['party']['unlocked']) == FOUNDERS, '三石与原四人不齐')
        if not self.s['won']:
            # From the eastern orchard the court is off to the left. Drag to frame the guardian.
            self.look(-175, 86)
            self.walk(dict(x=5, z=418), 2)
        self.wait(lambda s: s['won'] and 'boss' in s['fallen'] and self.panel, '首领胜利面板')
        primary = self.page.locator('#panelBody .primary')
        require(primary.inner_text() == '去敲饭铃', '胜利后缺少饭铃指引')
        self.mark('victory', True, panel=self.page.locator('#panel').inner_text())
        primary.click()
        self.log_input('click', '去敲饭铃')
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
        self.mark('credits', True, panel=self.page.locator('#panel').inner_text(), supper=self.s['supper'])
        old = self.s
        self.open(reload=True)
        self.verify_reload(old)

    def verify_credits(self, primary, title='第五只碗'):
        require(self.panel == title, '没有进入聚餐结局 ' + title)
        if self.s.get('worldVersion') == '1.0':
            require(primary.inner_text() == '沿灯光继续', '未继续引导当前主线')
            require(self.s['field']['goal'] == 'story-1', '聚餐后主线没有接回第一站')
            clue = self.page.locator('#panelBody .outro .next-stop').inner_text()
            require('沿着灯光去溪边营地，继续「门里门外」' in clue, '缺少下一站提示')
        else:
            require(primary.inner_text() == '继续逛逛山谷', '结局缺少返回按钮')

    def verify_reload(self, old):
        for field in ('stones', 'fallen', 'won', 'opened', 'bridge', 'rift', 'chimes', 'supper'):
            require(self.s[field] == old[field], '重载不符 ' + field)
        for field in ('unlocked', 'order', 'active'):
            require(self.s['party'][field] == old['party'][field], '队伍重载不符 ' + field)
        require(dist(self.s, self.places['table']) < 5, '重载后未回到桌边')
        self.report['sameBuild'] = self.report['loads'][0]['sha256'] == self.report['loads'][-1]['sha256']
        if 'drum' in old:
            counts = [len(e['pads']) for e in self.events if e['name'] == 'drum']
            require(counts.count(0) == 2, '应当破除两轮鼓印 ' + repr(counts))
            for event in self.events:
                if event['name'] in ('victory', 'credits'):
                    clock = re.search(r'行旅\s*(\d+)\s*分\s*(\d+)\s*秒', event['panel'])
                    require(clock, '面板缺少行旅时间')
                    seconds = int(clock[1]) * 60 + int(clock[2])
                    require(abs(event['game'] - seconds) <= 1.1, '面板时长与游戏时钟不符 ' + event['name'])
        require(not self.errors, '浏览器报错 ' + repr(self.errors))
        require(self.report['sameBuild'], '运行期间构建已变化')
        self.mark('verified', supper=self.s['supper'], order=self.s['party']['order'])

    def click(self, button, label):
        button.click(timeout=15000)
        self.log_input('click', label)

    def reach_lamp(self, site):
        p = self.page
        place = self.places[site]
        if site == 'lamp5':
            self.press('l')
        else:
            self.press('m')
            atlas = p.locator('#valleyAtlas')
            self.click(atlas.locator('[data-map=search]'), 'map-search')
            atlas.get_by_role('searchbox').fill(place['title'])
            self.log_input('search', place['title'])
            self.click(atlas.locator(f'[data-pin={site}]'), site)
            self.click(atlas.locator('[data-map=track]'), 'track-' + site)
            atlas.wait_for(state='hidden')
        self.wait(lambda s: s['target'] == site, '追踪灯位 ' + site)
        require(not self.s['field'].get('location') and not p.locator('#lanternMenu').is_visible(),
                '追踪提前进入场地 ' + site)
        self.walk(site, near=site)
        self.wait(lambda s: s.get('near') == site and not s['busy'] and s['mode'] == 'ground',
                  '到达灯位 ' + site)
        return dict(x=self.s['x'], z=self.s['z'])

    def verify_world(self, point):
        require(self.page.url == self.report['url'] and self.s['worldVersion'] == '1.0', '活动切换了主世界')
        require(dist(self.s, point) < .5, '活动离开了现场坐标')

    def full_family(self):
        p = self.page
        order = list(self.s['party']['order'])
        for i, (who, count) in enumerate(LAMP_STORIES):
            site = f'lamp{i}'
            approach = self.reach_lamp(site)
            self.press('f')
            self.wait(lambda s: s['field'].get('location') == site, '打开现场对话 ' + site)
            dialogue = p.locator(f'.field-session[data-site={site}] .lamp-field')
            self.verify_world(approach)
            require(not self.s['field']['activity']['locked'], '灯位尚未解锁 ' + site)
            lines = []
            for line in range(count):
                self.wait(lambda s: s['field']['activity']['line'] == line, '对话翻页 ' + site)
                lines.append(dialogue.locator('article p').inner_text().strip())
                if line < count - 1:
                    self.click(dialogue.locator('[data-action=next]'), site + '-next')
            require(all(lines) and len(set(lines)) == count, '现场对白缺失 ' + site)
            self.click(dialogue.locator('[data-action=invite]'), site + '-invite')
            self.wait(lambda s: who in s['party']['unlocked'] and s['field']['activity']['welcome'],
                      '家人加入 ' + who, 20)
            self.mark('invite-' + who, i == 3, site=site, lines=lines)
            self.click(dialogue.locator('article [data-action=close]'), site + '-close')
            self.wait(lambda s: not s['field'].get('location'), '结束现场对话 ' + site)
            self.verify_world(approach)

        # Three chests, three stones and four invitations fund four draws on this save.
        stall = self.reach_lamp('lamp5')
        self.press('f')
        menu = p.locator('#lanternMenu')
        menu.wait_for(timeout=10000)
        self.read()
        self.verify_world(stall)

        def click_menu(selector):
            self.click(p.locator('#lanternMenu:not([aria-busy=true]) ' + selector), selector)
            p.locator('#lanternMenu[aria-busy=true]').wait_for(state='hidden')

        balance = int(p.locator('.lm-total b').inner_text())
        require(balance >= 12, '正常通关灯签不足')
        draws = []
        for _ in range(4):
            click_menu('[data-page=draw]')
            click_menu('[data-action=draw]')
            result = p.locator('#lanternMenu [data-result]')
            result.wait_for(timeout=15000)
            draws.append(result.get_attribute('data-result'))
        require(set(draws) == LAMP_POOL, '四抽没有集齐四人')
        require(int(p.locator('.lm-total b').inner_text()) == balance - 12, '抽卡灯签差额错误')
        click_menu('[data-page=team]')
        family = FOUNDERS | LAMP_POOL | {who for who, _ in LAMP_STORIES}
        self.wait(lambda s: set(s['party']['unlocked']) == family, '完整队伍同步')
        require(self.s['party']['order'] == order, '新成员顶替了满编队员')
        p.locator('.lm-model[data-model]').wait_for(timeout=15000)
        self.mark('twelve', True, draws=draws, ticketsBeforeDraws=balance)
        self.press('Escape')
        menu.wait_for(state='hidden')
        self.wait(lambda s: len(s['visibleActors']) == 1, '退出图鉴')
        self.verify_world(stall)
        self.walk('table', near='table')
        revision = self.s['revision']
        # The lamp stall does not write a position. Let the normal ground
        # checkpoint save the walk back to the table before refreshing.
        self.wait(lambda s: s['revision'] > revision, '等待桌边自动存档', 25)
        old = self.s
        self.open(reload=True)
        self.verify_reload(old)
        require(self.s['lantern']['draws'] == draws, '抽签未保存')
        self.use('table')
        self.wait(lambda s: s['meal'] and s['home']['seated'] == 11 and len(s['acting']['bowls']) == 12, '十二人重聚')
        self.wait(lambda s: s['meal'] and s['home']['lanterns'] == 8 and s['home']['t'] >= 17, '升起八盏灯', 35)
        self.mark('eight-lanterns', True, line=p.locator('#speech').inner_text(), scene=self.s['home'])
        self.wait(lambda s: s['meal'] and s['home']['t'] >= 20, '团聚尾声', 9)
        line = p.locator('#speech').inner_text()
        require('找不到家' in line, '全员结局缺少归灯对白')
        self.mark('full-family', True, line=line)
        self.wait(lambda s: not s['meal'] and self.panel, '重聚完成', 15)
        primary = p.locator('#panelBody .primary')
        self.verify_credits(primary, title='还留着一个空位')
        self.click(primary, '沿灯光继续')
        self.wait(lambda s: not self.panel and s['field']['goal'] == 'story-1' and s['target'] is None,
                  '团聚后回到同一段主线')
        require(not self.errors, '浏览器报错 ' + repr(self.errors))
        self.mark('family-verified', unlocked=self.s['party']['unlocked'], draws=draws,
                  balance=balance - 12, nextStation=self.s['field']['goal'])

    def play(self, *, family=True):
        print(self.directory, flush=True)
        try:
            self.open()
            if family:
                require(self.s.get('worldReady') and self.s.get('worldVersion') == '1.0', '主世界未完成加载')
            self.creek()
            self.grove()
            self.wind()
            self.finale()
            if family:
                self.full_family()
            self.report['passed'] = True
            self.mark('expedition-verified')
        except Exception as exc:
            self.report['passed'] = False
            self.hold()
            self.mark('failed', True, reason=str(exc))
            raise

    def close(self):
        self.inputs.close()
        if self.router:
            self.router.stdin.close()
            self.router.wait(timeout=10)
        self.page.close()


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=['--enable-gpu', '--use-angle=d3d11'])
        game = Expedition(browser)
        try:
            game.play()
        finally:
            game.close()
            browser.close()


def run_isolated():
    import functools
    import sys
    import threading
    global ORIGIN
    sys.path.insert(0, str(ROOT / 'valley'))
    from serve import GameFiles, ValleyServer

    # Only this test process serves the old template. Never point tests at a
    # running player's port, and never restore an old HTML page under game/.
    class Fixture(GameFiles):
        def translate_path(self, path):
            if urlsplit(path).path == '/game/adventure.html':
                return str(ROOT / 'valley/src/adventure.html')
            return super().translate_path(path)

    handler = functools.partial(Fixture, directory=str(ROOT / 'game'))
    with ValleyServer(('127.0.0.1', 0), handler) as server:
        ORIGIN = f'http://127.0.0.1:{server.server_port}/game/'
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            main()
        finally:
            server.shutdown()
            worker.join()


if __name__ == '__main__':
    run_isolated()
