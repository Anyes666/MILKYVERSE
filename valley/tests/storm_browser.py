"""Play the storm patrol from an empty Chrome save and check the family letter."""

import hashlib
import json
import shutil
import tempfile
import time
from datetime import datetime
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from night_browser import CHROME, ROOT, NightPatrol, distance, require


OUT = ROOT / 'verification/valley/lantern/storm'
MOVES = json.loads((ROOT / 'valley/art/party-moves.json').read_text('utf8'))
CREW = ['frog', 'ember']
EMPTY = dict(draws=[], letters=[], stormBest=0, runs=0, best=0, earned=0)


class StormPatrol(NightPatrol):
    def __init__(self, browser, directory):
        super().__init__(browser, directory)
        previous_slot = self.slot
        self.slot = 'storm-' + previous_slot.removeprefix('night-')
        self.url = self.url.replace(previous_slot, self.slot)
        self.report.update(
            slot=self.slot, url=self.url,
            method='系统 Chrome、独立空白试验档，使用键鼠进行第一幕、逆风和读信。'
                   '仅从界面和只读 #playState 取证，刷新后核对自动存档。',
            driverSha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            baseDriverSha256=hashlib.sha256(Path(__file__).with_name('night_browser.py').read_bytes()).hexdigest(),
        )
        self.cue = self.hud.locator('.nr-guide [role=status]')

    def click(self, locator, label):
        locator.click()
        self.report['inputs'].append([self.elapsed(), round(self.state.get('time', 0), 3), 'click', label])

    def invite_ember(self):
        self.input('press', 'l')
        expect(self.menu).to_be_visible()
        expect(self.menu.get_by_role('heading', name='一盏歪灯')).to_be_visible()
        seen = []
        for line in range(1, 7):
            expect(self.menu.locator('.lm-steps')).to_have_attribute('aria-label', f'第 {line} 句，共 6 句')
            seen.append(self.menu.locator('.lm-lines').inner_text())
            if line < 6:
                self.click(self.menu.get_by_role('button', name='下一句'), '下一句')
        require(len(set(seen)) == 6, '第一幕应有六句不同的对话')
        self.click(self.menu.get_by_role('button', name='邀请绯灯同行'), '邀请绯灯同行')
        expect(self.menu.locator('[data-result=ember]')).to_be_visible()
        self.wait(lambda s: s['party']['order'] == CREW and s['party']['unlocked'] == CREW, '两人编队确认')
        self.mark('ember-recruited', True, chapter='一盏歪灯', dialogueSteps=len(seen), crew=CREW)
        self.input('press', 'Escape')
        expect(self.menu).to_be_hidden()

    def choose_storm(self):
        button = self.menu.get_by_role('button', name='逆风 · 挑战')
        self.click(button, '逆风 · 挑战')
        expect(button).to_have_attribute('aria-pressed', 'true')
        expect(self.menu.locator('.lm-copy')).to_contain_text('破除两层风甲')
        return self.menu.locator('.lm-record').inner_text()

    def play_rounds(self):
        rounds, flights, armor_cues, first_hits = {}, [], set(), set()
        first_counter = handoff = False
        last_swap = last_action = self.state['time']
        attack = counter = None
        deadline = time.monotonic() + 180
        while self.read()['night']['active']:
            require(time.monotonic() < deadline, f'逆风超时 {self.summary()}')
            s = self.state
            night, actor, clock = s['night'], s['character'], s['time']
            round_no, target = night['round'], night.get('target')
            if night['flight'] > 0 and round_no not in flights:
                flights.append(round_no)
                self.mark(f'flight-to-{round_no}')
            if target and round_no not in rounds:
                rounds[round_no] = (night['left'], clock)
                self.mark(f'round-{round_no}', foes=night['left'])
            if target and not handoff:
                cue = self.cue.text_content()
                if '接力合击' in cue:
                    handoff = True
                    self.mark('handoff-combo', cue=cue)
            if round_no == 3 and target:
                cue = self.cue.text_content()
                for armor in ('金甲 ×2', '金甲 ×1', '风甲裂开', '风甲破碎'):
                    if armor in cue and armor not in armor_cues:
                        armor_cues.add(armor)
                        labels = {'金甲 ×2': 'two-armor-layers', '金甲 ×1': 'one-armor-layer',
                                  '风甲裂开': 'armor-cracked', '风甲破碎': 'armor-broken'}
                        self.mark(labels[armor], armor in ('金甲 ×2', '风甲破碎'), cue=cue)
            if counter and not first_counter and night['score'] >= counter[0] + 40 and s['echo'] > 0:
                first_counter = True
                self.mark('gold-counter', scoreDelta=night['score'] - counter[0], key='G', cue=counter[1])
            if attack and actor == attack[0] and round_no == attack[1]:
                attack_time, old_score, key = attack[2:]
                hit = next((effect for effect in s['effects'] if effect['kind'] == 'hit' and effect['time'] > attack_time), None)
                if hit and night['score'] > old_score:
                    if actor not in first_hits:
                        first_hits.add(actor)
                        self.mark(f'{actor}-attack-hit', key=key.upper(), impact=hit,
                                  scoreDelta=night['score'] - old_score)
                    attack = None

            shell_warmup = round_no == 3 and target and '风甲破碎' not in armor_cues and \
                clock - rounds[3][1] < 7 and night['light'] > 45
            if night['canRing'] and not shell_warmup:
                counter = (night['score'], self.cue.text_content())
                self.input('press', 'g')
                attack = None

            # Stay close enough for both fighters while preserving the chain on each handoff.
            reach = 1.65
            self.steer(target or night['lamp'], reach if target else 1.35)
            if target and not s['busy'] and not night['canRing']:
                member = s['party']['members'][actor]
                d = distance(s, target)
                if d < 3 and actor in first_hits and clock - last_swap > 1.15 and s['switchCd'] < .001:
                    self.input('press', '2' if actor == 'frog' else '1')
                    last_swap = clock
                    attack = None
                elif clock - last_action > .19:
                    profile = MOVES[actor]
                    key = None
                    if actor in first_hits and d < 4 and member['energy'] >= profile['cost'] and not member['burstCd']:
                        key = 'q'
                    elif actor in first_hits and d < 5 and s['ability'] <= 0:
                        key = 'e'
                    elif d <= profile['light']['reach'] - .55:
                        key = 'j'
                    if key and not (round_no == 3 and '金甲 ×2' not in armor_cues and clock - rounds[3][1] < .45):
                        self.input('press', key)
                        attack = (actor, round_no, clock, night['score'], key)
                        last_action = clock
            # Ease off movement before the third lamp brings the party back to camp.
            if target is None and night['flight'] == 0:
                self.page.wait_for_timeout(30)
                self.hold()
            self.wait(lambda state: state['time'] != clock, '夜航时钟')
        self.hold()
        require([entry[0] for entry in rounds.values()] == [3, 4, 5] and flights == [2, 3], f'逆风轮次异常 {rounds} {flights}')
        require(first_hits == set(CREW) and first_counter, f'未验证两名角色分别出招和金圈反击 {first_hits}')
        require(handoff, '未看到换人接力合击提示')
        require('金甲 ×2' in armor_cues and '风甲破碎' in armor_cues and
                bool(armor_cues & {'金甲 ×1', '风甲裂开'}), f'未完整看到两层破甲 {armor_cues}')

    def read_letter(self, photo=False):
        letters = self.menu.get_by_role('button', name='奶家来信')
        expect(letters).to_have_text('奶家来信 1 / 8')
        expect(letters).to_be_enabled()
        letters.scroll_into_view_if_needed()
        hits = letters.evaluate('''button => {
            const {x, y, width, height} = button.getBoundingClientRect();
            return [0.5, 0.15, 0.85].flatMap(v => [0.5, 0.15, 0.85].map(u => {
                const px = x + width * u, py = y + height * v;
                const target = document.elementFromPoint(px, py);
                return {x: px, y: py, reachesButton: button.contains(target),
                    target: target?.getAttribute('class') || target?.tagName || null};
            }));
        }''')
        center = hits[0]
        self.page.mouse.click(center['x'], center['y'])
        self.report['inputs'].append([self.elapsed(), round(self.state['time'], 3), 'click', '奶家来信中心'])
        copy = self.menu.locator('.lm-copy')
        require(center['reachesButton'], f'家信按钮中心的点击被遮挡 {hits}')
        expect(self.menu.get_by_role('navigation', name='家信').get_by_role('button')).to_have_count(1)
        expect(self.menu.locator('[data-letter=ember]')).to_have_attribute('aria-pressed', 'true')
        expect(copy.get_by_role('heading', name='第八回')).to_be_visible()
        expect(copy).to_contain_text('绯灯的家信')
        expect(copy).to_contain_text('这回照得见河滩，也照得见门槛')
        self.mark('letter-after-reload' if photo else 'ember-letter', photo,
                  input='鼠标点击中心', pointer=center,
                  title=copy.get_by_role('heading').inner_text(), body=copy.locator('p').all_inner_texts())

    def reload_party(self, expected, active):
        self.responses.clear()
        self.page.reload(timeout=90000)
        expect(self.page.locator('#hud')).to_be_visible(timeout=90000)
        self.wait(lambda s: s.get('model') == active and s.get('visibleActors') == [active], '刷新后恢复当前角色', 75)
        assets = {}
        for name, original in self.report['loads'][0]['assets'].items():
            response = self.responses[name]
            require(response.url == original['url'], f'刷新后 {name} 地址变化')
            digest = original['sha256'] if response.status == 304 else hashlib.sha256(response.body()).hexdigest()
            require(digest == original['sha256'], f'刷新后 {name} 文件变化')
            assets[name] = dict(url=response.url, status=response.status, sha256=digest)
        self.report['loads'].append(dict(url=self.page.url, assets=assets))
        require(self.state['lantern'] == expected and self.state['party']['order'] == CREW and
                self.state['party']['unlocked'] == CREW and self.state['character'] == active, '进度、家信或编队未持久化')

    def play(self):
        self.open()
        initial = self.state
        require(initial['lantern'] == EMPTY and initial['party']['unlocked'] == ['frog'], '试验档并非空白')
        try:
            self.hold('w')
            self.wait(lambda s: distance(s, initial) > 2, '离开出生点以便验证返程')
        finally:
            self.hold()
        self.invite_ember()
        balance, calm = self.show_patrol_menu()
        require(balance == 4 and '最高 0 分' in calm, '第一幕邀请应得到一枚灯签')
        storm_record = self.choose_storm()
        require('最高 0 分' in storm_record and '累计获得 0 枚' in storm_record, '新档逆风纪录异常')
        departure = self.read()
        require(distance(initial, departure) > 1.5, '出发位置未与出生点区分')
        self.start_patrol()
        expect(self.hud.locator('header b')).to_have_text('1/3　逆风夜航')
        self.play_rounds()

        self.wait(lambda s: s['lantern']['earned'] == 3, '三枚灯签入账')
        expect(self.hud.locator('header b')).to_have_text('团圆灯到家了')
        expect(self.hud.locator('.nr-line span')).to_contain_text('护送 3/3')
        expect(self.hud.locator('.nr-line strong')).to_have_text('奶花灯签 ×3')
        score = self.state['night']['score']
        expected = dict(EMPTY, stormBest=score, runs=1, earned=3, letters=['ember'])
        require(score > 500 and self.state['lantern'] == expected, '逆风最高分、奖励或家信异常')
        self.verify_return(departure)
        active = self.state['character']
        self.mark('reward-and-return', True, result=self.hud.locator('.nr-score').inner_text(), crew=CREW)

        balance, _ = self.show_patrol_menu()
        require(balance == 7, '返程后灯签总数应为七枚')
        self.read_letter()
        self.reload_party(expected, active)
        self.verify_return(departure)
        balance, calm = self.show_patrol_menu()
        storm = self.choose_storm()
        require(balance == 7 and '最高 0 分' in calm and f'最高 {score} 分' in storm and
                '累计获得 3 枚' in storm, '刷新后的灯签或夜航纪录异常')
        self.mark('reloaded-storm-record', True, tickets=balance, stormRecord=storm, calmRecord=calm,
                  crew=self.state['party']['order'])
        self.read_letter(photo=True)
        require(not self.report['errors'], f'Chrome 报错 {self.report["errors"]}')
        self.report['passed'] = True


def main():
    with tempfile.TemporaryDirectory(prefix='storm-patrol-') as directory, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=['--enable-gpu', '--use-angle=d3d11'])
        trial = StormPatrol(browser, Path(directory))
        try:
            trial.play()
        finally:
            trial.hold()
            browser.close()
        final = OUT / (datetime.now().astimezone().strftime('%Y%m%d-%H%M%S-') + trial.slot[-6:])
        shutil.copytree(directory, final)
        (final / 'report.json').write_text(json.dumps(trial.report, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
        print(final, flush=True)


if __name__ == '__main__':
    main()
