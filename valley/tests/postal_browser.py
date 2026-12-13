"""Run the postal course through Chrome input using a disposable local save."""
import argparse
import hashlib
import json
import math
import os
import re
import time
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'verification/valley/echo-3/postal'
PREVIEW = ROOT / 'valley/node_modules/.postal-preview/game'
ORIGIN = 'http://127.0.0.1:8770/game/'
WORLD = PREVIEW / 'assets/valley.json'
STATE = "JSON.parse(document.querySelector('#playState')?.textContent||'{}')"
SEED = """async ([slot, save]) => {
  const request=indexedDB.open('milkwa.echo-valley.qa.'+slot,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('adventure');
  const db=await new Promise(resolve=>request.onsuccess=()=>resolve(request.result));
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('adventure','readwrite');
    tx.objectStore('adventure').put(save,'main');
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
  });
  db.close();
}"""


def dist(a, b):
    return math.hypot(a['x']-b['x'], a['z']-b['z'])


class PostalCheck:
    def __init__(self, playwright, args):
        self.args = args
        self.label = ('touch' if args.touch else 'desktop') + ('-walk' if args.walk else '')
        world = json.loads(WORLD.read_text('utf8'))
        self.gates = world['course']
        self.post = next(item for item in world['items'] if item['id'] == 'startRun')
        self.errors = []
        self.samples = []
        self.pictures = []
        self.browser = playwright.chromium.launch(
            executable_path=os.getenv('ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe'),
            args=['--enable-gpu', '--use-angle=d3d11'],
        )
        viewport = {'width': 844, 'height': 390} if args.touch else {'width': 1280, 'height': 720}
        video = {} if args.no_video else {'record_video_dir': str(OUT/'recordings')}
        self.context = self.browser.new_context(viewport=viewport, has_touch=args.touch, is_mobile=args.touch, **video)
        self.page = self.context.new_page()
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('console', lambda msg: self.errors.append(msg.text) if msg.type == 'error' else None)
        self.page.on('response', lambda res: self.errors.append(f'{res.status} {res.url}') if res.status >= 400 else None)
        self.cdp = self.context.new_cdp_session(self.page) if args.touch else None
        self.pointer = False
        self.keys = set()
        self.result = {
            'browser': self.browser.version, 'viewport': viewport, 'input': self.label,
            'method': '邮筒旁独立检查点，其后全部使用浏览器真实输入事件，不调用模拟器移动或交互接口',
            'bundleSha256': hashlib.sha256((PREVIEW/'runtime/valley.js').read_bytes()).hexdigest(),
            'worldSha256': hashlib.sha256(WORLD.read_bytes()).hexdigest(),
            'errors': self.errors, 'splits': self.samples, 'captures': self.pictures,
        }

    def state(self):
        return self.page.evaluate(STATE)

    def wait(self, expression, timeout=15000):
        self.page.wait_for_function('()=>{const q='+STATE+';return '+expression+'}', timeout=timeout, polling=50)

    def tap(self, locator):
        locator.tap() if self.args.touch else locator.click()

    def use_post(self):
        if self.args.touch:
            self.tap(self.page.locator('#context button'))
        else:
            self.page.keyboard.press('f')

    def photo(self, name):
        filename = self.label+'-'+name+'.jpg'
        self.page.screenshot(path=str(OUT/filename), type='jpeg', quality=89)
        self.pictures.append(filename)

    def touch(self, point=None):
        if not point and not self.pointer:
            return
        kind = ('touchMove' if self.pointer else 'touchStart') if point else 'touchEnd'
        points = [{'x': point[0], 'y': point[1], 'id': 19, 'radiusX': 2, 'radiusY': 2, 'force': 1}] if point else []
        self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})
        self.pointer = bool(point)

    def steer(self, angle, sprint, stick):
        if self.args.touch:
            r = stick['width']*.43
            self.touch((stick['x']+stick['width']/2 + r*math.sin(angle), stick['y']+stick['height']/2-r*math.cos(angle)))
        else:
            wanted = {
                'w' if math.cos(angle) > .38 else 's' if math.cos(angle) < -.38 else '',
                'd' if math.sin(angle) > .38 else 'a' if math.sin(angle) < -.38 else '',
                't' if sprint else '',
            }
            wanted.discard('')
            for key in self.keys-wanted:
                self.page.keyboard.up(key)
            for key in wanted-self.keys:
                self.page.keyboard.down(key)
            self.keys = wanted

    def stop(self):
        if self.args.touch:
            self.touch()
        else:
            for key in self.keys:
                self.page.keyboard.up(key)
            self.keys.clear()

    def run(self):
        page = self.page
        slot = 'postal-'+self.label+'-'+str(time.time_ns())
        save = {'mapRevision': 2, 'seconds': 9, 'checkpoint': {'x': self.post['x']+.83, 'z': self.post['z']-.64}}
        if self.args.touch:
            save['party'] = {'unlocked': ['frog', 'mouse'], 'order': ['frog', 'mouse'], 'active': 'mouse'}
        page.goto(ORIGIN)
        page.evaluate(SEED, [slot, save])
        page.goto(ORIGIN+'?trial=play&slot='+slot+'&quality=high&fps=60')
        self.wait("q.visibleActors?.length===1&&q.near==='startRun'", 40000)
        initial = self.state()
        assert initial['character'] == ('mouse' if self.args.touch else 'frog'), initial['character']
        self.photo('mailbox')

        # Open the map during a first attempt, cancel, and start again at the same mailbox.
        self.use_post()
        self.wait('q.race?.index===0')
        if self.args.touch:
            self.tap(page.locator('#mapBtn'))
        else:
            page.keyboard.press('m')
        self.tap(page.get_by_role('button', name='结束接力', exact=True))
        self.wait("!q.race&&q.near==='startRun'&&q.supper.best===0")
        assert self.state()['fruit'] == initial['fruit']
        sprint = not self.args.walk
        if self.args.touch and sprint:
            self.tap(page.locator('#sprint'))
        stick = page.locator('#movePad').bounding_box() if self.args.touch else None
        self.use_post()
        self.wait('q.race?.index===0')
        start = self.state()['race']['start']
        seen = set()
        previous = 0
        maximum_letters = 0
        deadline = time.monotonic()+85
        horizon = 0
        while time.monotonic() < deadline:
            q = self.state()
            race = q.get('race')
            if race is None:
                break
            idx = race['index']
            elapsed = q['time']-start
            maximum_letters = max(race['stamps'], maximum_letters)
            if idx != previous:
                self.samples.append({'gate': idx, 'seconds': round(elapsed, 3), 'gap': round(race['gap'], 3),
                                     'letters': race['stamps'], 'stamina': round(q['stamina'], 2)})
                print(self.label, self.samples[-1], flush=True)
                previous = idx
                if idx == 5:
                    clue = page.locator('#taskAction').inner_text()
                    assert '穿过金门' in clue or '青色飞信' in clue, clue
                    self.result['sixthGateClue'] = clue
            gate = self.gates[idx]
            # Read the game state as a direction sensor and send ordinary keyboard or joystick events.
            goal = race['stamp'] if sprint and race['stamp'] and dist(q, race['stamp']) < 10 else gate
            self.steer(math.atan2(goal['x']-q['x'], goal['z']-q['z'])-q['cameraYaw'], sprint, stick)
            for name, active in [('chase', .36<elapsed<1.15),
                                 ('letter', bool(race['stamp']) and 4.5<dist(q,race['stamp'])<8.5),
                                 ('overtake', idx>=1 and race['gap']<-.35 and dist(q,race['rival'])<6.5)]:
                if active and name not in seen:
                    self.photo(name)
                    seen.add(name)
            if elapsed>horizon:
                horizon += 8
                self.result['lastInRace'] = {k:q[k] for k in ('x','z','time','cameraYaw','mode','race')}
            page.wait_for_timeout(18)
        self.stop()
        self.wait('!q.race&&q.supper.best>0', 5000)
        final = self.state()
        self.wait("q.effects.some(e=>e.label.startsWith('飞信送到'))",3000)
        final = self.state()
        summary = next(e['label'] for e in reversed(final['effects']) if e['label'].startswith('飞信送到'))
        gap = re.search(r'比阿鼠([快慢]) (\d+\.\d+) 秒',summary)
        gap_seconds = float(gap[2])*(-1 if gap[1]=='快' else 1) if gap else 0
        self.result.update(letters=maximum_letters, best=final['supper']['best'], fruit=final['fruit'], summary=summary,
                           finishGapSeconds=gap_seconds,
                           cancelAndRestart=True, character=final['character'])
        assert (gap_seconds < 0 if sprint else gap_seconds > 0), self.result
        assert final['fruit'] == initial['fruit']+2 and len(self.samples)==len(self.gates)-1, self.result
        if sprint:
            assert maximum_letters == 2 and any(s['gap']<0 for s in self.samples), self.result
        self.photo('finish')
        page.reload()
        self.wait('q.visibleActors?.length===1&&!q.race&&q.supper.best>0',40000)
        loaded = self.state()
        assert loaded['supper']['best']==final['supper']['best'] and loaded['fruit']==final['fruit']
        self.tap(page.locator('#mapBtn'))
        self.tap(page.get_by_role('button',name='野趣',exact=True))
        self.tap(page.get_by_role('button',name='飞信',exact=True))
        ledger = page.get_by_role('button',name='飞信接力 · '+format(loaded['supper']['best'],'.2f')+' 秒',exact=True)
        self.tap(ledger)
        self.wait("q.target==='startRun'")
        self.result['reloadBestAndFruit'] = True
        self.result['fieldbookTracksMailbox'] = True
        assert not self.errors, self.errors

    def close(self):
        video = self.page.video
        self.context.close()
        if video:
            original = Path(video.path())
            filename = OUT/'recordings'/(self.label+'.webm')
            original.replace(filename)
            self.result['video'] = 'recordings/'+filename.name
        self.browser.close()
        (OUT/(self.label+'.json')).write_text(json.dumps(self.result,ensure_ascii=False,indent=2)+'\n', 'utf8')


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--touch', action='store_true')
    cli.add_argument('--no-video', action='store_true')
    cli.add_argument('--walk', action='store_true')
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        check = PostalCheck(pw, cli.parse_args())
        try:
            check.run()
        except Exception as error:
            check.errors.append(str(error))
            check.photo('error')
            raise
        finally:
            check.close()
