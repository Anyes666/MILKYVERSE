"""Drive the shipped adventure in a fresh Chrome context, using ordinary keyboard and mouse inputs."""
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
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'verification/valley/echo-3/expedition'
CHROME = os.environ.get('ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
PROFILES = json.loads((ROOT / 'valley/art/party-moves.json').read_text('utf8'))
ORIGIN = 'http://127.0.0.1:8765/game/'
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
                           url=ORIGIN + '?trial=play&quality=high&slot=' + self.slot, loads=[],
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
        self.responses.clear()
        self.effect_time = -1
        if reload:
            self.page.reload(timeout=90000)
        else:
            self.page.goto(self.report['url'], timeout=90000)
        self.page.locator('#hud').wait_for(timeout=100000)
        self.wait(lambda q: q.get('model') and len(q['visibleActors']) == 1, '角色加载', 50)
        bodies = self.record_load(reload)
        if not reload:
            self.router = subprocess.Popen(['node', str(Path(__file__).with_name('browser_route.ts'))],
                                           stdin=subprocess.PIPE, stdout=subprocess.PIPE)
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
                'bridge', 'rift', 'chimes', 'vines', 'gates')
        return dict(game=round(q.get('time', 0), 2), pos=[round(q.get(k, 0), 2) for k in 'xyz'],
                    party=q.get('party', {}).get('unlocked'), **{k: q.get(k) for k in keys})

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
                set(self.s['party']['unlocked']) == set(PROFILES), '三石四人不齐')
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
        require(self.panel == '第五只碗' and primary.inner_text() == '继续逛逛山谷', '没有进入结局')
        self.mark('credits', True, panel=self.page.locator('#panel').inner_text(), supper=self.s['supper'])
        old = self.s
        self.open(reload=True)
        self.verify_reload(old)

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
        self.report['passed'] = True
        self.mark('verified', supper=self.s['supper'], order=self.s['party']['order'])

    def play(self):
        print(self.directory, flush=True)
        try:
            self.open()
            self.creek()
            self.grove()
            self.wind()
            self.finale()
        except Exception as exc:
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


if __name__ == '__main__':
    main()
