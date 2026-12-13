"""Local Chrome, isolated score-stand checkpoint and real keyboard/touch buttons."""
import argparse
import time
from playwright.sync_api import sync_playwright
from field_browser import Field


class DuetTrial(Field):
    def shot(self, label):
        self.snap(label)
        self.snapshots[label]['duet'] = self.q()['duet']
        bounds = self.page.locator('#duet button:visible').evaluate_all("""nodes=>nodes.map(b=>{
            const r=b.getBoundingClientRect();
            return [r.left,r.top,r.right,r.bottom,r.width,r.height];
        })""")
        size = self.page.viewport_size
        assert all(x >= 0 and y >= 0 and right <= size['width'] and bottom <= size['height']
                   and w >= 44 and h >= 44 for x, y, right, bottom, w, h in bounds), bounds

    def control(self, key, selector):
        if self.args.touch:
            self.tap(selector)
        else:
            self.key(key)

    def duet(self):
        self.goto(-191, 222.2, supper={'song': 4, 'heard': True})
        self.wait("q.near==='score'")
        fruit = self.q()['fruit']
        if not self.args.touch:
            self.tap('#audioBtn')
            self.page.locator('#audioBtn[aria-label="关闭环境声"]').wait_for()
        self.use()
        self.wait("q.duet.phase==='ready'")
        self.shot('duet-ready')
        self.control('g', '#duetTry')
        self.wait("q.duet.practice&&q.duet.phase==='play'")
        self.shot('duet-practice')
        self.control('Escape', '#duetExit')
        self.wait("q.duet.phase==='idle'&&q.near==='score'")
        assert self.q()['picnic']['duets'] == 0
        self.use()
        self.wait("q.duet.phase==='ready'")
        self.control('f', '#duetGo')
        self.wait("q.duet.phase==='listen'&&q.duet.index===2")
        self.shot('duet-listen')
        sent = set()
        end = time.monotonic() + 72
        while time.monotonic() < end:
            d = self.q()['duet']
            if d['phase'] == 'result':
                break
            if d['phase'] == 'play':
                r, i = d['round'], d['index']
                if r == 2 and 'duet-play' not in self.snapshots and d['until'] > .65:
                    self.shot('duet-play')
                if i < len(d['notes']) and (r, i) not in sent and d['until'] <= .095:
                    n = d['notes'][i]
                    sent.add((r, i))
                    self.control('fgj'[n], '#duetPads button:nth-child(%d)' % (n + 1))
            self.page.wait_for_timeout(17)
        self.wait("q.duet.phase==='result'&&q.picnic.duets>0", 2000)
        self.shot('duet-result')
        q = self.q()
        assert q['duet']['hits'] == len(sent) == 15 and q['duet']['extra'] == 0, q['duet']
        best = q['picnic']['duets']
        assert best == q['duet']['points'] and q['fruit'] == fruit + 1
        self.page.wait_for_timeout(400)
        self.control('f', '#duetGo')
        self.wait("q.duet.phase==='listen'")
        self.control('Escape', '#duetExit')
        self.wait("q.duet.phase==='idle'&&q.visibleActors.length===1")
        self.shot('duet-exit')
        self.page.reload()
        self.ready()
        self.wait("q.duet.phase==='idle'&&q.picnic.duets===" + str(best))
        assert self.q()['fruit'] == fruit + 1
        self.report['reloaded'] = best
        print('reloaded', best, flush=True)
        if self.args.touch:
            self.page.set_viewport_size({'width': 640, 'height': 320})
            self.goto(-191, 222.2, supper={'song': 4, 'heard': True},
                      party={'unlocked': ['frog', 'aban'], 'order': ['frog', 'aban'], 'active': 'aban'})
            self.wait("q.near==='score'&&q.character==='aban'")
            self.use()
            self.wait("q.duet.phase==='ready'")
            self.tap('#duetTry')
            self.wait("q.duet.phase==='listen'&&q.duet.index===1")
            self.shot('duet-aban')
            assert '奶蛙领奏' in self.page.locator('.duet-title').inner_text()
            self.tap('#duetExit')
            self.wait("q.duet.phase==='idle'&&q.visibleActors[0]==='aban'&&q.visibleActors.length===1")
            self.tap('#quickParty button:first-child')
            self.wait("q.visibleActors[0]==='frog'&&q.visibleActors.length===1")
            self.shot('duet-swap')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--touch', action='store_true')
    parser.add_argument('--quality', default='high', choices=['low', 'medium', 'high'])
    args = parser.parse_args()
    args.cases = 'duet'
    with sync_playwright() as pw:
        trial = DuetTrial(pw, args)
        try:
            trial.run()
        finally:
            trial.close()
