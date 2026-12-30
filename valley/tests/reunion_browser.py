"""Play both reunion endings for all 21 companions on the loopback Chrome build.

Prerequisites are synthetic. Mouse and touch actions use the public UI. The
Web Audio probe observes native calls and never changes playback or the clock.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import subprocess
import time
import traceback
from urllib.request import urlopen
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright


VALLEY = Path(__file__).resolve().parents[1]
REPO = VALLEY.parent
ROOT = 'http://127.0.0.1:8765/game/'
DEFAULT_OUT = REPO / 'verification/valley/starfall/回访'
WORK = VALLEY / 'node_modules/.starfall/reunion-browser'
STATE = 'JSON.parse(document.querySelector("#playState")?.textContent || "{}").voyage'
DB = r"""
async ([slot, data]) => {
  if (!/^reunion-[a-f0-9]{20}$/.test(slot)) throw Error('Invalid QA slot');
  const open = indexedDB.open('milkwa.echo-valley.qa.' + slot);
  const db = await new Promise((resolve, reject) => {
    open.onupgradeneeded = () => open.transaction.abort();
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    const tx = db.transaction('adventure', data ? 'readwrite' : 'readonly');
    const store = tx.objectStore('adventure');
    const request = data ? store.add(data, 'main') : store.get('main');
    return await new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
"""
PROBE = r"""
(() => {
  const bytes = new WeakMap(), buffers = new WeakMap(), to = new WeakMap();
  const active = new WeakMap();
  const trace = window.reunionQA = {audio:[], writes:[]};
  const observe = (proto, method, callback) => {
    const original = proto[method];
    proto[method] = function (...args) {
      const result = original.apply(this, args);
      callback(this, args, result);
      return result;
    };
  };
  observe(IDBObjectStore.prototype, 'put', (store, [data, key]) => {
    if (store.name === 'adventure' && key === 'main') {
      trace.writes.push([data.revision, data.voyage?.revision]);
    }
  });
  observe(Response.prototype, 'arrayBuffer', (response, args, promise) => {
    const id = /\/voice\/([\w-]+)\.mp3(?:\?|$)/.exec(response.url)?.[1];
    if (id) promise.then(data => bytes.set(data, id), () => {});
  });
  observe(BaseAudioContext.prototype, 'decodeAudioData', (context, [data], promise) => {
    const id = bytes.get(data);
    if (id) promise.then(buffer => buffers.set(buffer, id), () => {});
  });
  observe(AudioNode.prototype, 'connect', (source, [target]) => to.set(source, target));
  observe(AudioBufferSourceNode.prototype, 'start', (source, args) => {
    const buffer = source.buffer, id = buffers.get(buffer);
    if (!id) return;
    const context = source.context, begin = context.currentTime;
    const data = buffer.getChannelData(0);
    let energy = 0, peak = 0, count = 0;
    for (let index = 0; index < data.length; index += 8) {
      const sample = data[index];
      energy += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
      count++;
    }
    const node = document.querySelector('#voyage');
    const row = {id, page:node?.dataset.view, caption:node?.querySelector('.vd-text')?.textContent,
      duration:buffer.duration, rate:source.playbackRate.value, detune:source.detune.value,
      args, rms:Math.sqrt(energy / count), peak, state:context.state,
      gains:[], connected:false, stopped:false, ended:false};
    const path = [];
    for (let next = to.get(source), i = 0; next && i < 12; next = to.get(next), i++) {
      if (next.gain) { path.push(next.gain); row.gains.push(next.gain.value); }
      if (next === context.destination) { row.connected = true; break; }
    }
    // Re-enabling sound starts a 25ms master ramp at zero. Also observe
    // the actual live gains during the line without changing the graph.
    setTimeout(() => {
      row.liveGains = path.map(g => g.value);
      row.sampleAt = context.currentTime - begin;
    }, 155);
    trace.audio.push(row);
    active.set(source, row);
    source.addEventListener('ended', event => {
      row.ended = event.isTrusted;
      row.elapsed = context.currentTime - begin;
    }, {once:true});
  });
  observe(AudioBufferSourceNode.prototype, 'stop', source => {
    const row = active.get(source);
    if (row) row.stopped = true;
  });
})();
"""
GEOMETRY = r"""
el => {
  const bounds=el.getBoundingClientRect(), text=document.createRange();
  text.selectNodeContents(el);
  const box=r=>[r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10);
  const visibleBounds=r=>r.x>=-1 && r.y>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
  const hit=document.elementFromPoint(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  const node=getComputedStyle(el);
  return {bounds:box(bounds),font:parseFloat(node.fontSize),text:box(text.getBoundingClientRect()),
    inViewport:visibleBounds(bounds),textInViewport:visibleBounds(text.getBoundingClientRect()),
    hit:el.contains(hit),hitClass:hit?.className,scroll:[el.clientHeight,el.scrollHeight]};
}
"""


def check(condition, *context):
    if not condition:
        raise AssertionError(context)


def sha(contents):
    return hashlib.sha256(contents).hexdigest()


def expected_plan():
    plan = json.loads(subprocess.check_output(['node', 'tests/reunion_browser.mjs'],
                      cwd=VALLEY, encoding='utf8'))
    docs = REPO / 'docs/echo-3/夜渡'
    story = (docs / '后来的小事.md').read_text(encoding='utf8')
    company = (docs / '同行小事.md').read_text(encoding='utf8')
    chapters = dict(re.findall(r'^## \d+　([^\n]+)\n(.*?)(?=^## |\Z)', story, re.M | re.S))
    options = dict(re.findall(r'^## (\w+)　[^\n]+\n(.*?)(?=^## |\Z)', company, re.M | re.S))
    check(len(chapters) == len(options) == len(plan['cast']) == 21, 'authored cast size')
    check(len({cue for h in plan['cast'] for cue in h['cues']}) == 42, 'unique voice cues')
    check(len({h['station'] for h in plan['cast']}) == 21, 'unique stations')
    for hero in plan['cast']:
        station = f"{hero['station']:02}"
        expected = (f"站｜{station}｜{hero['title']}", '景｜' + hero['scene'],
                    '甲｜' + hero['lines'][0], '乙｜' + hero['lines'][1])
        check(tuple(chapters[hero['who']].strip().split('\n\n')) == expected, hero)
        picks = re.findall(r'^[甲乙]｜([^｜\n]+)｜', options[hero['id']], re.M)
        check(picks == hero['choices'], picks, hero)
    return plan


def identity(cast):
    game = REPO / 'game'
    names = ('adventure.html', 'runtime/valley.js', 'valley.css')
    assets = {}
    for name in names:
        with urlopen(ROOT + name, timeout=20) as response:
            assets[name] = sha(response.read())
        check(assets[name] == sha((game / name).read_bytes()), 'served files differ', name)
    files = [game / f'assets/voice/{cue}.mp3' for hero in cast for cue in hero['cues']]
    check(all(p.is_file() for p in files), 'missing voice assets', [p.name for p in files if not p.is_file()])
    assets['voices'] = {p.stem: sha(p.read_bytes()) for p in files}
    return assets


class Journey:
    def __init__(self, browser, save, report, out, touch=False):
        self.slot = 'reunion-' + uuid4().hex[:20]
        self.touch = touch
        self.report = report
        self.out = out
        width, height = (866, 308) if touch else (1280, 720)
        self.context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=touch)
        self.page = self.context.new_page()
        self.page.set_default_timeout(20000)
        self.page.add_init_script(PROBE)
        self.page.on('pageerror', lambda error: report['errors'].append(str(error)))
        self.page.on('response', self.response)
        self.url = ROOT + 'adventure.html?trial=play&quality=low&event=voyage&slot=' + self.slot
        self.page.goto(self.url, wait_until='domcontentloaded')
        self.wait('v.open')
        check(self.state()['revision'] == 0 and self.db() is None, 'QA slot was not blank')
        self.page.evaluate(DB, [self.slot, save])
        self.reopen(save['voyage']['revision'])

    def response(self, response):
        if response.status >= 400:
            self.report['errors'].append([response.status, response.url])

    def db(self):
        return self.page.evaluate(DB, [self.slot, None])

    def state(self):
        return self.page.evaluate(STATE)

    def wait(self, expression, timeout=20000):
        self.page.wait_for_function(f'() => {{const v = {STATE}; return !!v && ({expression})}}',
                                    timeout=timeout)

    def trace(self, kind):
        return self.page.evaluate(f'window.reunionQA.{kind}')

    def btn(self, action):
        return self.page.locator(f'#voyage button[data-vdo="{action}"]:visible').last

    def activate(self, button):
        return button.tap() if self.touch else button.click()

    def click(self, action):
        self.activate(self.btn(action))

    def snap(self, name):
        self.page.screenshot(path=self.out / f'{name}.png')

    def reopen(self, revision):
        self.page.reload(wait_until='domcontentloaded')
        self.wait(f'v.open && v.revision === {revision}', timeout=45000)
        if self.btn('audio').get_attribute('aria-label') == '打开声音和配音':
            self.click('audio')
        expect(self.btn('audio')).to_have_attribute('aria-label', '关闭游戏声音')

    def crew(self, hero):
        actor = hero['id']
        v = self.state()
        if v['page'] != 'crew':
            self.click('tab:crew')
            self.wait('v.page === "crew"')
        if self.state()['actor'] != actor:
            self.click('who:' + actor)
            self.wait(f'v.actor === "{actor}"')
        if self.state()['category'] != 2:
            self.click('category:2')
        self.wait(f'v.page === "crew" && v.category === 2 && v.actor === "{actor}"')

    def album(self, station):
        if self.state()['page'] != 'album':
            self.click('tab:album')
            self.wait('v.page === "album"')
        chapter = (station - 1) // 4 + 1
        if self.state()['chapter'] != chapter:
            self.click(f'shelf:{chapter}')
            self.wait(f'v.chapter === {chapter}')
        if self.state()['station'] != station:
            self.click(f'memo:{station}')
        self.wait(f'v.page === "album" && v.station === {station}')

    def swipe_letter(self, host):
        before = host.evaluate('el => el.scrollTop')
        bounds = host.bounding_box()
        x = bounds['x'] + bounds['width'] * .5
        start = bounds['y'] + bounds['height'] * .82
        step = bounds['height'] * .1
        cdp = self.context.new_cdp_session(self.page)
        try:
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': start}]})
            for index in range(1, 7):
                point = {'x': x, 'y': start - step * index}
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [point]})
                self.page.wait_for_timeout(25)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        finally:
            cdp.detach()
        self.page.wait_for_function('(n) => document.querySelector(".vd-letter").scrollTop > n', arg=before)
        return host.evaluate('el => el.scrollTop') - before

    def button_layout(self, name, button, minimum=24, scroll_host=None):
        initial = button.evaluate(GEOMETRY)
        gesture = None
        if scroll_host is not None and not initial['hit']:
            self.snap(name + '-before-swipe')
            gesture = self.swipe_letter(scroll_host)
        else:
            button.scroll_into_view_if_needed()
        layout = button.evaluate(GEOMETRY)
        self.report['layout'][name] = {'initial': initial, 'reachable': layout}
        if gesture:
            self.report['layout'][name]['touchScrollPixels'] = gesture
        check(layout['hit'] and layout['inViewport'] and layout['textInViewport'], name, layout)
        check(min(layout['bounds'][2:]) >= minimum, name, layout)

    def locked(self, hero, why, snapshot):
        self.crew(hero)
        action = self.btn('reunion:' + hero['id'])
        expect(action).to_be_disabled()
        expect(action.locator('b')).to_have_text('后来的小事')
        expect(action.locator('small')).to_have_text(why)
        screen = self.page.locator('.vd-company').inner_text()
        check(not any(t in screen for t in [hero['title'], *hero['choices'], *hero['lines']]), hero, screen)
        action.scroll_into_view_if_needed()
        self.snap(snapshot)

    def listen(self, hero, pick, origin, *, shot=None, go_back=False):
        actor, cue = hero['id'], hero['cues'][pick - 1]
        target = self.btn('reunion:' + actor)
        title, scene, who, text = (hero['title'], hero['scene'], hero['who'], hero['lines'][pick - 1])
        shown_text = text.translate(str.maketrans('「」『』', '“”“”'))
        if origin == 'crew':
            expect(target.locator('b')).to_have_text(title)
            expect(target.locator('small')).to_have_text(f'还记得吗？你选了「{hero["choices"][pick - 1]}」')
        elif origin == 'album':
            expect(target).to_have_text(who + ' · ' + title)
        else:
            expect(target).to_have_text(who + '捎了句话')
        expect(target).to_be_enabled()
        if shot:
            # The replay action lives in the fixed subject line; scrolling
            # the letter to reach it would hide part of the message.
            self.button_layout(shot + '-entry', target)
            self.snap(shot + '-entry')

        saved = self.db()
        writes = len(self.trace('writes'))
        prev_audio = len(self.trace('audio'))
        self.activate(target)
        self.wait(f'v.page === "lines" && v.scene?.ready && v.scene.title === {json.dumps(title)}')
        play = self.page.locator('.vd-play')
        expect(play.locator('.vd-speech-nav b')).to_have_text(title)
        expect(play.locator('.vd-speech-nav small')).to_have_text(f'后来的小事 · 第 {hero["station"]:02} 站')
        expect(play.locator('.vd-stage-note')).to_have_text(scene)
        expect(play.locator('.vd-speaker b')).to_have_text(who)
        expect(play.locator('.vd-text')).to_have_text(shown_text)
        expect(play.locator('[data-vdo^="choose:"]')).to_have_count(0)
        back = play.locator('.vd-caption footer button')
        expect(back).to_have_text('回到同行' if origin == 'crew' else '回到信旁')
        self.wait(f'v.playing === "{cue}" || v.badAudio?.includes("{cue}")')
        check(self.state()['playing'] == cue, 'cue failed before playback', hero, self.state())

        if shot:
            self.button_layout(shot + '-subtitle', play.locator('.vd-text'), minimum=0)
            self.button_layout(shot + '-leave', back, minimum=0)
            caption = play.locator('.vd-text').bounding_box()
            leave = back.bounding_box()
            check(caption['y'] + caption['height'] <= leave['y'] + 1, 'caption overlaps return', caption, leave)
            self.snap(shot + '-dialogue')
        self.wait('!v.playing && !v.voice')
        watched = [row for row in self.trace('audio')[prev_audio:] if row.get('page') == 'lines']
        check([row['id'] for row in watched] == [cue], 'other dialogue audio', watched, cue)
        row = watched[0]
        check(row['caption'] == shown_text and row['state'] == 'running' and row['rate'] == 1 and
              row['detune'] == 0 and not row['args'], 'cue, caption and rate', row)
        check(row['ended'] and not row['stopped'] and row['elapsed'] >= row['duration'] - .05,
              'ended naturally', row)
        check(row['connected'] and row['gains'] and min(row['gains']) > .001 and
              row['rms'] > .005 and row['peak'] > .03, 'signal to destination', row)
        check(not play.locator('.vd-actors[data-fallback=true]').count(), 'dialogue model fallback', actor)

        num_audio = len(self.trace('audio'))
        if go_back:
            self.click('back')
        else:
            self.activate(back)
        self.wait(f'v.page === "{origin}"')
        if origin == 'crew':
            self.page.locator(f'.vd-podium[data-model="{actor}"] canvas').wait_for()
            check(self.state()['actor'] == actor and self.state()['category'] == 2, 'crew origin', self.state())
        else:
            check(self.state()['station'] == hero['station'], 'station origin', self.state())
        self.page.wait_for_timeout(300)
        expect(target).to_be_focused()
        check(len(self.trace('audio')) == num_audio and not self.state()['voice'], 'return started speech', actor, origin)
        check(self.db() == saved and len(self.trace('writes')) == writes, 'read-only reunion wrote the QA slot', actor)
        if shot:
            self.snap(shot + '-return')
        return {'actor': actor, 'name': who, 'pick': pick, 'choice': hero['choices'][pick - 1],
                'station': hero['station'], 'origin': origin, 'title': title, 'scene': scene,
                'return': 'header' if go_back else 'footer', 'audio': row}

    def end(self):
        check(not self.state()['badAudio'], self.state()['badAudio'])
        check(not self.report['errors'], self.report['errors'])
        self.context.close()


def run_desktop(browser, plan, report, out, record, limit):
    for pick, save in enumerate(plan['desktop'], 1):
        journey = Journey(browser, save, report, out)
        for hero in plan['cast'][:limit]:
            report['stage'] = f'1280 × 720 {hero["id"]} {pick}'
            journey.crew(hero)
            key = f'desktop-{hero["id"]}-{pick}' if hero['id'] in ('frog', 'shiori') else None
            report['desktop'].append(journey.listen(hero, pick, 'crew', shot=key))
            record()
            print(report['stage'], len(report['desktop']), flush=True)
        journey.end()


def run_touch(browser, plan, report, out, record):
    cast = {hero['id']: hero for hero in plan['cast']}
    frog, shiori = cast['frog'], cast['shiori']
    report['stage'] = '866 × 308 gates before station 48 reply'
    journey = Journey(browser, plan['touch'], report, out, touch=True)
    initial = journey.db()
    check(initial['voyage']['training']['frog']['bond'] == 3, 'frog fixture')
    journey.locked(frog, '等第 48 站的回信', 'touch-frog-awaiting-letter')
    journey.album(48)
    expect(journey.btn('reunion:frog')).to_have_count(0)
    expect(journey.page.locator('.vd-letter')).to_contain_text('等收到回信')
    journey.snap('touch-memo-awaiting-letter')

    report['stage'] = '866 × 308 leave second companion visit without choosing'
    journey.locked(shiori, '收到礼物与第 28 站回信后开启', 'touch-shiori-awaiting-choice')
    journey.album(28)
    expect(journey.btn('reunion:shiori')).to_have_count(0)
    expect(journey.btn('read')).to_be_visible()
    journey.crew(shiori)
    journey.click('companion:1')
    journey.wait('v.page === "lines" && v.scene?.ready')
    journey.activate(journey.page.locator('.vd-caption footer button'))
    journey.wait('v.scene?.choice')
    for pick in (1, 2):
        expect(journey.btn(f'choose:{pick}')).to_have_text(shiori['choices'][pick - 1])
    journey.snap('touch-shiori-leave-choice')
    journey.click('back')
    journey.wait('v.page === "crew" && v.training.bond === 1 && v.training.reply === 0')
    expect(journey.btn('reunion:shiori')).to_be_disabled()
    check(journey.db() == initial and not journey.trace('writes'), 'cancelled choice changed save')
    report['touchChecks'].extend(['gift with no station reply', 'station reply with second choice incomplete',
                                  'leave choice screen without recording a choice'])
    record()

    report['stage'] = '866 × 308 claim real station 48 letter'
    journey.click('tab:map')
    journey.wait('v.page === "map"')
    if journey.state()['chapter'] != 12:
        journey.click('chapter:12')
    journey.click('station:48')
    journey.wait('v.page === "lines" && v.scene?.ready')
    advance = journey.page.locator('.vd-caption footer button')
    for _ in range(plan['lastArrival']):
        journey.activate(advance)
    journey.wait('v.scene?.choice')
    journey.click('choose:1')
    journey.wait('v.scene?.ready && !v.scene.choice && v.pageMark?.reply === 1')
    for _ in range(plan['lastAnswer']):
        journey.activate(advance)
    journey.wait('v.page === "parcel" && v.station === 48')
    journey.wait('!v.playing && !v.voice')
    after = journey.db()
    check(after['voyage']['revision'] == initial['voyage']['revision'] + 1 and
          after['voyage']['training']['frog']['reply'] == 2 and
          after['voyage']['pages']['48']['reply'] == 1, 'real station reply', journey.state())
    check(len(journey.trace('writes')) == 1, 'one station reply write only', journey.trace('writes'))
    report['touchChecks'].append('station reply unlocks the existing gift without changing the earlier companion choice')
    report['touch'].append(journey.listen(frog, 2, 'parcel', shot='touch-frog-parcel'))
    record()

    report['stage'] = '866 × 308 reopen and listen through the journal and crew'
    journey.reopen(after['voyage']['revision'])
    journey.album(48)
    report['touch'].append(journey.listen(frog, 2, 'album', shot='touch-frog-album', go_back=True))
    journey.crew(frog)
    report['touch'].append(journey.listen(frog, 2, 'crew', shot='touch-frog-crew'))
    check(journey.db()['voyage'] == after['voyage'], 'saved reunion branch changed after reopening')
    report['touchChecks'].append('return to parcel / journal / crew, preserve branch after reopening and listen again')
    journey.end()


def main(args):
    plan = expected_plan()
    if args.check_fixture:
        print('Verified 21 documented stories, 42 cue IDs and all three synthetic prerequisites')
        return
    fingerprint = identity(plan['cast'])
    desktop = None
    if args.desktop_proof:
        previous = json.loads(args.desktop_proof.read_text(encoding='utf8'))
        expected = [(hero['id'], pick, hero['cues'][pick - 1])
                    for pick in (1, 2) for hero in plan['cast']]
        desktop = previous['desktop']
        actual = [(row['actor'], row['pick'], row['audio']['id']) for row in desktop]
        check(args.limit == 21 and fingerprint == previous['build'] and not previous['errors'] and actual == expected,
              'desktop results must cover both branches on the same build without browser errors')
    stamp = datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%fZ')
    parent = WORK if args.limit < 21 else DEFAULT_OUT
    out = parent / f'{stamp}-{fingerprint["runtime/valley.js"][:12]}'
    out.mkdir(parents=True)
    print(out, flush=True)
    start = time.monotonic()
    report = {'status': 'running', 'build': fingerprint, 'desktop': [], 'touch': [], 'touchChecks': [],
              'layout': {}, 'errors': [], 'stage': '', 'clock': 'wall clock and native Web Audio',
              'output': 'Chrome process muted. Speech path measured before device output.',
              'prerequisites': 'Synthetic isolated IndexedDB slots. No player data.'}
    if desktop is not None:
        report.update(desktop=desktop, desktopSource=str(args.desktop_proof.resolve()))

    def record():
        report['wallSeconds'] = round(time.monotonic() - start, 2)
        (out / 'proof.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')

    record()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', args=[
            '--mute-audio', '--enable-gpu', '--use-angle=d3d11',
            '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
        ])
        try:
            if desktop is None:
                run_desktop(browser, plan, report, out, record, args.limit)
            run_touch(browser, plan, report, out, record)
            check(identity(plan['cast']) == fingerprint, 'game build changed during the run')
            check(len(report['desktop']) == args.limit * 2 and len(report['touch']) == 3, 'missing coverage')
            report.update(status='passed' if args.limit == 21 else 'smoke-passed', stage='finished')
        except Exception as error:
            report.update(status='failed', failure=repr(error), trace=traceback.format_exc())
            for context in browser.contexts:
                for page in context.pages:
                    try:
                        page.screenshot(path=out / 'failure.png', timeout=3000)
                        report['failureState'] = page.evaluate(STATE)
                    except Exception:
                        pass
            raise
        finally:
            record()
            browser.close()
    print(report['status'], len(report['desktop']), 'desktop +', len(report['touch']), 'touch', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check-fixture', action='store_true', help='Verify prerequisites and authored copy offline.')
    parser.add_argument('--limit', type=int, choices=range(1, 22), default=21,
                        help='Only check the first N actors per branch. Smoke runs are saved outside verification.')
    parser.add_argument('--desktop-proof', type=Path, help='Rerun touch after a complete desktop pass on the same build.')
    main(parser.parse_args())
