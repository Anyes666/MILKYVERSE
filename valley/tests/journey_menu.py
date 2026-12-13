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
REPORT = ROOT / 'verification/valley/echo-3/journeys'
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
        for file in ('title-valley.webp', 'title-valley-wide.webp'):
            shutil.copyfile(ROOT / 'game/assets' / file, directory / 'assets' / file)
        shutil.copyfile(ROOT / 'game/app-icon.png', directory / 'app-icon.png')
        (directory / 'adventure.html').write_text('<!doctype html><title>Title navigation fixture</title>', 'utf-8')
        with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=temporary)) as server:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                yield f'http://127.0.0.1:{server.server_port}/'
            finally:
                server.shutdown()
                worker.join()


def card(page, slot):
    return page.locator(f'.journey-card[data-journey="{slot}"]')


def check_saved(page, slot, status, seconds, stones, companions):
    element = card(page, slot)
    expect(element).to_have_attribute('data-state', 'saved')
    for selector, value in (('.journey-status', status), ('.journey-time', seconds),
                            ('.journey-stones', f'{stones} / 3'), ('.journey-party', f'{companions} / 4')):
        expect(element.locator(selector)).to_have_text(value)


def check_reachable(page, selectors):
    bounds = {}
    for selector in selectors:
        control = page.locator(selector)
        expect(control).to_be_visible()
        box = control.bounding_box()
        assert box['height'] >= 44, (selector, box)
        assert control.evaluate('''element => {
          const box = element.getBoundingClientRect();
          if (box.bottom > window.innerHeight || box.top < 0 || box.left < 0 || box.right > window.innerWidth) return false;
          return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        }'''), (selector, box, page.viewport_size)
        bounds[selector] = box
    return bounds


def screenshot(page, name):
    page.screenshot(path=str(REPORT / (name + '.jpg')), type='jpeg', quality=90)


def verify_title(browser, origin):
    report = {'browser': browser.version, 'environment': origin, 'checks': [], 'layouts': {}, 'errors': []}
    errors = report['errors']
    checks = report['checks']
    matrix = [
        ('desktop', 1440, 810, False), ('ultrawide', 1920, 800, False),
        ('landscape', 866, 308, True), ('portrait', 390, 844, True), ('compact-landscape', 568, 320, True)
    ]
    title_controls = ['#begin', '#open-journeys']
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
        expect(page.locator('#begin')).to_have_text('开始游戏')
        assert page.locator('#begin').get_attribute('href') == 'adventure.html'
        report['layouts'][name] = {'title': check_reachable(page, title_controls)}
        if name in ('desktop', 'ultrawide', 'landscape', 'portrait'):
            screenshot(page, f'{name}-title')

        page.evaluate(SEED, [DATABASES[0], LEGACY])
        page.evaluate(SEED, [DATABASES[1], PLAYING])
        if name != 'desktop':
            page.evaluate(SEED, [DATABASES[2], DINNER])
        if touch:
            page.locator('#open-journeys').tap()
        else:
            page.keyboard.press('Tab')
            expect(page.locator('#begin')).to_be_focused()
            page.keyboard.press('Tab')
            expect(page.locator('#open-journeys')).to_be_focused()
            page.keyboard.press('Enter')
            expect(page.locator('.journeys-close')).to_be_focused()
        expect(page.locator('#journeys')).to_be_visible()
        check_saved(page, 1, '钟庭获胜，待团聚', '1 小时 1 分', 3, 4)
        check_saved(page, 2, '旅途中', '2 分 52 秒', 2, 3)
        if name == 'desktop':
            expect(card(page, 3)).to_have_attribute('data-state', 'empty')
            expect(card(page, 3).locator('.journey-progress')).to_be_hidden()
        else:
            check_saved(page, 3, '已达成结局', '15 秒', 3, 4)
        report['layouts'][name]['menu'] = check_reachable(page, menu_controls)
        if name in ('desktop', 'landscape', 'portrait'):
            screenshot(page, f'{name}-journeys')
        assert page.evaluate(READ, DATABASES[0]) == LEGACY
        assert page.evaluate(READ, DATABASES[1]) == PLAYING
        if name != 'desktop':
            assert page.evaluate(READ, DATABASES[2]) == DINNER

        if touch:
            page.locator('.journeys-close').tap()
        else:
            page.keyboard.press('Tab')
            expect(card(page, 1)).to_be_focused()
            page.keyboard.press('Escape')
            expect(page.locator('#open-journeys')).to_be_focused()
        expect(page.locator('#journeys')).to_be_hidden()
        if name != 'desktop':
            context.close()
            continue

        page.locator('#open-journeys').click()
        expect(card(page, 1)).to_have_attribute('aria-current', 'true')
        expect(page.locator('#begin')).to_have_text('继续旅程一')
        fixture = '?mode=a%20b&flag&foo=%2B#bell'
        page.goto(origin + fixture)
        page.locator('#open-journeys').click()
        expect(card(page, 2)).to_have_attribute('href', 'adventure.html?mode=a%20b&flag&foo=%2B&journey=2#bell')
        card(page, 2).click()
        expect(page).to_have_url(origin + 'adventure.html?mode=a%20b&flag&foo=%2B&journey=2#bell')
        assert page.evaluate('key => localStorage.getItem(key)', KEY) == '2'
        page.goto(origin)
        expect(page.locator('#begin')).to_have_text('继续旅程二')
        expect(page.locator('#begin')).to_have_attribute('href', 'adventure.html?journey=2')
        page.goto(origin + '?journey=3&mode=a%20b#bell')
        expect(page.locator('#begin')).to_have_attribute('href', 'adventure.html?journey=3&mode=a%20b#bell')
        assert page.evaluate('key => localStorage.getItem(key)', KEY) == '2'
        page.locator('#open-journeys').click()
        expect(card(page, 1)).to_have_attribute('href', 'adventure.html?mode=a%20b#bell')
        card(page, 1).click()
        expect(page).to_have_url(origin + 'adventure.html?mode=a%20b#bell')
        assert page.evaluate('key => localStorage.getItem(key)', KEY) == '1'
        for params in ('?trial=play&journey=3&slot=qa%20title#go', '?view=nature&kind=tree#back'):
            page.goto(origin + params)
            expect(page).to_have_url(origin + 'adventure.html' + params)
            assert page.evaluate('key => localStorage.getItem(key)', KEY) == '1'
        context.close()

    checks.extend(['五种视口均可见且控件命中', '首次直接开始及空白位无进度、未创建数据库',
                   '键盘与触摸打开关闭、焦点返回', '旧档与新档摘要，实读记录没有写入',
                   '切槽记忆与显式地址优先，参数和锚点保留', '试验入口和素材图鉴原样跳转'])
    context = browser.new_context()
    context.add_init_script('''Object.defineProperty(window, 'indexedDB', { get() { throw new Error('denied'); } });
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } });''')
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(origin)
    expect(page.locator('#begin')).to_have_text('进入旅程一')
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
        expect(page.locator('#begin')).to_have_text(f'继续旅程{label}')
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
    expect(page.locator('#begin')).to_have_text('继续旅程三')
    page.locator('#begin').tap()
    expect(page).to_have_url(origin + 'adventure.html?journey=3')
    expect(page.locator('#hud')).to_be_visible(timeout=40000)
    page.locator('#settingsBtn').tap()
    expect(page.locator('#savedInfo')).to_contain_text('旅程三 · 本机自动存档')
    page.locator('#savedInfo').scroll_into_view_if_needed()
    screenshot(page, 'landscape-game-journey')
    context.close()
    assert not errors, errors
    return {
        'checks': ['实际游戏三槽分别写入，前两槽记录没有被后续旅程写入改变',
                   '触摸从设置保存回到标题，选择空槽并进入，从标题再次直接继续第三旅程'],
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
    assert page.evaluate('indexedDB.databases().then(list => list.map(db => db.name).sort())') == sorted(names)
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
            with source_title() as origin:
                report = verify_title(browser, origin)
        browser.close()
    name = 'preview-title.json' if args.url else 'source-title.json'
    (REPORT / name).write_text(json.dumps(report, ensure_ascii=False, indent=2), 'utf-8')
    print(name, len(report['checks']), 'checks')


if __name__ == '__main__':
    main()
