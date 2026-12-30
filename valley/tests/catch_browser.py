"""Play the Catch a Beat stories through a fresh Chrome test slot."""

import argparse
import json
import math
import time
import traceback
import uuid
from pathlib import Path
from urllib.parse import urlencode, urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'node_modules/.starfall/duet-browser'
ORIGIN = 'http://127.0.0.1:8765'
CARDS = json.loads((ROOT / 'art/starfall/catch-script.json').read_text('utf8'))['cases']
KEYS = {'bowl': 'g', 'attack': 'j', 'wave': 'e', 'burst': 'q'}
WAVE_LABELS = ['守灯 · 初雨', '守灯 · 夹击', '守灯 · 回潮']
PARTY_KEYS = ('party', 'character', 'model', 'visibleActors', 'hp', 'x', 'y', 'z')

READ = """() => {
    const {rainAction, catchSpot} = document.body.dataset;
    const stage = document.querySelector('#rainStage');
    const text = sel => stage?.querySelector(sel)?.textContent ?? '';
    return {state: JSON.parse(document.querySelector('#playState')?.textContent || '{}'),
        action: rainAction || '', spot: catchSpot || '', label: text('header b'),
        hint: text('.rain-guide b'), cue: text('footer span'), timer: text('time'),
        gold: stage?.classList.contains('catch-gold')};
}"""

LAYOUT = """({selectors, pairs}) => {
    const issues = [], boxes = {};
    const overlaps = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 &&
        Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
    for (const [selector, control] of selectors) {
        const nodes = Array.from(document.querySelectorAll(selector)).filter(el =>
            el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
        boxes[selector] = nodes.map((el, i) => {
            const b = el.getBoundingClientRect(), name = nodes.length > 1 ? `${selector}[${i}]` : selector;
            const x = b.x + b.width/2, y = b.y + b.height/2;
            const scrollParent = el.parentElement?.closest('.sf-pair-page section, .sf-side, .sf-dialogue, .sf-castbar');
            const scrollable = scrollParent && /auto|scroll/.test(getComputedStyle(scrollParent).overflowY)
                && scrollParent.scrollHeight > scrollParent.clientHeight + 2;
            if (b.left < -2 || b.right > innerWidth+2 || (!scrollable && (b.top < -2 || b.bottom > innerHeight+2)))
                issues.push(`${name} outside viewport`);
            if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth+2 && getComputedStyle(el).overflowX !== 'auto')
                issues.push(`${name} horizontal text overflow`);
            if (control && !el.disabled && !scrollable && !el.contains(document.elementFromPoint(x,y)))
                issues.push(`${name} center obscured`);
            return b.toJSON();
        });
    }
    for (const [a,b] of pairs)
        if (boxes[a]?.some(x => boxes[b]?.some(y => overlaps(x,y)))) issues.push(`${a} overlaps ${b}`);
    return {viewport:[innerWidth, innerHeight], boxes, issues};
}"""


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def book_balance(book):
    return {k: v for k, v in book.items() if k not in ('revision', 'together')}


class CatchBrowser:
    def __init__(self, browser, args):
        self.touch = args.touch
        mode = 'touch' if self.touch else 'keyboard'
        self.slot = 'catch-' + uuid.uuid4().hex[:12]
        self.out = OUT / f'{mode}-{self.slot}'
        self.out.mkdir(parents=True)
        self.url = ORIGIN + '/game/?' + urlencode(dict(
            trial='play', event='rain', quality=args.quality, slot=self.slot))
        width, height = args.width, args.height
        self.context = browser.new_context(viewport=dict(width=width, height=height), has_touch=self.touch)
        self.page = self.context.new_page()
        self.page.set_default_timeout(16000)
        # Keep no reference to canvases or contexts, otherwise the test itself
        # can prevent collection when switching from one studio to the next.
        self.page.add_init_script("""(() => {
            const get = HTMLCanvasElement.prototype.getContext, seen = new WeakSet();
            const stats = window.pairWebGL = {count: 0, lost: [], world: 0};
            HTMLCanvasElement.prototype.getContext = function(kind, ...options) {
                const gl = get.call(this, kind, ...options);
                if (gl && kind.includes('webgl') && !seen.has(this)) {
                    seen.add(this);
                    const id = ++stats.count;
                    if (this.id === 'world') stats.world = id;
                    this.addEventListener('webglcontextlost', () => stats.lost.push(id));
                }
                return gl;
            };
        })()""")
        self.cdp = self.context.new_cdp_session(self.page) if self.touch else None
        self.keys, self.finger = set(), None
        self.menu = self.page.locator('#starMenu')
        self.data = {}
        self.report = dict(mode=mode, chrome=browser.version, viewport=[width, height], quality=args.quality,
                           slot=self.slot, cases=[], errors=[], layouts={}, loads=[], passed=False)
        self.page.on('pageerror', lambda e: self.report['errors'].append(f'page: {e}'))
        self.page.on('console', self.console)
        self.page.on('response', self.response)
        self.context.route('**/*', self.local_only)

    def local_only(self, route):
        parsed = urlsplit(route.request.url)
        if parsed.scheme in ('http', 'https') and parsed.netloc != urlsplit(ORIGIN).netloc:
            self.report['errors'].append(f'blocked request: {parsed.netloc}{parsed.path}')
            route.abort()
        else:
            route.continue_()

    def console(self, message):
        if (message.type == 'error' or 'too many active webgl contexts' in message.text.lower()
                or 'context lost' in message.text.lower()):
            self.report['errors'].append(f'console: {message.text}')

    def response(self, result):
        parsed = urlsplit(result.url)
        if result.status >= 400:
            self.report['errors'].append(f'HTTP {result.status}: {parsed.path}')
        if parsed.path in ('/game/runtime/valley.js', '/game/valley.css', '/game/assets/valley.json'):
            self.report['loads'][-1][parsed.path] = parsed.query

    def read(self):
        self.data = self.page.evaluate(READ)
        return self.data['state']

    def wait(self, condition, label, timeout=20):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            state = self.read()
            if condition(state):
                return state
            self.page.wait_for_timeout(28)
        raise TimeoutError(label + ' | ' + self.data.get('label', '') + ' | ' + self.data.get('hint', ''))

    def press_menu(self, selector):
        button = self.menu.locator(selector).first
        button.wait_for()
        if self.touch:
            button.tap()
        else:
            for _ in range(64):
                if button.evaluate('b => b === document.activeElement'):
                    break
                self.page.keyboard.press('Tab')
            else:
                raise AssertionError('Tab could not reach ' + selector)
            self.page.keyboard.press('Enter')
        self.page.locator('#starMenu[aria-busy=true]').wait_for(state='hidden')

    def pick(self, who):
        self.press_menu(f'[data-who={who}]')
        self.menu.locator(f'.sf-form[data-model={who}] canvas').wait_for()

    def shot(self, name):
        path = self.out / f'{name}.jpg'
        self.page.screenshot(path=path, quality=91, timeout=10000)
        return path.name

    def layout(self, name, stage):
        if stage == 'cast':
            selectors = [('.sf-side', False), ('.sf-side h1', False), ('.sf-first-steps button', True),
                         ('[data-who][aria-pressed=true]', True)]
            pairs = []
        elif stage == 'plan':
            selectors = [('.sf-pair-page header', False), ('.sf-pair-page section', False),
                         ('.sf-pair-page footer button', True), ('.sf-return-list button', True)]
            pairs = []
        elif stage == 'story':
            selectors = [('.sf-dialogue', False), ('.sf-line', False), ('.sf-dialogue footer button', True),
                         ('.sf-two header button', True)]
            pairs = []
        else:
            selectors = [('.rain-tally', False), ('.rain-guide', False), ('.pair-subtitle', False),
                         ('#rainStage button', True)]
            if self.touch:
                selectors += [('#quickParty button[data-member]', True), ('#actions button[data-act]', True)]
            pairs = [('.rain-tally', '.rain-guide'), ('.rain-guide', '#rainStage button'),
                     ('.rain-guide', '.pair-subtitle'), ('#quickParty button[data-member]', '#actions button[data-act]')]
        self.report['layouts'][name] = self.page.evaluate(LAYOUT, dict(selectors=selectors, pairs=pairs))

    def open(self, reload=False):
        self.report['loads'].append({})
        if reload:
            self.page.reload(timeout=65000)
        else:
            self.page.goto(self.url, timeout=65000)
        self.menu.locator('.sf-form[data-model=sunny] canvas').wait_for(timeout=60000)
        return self.wait(lambda s: s.get('starBook') and s.get('visibleActors') == ['frog'], 'load game')

    def stage(self, state, previous):
        lesson = state['rain'].get('lesson') or {}
        if lesson.get('phase'):
            return lesson['phase'], lesson.get('wave', 1), lesson.get('wicks')
        label = self.data['label']
        if label in WAVE_LABELS:
            return 'guard', 1 + WAVE_LABELS.index(label), int(self.data['timer'][0]) if '芯' in self.data['timer'] else None
        if label.startswith('两个人的回音') or label == '灯还亮着，回去吧':
            return 'home', previous[1], previous[2]
        if label in ('跟我敲碗', '接住余响'):
            return 'bowl', 1, None
        if self.data['timer'] == '二' or '/ 3' in self.data['timer']:
            return 'signature', 1, None
        return previous

    def steer(self, angle=None):
        if self.touch:
            if angle is None:
                if self.finger:
                    self.cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
                    self.finger = None
                return
            x, y, radius = self.pad
            point = dict(x=round(x+radius*math.sin(angle)), y=round(y-radius*math.cos(angle)))
            if point != self.finger:
                self.cdp.send('Input.dispatchTouchEvent', dict(type='touchMove' if self.finger else 'touchStart',
                                                              touchPoints=[point]))
                self.finger = point
            return
        directions = ('w', 'wd', 'd', 'ds', 's', 'sa', 'a', 'aw')
        held = set(directions[round(angle * 4/math.pi) % 8]) if angle is not None else set()
        for key in sorted(self.keys - held):
            self.page.keyboard.up(key)
        for key in sorted(held - self.keys):
            self.page.keyboard.down(key)
        self.keys = held

    def action(self, key, slot=None):
        if not self.touch:
            self.page.keyboard.press(str(slot + 1) if slot is not None else KEYS[key])
            return
        selector = f'#quickParty button:nth-child({slot+1})' if slot is not None else f'#actions [data-act={key}]'
        x, y, hit = self.page.locator(selector).evaluate("""b => {
            const r = b.getBoundingClientRect(), x = r.x+r.width/2, y = r.y+r.height/2;
            return [x, y, !b.disabled && b.contains(document.elementFromPoint(x,y))];
        }""")
        check(hit, 'Touch target is obscured or disabled: ' + selector)
        self.page.touchscreen.tap(x, y)

    def capture(self, case, label, stage):
        name = case['who'] + '-' + label
        if stage in ('story', 'plan'):
            joint = self.menu.locator('.sf-pair-stage[data-players]')
            joint.locator('canvas').wait_for(timeout=30000)
            heads = joint.get_attribute('data-players').split()
            check(len(set(heads)) == 2 and case['who'] in heads, f'{name} missing actor: {heads}')
            if label != 'opening':
                check(case['pairedWith'] in heads, f'{name} missing partner: {heads}')
            self.page.wait_for_timeout(370)
            case.setdefault('onStage', {})[label] = heads
        self.layout(name, stage)
        case['shots'][label] = self.shot(name)

    def play(self, who, remembered):
        print(self.report['mode'], who, flush=True)
        partner = CARDS[who]['partner']
        case = dict(who=who, pairedWith=partner, actions=[], transitions=[], shots={})
        self.report['cases'].append(case)
        self.pick(who)
        self.capture(case, 'cast', 'cast')
        self.press_menu('[data-do=pair]')
        self.menu.locator('.sf-two').wait_for()
        self.capture(case, 'opening', 'story')
        self.press_menu('[data-do=pair-jump]')
        self.menu.locator('.sf-pair-page').wait_for()
        self.capture(case, 'plan', 'plan')
        self.press_menu('[data-do=pair-bowl]')
        self.page.locator('#rainStage:not([hidden])').wait_for()
        s = self.wait(lambda q: q['rain']['active'] and q['model'] == partner, 'loaned cast')
        check(s['party']['order'] == [partner, who] and s['visibleActors'] == [partner], 'Incorrect temporary cast')
        case['loan'] = s['party']['order']
        if self.touch:
            b = self.page.locator('#movePad').bounding_box()
            self.pad = b['x'] + b['width']/2, b['y'] + b['height']/2, b['width']*.42
        start = time.monotonic()
        started_at = s['time']
        seen, rendered = set(), set()
        previous = ('bowl', 1, None)
        last_input = -1
        while self.read()['rain']['active']:
            s = self.data['state']
            elapsed = time.monotonic() - start
            phase, wave, wicks = self.stage(s, previous)
            lesson = s['rain'].get('lesson') or {}
            if 'guardHits' in lesson:
                case['guardHits'] = lesson['guardHits']
            if s['visibleActors'] == [s['character']] and s['model'] == s['character']:
                rendered.add(s['character'])
            check(elapsed < 100, f'Timeout in {who} {phase} {wave} | {self.data["hint"]} | {self.data["cue"]}')
            if (phase, wave, wicks) != previous or not case['transitions']:
                case['transitions'].append(dict(phase=phase, wave=wave, wicks=wicks, wallSeconds=round(elapsed, 2),
                                                gameSeconds=round(s['time']-started_at, 2), cue=self.data['cue']))
                previous = phase, wave, wicks
            target = s['rain']['target']
            label = f'guard-{wave}' if phase == 'guard' else phase
            if label not in seen and (target or phase == 'home'):
                self.steer()
                seen.add(label)
                self.capture(case, label, 'battle')
                continue
            act, spot = self.data['action'], self.data['spot']
            if act != 'bowl' and (s['busy'] or not target):
                self.steer()
            elif s['time'] > last_input + .10:
                if spot and s['switchCd'] <= .01:
                    self.steer()
                    slot = int(spot)
                    self.log_action(case, s, start, phase, wave, 'switch', s['party']['order'][slot])
                    self.action('switch', slot)
                    last_input = s['time']
                elif act in KEYS and (act != 'bowl' or self.data['gold']):
                    self.steer()
                    self.log_action(case, s, start, phase, wave, act)
                    self.action(act)
                    last_input = s['time']
                elif phase == 'guard' and '回到碗灯旁' in self.data['hint']:
                    lamp = lesson.get('lamp') or target
                    self.steer(math.atan2(lamp['x']-s['x'], lamp['z']-s['z']) - s['cameraYaw'])
                else:
                    self.steer()
            self.page.wait_for_timeout(25)
        self.steer()
        case['wallSeconds'] = round(time.monotonic() - start, 2)
        case['gameSeconds'] = round(self.data['state']['time']-started_at, 2)
        case['renderedActors'] = sorted(rendered)
        check({'bowl', 'signature', 'guard-1', 'guard-2', 'guard-3'} <= seen, f'Incomplete stages: {seen}')
        check(rendered == {partner, who}, f'Temporary pair did not both render: {rendered}')
        bowl = case['actions']
        check(any([x['input'] for x in bowl[i:i+3]] == ['bowl', 'switch', 'attack'] and
                  bowl[i]['phase'] == 'bowl' and bowl[i]['gold'] and
                  bowl[i+1]['target'] == who and bowl[i+2]['actor'] == who
                  for i in range(len(bowl)-2)), 'No gold beat, partner switch, and normal strike sequence')
        check({'attack', 'wave', 'burst'} <= {a['input'] for a in bowl}, 'Incomplete combat input coverage')
        s = self.wait(lambda q: not q['rain']['active'] and q['visibleActors'] == ['frog'] and
                      set(q['starBook'].get('together', [])) == remembered | {who}, 'saved memory and restored cast')
        self.restored(s)
        receipt = s['rain'].get('pair')
        if receipt is not None:
            check(receipt['id'] == who and not receipt['cancelled'] and receipt['status'] == 'saved',
                  f'Invalid completion receipt: {receipt}')
        check(s['starBook']['revision'] == self.base['starBook']['revision'] + len(remembered) + 1,
              'Completion should record each memory once')
        case.update(memory=s['starBook']['together'], receipt=receipt,
                    lampBreaks=s['rain']['score'], restoredParty=s['party']['order'])
        self.menu.locator('.sf-two').wait_for()
        self.capture(case, 'ending', 'story')
        self.press_menu('[data-do=pair-jump]')
        self.press_menu('.sf-dialogue footer [data-do=next]')
        self.menu.locator('[data-do=pair-replay]').wait_for()
        self.capture(case, 'memory', 'plan')
        self.press_menu('.sf-return-list [data-do=pair-return]')
        self.menu.locator(f'.sf-form[data-model={who}] canvas').wait_for()
        check(self.menu.locator('[data-do=pair] i').count() > 0, 'Completed stamp missing from the character page')
        self.capture(case, 'returned', 'cast')
        print(who, case['wallSeconds'], 's', 'lamp breaks', case['lampBreaks'], flush=True)

    def log_action(self, case, state, start, phase, wave, key, target=None):
        case['actions'].append(dict(input=key, actor=state['character'], target=target, phase=phase, wave=wave,
                                    wallSeconds=round(time.monotonic()-start, 2), gameTime=round(state['time'], 3),
                                    gold=self.data['gold'], hint=self.data['hint']))

    def restored(self, state):
        for key in PARTY_KEYS:
            check(state[key] == self.base[key], f'Original save changed: {key}')
        check(not state['battle'] and not state['rain']['active'], 'Battle remained active after returning')
        check(book_balance(state['starBook']) == book_balance(self.base['starBook']), 'Unrelated star ledger changed')

    def check_contexts(self, stage):
        stats = self.page.evaluate("""() => ({...window.pairWebGL,
            attached: !!document.querySelector('canvas#world')?.isConnected})""")
        self.report.setdefault('contexts', {})[stage] = stats
        check(stats['world'] and stats['attached'] and not stats['lost'] and stats['count'] <= 3,
              f'World, solo and duo should share three stable canvases: {stats}')

    def run(self, picks):
        self.base = self.open()
        self.report['graphics'] = self.base['graphics']
        check(self.base['party']['order'] == ['frog'] and self.base['party']['unlocked'] == ['frog'] and
              not self.base['starBook'].get('together'), 'Expected an untouched save with only Frog')
        remembered = set()
        for who in picks:
            self.play(who, remembered)
            remembered.add(who)
        self.check_contexts('lessons')
        s = self.open(reload=True)
        self.restored(s)
        check(set(s['starBook']['together']) == remembered, 'Reload lost completed memories')
        self.report['reloadedMemories'] = s['starBook']['together']
        for who in picks:
            self.pick(who)
            self.press_menu('[data-do=pair]')
            self.press_menu('[data-do=pair-jump]')
            self.menu.locator('[data-do=pair-replay]').wait_for()
            self.press_menu('[data-do=pair-replay]')
            self.menu.locator('.sf-two').wait_for()
            check('回去的路上' in self.menu.locator('.sf-two header small').inner_text(), 'Reloaded ending is unavailable')
            self.capture(self.report['cases'][picks.index(who)], 'reload-ending', 'story')
            self.press_menu('.sf-two [data-do=pair-return]')
        self.check_contexts('memories')
        check(not self.report['errors'], self.report['errors'])
        issues = {k: x['issues'] for k, x in self.report['layouts'].items() if x['issues']}
        check(not issues, f'Layout issues: {issues}')
        self.report['passed'] = True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pick', nargs='+', default=['all'], choices=['all', *CARDS])
    parser.add_argument('--touch', action='store_true')
    parser.add_argument('--width', type=int)
    parser.add_argument('--height', type=int)
    parser.add_argument('--quality', choices=['low', 'medium', 'high', 'auto'], default='high')
    args = parser.parse_args()
    args.width = args.width or (866 if args.touch else 1280)
    args.height = args.height or (308 if args.touch else 720)
    picks = list(CARDS) if 'all' in args.pick else list(dict.fromkeys(args.pick))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--enable-gpu', '--use-angle=d3d11'])
        game = CatchBrowser(browser, args)
        print(game.out, flush=True)
        try:
            game.run(picks)
        except Exception:
            game.report['failure'] = traceback.format_exc()
            try:
                game.report['lastObservation'] = game.data
                game.report['failureShot'] = game.shot('failure')
            except Exception as evidence_error:
                game.report['errors'].append(f'failure screenshot: {evidence_error}')
            raise
        finally:
            (game.out / 'report.json').write_text(json.dumps(game.report, ensure_ascii=False, indent=2) + '\n', 'utf8')
            game.context.close()
            browser.close()


if __name__ == '__main__':
    main()
