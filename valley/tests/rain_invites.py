"""From a new local QA save, win tickets and invite the full cast without seeding any progress."""
from datetime import datetime, timezone
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from rain_course import CAST, Course, check, ROOT

OUT = ROOT / 'verification/valley/starfall/邀约'
NIGHT = CAST[5:]


class Invites(Course):
    def __init__(self, browser):
        super().__init__(browser, False)
        self.out = OUT / datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')
        self.out.mkdir(parents=True)
        self.report.update(method='独立游戏槽，按可见状态实时操作。以九人各自完成一次追雨。没有发奖指令、写库、调时、重抽或修改随机数。剧情只验节点，使用游戏内略过。', invitations=[], greetings=[], stories=[], passed=False)

    def hit(self, sel):
        self.menu.locator(sel).first.click()
        self.page.locator('#starMenu[aria-busy=true]').wait_for(state='hidden')

    def do(self, action):
        self.hit(f'[data-do="{action}"]')

    def mode_is(self, mode):
        self.page.locator(f'#starMenu[data-mode="{mode}"]').wait_for()
        self.wait(lambda s: s['starUI']['mode'] == mode)

    def hello(self, actor):
        self.mode_is('arrive')
        self.menu.locator(f'.sf-form[data-model="{actor}"] canvas').wait_for()
        self.wait(lambda s: s['starUI']['voice'] == actor + '-01')
        quote = self.menu.locator('.sf-quote').text_content()
        self.report['greetings'].append(dict(actor=actor, cue=self.s['starUI']['voice'], quote=quote))
        self.page.wait_for_timeout(650)
        self.shot('到访-' + actor)
        self.wait(lambda s: not s['starUI']['voice'], timeout=30)
        check(not self.s['starUI']['failures'], self.s['starUI'])

    def story(self, chapter, choice):
        night = chapter in NIGHT
        self.hit('[data-volume=letters]' if night else '[data-volume=house]')
        button = self.menu.locator(f'[data-chapter="{chapter}"]')
        check(button.get_attribute('data-locked') == 'false', chapter + ' 未开启')
        button.click()
        self.mode_is('story')
        self.wait(lambda s: s['starUI']['chapter'] == chapter and s['starUI']['voice'])
        opening = self.s['starUI']['voice']
        self.do('jump')
        self.menu.locator('.sf-fork').wait_for()
        options = self.menu.locator('.sf-fork button').all_text_contents()
        check(len(options) == 2 and options[0] != options[1], options)
        if chapter == 'mio':
            self.shot('选择')
        self.do('pick' + str(choice))
        if not self.menu.locator('[data-do=finish]').count():
            self.do('jump')
        self.do('finish')
        self.wait(lambda s: s['starBook']['choices'].get(chapter) == choice)
        self.report['stories'].append(dict(chapter=chapter, options=options, choice=choice, firstVoice=opening))
        print('chapter', chapter, choice, opening, flush=True)
        if chapter == 'sunny':
            self.hello('sunny')
            self.do('continue')
            self.hit('[data-tab=plot]')
        self.mode_is('normal')

    def wish(self, who):
        self.hit(f'[data-who="{who}"]')
        self.wait(lambda s: s['starUI']['id'] == who and s['starUI']['page'] == 'wish')
        self.menu.locator(f'.sf-form[data-model="{who}"] canvas').wait_for()
        check('下一位必是' in self.menu.locator('.sf-side').inner_text(), '邀约目标提示不匹配')

    def wish_all(self):
        self.hit('[data-tab=wish]')
        first = True
        total = 82
        self.wait(lambda s: s['starUI']['page'] == 'wish')
        check(self.s['starBook']['prizes'] == 45 and len(self.s['starBook']['choices']) == 10, '免费来源')
        check(self.menu.locator('.sf-balance b').first.text_content() == str(total), '应有82张雨笺')
        while True:
            state = self.read()
            waiting = [who for who in reversed(CAST[1:]) if who not in state['party']['unlocked']]
            if not waiting:
                break
            actor = waiting[0]
            self.wish(actor)
            before = state['starBook']['draws']
            check(len(before) + 10 <= total, before)
            if first:
                self.do('odds')
                self.shot('规则')
                self.do('dismiss')
                self.shot('选定')
            self.do('ten')
            if first:
                self.page.wait_for_timeout(780)
                self.shot('流星')
                first = False
            self.hello(actor)
            items = self.s['starBook']['draws'][len(before):]
            guests = [x for x in items if x in CAST]
            check(1 <= len(items) <= 10 and guests and guests[0] == actor, items)
            check(len(set(guests)) == len(guests) and all(x in waiting for x in guests), guests)
            check(len(items) == 10 or len(guests) == len(waiting), '提前扣停')
            for guest in guests[1:]:
                self.do('reveal-next')
                self.hello(guest)
            self.do('reveal-next')
            self.mode_is('cards')
            check(self.menu.locator('.sf-gifts [data-kind]').count() == len(items), '卡数')
            check(self.menu.locator('[data-kind=actor]').count() == len(guests), '相遇卡数量')
            self.page.wait_for_timeout(900)
            self.shot(f'卡面-{len(before)}')
            self.do('continue')
            self.mode_is('normal')
            self.wait(lambda s: all(x in s['party']['unlocked'] for x in guests))
            balance = int(self.menu.locator('.sf-balance b').first.text_content())
            check(balance == total - len(before) - len(items), balance)
            result = dict(wish=actor, cards=items, recruited=guests, left=balance)
            self.report['invitations'].append(result)
            print(result, flush=True)
        check('全员到齐' in self.menu.inner_text(), '满员时需停止扣券')
        check(not self.menu.locator('[data-do=ten],[data-do=single]').count(), '满员入口')
        self.shot('全员到齐')
        book = self.read()['starBook']
        self.page.reload(timeout=60000)
        self.menu.locator('.sf-form[data-model] canvas').wait_for(timeout=65000)
        self.wait(lambda s: s.get('starBook') and s['starBook'] == book)
        check(set(self.s['party']['unlocked']) == set(CAST + ['frog']), self.s['party']['unlocked'])
        self.hit('[data-tab=wish]')
        check('全员到齐' in self.menu.inner_text(), '重载后状态')
        self.report.update(earned=total, used=len(book['draws']), kept=total-len(book['draws']), saved=self.s['party']['unlocked'])
        check(len(book['draws']) <= 80 and len(self.report['greetings']) == 9, '上限或初次相遇')

    def run(self):
        self.open()
        for who in CAST:
            self.play(who)
        self.open(reload=True)
        if self.menu.locator('[data-do=audio]').first.get_attribute('aria-label') == '开启声音':
            self.do('audio')
        self.hit('[data-tab=plot]')
        for i, chapter in enumerate(CAST + ['dawn']):
            self.story(chapter, i % 2 + 1)
        self.wish_all()
        check(not self.errors, self.errors)
        self.report['passed'] = True


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--mute-audio','--enable-gpu','--use-angle=d3d11'])
        run = Invites(browser)
        print(run.out, flush=True)
        try:
            run.run()
            print('Passed', run.report['used'], run.report['kept'], flush=True)
        except Exception:
            run.shot('failure')
            raise
        finally:
            (run.out/'result.json').write_text(json.dumps(run.report, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
            browser.close()
