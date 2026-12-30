"""Play Night Voyage's two handovers and temporary leader in the served game.

From valley/: python -B tests/relief_browser.py
A fresh Chrome context per viewport holds one page and one private QA slot.
All gameplay uses Playwright keyboard events or CDP touch contacts. The full
run seeds two prerequisites between the completed ferry and the flight. Use
--phase relief to seed all four prerequisites and exercise only the flight.
"""
import argparse
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import subprocess
import time
from urllib.parse import urlsplit
from uuid import uuid4

from playwright.sync_api import sync_playwright


VALLEY = Path(__file__).resolve().parents[1]
ORIGIN = 'http://127.0.0.1:8765'
BASE = VALLEY / 'node_modules/.starfall/relief-browser'
STATE = "() => JSON.parse(document.querySelector('#playState')?.textContent || '{}').voyage"
BOOK = """async ({slot, marks}) => {
    if (!/^vd-[a-f0-9]{16}$/.test(slot) ||
        location.origin !== 'http://127.0.0.1:8765' ||
        location.pathname !== (marks ? '/game/title.css' : '/game/adventure.html') ||
        location.search !== '?event=voyage&trial=play&slot='+slot)
        throw Error('Unsafe QA Journey URL');
    const name='milkwa.echo-valley.qa.'+slot;
    const names=(await indexedDB.databases()).map(db=>db.name);
    if (!names.includes(name) || names.some(n=>n.startsWith('milkwa.echo-valley.v1')))
        throw Error('Expected the private QA slot');
    return new Promise((resolve,reject)=>{
        const open=indexedDB.open(name);
        open.onupgradeneeded=()=>open.transaction.abort();
        open.onerror=()=>reject(open.error);
        open.onsuccess=()=>{
            const db=open.result;
            const tx=db.transaction('adventure',marks?'readwrite':'readonly');
            const store=tx.objectStore('adventure'), req=store.get('main');
            req.onsuccess=()=>{
                const saved=req.result, v=saved?.voyage;
                if (!marks) return;
                const n=v?.pages[1]?.result?.length;
                if ((n!==0&&n!==2) || n+marks.length!==4 ||
                    (n===2&&!['soup','hand'].includes(v.pages[1].result[0].favor))) {
                    tx.abort(); return;
                }
                v.pages[1].result.push(...marks.map(frames=>({frames,team:v.team,stars:1,score:0})));
                v.revision+=marks.length;
                store.put(saved,'main');
            };
            tx.oncomplete=()=>{db.close();resolve(req.result?.voyage ?? null);};
            tx.onabort=()=>{db.close();reject(tx.error ?? Error('Unexpected QA prerequisite'));};
        };
    });
}"""
MEASURE = """selector => [...document.querySelectorAll(selector)].flatMap(el=>{
    if (!el.getClientRects().length) return [];
    const r=el.getBoundingClientRect();
    const clipped=[Math.max(0,-r.left),Math.max(0,-r.top),
        Math.max(0,r.right-innerWidth),Math.max(0,r.bottom-innerHeight)];
    for(let p=el.parentElement;p&&p.id!=='voyage';p=p.parentElement){
        const style=getComputedStyle(p), b=p.getBoundingClientRect();
        if (style.overflowX!=='visible'){
            clipped[0]=Math.max(clipped[0],b.left-r.left);
            clipped[2]=Math.max(clipped[2],r.right-b.right);
        }
        if (style.overflowY!=='visible'){
            clipped[1]=Math.max(clipped[1],b.top-r.top);
            clipped[3]=Math.max(clipped[3],r.bottom-b.bottom);
        }
    }
    const front=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return [{label:el.textContent.trim()||el.getAttribute('aria-label'),
        rect:[r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10),
        clipped:clipped.map(n=>Math.round(n*10)/10),
        overflow:[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight],
        button:el.matches('button'), notification:el.matches('.vd-alert,.vd-notice'),
        hit:el.contains(front), keyboardBadge:!!el.querySelector('kbd')}];
})"""
INPUTS = """() => {
    window.reliefTrusted={key:0,touch:0,mouse:0};
    addEventListener('keydown',e=>{if(e.isTrusted)window.reliefTrusted.key++;},true);
    addEventListener('pointerdown',e=>{
        if(e.isTrusted&&e.pointerType in window.reliefTrusted) window.reliefTrusted[e.pointerType]++;
    },true);
}"""


class Controls:
    def __init__(self, page, cdp, touch):
        self.page, self.cdp, self.touch = page, cdp, touch
        self.held = set()
        self.points = {}
        self.stick = None
        self.ids = {'stick': 1, 'act': 2, 'dash': 3, 'skill': 4}

    def update_keys(self, keys):
        for key in sorted(self.held - keys):
            self.page.keyboard.up(key)
        for key in sorted(keys - self.held):
            self.page.keyboard.down(key)
        self.held = keys

    def send_touch(self, event, points):
        self.cdp.send('Input.dispatchTouchEvent', {
            'type': event,
            'touchPoints': [dict(id=self.ids[name], x=xy[0], y=xy[1])
                            for name, xy in points.items()],
        })

    def center(self, name):
        box = self.page.locator(f'.vd-course [data-key="{name}"]').bounding_box()
        assert box, name
        return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2, box['width']

    def update_touch(self, wanted):
        removed = self.points.keys() - wanted.keys()
        for key in removed:
            self.send_touch('touchEnd', {key: self.points.pop(key)})
        added = wanted.keys() - self.points.keys()
        for key in added:
            self.points[key] = wanted[key]
            self.send_touch('touchStart', self.points)
        if self.points != wanted:
            self.points = wanted
            self.send_touch('touchMove', self.points)

    def steer(self, x=0, z=0, *, act=False, dash=False):
        if self.touch:
            wanted = {}
            if x or z:
                if self.stick is None:
                    self.stick = self.center('stick')
                sx, sy, width = self.stick
                r = width * .402
                wanted['stick'] = round(sx + x * r, 1), round(sy - z * r, 1)
            for key, enabled in [('act', act), ('dash', dash)]:
                if enabled:
                    wanted[key] = self.points.get(key) or self.center(key)[:2]
            self.update_touch(wanted)
        else:
            keys = set()
            if abs(x) > .32:
                keys.add('d' if x > 0 else 'a')
            if abs(z) > .32:
                keys.add('w' if z > 0 else 's')
            if act:
                keys.add('j')
            if dash:
                keys.add('k')
            self.update_keys(keys)

    def action(self, name):
        if self.touch:
            here = self.points.copy()
            self.update_touch({**here, name: self.center(name)[:2]})
            self.update_touch(here)
        else:
            self.page.keyboard.press({'act': 'j', 'skill': 'e', 'dash': 'k'}[name])

    def clear(self):
        if self.touch:
            if self.points:
                self.send_touch('touchCancel', {})
                self.points.clear()
        else:
            self.update_keys(set())
        self.stick = None


class Trial:
    def __init__(self, context, dimensions, favor, output):
        self.context = context
        self.page = context.new_page()
        self.page.add_init_script(f'({INPUTS})()')
        self.page.set_default_timeout(18000)
        self.cdp = context.new_cdp_session(self.page)
        self.touch = favor == 'hand'
        self.controls = Controls(self.page, self.cdp, self.touch)
        self.favor, self.output = favor, output
        self.slot = 'vd-' + uuid4().hex[:16]
        self.query = '?event=voyage&trial=play&slot=' + self.slot
        self.url = ORIGIN + '/game/adventure.html' + self.query
        self.report = dict(slot=self.slot, viewport=dimensions, favor=favor,
                           input='touch' if self.touch else 'keyboard and mouse',
                           build=[], checks=[], layout=[], errors=[], inputs=[], last={})
        self.page.on('pageerror', lambda e: self.report['errors'].append(str(e)))
        self.page.on('console', self.console)
        self.page.on('response', self.resource)

    def write(self):
        (self.output / f'{self.favor}-report.json').write_text(
            json.dumps(self.report, ensure_ascii=False, indent=2), encoding='utf-8')

    def console(self, message):
        if (self.page.url == ORIGIN + '/game/title.css' + self.query
                and message.location['url'] == ORIGIN + '/favicon.ico'):
            return  # Chrome's implicit favicon request for the inert fixture page.
        if message.type == 'error' or (message.type == 'warning' and '夜渡场景' in message.text):
            self.report['errors'].append(message.text)

    def resource(self, response):
        url = urlsplit(response.url)
        if url.path == '/game/runtime/valley.js' and response.url not in self.report['build']:
            self.report['build'].append(response.url)
        if response.status >= 400 and url.path.startswith('/game/'):
            self.report['errors'].append(f'{response.status} {url.path}')

    def note(self, label, **data):
        self.report['checks'].append(dict(label=label, **data))
        self.write()
        print(self.favor, label, flush=True)

    def expect(self, expression, timeout=25000):
        h = self.page.wait_for_function(
            '() => {const v=(' + STATE + ')(); return v && (' + expression + ') && v}',
            timeout=timeout)
        try:
            return h.json_value()
        finally:
            h.dispose()

    def state(self):
        return self.page.evaluate(STATE)

    def target(self, selector):
        return self.page.locator(f'#voyage {selector}:visible').first

    def button(self, key):
        return self.target(f'[data-vdo="{key}"]')

    def press(self, key):
        target = self.button(key)
        (target.tap if self.touch else target.click)()

    def snap(self, label, selector=None):
        if selector:
            rows = self.page.evaluate(MEASURE, selector)
            assert rows, (label, selector)
            overlaps = []
            for note in (row for row in rows if row['notification']):
                for button in (row for row in rows if row['button']):
                    ax, ay, aw, ah = note['rect']
                    bx, by, bw, bh = button['rect']
                    if min(ax+aw,bx+bw)-max(ax,bx)>1 and min(ay+ah,by+bh)-max(ay,by)>1:
                        overlaps.append((note['label'], button['label']))
            self.report['layout'].append(dict(label=label, elements=rows, overlaps=overlaps))
        self.page.screenshot(path=self.output / f'{self.favor}-{label}.png', timeout=18000)
        self.report['last'] = self.state()

    def book(self):
        return self.page.evaluate(BOOK, dict(slot=self.slot, marks=None))

    def remember_inputs(self):
        inputs=self.page.evaluate('window.reliefTrusted')
        self.report['inputs'].append(inputs)

    def open(self):
        self.page.goto(self.url, wait_until='domcontentloaded')
        self.expect("v.open&&v.page==='map'&&!v.dialog")
        assert not self.target('.vd-temporary').count()

    def ticket(self, index, first=False):
        self.press('station:1')
        if first:
            self.expect("v.page==='lines'&&v.scene?.ready")
            self.press('jump')
        row = self.expect(f"v.page==='ticket'&&v.station===1&&v.index==={index}&&!v.pending")
        return row

    def depart(self, route):
        self.press('begin')
        return self.expect(f"v.page==='course'&&v.run?.route==='{route}'&&v.run.ready", 70000)

    def pilot(self, order, timeout, label):
        deadline = time.monotonic() + timeout
        tick = -1
        try:
            while time.monotonic() < deadline:
                v = self.state()
                if v.get('page') == 'result' and not v.get('pending'):
                    assert '灯已点亮' in self.target('.vd-result h1').inner_text(), v
                    return v
                run = v.get('run')
                if run and run.get('ready') and run['ticks'] != tick:
                    assert not run['paused'], v
                    tick = run['ticks']
                    self.report['last'] = run
                    order(run)
                self.page.wait_for_timeout(52)
            raise AssertionError(f'{label} timed out: {self.report["last"]}')
        finally:
            self.controls.clear()

    def trail(self):
        self.depart('trail')
        side = -1 if self.favor == 'soup' else 1
        first_job = '接汤' if side < 0 else '牵手'
        captured = set()
        last_action = -50

        def drive(r):
            nonlocal last_action
            d = r['details']
            dx, dz = d['xGoal'] - d['x'], d['zGoal'] - d['z']
            distance = math.hypot(dx, dz)
            if d.get('handedOver') and d.get('job') == first_job and 'choice' not in captured:
                self.controls.clear()
                self.snap('01-trail-handover', '.vd-live, .vd-keys .vd-key')
                self.note('trail handover', details=d, meter=r['meter'])
                captured.add('choice')
            if d['action'] == 'e' and distance < 3.8:
                dx += side * .97
            aim = max(math.hypot(dx, dz), .03)
            command_x, command_z = dx / aim, dz / aim
            if not self.touch:
                # Near a fork, align with the centre of the chosen half first.
                if d['action'] == 'e' and distance < 3.8:
                    if abs(dx) < .25:
                        command_x = 0
                    if abs(dz) < .35:
                        command_z = 0
            if (d['action'] == 'e' and distance < 1.64 and d.get('hand') == (side > 0)
                    and d['air'] < .28 and r['ticks'] - last_action > 18):
                self.controls.steer()
                self.controls.action('skill')
                last_action = r['ticks']
                return
            self.controls.steer(command_x, command_z, dash=d['action'] != 'j')
            if (d['action'] == 'j' and distance < 2.52 and d['air'] < .09
                    and r['ticks'] - last_action >= 52):
                self.controls.action('act')
                last_action = r['ticks']

        result = self.pilot(drive, 175, 'trail')
        assert 'choice' in captured, result
        assert result['pageMark']['result'][0]['favor'] == self.favor, result
        self.snap('02-result', '.vd-receipt footer button, .vd-receipt p')
        self.note('first result saved', mark=result['pageMark']['result'][0])

    def ferry(self):
        self.press('next')
        self.expect("v.page==='ticket'&&v.index===1")
        self.depart('tide')
        captured = set()
        fork_rows = []
        last_goal = None
        exit_lane = None
        old_x = old_tick = 0
        old_pearls = 0
        self.snap('03-ferry-entry', '.vd-live, .vd-keys .vd-key')

        def drive(r):
            nonlocal last_goal, exit_lane, old_x, old_tick, old_pearls
            d = r['details']
            assert d.get('favor') == self.favor, d
            flash = r['meter'].get('flash', '')
            marker = '汤还热着' if self.favor == 'soup' else '小手拉稳了'
            if marker in flash and d['goalZ'] not in captured:
                assert d['pearls'] > old_pearls and d['range'] >= 4.2, (d, old_pearls)
                captured.add(d['goalZ'])
                fork_rows.append(dict(ticks=r['ticks'], details=d, flash=flash, pearlsBefore=old_pearls))
                exit_lane = last_goal, d['x']
                self.snap(f'04-ferry-reward-{len(fork_rows)}', '.vd-notice, .vd-live, .vd-keys .vd-key')
            candidates = d['targets']
            goal = (min(candidates) if self.favor == 'soup' else max(candidates)) if d['kind']=='fork' else min(
                candidates, key=lambda x: abs(d['x']-x))
            if last_goal != d['goalZ']:
                old_tick = r['ticks']
                last_goal = d['goalZ']
            velocity = (d['x'] - old_x) / max(1, r['ticks'] - old_tick)
            if r['ticks'] == old_tick:
                velocity = 0
            gap = goal - d['x'] - 6 * velocity
            leaving_fork = exit_lane is not None and d['z'] < exit_lane[0] + 8
            if leaving_fork:
                gap = exit_lane[1] - d['x'] - 6 * velocity
            x = max(-1, min(1, gap * .65))
            approaching_fork = d['kind']=='fork' and d['goalZ']-d['z']<15
            forward = leaving_fork or not approaching_fork or abs(gap)<1.3
            self.controls.steer(x, act=forward)
            old_x, old_tick, old_pearls = d['x'], r['ticks'], d['pearls']

        result = self.pilot(drive, 175, 'ferry')
        assert len(fork_rows) == 2, fork_rows
        assert len(result['pageMark']['result']) == 2, result
        self.note('both ferry branches rewarded', forks=fork_rows)
        self.snap('05-ferry-result', '.vd-receipt footer button')

    def assert_team(self, saved_team, state=None):
        assert (state or self.state())['team'] == saved_team
        assert self.book()['team'] == saved_team

    def assert_relief(self, invited):
        relief = self.button('relief')
        expected = '换回原队' if invited else '请星柚领路'
        assert expected in relief.inner_text(), relief.inner_text()
        assert relief.get_attribute('aria-pressed') == str(invited).lower()

    def pause_and_leave(self):
        if self.touch:
            self.press('pause')
        else:
            self.page.keyboard.press('Escape')
        self.expect("v.dialog==='pause'&&v.run?.paused")
        self.press('leave')
        self.expect("v.open&&v.page==='map'&&!v.run")
        self.ticket(4)
        self.assert_relief(False)

    def wind(self, prerequisites, standalone=False):
        from_ferry = self.book()
        team = from_ferry['team']
        if not standalone:
            assert from_ferry['pages']['1']['result'][0]['favor'] == self.favor
        self.report['seededPassages'] = [i+1 for i in range(4-len(prerequisites), 4)]
        self.remember_inputs()
        self.page.goto(ORIGIN + '/game/title.css' + self.query)
        self.page.evaluate(BOOK, dict(slot=self.slot, marks=prerequisites))
        self.open()
        self.ticket(4)
        self.assert_relief(False)
        self.snap('06-original-ticket', '.vd-ticket footer button')
        self.press('relief')
        self.assert_relief(True)
        alert = self.target('.vd-alert')
        assert '只领这一段，靠岸自动归队' in alert.inner_text()
        self.snap('07-borrowed-ticket', '.vd-ticket footer button, .vd-alert')
        self.assert_team(team)
        self.press('relief')
        self.assert_relief(False)
        assert '已换回原队' in alert.inner_text()
        self.snap('08-return-button', '.vd-ticket footer button, .vd-alert')
        self.press('relief')
        self.remember_inputs()
        self.page.reload(wait_until='domcontentloaded')
        self.expect("v.page==='map'&&v.open")
        self.ticket(4)
        self.assert_relief(False)
        self.assert_team(team)
        self.note('unstarted invitation resets on reload', team=team)

        self.press('relief')
        self.depart('wind')
        slot = self.target('[data-key="slot0"]')
        assert '星柚' in slot.get_attribute('title')
        assert slot.get_attribute('aria-pressed') == 'true'
        self.controls.steer(z=1, act=True)
        self.expect('v.run?.details.height>1.6&&v.run?.details.z>5')
        self.controls.clear()
        self.snap('09-aster-in-course', '.vd-live, .vd-keys .vd-key, .vd-squad button')
        self.pause_and_leave()
        self.assert_team(team)
        assert len(self.book()['pages']['1']['result']) == 4
        self.note('borrowed lead appears in flight and resets on leave')

        self.press('relief')
        self.depart('wind')
        old_x = old_tick = 0
        cat_shot = False

        def drive(r):
            nonlocal old_x, old_tick, cat_shot
            d = r['details']
            target = d['next']
            if d['deputy'] and not cat_shot:
                self.snap('10-deputy', '.vd-notice, .vd-live')
                cat_shot = True
            x, fly = 0, False
            if target:
                v = (d['x'] - old_x) / max(1,r['ticks'] - old_tick)
                dx = target['x'] - d['x'] - 3 * v
                x = max(-1, min(1, dx * .75))
                fly = target['h'] > 2.5
            self.controls.steer(x, z=math.sqrt(max(.04,1-x*x)) if self.touch else 1, act=fly)
            old_x, old_tick = d['x'], r['ticks']

        result = self.pilot(drive, 180, 'wind')
        history = self.book()['pages']['1']['result'][4]
        assert history['resting'] == team[0] and history['team'] == ['aster', *team[1:]], history
        self.assert_team(team, result)
        self.snap('11-wind-result', '.vd-receipt footer button')
        self.press('next')
        self.expect("v.page==='ticket'&&v.index===5")
        portraits = self.target('.vd-aside .vd-face').get_attribute('src')
        assert f'portrait-{team[0]}.' in portraits, portraits
        self.snap('12-next-original-ticket', '.vd-ticket footer button')
        self.remember_inputs()
        self.page.reload(wait_until='domcontentloaded')
        self.expect("v.page==='map'&&v.open")
        self.ticket(5)
        self.assert_team(team)
        assert self.book()['pages']['1']['result'][4] == history
        self.note('settlement only records temporary leader on the played segment',
                  history=history, team=team, deputy=cat_shot)

    def run(self, prerequisites, phase):
        self.report['phase'] = phase
        self.open()
        self.ticket(0, first=True)
        if phase != 'relief':
            self.trail()
            self.ferry()
            self.remember_inputs()
        if phase != 'handover':
            self.wind(prerequisites if phase == 'relief' else prerequisites[2:], phase == 'relief')
        assert not self.report['errors'], self.report['errors']
        required_input = 'touch' if self.touch else 'key'
        assert any(i and i[required_input] > 0 for i in self.report['inputs']), self.report['inputs']
        issues = [
            (stage['label'], item)
            for stage in self.report['layout'] for item in stage['elements']
            if max(item['clipped']) > 1
            or (not item['keyboardBadge'] and max(item['overflow']) > 1)
            or (item['button'] and not item['hit'])
        ]
        overlaps = [(stage['label'], stage['overlaps']) for stage in self.report['layout'] if stage['overlaps']]
        assert not issues and not overlaps, (issues, overlaps)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--case', choices=['both', 'soup', 'hand'], default='both')
    parser.add_argument('--phase', choices=['all', 'handover', 'relief'], default='all')
    args = parser.parse_args()
    prerequisites = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
        'import {shortest} from "./src/voyage/levels.ts"; console.log(JSON.stringify([0,1,2,3].map(i=>shortest(1,i))))'],
        cwd=VALLEY, encoding='utf-8'))
    output = BASE / datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%fZ')
    output.mkdir(parents=True)
    print(output, flush=True)
    reports = []
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--mute-audio', '--enable-gpu', '--use-angle=d3d11'])
        try:
            for favor, w, h in [('soup', 1280, 720), ('hand', 866, 308)]:
                if args.case not in ('both', favor):
                    continue
                size = dict(width=w, height=h)
                context = chrome.new_context(viewport=size, has_touch=favor=='hand', is_mobile=favor=='hand')
                trial = Trial(context, size, favor, output)
                reports.append(trial.report)
                try:
                    trial.run(prerequisites, args.phase)
                    trial.report['status'] = 'pass'
                except Exception as exc:
                    trial.report.update(status='fail', failure=str(exc))
                    try:
                        trial.snap('error')
                    except Exception as photo_error:
                        trial.report['errors'].append(str(photo_error))
                    print(favor, 'FAIL', exc, flush=True)
                finally:
                    trial.write()
                    (output / 'report.json').write_text(json.dumps(reports, ensure_ascii=False, indent=2),
                                                        encoding='utf-8')
                    context.close()
        finally:
            chrome.close()
    if not all(report['status']=='pass' for report in reports):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
