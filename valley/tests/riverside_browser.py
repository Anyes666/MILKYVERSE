"""溪岸局部回归。用独立构建和测试槽，帧率来自游戏内 10 秒采样。"""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import threading
from contextlib import contextmanager
from functools import partial
from http.server import ThreadingHTTPServer
import field_browser as field
from playwright.sync_api import sync_playwright

TMP = field.ROOT / 'valley/node_modules/.river-play'
OUTPUT = field.BASE / 'riverside'
field.ORIGIN = 'http://127.0.0.1:8767/game/'
os.environ.pop('ECHO_PREVIEW', None)


@contextmanager
def isolated_build():
    """Run a temporary preview, never writing the normal game or using its port."""
    root = field.ROOT / 'valley'
    source = (root/'build.mjs').read_text('utf8')
    target = 'node_modules/.echo-preview/game/'
    if source.count(target) != 1:
        raise RuntimeError('预览目录已改动，请核对 build.mjs')
    source = source.replace(target, 'node_modules/.river-play/game/')
    # With module stdin, import.meta.url is based on the same directory as build.mjs.
    subprocess.run(['node', '--input-type=module', '-', '--preview'],
                   cwd=root, input=source.encode(), check=True)
    sys.path.insert(0, str(root))
    from serve import GameFiles
    with ThreadingHTTPServer(('127.0.0.1', 8767), partial(GameFiles, directory=str(TMP/'game'))) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield
        finally:
            server.shutdown()
            worker.join()


class River(field.Field):
    def __init__(self, pw, args):
        super().__init__(pw, args)
        self.dir = OUTPUT / args.tag / ('touch-low' if args.touch else 'desktop-high')
        self.dir.mkdir(parents=True, exist_ok=True)
        self.report['bundle'] = hashlib.sha256((TMP/'game/runtime/valley.js').read_bytes()).hexdigest()
        self.report['method'] = '系统 Chrome 独立槽。局部检查点。触摸为桌面仿真。'

    def dock(self):
        self.goto(-5.504, -18.1, -1.57, .42)
        self.wait("q.near==='dock0'")
        self.page.wait_for_timeout(420)

    def preview(self):
        self.dock()
        self.snap('dock')
        self.use()
        self.wait('q.sail.port===0')
        self.page.wait_for_timeout(620)
        self.snap('start')

    def bench(self):
        self.dock()
        self.tap('#settingsBtn')
        self.tap('#other button:has-text("测试当前帧率")')
        self.use()
        self.wait('q.sail.port===0')
        self.page.locator('#frameResult[data-ready="true"]').wait_for(state='attached', timeout=22000)
        row = json.loads(self.page.locator('#frameResult').text_content())
        assert row['targetFps'] == 60 and row['quality'] == self.args.quality
        q = self.q()
        assert q['sail']['port'] == 0 and q['sail']['along'] > 40
        self.report['throughput'] = row
        self.report['sampleEnd'] = q['sail']
        print('Measured', row['fps'], row['p95Ms'], q['sail']['along'])
        self.snap('bench-end')

    def banks(self):
        for name, pos in {
            'ford': field.SCENES['ford'], 'bridge': field.SCENES['bridge'],
            'west': (-19.6, 51, 1.57, .46), 'falls': (-19, 6, -.58, .42),
            'bend': (-4.25, 106, -.82, .43), 'reed': (-1, 156, -.98, .39),
            'dusk': (-5.504, -18.1, -1.57, .36)
        }.items():
            self.goto(*pos, mode='end' if name in ('bridge', 'dusk') else 'fresh')
            self.page.wait_for_timeout(430)
            self.snap(name)

    def crossings(self):
        for name, x, z, goal in [('ford', -4.97, -32, -17.5), ('bridge', -11., 233, 5.7)]:
            self.goto(x, z, -1.57 if goal < x else 1.57, .46,
                      mode='end' if name == 'bridge' else 'fresh')
            self.walk((x+goal)/2, z, .42)
            self.snap(name+'-middle')
            self.walk(goal, z, .68)
            self.snap(name+'-exit')
            assert abs(self.q()['x']-goal) < 1.2

    def casts(self):
        for name, x, z in [('fishMarket', -3, 104.8), ('fishBridge', 1.4, 238)]:
            self.goto(x, z)
            self.wait("q.near==='"+name+"'")
            self.use()
            self.wait("q.fish.phase==='wait'")
            self.snap(name)

    def outlets(self):
        for name, pos in {
            'mill': (-189.5, 79, -.77, .57), 'bowl': (-186.6, 80.9, -1.31, .38),
            'pool': (-21, 7, -.74, .50), 'mouth': (-19.3, 9.6, .65, .47),
            'upper': (-9.7, 245, -.14, .40), 'cascade': (-10.6, 252.5, -.50, .56),
            'northern-ford': (-11.4, 248, 1.57, .48),
        }.items():
            self.goto(*pos)
            self.page.wait_for_timeout(420)
            self.snap(name)
        self.goto(1.4, 238)
        self.wait("q.near==='fishBridge'")
        self.use()
        self.wait("q.fish.phase==='wait'")
        self.snap('outlet-cast')

    def northwalk(self):
        self.goto(-11.4, 248, 1.57, .49)
        self.walk(-7.97, 248, .36)
        self.snap('crossing-outlet')
        self.walk(.45, 248, .60)
        self.snap('crossing-north')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--tag', choices=['before', 'after', 'retest', 'outlets-before', 'outlets-after'], default='retest')
    parser.add_argument('--touch', action='store_true')
    parser.add_argument('--cases', default='preview,bench,banks,regatta,fish,crossings,casts')
    args = parser.parse_args()
    args.quality = 'low' if args.touch else 'high'
    with isolated_build(), sync_playwright() as pw:
        test = River(pw, args)
        try:
            test.run()
        finally:
            test.close()
