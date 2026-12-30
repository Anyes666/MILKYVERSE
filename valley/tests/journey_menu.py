"""Check the title in an isolated Chrome context, with synthetic saves on a private origin."""
from __future__ import annotations

import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
REPORT = ROOT / 'verification/valley/starfall/journeys'
PREFIX = 'milkwa.echo-valley.v1'
KEY = 'echo-valley.journey'
DATABASES = [PREFIX, PREFIX + '.journey2', PREFIX + '.journey3']
SEED = """async ([name, record]) => {
  const request = indexedDB.open(name, 1);
  request.onupgradeneeded = () => request.result.createObjectStore('adventure');
  const db = await new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const transaction = db.transaction('adventure', 'readwrite');
  transaction.objectStore('adventure').put(record, 'main');
  await new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
  });
  db.close();
}"""
READ = """async name => {
  const request = indexedDB.open(name, 1);
  request.onupgradeneeded = () => request.transaction.abort();
  const db = await new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const read = db.transaction('adventure').objectStore('adventure').get('main');
  db.close();
  return await new Promise((resolve, reject) => {
    read.onsuccess = () => resolve(read.result);
    read.onerror = () => reject(read.error);
  });
}"""
LEGACY = {'version': 1, 'revision': 44, 'seconds': 3665, 'won': True,
          'opened': ['chest0'], 'stones': ['crag', 'grove', 'wind']}
PLAYING = {'version': 1, 'revision': 27, 'seconds': 172.8, 'won': False,
           'stones': ['wind', 'grove', 'grove'], 'party': {'unlocked': ['frog', 'mouse', 'egg'], 'order': ['frog', 'egg']}}
DINNER = {'version': 1, 'revision': 71, 'seconds': 15.8, 'won': True,
          'stones': ['crag', 'grove', 'wind'], 'party': {'unlocked': ['frog', 'mouse', 'egg', 'aban']},
          'supper': {'invited': True, 'dinner': True}}
FAMILY = {**DINNER, 'party': {'unlocked': [
    'frog', 'mouse', 'egg', 'aban', 'ember', 'brook', 'gale', 'moss', 'volt', 'frost', 'dune', 'luna',
    'sunny', 'eve', 'verna', 'peach', 'aster', 'shiori', 'mio', 'milu', 'serenna', 'milu', 'invalid'
]}}


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


@contextmanager
def source_title():
    with TemporaryDirectory(prefix='echo-journey-menu-') as temporary:
        directory = Path(temporary)
        for file in ('index.html', 'title.css', 'journeyMenu.js'):
            shutil.copyfile(ROOT / 'valley/src' / file, directory / file)
        (directory / 'assets').mkdir()
        artwork = ROOT / 'game/assets/night-title.webp'
        if not artwork.is_file():
            artwork = ROOT / 'game/assets/rain-title.webp'
        shutil.copyfile(artwork, directory / 'assets/night-title.webp')
        shutil.copyfile(ROOT / 'game/app-icon.png', directory / 'app-icon.png')
        (directory / 'adventure.html').write_text('<!doctype html><title>Title navigation fixture</title>', 'utf-8')
        with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=temporary)) as server:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                yield f'http://127.0.0.1:{server.server_port}/', artwork.name
            finally:
                server.shutdown()
                worker.join()


def card(page, slot):
    return page.locator(f'.journey-card[data-journey="{slot}"]')


def check_saved(page, slot, status, seconds, stones, companions):
    element = card(page, slot)
    expect(element).to_have_attribute('data-state', 'saved')
    for selector, value in (('.journey-status', status), ('.journey-time', seconds),
                            ('.journey-stones', f'{stones} / 3'), ('.journey-party', f'{companions} / 21')):
        expect(element.locator(selector)).to_have_text(value)


def check_reachable(page, selectors):
    bounds = {}
    for selector in selectors:
        control = page.locator(selector)
        expect(control).to_be_visible()
        box = control.bounding_box()
        assert min(box['width'], box['height']) >= 44, (selector, box)
        assert control.evaluate('''element => {
          const box = element.getBoundingClientRect();
          if (box.bottom > window.innerHeight || box.top < 0 || box.left < 0 || box.right > window.innerWidth) return false;
          return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        }'''), (selector, box, page.viewport_size)
        bounds[selector] = box
    return bounds


def tab_to(page, selectors):
    for selector in selectors:
        page.keyboard.press('Tab')
        expect(page.locator(selector)).to_be_focused()


def check_artwork(page):
    return page.locator('.title-art').evaluate('''art => {
      const box = art.getBoundingClientRect();
      const panel = document.querySelector('.title-panel').getBoundingClientRect();
      const stacked = matchMedia('(max-aspect-ratio: 7/5)').matches;
      const width = stacked ? box.height * 16 / 9 : Math.min(box.width, box.height * 16 / 9);
      const height = width * 9 / 16;
      const faces = {
        right: box.left + width * .64,
        bottom: box.top + (stacked ? 0 : (box.height - height) / 2) + height * .8
      };
      if (faces.right > innerWidth || (stacked ? panel.top < faces.bottom : panel.left < faces.right)) {
        throw new Error('Artwork overlaps the menu or leaves the viewport: ' + JSON.stringify({box, panel, faces}));
      }
      return {...faces, mode: stacked ? 'stacked' : 'side by side'};
    }''')


def screenshot(page, name):
    page.screenshot(path=str(REPORT / (name + '.jpg')), type='jpeg', quality=90)


def verify_title(browser, origin):
    report = {'browser': browser.version, 'environment': origin, 'checks': [], 'layouts': {}, 'errors': []}
    errors = report['errors']
    checks = report['checks']
    matrix = [
        ('desktop', 1440, 810, False), ('ultrawide', 1920, 800, False),
        ('landscape', 866, 308, True), ('portrait', 390, 844, True), ('compact-landscape', 568, 320, True),
        ('compact-portrait', 320, 568, True)
    ]
    title_controls = ['#voyageBegin', '#begin', '#rainBegin', '#breezeBegin', '#open-journeys']
    menu_controls = ['.journeys-close'] + [f'.journey-card[data-journey="{n}"]' for n in range(1, 4)]
    for name, width, height, touch in matrix:
        context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=touch, is_mobile=touch)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('response', lambda response: errors.append(str(response.status) + ' ' + response.url) if response.status >= 400 else None)
        page.goto(origin)
        if name == 'desktop':
            report['resources'] = {
                'style': page.locator('link[rel="stylesheet"]').get_attribute('href'),
                'script': page.locator('script[defer]').get_attribute('src')
            }
        page.wait_for_function("document.querySelectorAll('[data-state=empty]').length === 3")
        assert page.evaluate('indexedDB.databases().then(list => list.map(db => db.name))') == []
        expect(page.locator('#journey-current')).to_have_text('旅程一')
        for selector, href in (('#voyageBegin', 'adventure.html?event=voyage'),
                               ('#begin', 'adventure.html'), ('#rainBegin', 'adventure.html?event=rain'),
                               ('#breezeBegin', 'adventure.html?event=breeze')):
            expect(page.locator(selector)).to_have_attribute('href', href)
        report['layouts'][name] = {'title': check_reachable(page, title_controls), 'artwork': check_artwork(page)}
        screenshot(page, f'{name}-title')

        page.evaluate(SEED, [DATABASES[0], LEGACY])
        page.evaluate(SEED, [DATABASES[1], PLAYING])
        if name != 'desktop':
            page.evaluate(SEED, [DATABASES[2], FAMILY if name == 'ultrawide' else DINNER])
        if touch:
            page.locator('#open-journeys').tap()
        else:
            tab_to(page, title_controls)
            page.keyboard.press('Enter')
            expect(page.locator('.journeys-close')).to_be_focused()
        expect(page.locator('#journeys')).to_be_visible()
        check_saved(page, 1, '钟庭获胜，待团聚', '1 小时 1 分', 3, 4)
        check_saved(page, 2, '旅途中', '2 分 52 秒', 2, 3)
        if name == 'desktop':
            expect(card(page, 3)).to_have_attribute('data-state', 'empty')
            expect(card(page, 3).locator('.journey-progress')).to_be_hidden()
        else:
            check_saved(page, 3, '已达成结局', '15 秒', 3, 21 if name == 'ultrawide' else 4)
        report['layouts'][name]['menu'] = check_reachable(page, menu_controls)
        if name in ('desktop', 'landscape', 'portrait'):
            screenshot(page, f'{name}-journeys')
        assert page.evaluate(READ, DATABASES[0]) == LEGACY
        assert page.evaluate(READ, DATABASES[1]) == PLAYING
        if name != 'desktop':
            assert page.evaluate(READ, DATABASES[2]) == (FAMILY if name == 'ultrawide' else DINNER)

        if touch:
            page.locator('.journeys-close').tap()
        else:
            tab_to(page, menu_controls[1:])
            page.keyboard.press('Escape')
            expect(page.locator('#open-journeys')).to_be_focused()
        expect(page.locator('#journeys')).to_be_hidden()
        if name == 'landscape':
            for selector, event in (('#voyageBegin', 'event=voyage&'), ('#begin', ''), ('#rainBegin', 'event=rain&'),
                                    ('#breezeBegin', 'event=breeze&')):
                page.goto(origin + '?journey=2#bell')
                page.locator(selector).tap()
                expect(page).to_have_url(origin + 'adventure.html?' + event + 'journey=2#bell')
                assert page.evaluate('key => localStorage.getItem(key)', KEY) == '2'
        if name != 'desktop':
            context.close()
            continue

        fixture = '?mode=a%20b&flag&foo=%2B#bell'
        page.goto(origin + fixture)
        tab_to(page, title_controls)
        page.keyboard.press('Enter')
        expect(card(page, 1)).to_have_attribute('aria-current', 'true')
        expect(card(page, 2)).to_have_attribute('href', 'adventure.html?mode=a%20b&flag&foo=%2B&journey=2#bell')
        tab_to(page, menu_controls[1:3])
        page.keyboard.press('Enter')
        expect(page).to_have_url(origin + 'adventure.html?mode=a%20b&flag&foo=%2B&journey=2#bell')
        assert page.evaluate('key => localStorage.getItem(key)', KEY) == '2'
        page.goto(origin)
        expect(page.locator('#journey-current')).to_have_text('旅程二')
        expect(page.locator('#voyageBegin')).to_have_attribute('href', 'adventure.html?event=voyage&journey=2')
        expect(page.locator('#begin')).to_have_attribute('href', 'adventure.html?journey=2')
        expect(page.locator('#rainBegin')).to_have_attribute('href', 'adventure.html?event=rain&journey=2')
        expect(page.locator('#breezeBegin')).to_have_attribute('href', 'adventure.html?event=breeze&journey=2')
        for index, event in enumerate(('event=voyage&', '', 'event=rain&', 'event=breeze&')):
            page.evaluate('key => localStorage.setItem(key, "2")', KEY)
            page.goto(origin + '?journey=3&event=rain&mode=a%20b#bell')
            expect(page.locator('#journey-current')).to_have_text('旅程三')
            assert page.evaluate('key => localStorage.getItem(key)', KEY) == '2'
            tab_to(page, title_controls[:index + 1])
            page.keyboard.press('Enter')
            expect(page).to_have_url(origin + 'adventure.html?' + event + 'journey=3&mode=a%20b#bell')
            assert page.evaluate('key => localStorage.getItem(key)', KEY) == '3'
        page.goto(origin + '?journey=3&mode=a%20b#bell')
        tab_to(page, title_controls)
        page.keyboard.press('Enter')
        expect(card(page, 1)).to_have_attribute('href', 'adventure.html?mode=a%20b#bell')
        tab_to(page, menu_controls[1:2])
        page.keyboard.press('Enter')
        expect(page).to_have_url(origin + 'adventure.html?mode=a%20b#bell')
        assert page.evaluate('key => localStorage.getItem(key)', KEY) == '1'
        # A partial station already counts as an active night journey.
        # Test both the displayed time and the actual destination on activation.
        for count in (0, 1, 48):
            night = {**PLAYING, 'seconds': 0, 'voyage': {'pages': {
                str(n): dict(result=[{'frames': 6000}]*8,reply=1) for n in range(1, count+1)
            } if count else {'1': dict(result=[{'frames': 6000}])}}}
            page.evaluate(SEED, [DATABASES[1], night])
            page.goto(origin + '?mode=a%20b&journey=2&event=rain#bell')
            page.locator('#open-journeys').click()
            c = card(page, 2)
            expect(c).to_have_attribute('data-state','saved')
            expect(c.locator('.journey-status')).to_have_text('夜渡已完结' if count==48 else f'夜渡　{count} / 48 站')
            expect(c.locator('.journey-time')).to_have_text({0:'1 分 40 秒',1:'13 分 20 秒',48:'10 小时 40 分'}[count])
            expect(c).to_have_attribute('href','adventure.html?event=voyage&mode=a%20b&journey=2#bell')
            expect(page.locator('#begin')).to_have_attribute('href','adventure.html?mode=a%20b&journey=2#bell')
            c.click()
            expect(page).to_have_url(origin + 'adventure.html?event=voyage&mode=a%20b&journey=2#bell')
        page.evaluate('key=>localStorage.setItem(key,"1")',KEY)
        for params in ('?trial=play&journey=3&slot=qa%20title#go', '?view=nature&kind=tree#back'):
            page.goto(origin + params)
            expect(page).to_have_url(origin + 'adventure.html' + params)
            assert page.evaluate('key => localStorage.getItem(key)', KEY) == '1'
        context.close()

    checks.extend(['六种视口中 44px 触控范围处于屏内，菜单避开主视觉人脸区域',
                   '首次进入空白位无进度，标题未创建数据库',
                   '键盘遍历三个游戏入口及旅程菜单，回车选择，Esc 返回焦点；触摸可打开关闭菜单并进入三种游玩模式',
                   '旧档、旅途中、全员新档与聚餐后的摘要正确，读取未改写记录',
                   '三个游戏入口的事件参数正确，切槽记忆与显式地址优先，其他参数和锚点保留',
                   '首段、首站和全线完结的夜渡存档均能直接续行，标题仍可自由进入谷地',
                   '试验入口和素材图鉴原样跳转'])
    context = browser.new_context()
    context.add_init_script('''Object.defineProperty(window, 'indexedDB', { get() { throw new Error('denied'); } });
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } });''')
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(origin)
    expect(page.locator('#journey-current')).to_have_text('旅程一')
    page.locator('#open-journeys').click()
    for slot in range(1, 4):
        expect(card(page, slot)).to_have_attribute('data-state', 'unavailable')
        expect(card(page, slot).locator('.journey-progress')).to_be_hidden()
    card(page, 3).click()
    expect(page).to_have_url(origin + 'adventure.html?journey=3')
    context.close()
    checks.append('两个存储接口均不可访问时如实显示，仍可进入指定旅程')
    assert not errors, errors
    return report


def verify_game(browser, origin):
    context = browser.new_context(viewport={'width': 866, 'height': 308}, has_touch=True, is_mobile=True)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda response: errors.append(str(response.status) + ' ' + response.url) if response.status >= 400 else None)
    page.goto(origin)
    page.evaluate("localStorage.setItem('echo-valley.quality', 'low'); localStorage.setItem('echo-valley.audio', 'off')")

    def save_and_return(slot, label):
        expect(page.locator('#hud')).to_be_visible(timeout=40000)
        page.locator('#settingsBtn').tap()
        expect(page.locator('#savedInfo')).to_contain_text(f'旅程{label} · 本机自动存档')
        page.get_by_role('button', name='保存并切换旅程').tap()
        expect(page).to_have_url(origin + f'?journey={slot}', timeout=15000)
        expect(page.locator('#journey-current')).to_have_text(f'旅程{label}')
        records = database_snapshot(page, DATABASES[:slot])
        state = records[-1]
        assert state['revision'] > 0 and state['seconds'] > 0, state
        return records

    page.locator('#begin').tap()
    expect(page).to_have_url(origin + 'adventure.html')
    expect(page.locator('#hud')).to_be_visible(timeout=40000)
    runtime = page.locator('script[type="module"]').get_attribute('src')
    touch = context.new_cdp_session(page)
    pad = page.locator('#movePad').bounding_box()
    points = [{'x': pad['x'] + pad['width'] / 2, 'y': pad['y'] + pad['height'] * .2, 'id': 1}]
    touch.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': points})
    page.wait_for_timeout(1100)
    touch.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    first, = save_and_return(1, '一')

    page.locator('#open-journeys').tap()
    expect(card(page, 2)).to_have_attribute('data-state', 'empty')
    card(page, 2).tap()
    expect(page).to_have_url(origin + 'adventure.html?journey=2')
    first_after_second, second = save_and_return(2, '二')
    assert first_after_second == first
    assert first['checkpoint'] != second['checkpoint'], (first['checkpoint'], second['checkpoint'])

    page.locator('#open-journeys').tap()
    expect(card(page, 3)).to_have_attribute('data-state', 'empty')
    card(page, 3).tap()
    expect(page).to_have_url(origin + 'adventure.html?journey=3')
    first_after_third, second_after_third, third = save_and_return(3, '三')
    assert first_after_third == first and second_after_third == second
    page.goto(origin)
    expect(page.locator('#journey-current')).to_have_text('旅程三')
    page.locator('#begin').tap()
    expect(page).to_have_url(origin + 'adventure.html?journey=3')
    expect(page.locator('#hud')).to_be_visible(timeout=40000)
    page.locator('#settingsBtn').tap()
    expect(page.locator('#savedInfo')).to_contain_text('旅程三 · 本机自动存档')
    page.locator('#savedInfo').scroll_into_view_if_needed()
    screenshot(page, 'landscape-game-journey')
    page.get_by_role('button', name='保存并切换旅程').tap()
    expect(page).to_have_url(origin + '?journey=3', timeout=15000)
    page.locator('#voyageBegin').tap()
    expect(page.locator('#voyage[data-view=map]')).to_be_visible(timeout=40000)
    assert 'journey=3' in page.url and 'event=voyage' in page.url
    page.locator('#voyage .vd-nav [data-vdo="tab:crew"]').tap()
    page.locator('#voyage [data-vdo="category:1"]').tap()
    page.locator('#voyage [data-vdo="rank:1"]').tap()
    expect(page.locator('#voyage .vd-lv b')).to_have_text('01')
    first_after_voyage, second_after_voyage, current = database_snapshot(page, DATABASES)
    assert first_after_voyage == first and second_after_voyage == second
    assert current['voyage']['training']['sunny']['rank'] == 1
    page.reload()
    expect(page.locator('#voyage[data-view=map]')).to_be_visible(timeout=40000)
    page.locator('#voyage .vd-nav [data-vdo="tab:crew"]').tap()
    expect(page.locator('#voyage .vd-lv b')).to_have_text('01')
    context.close()
    assert not errors, errors
    return {
        'checks': ['实际游戏三槽分别写入，前两槽记录没有被后续旅程写入改变',
                   '触摸从设置保存回到标题，选择空槽并进入，从标题再次直接继续第三旅程',
                   '第三旅程进入夜渡和培养后读档，前两槽保持原值，三个旅程及各自相册独立'],
        'runtime': runtime,
        'saves': {name: {k: save[k] for k in ('revision', 'seconds', 'checkpoint')}
                  for name, save in zip(DATABASES, (first, second, third))},
        'errors': errors
    }


def verify_hybrid(browser, origin):
    context = browser.new_context(viewport={'width': 866, 'height': 308}, has_touch=True, is_mobile=True)
    page = context.new_page()
    page.goto(origin + '?quality=low')
    page.locator('#begin').tap()
    expect(page.locator('#hud')).to_be_visible(timeout=40000)
    page.evaluate('''() => {
      window.tapTargets = [];
      for (const type of ['pointerdown', 'pointerup', 'click']) {
        document.addEventListener(type, event => {
          window.tapTargets.push({type, id: event.target.closest('button')?.id, x: event.clientX});
        }, {capture: true});
      }
    }''')
    setting = page.locator('#settingsBtn')
    before = setting.bounding_box()
    page.keyboard.press('w')
    after_key = setting.bounding_box()
    setting.tap()
    result = {'settingsBeforeKey': before, 'settingsAfterKey': after_key, 'settingsAfterTap': setting.bounding_box(),
              'panelOpened': page.locator('#panel').get_attribute('data-which'), 'events': page.evaluate('window.tapTargets')}
    (REPORT / 'hybrid-retest.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), 'utf-8')
    expect(page.locator('#savedInfo')).to_contain_text('旅程一 · 本机自动存档')
    assert any(event.get('id') == 'settingsBtn' and event['type'] == 'click' for event in result['events']), result
    context.close()
    print('hybrid-retest.json: settings received the click after W', flush=True)


def database_snapshot(page, names):
    # Opening a playable slot also opens its private photo album. No other
    # database, including an album for an unvisited slot, may be created.
    expected = sorted(names + [name + '.album' for name in names])
    actual = page.evaluate('indexedDB.databases().then(list => list.map(db => db.name).sort())')
    assert actual == expected, (actual, expected)
    return [page.evaluate(READ, name) for name in names]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', help='Verify a live build instead of serving the title source in a temporary directory.')
    args = parser.parse_args()
    if args.url and urlparse(args.url).hostname not in ('127.0.0.1', 'localhost', '::1'):
        parser.error('--url must be a loopback URL')
    REPORT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.getenv('ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe'),
            args=['--enable-gpu', '--use-angle=d3d11'])
        if args.url:
            origin = args.url.rstrip('/') + '/'
            verify_hybrid(browser, origin)
            report = verify_title(browser, origin)
            report['game'] = verify_game(browser, origin)
        else:
            with source_title() as (origin, artwork):
                report = verify_title(browser, origin)
                report['artwork'] = artwork
        browser.close()
    name = 'preview-title.json' if args.url else 'source-title.json'
    (REPORT / name).write_text(json.dumps(report, ensure_ascii=False, indent=2), 'utf-8')
    print(name, len(report['checks']), 'checks')


if __name__ == '__main__':
    main()
