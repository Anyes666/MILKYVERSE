"""Run from valley with Python 3.10+, Node 24, and the offline EchoValleyQA Chrome tab.

    python -u tests/lantern_campaign.py

Requires adb reverse 8765 and Chrome CDP forwarded to 9227. No fixture or keyboard.
Ctrl+C records the current state and goes through the same QA cleanup as a normal exit.
"""
import hashlib
import json
import re
import time
import traceback
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

from playwright.sync_api import sync_playwright

import touch_campaign as route
from adventure_browser import PROFILES, ROOT, require
from lantern_android import CDP, DEST, GAME, ORIGIN, SERIAL, device, sha, shot

OUT = DEST / 'campaign'
FOUNDERS = ('frog', 'mouse', 'egg', 'aban')
STORIES = {'ember': 6, 'brook': 6, 'gale': 7, 'moss': 7}
POOL = {'volt', 'frost', 'dune', 'luna'}
MENU = '#lanternMenu'

# Chrome on Android may evict the original DevTools body before the first playable
# frame. Re-read that exact versioned URL in the same tab, without the HTTP cache.
RESOURCE = """async url => {
  const response = await fetch(url, {cache:'no-store', redirect:'error'})
  const bytes = await response.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return {url:response.url, status:response.status, length:bytes.byteLength,
          modified:response.headers.get('last-modified'),
          sha256:Array.from(digest, n=>n.toString(16).padStart(2,'0')).join('')}
}"""

# Navigate to an inert, same-origin resource before inspecting the exact disposable
# names. Loading the title screen would also start inspection of the player journeys.
SLOT = """async ([slot, clean]) => {
  if (!/^touch-[a-f0-9]{12}$/.test(slot) || location.origin !== 'http://127.0.0.1:8765')
    throw Error('Unexpected test slot or origin')
  const name = 'milkwa.echo-valley.qa.' + slot
  const names = [name, name + '.album']
  const present = async () => (await indexedDB.databases()).map(d=>d.name).filter(n=>names.includes(n))
  const before = await present()
  if (clean) for (const db of before) {
    await new Promise((resolve,reject) => {
      const r = indexedDB.deleteDatabase(db)
      r.onsuccess = () => resolve()
      r.onblocked = () => reject(Error('Blocked deleting ' + db))
      r.onerror = () => reject(r.error)
    })
  }
  if ((await present()).length) throw Error(clean ? 'QA cleanup incomplete' : 'QA name in use')
  return before
}"""

# On short screens the chapter chooser and the copy scroll independently. Do not
# scroll the page or click through a clipped button using a DOM method.
SCROLL = """selector => {
  const node = document.querySelector(selector), area = node?.closest('.lm-copy,.lm-chapters,.lm-index')
  if (!area) return null
  const b=area.getBoundingClientRect(), r=node.getBoundingClientRect()
  const dir=r.bottom>b.bottom+1 ? -1 : r.top<b.top-1 ? 1 : 0
  return dir && {dir, x:b.left+b.width*.55, y:b.top+b.height*.5, height:b.height}
}"""


class Campaign(route.TouchCampaign):
    def __init__(self, browser, info):
        super().__init__(browser, info)
        self.page.set_default_timeout(18000)
        self.report['url'] = ORIGIN + 'adventure.html?trial=play&quality=low&fps=30&slot=' + self.slot
        self.report.update(slot=self.slot, bundle=sha(GAME), cleanup=False, stage='preflight',
                           method='Android 模拟器 Chrome CDP 触摸，空白 QA 档，读取 #playState，findTrail 熟悉路线，adb 系统截图')
        for name in ('lantern_campaign.py', 'lantern_android.py'):
            self.report['driverSha256'][name] = sha(Path(__file__).with_name(name))
        self.owned = False
        self.captures = ThreadPoolExecutor(max_workers=1)
        self.pending = []
        self.page.on('console', lambda m: self.errors.append(m.text[:400]) if m.type != 'error'
                     and ('GL_INVALID' in m.text or '星灯会预览' in m.text) else None)
        self.page.on('crash', lambda _: self.errors.append('Chrome page crashed'))
        self.page.route('**/*', self.local_only)

    def local_only(self, request_route):
        url = request_route.request.url
        if url.startswith((ORIGIN, 'blob:http://127.0.0.1:8765/', 'data:')):
            request_route.continue_()
        else:
            self.errors.append('Blocked non-game request')
            request_route.abort()

    def check_slot(self, clean):
        require(re.fullmatch(r'touch-[a-f0-9]{12}', self.slot), '测试槽名称错误')
        require(not clean or self.owned, '禁止清理未确认隔离的槽')
        self.page.goto(ORIGIN + 'valley.css', timeout=15000)
        return self.page.evaluate(SLOT, [self.slot, clean])

    def record_load(self, reload):
        require(self.page.url == self.report['url'], '未进入指定测试档')
        originals = dict(self.responses)
        bodies, hashes, urls, status, sources = {}, {}, {}, {}, {}
        self.report['loads'].append(dict(url=self.page.url, wall=self.elapsed(), sha256=hashes,
                                         resources=urls, status=status, sources=sources))
        for path in ('runtime/valley.js', 'assets/valley.json', 'valley.css'):
            name = Path(path).name
            response = originals[name]
            urls[name], status[name] = response.url, response.status
            bodies[name] = (ROOT / 'game' / path).read_bytes()
            digest = hashlib.sha256(bodies[name]).hexdigest()
            require(response.status == 200 and response.url == ORIGIN + path + '?v=' + digest[:12],
                    '加载地址或状态与本机构建不符 ' + path)
            size = int(response.headers['content-length'])
            modified = response.headers['last-modified']
            source = sources[name] = dict(length=size, modified=modified)
            require(size == len(bodies[name]), '原始响应长度不符 ' + name)
            try:
                raw = response.body()
                hashes[name] = hashlib.sha256(raw).hexdigest()
                source['method'] = 'original Chrome response'
            except Exception as exc:
                if 'Network.getResponseBody' not in str(exc) and 'evicted from inspector cache' not in str(exc):
                    raise
                source.update(method='same-tab no-store fetch of original versioned URL', reason=str(exc))
                fresh = source['refetch'] = self.page.evaluate(RESOURCE, response.url)
                require(fresh['status'] == 200 and fresh['url'] == response.url and
                        fresh['modified'] == modified and fresh['length'] == size, '复核时资源变化 ' + name)
                hashes[name] = fresh['sha256']
            require(hashes[name] == digest, '浏览器与本地资源内容不符 ' + name)
        require(hashes['valley.js'] == self.report['bundle'], '运行中脚本变化')
        self.mark('reload' if reload else 'start', True, hashes=hashes)
        return bodies

    def flush(self):
        self.inputs.flush()
        self.report['elapsed'] = self.elapsed()
        (self.directory / 'report.json').write_text(json.dumps(self.report, ensure_ascii=False, indent=2), 'utf8')

    def mark(self, name, photo=False, **details):
        if 'key' in details:
            details['control'] = route.ACTIONS[details.pop('key')]
            if photo or name.startswith('spout'):
                self.page.wait_for_timeout(120)
        event = dict(name=name, wall=self.elapsed(), **self.summary(), **details)
        if photo or name.startswith('spout'):
            filename = f'{len(self.events):03d}-{name}.png'
            event['photo'] = filename
            # Capturing a composite frame must not stall steering between the two wind rings.
            future = self.captures.submit(shot, self.directory / filename)
            if self.stick or self.s.get('battle'):
                self.pending.append(future)
            else:
                future.result()
        self.events.append(event)
        self.flush()
        print(event['wall'], name, event['pos'], self.s.get('near'), details.get('pads', ''), flush=True)

    def center(self, selector):
        try:
            return super().center(selector)
        except AssertionError:
            # The victory sheet can arrive between a combat sample and the next contact.
            if self.s.get('battle') and self.page.locator('#panel[data-which=victory]').is_visible():
                return None
            raise

    def press(self, key):
        if key.isdigit() and self.stick:
            self.tap(f'#quickParty button:nth-child({key})', 'party-' + key)
            return
        super().press(key)

    def finale(self):
        # The legacy route equates "all profiles" with the four pre-festival members.
        with patch.object(route, 'PROFILES', {k: PROFILES[k] for k in FOUNDERS}):
            super().finale()

    def menu(self, selector):
        target = MENU + ':not([aria-busy=true]) ' + selector
        self.page.locator(target).wait_for()
        for _ in range(3):
            area = self.page.evaluate(SCROLL, target)
            if not area:
                break
            for step in range(9):
                point = dict(id=0, x=area['x'], y=area['y']+area['dir']*area['height']*(step/12-1/3))
                self.touch('touchMove' if step else 'touchStart', [point], 'menu-scroll')
                self.page.wait_for_timeout(25)
            self.touch('touchEnd', [], 'menu-scroll')
            self.page.wait_for_timeout(350)
        self.tap(target, selector)

    def balance(self):
        return int(self.page.locator(MENU + ' .lm-total b').inner_text())

    def reward(self, expected, tickets):
        result = self.page.locator(MENU + ' [data-result]')
        result.wait_for(timeout=30000)
        who = result.get_attribute('data-result')
        require(who in expected, f'意外招募 {who}，预期 {expected}')
        result.locator(f'.lm-model[data-model="{who}"] canvas').wait_for(timeout=25000)
        self.wait(lambda s: who in s['party']['unlocked'], '队伍未同步 ' + who, 15)
        require(self.balance() == tickets, '灯签余额错误 ' + who)
        self.page.wait_for_timeout(260)
        self.mark(('invite-' if who in STORIES else 'draw-') + who, True, tickets=tickets,
                  greeting=result.locator('.lm-copy p').first.inner_text())
        return who

    def chapter(self, who, count):
        self.menu('[data-page=story]')
        self.menu(f'[data-chapter={who}]')
        self.page.locator(f'{MENU} [data-chapter={who}][aria-pressed=true]').wait_for()
        before = self.balance()
        lines = []
        for n in range(1, count + 1):
            if n > 1:
                self.menu('[data-action=next]')
            self.page.locator(f'{MENU} .lm-steps[aria-label="第 {n} 句，共 {count} 句"]').wait_for()
            line = self.page.locator(MENU + ' .lm-lines').inner_text()
            require(line.strip() and line not in lines, '空白或重复对白 ' + who)
            lines.append(line)
        self.mark('story-' + who, True, lines=lines)
        self.menu('[data-action=invite]')
        self.reward({who}, before + 1)

    def full_family(self):
        p = self.page
        order = self.s['party']['order']
        self.tap('#lanternBtn', 'lantern-open')
        p.locator(MENU).wait_for()
        require(self.balance() == 3 + len(self.s['opened']) + len(self.s['stones']), '首轮灯签来源不符')
        for who, count in STORIES.items():
            self.report['stage'] = 'story-' + who
            self.chapter(who, count)
        balance = self.balance()
        require(balance >= 12, '通关灯签不足四抽')
        draws = []
        for n in range(1, 5):
            self.report['stage'] = 'draw-' + str(n)
            self.menu('[data-page=draw]')
            if n == 1:
                p.locator(MENU + ' [data-action=draw]').wait_for()
                self.mark('draw-pool', True, tickets=balance)
            self.menu('[data-action=draw]')
            draws.append(self.reward(POOL.difference(draws), balance - 3*n))
        self.menu('[data-page=team]')
        p.locator(MENU + ' .lm-model[data-model]').wait_for()
        require(set(self.s['party']['unlocked']) == set(PROFILES) and len(self.s['party']['unlocked']) == 12,
                '未集齐十二人')
        require(self.s['party']['order'] == order, '满编队伍被自动替换')
        self.mark('twelve', True, draws=draws, ticketsBeforeDraws=balance)
        self.menu('[data-action=close]')
        p.locator(MENU).wait_for(state='hidden')
        self.wait(lambda s: len(s['visibleActors']) == 1, '退出星灯会')
        self.report['stage'] = 'family-reload'
        old = self.s
        self.open(reload=True)
        self.verify_reload(old)
        require(self.s['lantern']['draws'] == draws, '抽签重载不符')
        self.report['stage'] = 'reunion'
        self.use('table')
        self.wait(lambda s: s['meal'] and s['home']['seated'] == 11 and len(s['acting']['bowls']) == 12,
                  '十二人重聚', 15)
        self.mark('family-seated', True, scene=self.s['home'], bowls=self.s['acting']['bowls'])
        self.wait(lambda s: s['meal'] and s['home']['lanterns'] == 8 and s['home']['t'] >= 17, '八盏灯', 55)
        self.mark('eight-lanterns', True, scene=self.s['home'])
        self.wait(lambda s: s['meal'] and s['home']['t'] >= 20, '归灯对白', 15)
        line = p.locator('#speech').inner_text()
        require('找不到家' in line, '归灯对白不符 ' + line)
        self.mark('full-family', True, line=line)
        self.wait(lambda s: not s['meal'] and self.panel, '重聚完成', 20)
        text = p.locator('#panel').inner_text()
        require(self.panel == '还留着一个空位' and '家人 12 / 12' in text and self.s['supper']['dinner'],
                '重聚结算失败 ' + text)
        self.mark('family-verified', True, draws=draws, balance=balance-12, panel=text)

    def play(self):
        print(self.directory, flush=True)
        self.flush()
        try:
            self.check_slot(False)
            self.owned = True
            for step in (self.open, self.creek, self.grove, self.wind, self.finale, self.full_family):
                self.report['stage'] = step.__name__
                self.flush()
                step()
                if step == self.open:
                    v = self.report['viewport']
                    require(v['coarse'] and v['width'] > v['height'] and 'Android' in v['userAgent'],
                            '需要 Android 横屏触摸设备')
                require(not self.errors, repr(self.errors))
            for capture in self.pending:
                capture.result()
            self.report['stage'] = 'complete'
        except BaseException:
            self.report['failure'] = traceback.format_exc()
            self.report['lastState'] = self.s
            try:
                self.hold()
                if self.page.url == self.report['url']:
                    self.mark('failed', True)
            except Exception as exc:
                self.errors.append('failure capture: ' + str(exc))
            raise
        finally:
            self.captures.shutdown()
            try:
                if self.owned:
                    self.report['removed'] = self.check_slot(True)
                    self.report['cleanup'] = True
                require(not self.errors, repr(self.errors))
                self.report['passed'] = self.report['stage'] == 'complete' and self.report['cleanup']
            except Exception as exc:
                self.report['teardownError'] = str(exc)
                if 'failure' not in self.report:
                    raise
            finally:
                self.flush()
                self.close()


def main():
    require(__debug__, '不要用 -O 禁用专用模拟器检查')
    info = device()
    info['serial'] = SERIAL
    with sync_playwright() as pw, patch.object(route, 'OUT', OUT), patch.object(route, 'ORIGIN', ORIGIN):
        browser = pw.chromium.connect_over_cdp(CDP, timeout=20000)
        Campaign(browser, info).play()


if __name__ == '__main__':
    main()
