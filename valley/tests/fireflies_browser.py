"""Chrome fixture with unique IndexedDB slots. No in-game state changes after loading."""
import argparse
import math
from playwright.sync_api import sync_playwright
from field_browser import Field, BASE


class FireflyTrial(Field):
    def __init__(self, pw, args):
        super().__init__(pw, args)
        self.dir = BASE / 'fireflies' / ('touch' if args.touch else 'desktop')
        self.dir.mkdir(exist_ok=True, parents=True)
        self.report.update(quality=args.quality, viewport=self.page.viewport_size, touch=args.touch)

    def bowl(self):
        if self.args.touch:
            self.tap('[data-act=bowl]')
        else:
            self.key('g')

    def shot(self, name):
        self.snap(name)
        entry = self.snapshots[name]
        entry.update(fireflies=self.q()['fireflies'], fruit=self.q()['fruit'],
                     hint=self.page.locator('#partyStatus').inner_text(),
                     audio=self.page.locator('#audioBtn').get_attribute('aria-label'))

    def hunt(self):
        self.goto(3, -44, math.pi / 2)
        self.wait("q.near==='camp'")
        fruit = self.q()['fruit']
        self.use()
        self.wait('q.picnic.dusk&&q.light>.94')
        self.bowl()
        self.wait("q.fireflies.target===0&&document.querySelector('#partyStatus').innerText.includes('蜜果坡')")
        self.shot('01-reply')
        assert '蜜果坡' in self.snapshots['01-reply']['hint']
        self.walk(12.7, -43.4, 1.8)
        self.wait("q.fireflies.flash&&document.querySelector('#partyStatus').innerText.includes('亮啦')")
        self.shot('02-beat')
        self.bowl()
        self.wait('q.picnic.flies.includes(0)', 1700)
        self.shot('03-friend')
        assert self.q()['fruit'] == fruit + 1
        self.page.reload()
        self.ready()
        self.wait('q.picnic.flies.includes(0)')
        self.bowl()
        self.wait('q.fireflies.target===1')
        self.walk(16.6, -30.6, 1.6)
        self.wait('q.fireflies.target===1&&q.fireflies.trust>.25')
        self.shot('04-quiet')
        self.wait('q.picnic.flies.includes(1)')
        self.bowl()
        self.wait('q.fireflies.target===2')
        self.walk(16, -26, .88)
        self.walk(10, -25.1, .81)
        self.walk(-3.6, -25.1, 1.7)
        self.wait('q.fireflies.flash')
        self.bowl()
        self.wait('q.picnic.flies.length===3', 1600)
        self.shot('05-complete')
        assert self.q()['fruit'] == fruit + 3
        self.page.reload()
        self.ready()
        self.wait('q.picnic.flies.length===3')
        self.report['reloaded'] = dict(flies=self.q()['picnic']['flies'], fruit=self.q()['fruit'])
        assert self.q()['fruit'] == fruit + 3
        self.tap('#mapBtn')
        self.tap('.ledger nav button:nth-child(2)')
        self.tap('#entries button[aria-label="晚萤"]')
        self.report['fieldbook'] = self.page.locator('#entries .folio-progress').inner_text()
        assert self.report['fieldbook'] == '3/3 只'
        self.tap('.ledger nav button:last-child')
        self.tap('#entries button:has-text("回到溪边营地")')
        self.wait("q.near==='camp'")
        self.use()
        self.wait('!q.picnic.dusk&&q.light<.04')
        self.page.reload()
        self.ready()
        self.wait('!q.picnic.dusk&&q.picnic.flies.length===3')
        assert self.q()['fruit'] == fruit + 3
        self.shot('05-morning')

    def home(self):
        picnic = dict(dusk=True, flies=[0, 1, 2])
        self.goto(-4.2, -38, -2.19, .43, picnic=picnic)
        self.shot('06-boats')
        self.goto(5.4, -40.61, mode='end', picnic=picnic)
        self.wait("q.near==='table'")
        self.use()
        self.wait('q.meal')
        self.page.wait_for_timeout(1200)
        self.shot('07-supper')
        if self.args.touch:
            self.tap('#skipMeal')
        else:
            self.key('f')
        self.wait('!q.meal')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--touch', action='store_true')
    parser.add_argument('--quality', default='high', choices=['low', 'medium', 'high'])
    parser.add_argument('--cases', default='hunt,home')
    args = parser.parse_args()
    with sync_playwright() as pw:
        game = FireflyTrial(pw, args)
        try:
            game.run()
        finally:
            game.close()
