"""Exercise the valley's actual keyboard and mouse voice entry points at 1×.

Run with Python Playwright, system Chrome, and the local game server.
By default use the served bundle. --source replaces only the bundle with a
scratch esbuild copy. Chrome mutes device output while the Web Audio probe
observes successful decoding, connected gain, explicit stops and ended events.
"""

import argparse
import hashlib
import json
import subprocess
import traceback
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

from playwright.sync_api import TimeoutError as PlaywrightTimeoutError
from playwright.sync_api import expect, sync_playwright

from voice_stage import OBSERVER


VALLEY = Path(__file__).resolve().parents[1]
ASSETS = VALLEY.parent / 'game/assets'
SCRATCH = VALLEY / 'node_modules/.starfall/listen-valley'
AUDIO_BUTTON = '#audioBtn'
SOUND_ON = '关闭声音和配音'
SOUND_OFF = '开启声音和配音'
FOUNDERS = ['frog', 'mouse', 'egg', 'aban']
OPENER = '绯灯姐，你把咱家门口的灯挂歪了。照着河滩，台阶上倒是黑的。'
STOP_OBSERVER = """
(() => {
  const stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.stop = function(...args) {
    const row = [...window.voiceLog].reverse().find(row => row.node === this);
    if (row) row.stopped = true;
    return stop.apply(this, args);
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function(...args) {
    const count = window.voiceLog.length;
    const result = start.apply(this, args);
    if (window.voiceLog.length > count) {
      const row = window.voiceLog.at(-1);
      row.started = this.context.currentTime;
      Object.defineProperty(row, 'node', {value: this});
    }
    return result;
  };
})();
"""

CATALOGUE = """
import {characters,lanternOrder} from './src/characters.ts';
import {goodnight} from './src/constellation.ts';
import {chapters} from './src/lantern.ts';
import {paths} from './src/walkNotes.ts';
import {rainScript} from './src/starWords.ts';
const {seen}=rainScript();
const cue=(name,text)=>({name,text,id:seen.get(name+'\\n'+text)});
const stars=lanternOrder.map(actor=>({actor,...cue(characters[actor].name,goodnight[actor])}));
const bell=[
  cue(characters.eve.name,'一、二、三、四。我们都到家了。石鼓，轮到你啦！'),
  cue('石鼓','第五声……石鼓，平安。'),
  cue('石鼓','蓝碗还在。咦，里头盛的是……汤？')
];
console.log(JSON.stringify({
  stars,bell,lantern:cue(...chapters[0].lines[0]),walk:cue(characters.frog.name,paths.frog.invitation)
}));
"""

STORE = """
async ([slot, save]) => {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open(slot, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('adventure');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    if (save) await new Promise((resolve, reject) => {
      const tx = db.transaction('adventure', 'readwrite');
      tx.objectStore('adventure').put(save, 'main');
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
"""


def build_scratch():
    SCRATCH.mkdir(parents=True, exist_ok=True)
    target = SCRATCH / f'valley-{uuid4().hex[:8]}.js'
    script = """
import {build} from 'esbuild';
await build({
  entryPoints:['src/main.ts'], bundle:true, minify:true, format:'esm', target:'es2020',
  define:{__VALLEY_KIT_URL__:JSON.stringify('assets/valley-kit.glb')},
  outfile:process.argv[1], legalComments:'eof'
});
"""
    subprocess.run(['node', '--input-type=module', '-e', script, str(target)], cwd=VALLEY, check=True)
    print('Scratch bundle', hashlib.sha256(target.read_bytes()).hexdigest()[:12], target, flush=True)
    return target


def seed_party(ids, active='frog', **progress):
    order = list(dict.fromkeys([active, *FOUNDERS]))[:4]
    return dict(version=1, mapRevision=2, revision=20,
                party=dict(unlocked=ids, order=order, active=active), **progress)


def open_game(browser, url, bundle, *, save=None):
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda response: errors.append([response.status, response.url])
            if response.status >= 400 else None)
    page.set_default_timeout(12000)
    page.add_init_script(OBSERVER + STOP_OBSERVER)
    slot = 'milkwa.echo-valley.qa.voice-' + uuid4().hex
    # Keep the normal first-gesture code path. The trial URL deliberately
    # disables autoplay; only the main database name is isolated by this hook.
    page.add_init_script(f"""
        const openValleyDb = IDBFactory.prototype.open;
        IDBFactory.prototype.open = function(name, ...args) {{
          return openValleyDb.call(this, name === 'milkwa.echo-valley.v1' ? {json.dumps(slot)} : name, ...args);
        }};
    """)
    if bundle:
        page.route('**/runtime/valley.js*', lambda route: route.fulfill(
            path=bundle, content_type='application/javascript'))
    if save:
        fixture = url + 'voice-valley-fixture.html'
        page.route(fixture, lambda route: route.fulfill(content_type='text/html', body='<!doctype html>'))
        page.goto(fixture)
        page.evaluate(STORE, [slot, save])
    page.goto(url + 'adventure.html?quality=low', wait_until='domcontentloaded')
    page.locator('#hud').wait_for(timeout=65000)
    expect(page.locator(AUDIO_BUTTON)).to_have_attribute('aria-label', SOUND_OFF)
    return page, errors


def log(page):
    return page.evaluate('window.voiceLog')


def wait_clip(page, clip, count, *, ended=False, timeout=12000):
    expected = [count, clip['id'], ended]
    try:
        page.wait_for_function("""([i,id,ended]) => {
            const row = window.voiceLog[i];
            return row?.id === id && row.gains && (!ended || row.ended);
        }""", arg=expected, timeout=timeout)
    except PlaywrightTimeoutError as error:
        raise AssertionError(f'Expected clip {expected}, observed {log(page)}') from error
    row = log(page)[count]
    assert row['state'] == 'running' and row.get('connected') and row['rate'] == 1, row
    assert row['rms'] > .005 and min(row['gains']) > .001, row
    if ended:
        assert not row.get('stopped') and row['time'] + .06 >= row['duration'], row
    return row


def stopped(page, index):
    page.wait_for_function('i => window.voiceLog[i]?.ended', arg=index)
    row = log(page)[index]
    assert row.get('stopped') and row['time'] + .1 < row['duration'], row


def quiet(page, count=0):
    # Several overlay update cycles, with real rendering and no virtual clocks.
    page.wait_for_timeout(850)
    assert len(log(page)) == count, log(page)


def assert_clean(page, errors):
    assert not errors, errors
    page.context.close()


def menus(browser, url, bundle, catalogue):
    for action in ('L', '星灯会按钮', 'U'):
        page, errors = open_game(browser, url, bundle)
        if action == 'U':
            page.keyboard.press('u')
            expect(page.locator('.walk-words')).to_have_text(catalogue['walk']['text'])
            clip = catalogue['walk']
        else:
            if action == 'L':
                page.keyboard.press('l')
            else:
                page.locator('#lanternBtn').click()
            expect(page.get_by_text(OPENER, exact=True)).to_be_visible()
            clip = catalogue['lantern']
        expect(page.locator(AUDIO_BUTTON)).to_have_attribute('aria-label', SOUND_ON)
        print(action, wait_clip(page, clip, 0, ended=True), flush=True)
        quiet(page, 1)
        assert_clean(page, errors)


def open_chart(page, owned):
    page.keyboard.press('p')
    expect(page.locator('.album-finder')).to_be_visible()
    page.locator('[data-photo=chart]').click()
    expect(page.locator('#albumActive')).to_have_text(f'奶滴座 · {owned}/8')


def select_star(page, star):
    page.get_by_role('button', name=star['name'] + '的星星', exact=True).click()
    expect(page.locator('#albumCue')).to_contain_text(star['name'])


def stars(browser, url, bundle, catalogue):
    guests = catalogue['stars']
    assert len(guests) == 8
    all_ids = FOUNDERS + [star['actor'] for star in guests]
    page, errors = open_game(browser, url, bundle, save=seed_party(all_ids))
    open_chart(page, 8)
    expect(page.locator(AUDIO_BUTTON)).to_have_attribute('aria-label', SOUND_ON)
    quiet(page)
    for index, star in enumerate(guests):
        select_star(page, star)
        expect(page.locator('#albumCue')).to_contain_text(star['text'])
        print(star['name'], wait_clip(page, star, index, ended=True), flush=True)
    total = len(guests)
    page.locator('[data-photo=closer]').click()
    quiet(page, total)

    # Deliberately replay the same selected star, and make sure changing
    # selection or leaving the album ends that live source early.
    select_star(page, guests[-1])
    wait_clip(page, guests[-1], total)
    select_star(page, guests[0])
    stopped(page, total)
    wait_clip(page, guests[0], total + 1)
    page.keyboard.press('Escape')
    expect(page.locator('#valleyAlbum')).to_be_hidden()
    stopped(page, total + 1)
    open_chart(page, 8)
    quiet(page, total + 2)
    select_star(page, guests[0])
    wait_clip(page, guests[0], total + 2, ended=True)
    assert_clean(page, errors)

    page, errors = open_game(browser, url, bundle, save=seed_party(FOUNDERS + [guests[0]['actor']]))
    open_chart(page, 1)
    select_star(page, guests[0])
    wait_clip(page, guests[0], 0)
    select_star(page, guests[1])
    expect(page.locator('#albumCue')).to_contain_text('星灯会')
    stopped(page, 0)
    quiet(page, 1)
    assert_clean(page, errors)
    print('观星换星、退出、再次点选、未解锁静音通过', flush=True)


def muted(browser, url, bundle, catalogue):
    guests = catalogue['stars']
    star = guests[0]
    page, errors = open_game(browser, url, bundle, save=seed_party(
        FOUNDERS + [guest['actor'] for guest in guests]))
    for label in (SOUND_ON, SOUND_OFF):
        page.locator(AUDIO_BUTTON).click()
        expect(page.locator(AUDIO_BUTTON)).to_have_attribute('aria-label', label)
    assert page.evaluate("localStorage.getItem('echo-valley.audio')") == 'off'

    def fresh():
        page.reload(wait_until='domcontentloaded')
        page.locator('#hud').wait_for(timeout=65000)

    fresh()
    page.keyboard.press('l')
    expect(page.get_by_text(OPENER, exact=True)).to_be_visible()
    expect(page.locator(AUDIO_BUTTON)).to_have_attribute('aria-label', SOUND_OFF)
    quiet(page)
    fresh()
    open_chart(page, 8)
    select_star(page, star)
    expect(page.locator('#albumCue')).to_contain_text(star['text'])
    expect(page.locator(AUDIO_BUTTON)).to_have_attribute('aria-label', SOUND_OFF)
    quiet(page)
    assert_clean(page, errors)
    print('用户主动静音并重载，首次 L / P 后仍不播放配音', flush=True)


def bell(browser, url, bundle, catalogue):
    world = json.loads((ASSETS / 'valley.json').read_text(encoding='utf-8'))
    place = next(item for item in world['items'] if item['id'] == 'bell')
    save = seed_party(FOUNDERS + ['eve'], active='eve', won=True, fallen=['boss'],
                      stones=['crag', 'grove', 'wind'], checkpoint={'x': place['x'], 'z': place['z'] - 2})
    page, errors = open_game(browser, url, bundle, save=save)
    expect(page.locator('#context button span')).to_contain_text('饭铃')
    page.keyboard.press('f')
    for index, clip in enumerate(catalogue['bell']):
        print('饭铃', clip['name'], wait_clip(page, clip, index, ended=True, timeout=20000), flush=True)
    quiet(page, len(catalogue['bell']))
    voice = log(page)
    for earlier, later in zip(voice, voice[1:]):
        assert later['started'] + .06 >= earlier['started'] + earlier['duration'], voice
    assert_clean(page, errors)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:8765/game/')
    parser.add_argument('--source', action='store_true')
    parser.add_argument('--case', action='append', choices=('menus', 'stars', 'muted', 'bell'))
    options = parser.parse_args()
    assert urlsplit(options.url).hostname in {'127.0.0.1', 'localhost'}, options.url
    url = options.url.rstrip('/') + '/'
    bundle = build_scratch() if options.source else None
    catalogue = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', CATALOGUE], cwd=VALLEY, encoding='utf-8'))
    checks = {'menus': menus, 'stars': stars, 'muted': muted, 'bell': bell}
    failures = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', args=[
            '--mute-audio', '--enable-gpu', '--use-angle=d3d11'])
        for name in options.case or checks:
            try:
                checks[name](browser, url, bundle, catalogue)
                print('PASS', name, flush=True)
            except (AssertionError, PlaywrightTimeoutError) as error:
                failures.append(name)
                print('FAIL', name, str(error), flush=True)
                traceback.print_exc()
            finally:
                for context in browser.contexts:
                    context.close()
        browser.close()
    if failures:
        raise SystemExit('Failed: ' + ', '.join(failures))


if __name__ == '__main__':
    main()
