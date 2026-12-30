"""采集第五只碗分场景帧率证据，历史记录保持独立。

在仓库根目录启动本地服务后，可运行：
    python valley/tests/browser_frames.py --seconds 20 --repeats 2 --quality high --fps 60 --character frog --tag desktop-current

使用具备本地转发的 Android Chrome 时追加 --android，可用 --cdp 指定转发端口。
ECHO_GAME_URL 覆盖本地服务的游戏入口；ECHO_CHROME 覆盖桌面 Chrome 路径。
每次在 verification/valley/echo-3/performance/<tag>/<UTC 时间>/ 产生一份独立记录。
截图在采样结束或失败后拍摄。loadMs 是从页面导航到 HUD（屏幕状态界面）就绪的浏览器时间，
同一浏览器上下文内的后续页面可能受缓存影响。苔林和钟庭必须录得至少一次实战有效命中。
"""

import argparse
from datetime import datetime, timezone
from itertools import product
import json
import math
import os
from pathlib import Path
import re
import time
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'verification' / 'valley'
PERFORMANCE = OUT / 'echo-3' / 'performance'
AREAS = ('camp', 'forest', 'boss')
CHARACTERS = tuple(json.loads((ROOT / 'valley/art/party-moves.json').read_text(encoding='utf8')))
FPS = (30, 60, 90, 120, 144, 210)
GAME = 'http://127.0.0.1:8765/game/'

LOAD_PROBE = r"""
(() => {
  const observer = new MutationObserver(() => {
    const hud = document.getElementById('hud');
    const loading = document.getElementById('loading');
    if (hud && !hud.hidden && loading?.hidden) {
      window.__echoBenchHudMs = performance.now();
      observer.disconnect();
    }
  });
  observer.observe(document, {attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true});
})();
"""


def arguments(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--android', action='store_true', help='use Android Chrome through forwarded CDP')
    parser.add_argument('--cdp', default='http://127.0.0.1:9227', help='Android Chrome DevTools endpoint')
    parser.add_argument('--quality', choices=('low', 'medium', 'high'))
    parser.add_argument('--seconds', type=int, choices=range(3, 121), metavar='3..120', default=60)
    parser.add_argument('--repeats', type=int, default=3)
    parser.add_argument('--fps', type=int, choices=FPS, default=60)
    parser.add_argument('--tag', help='short run name for the evidence directory')
    parser.add_argument('--areas', default=','.join(AREAS), metavar='camp,forest,boss')
    actor = parser.add_mutually_exclusive_group()
    actor.add_argument('--character', choices=CHARACTERS)
    actor.add_argument('--party', action='store_true', help='measure all currently playable characters')
    parser.add_argument('--ab', action='store_true', help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    if args.ab:
        parser.error('--ab is retired because the current game loads each character’s native skin weights')
    if args.repeats < 1:
        parser.error('--repeats must be at least 1')
    args.areas = tuple(part.strip() for part in args.areas.split(','))
    if len(set(args.areas)) != len(args.areas) or any(area not in AREAS for area in args.areas):
        parser.error('--areas must contain unique entries from camp,forest,boss')
    args.tag = args.tag or ('android' if args.android else 'desktop')
    if not re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}', args.tag):
        parser.error('--tag must use 1 to 48 letters, digits, hyphens or underscores and start with a letter or digit')
    args.quality = args.quality or ('medium' if args.android else 'high')
    args.characters = CHARACTERS if args.party else (args.character or 'frog',)
    return args


def verify_report(row, options):
    errors = []
    for key, expected in (
        ('area', options['area']), ('character', options['character']),
        ('quality', options['quality']), ('targetFps', options['fps'])
    ):
        if row.get(key) != expected:
            errors.append(f'{key}: expected {expected!r}, got {row.get(key)!r}')
    for key in ('fps', 'frames', 'elapsedMs', 'p95Ms'):
        measured = row.get(key)
        if type(measured) not in (int, float) or not math.isfinite(measured) or measured <= 0:
            errors.append(f'{key}: invalid frame statistic {measured!r}')
    hit_counts = [row.get(key) for key in ('hitsDealt', 'hitsTaken')]
    valid_counts = all(type(value) is int and value >= 0 for value in hit_counts)
    combat = options['area'] in ('forest', 'boss')
    hits_verified = valid_counts and sum(hit_counts) > 0 if combat else None
    if not valid_counts:
        errors.append('hitsDealt and hitsTaken must be nonnegative integer counts')
    elif combat and not hits_verified:
        errors.append('no combat hit was recorded in the sample window')
    return errors, hits_verified


def sample(context, args, area, character, repeat, directory):
    label = f'{repeat:02d}-{area}-{character}'
    options = {
        'trial': 'frames', 'area': area, 'character': character, 'seconds': args.seconds,
        'quality': args.quality, 'fps': args.fps
    }
    result = {
        'repeat': repeat, 'requested': options, 'status': 'failed', 'combatHitsVerified': None,
        'consoleErrors': [], 'failedRequests': [], 'failures': []
    }
    page = None
    start = None
    try:
        page = context.new_page()
        page.add_init_script(LOAD_PROBE)
        page.on('pageerror', lambda error: result['consoleErrors'].append({'kind': 'pageerror', 'text': str(error)}))
        page.on('console', lambda message: result['consoleErrors'].append({
            'kind': 'console', 'text': message.text, 'location': message.location
        }) if message.type == 'error' else None)
        page.on('requestfailed', lambda request: result['failedRequests'].append({
            'url': request.url, 'kind': request.resource_type, 'error': request.failure
        }))
        if args.android:
            page.bring_to_front()
        start = time.perf_counter()
        page.goto(args.game + '?' + urlencode(options), wait_until='domcontentloaded', timeout=60000)
        page.wait_for_function("""
            () => Number.isFinite(window.__echoBenchHudMs) ||
                  document.getElementById('loadmsg')?.textContent?.startsWith('山谷载入失败')
        """, timeout=60000)
        result['loadMs'] = page.evaluate('window.__echoBenchHudMs ?? null')
        result['loadObservedMs'] = round((time.perf_counter() - start) * 1000, 2)
        if result['loadMs'] is None:
            raise RuntimeError(page.locator('#loadmsg').text_content(timeout=2000))
        page.wait_for_selector('#frameResult[data-ready="true"]', state='attached', timeout=(args.seconds + 70) * 1000)
        text = page.locator('#frameResult').text_content(timeout=5000)
        result['frameReport'] = text
        row = json.loads(text)
        if not isinstance(row, dict):
            raise TypeError('frameResult is not a JSON object')
        result.update(row)
        faults, result['combatHitsVerified'] = verify_report(row, options)
        result['failures'].extend(faults)
    except Exception as error:
        result['failures'].append(f'{type(error).__name__}: {error}')
        if start is not None and 'loadObservedMs' not in result:
            result['elapsedBeforeFailureMs'] = round((time.perf_counter() - start) * 1000, 2)
    finally:
        if page is not None:
            screenshot = directory / f'{label}.jpg'
            try:
                page.screenshot(path=str(screenshot), type='jpeg', quality=88, timeout=15000)
                result['screenshot'] = screenshot.name
            except Exception as error:
                result['failures'].append(f'screenshot: {type(error).__name__}: {error}')
            try:
                page.close()
            except Exception as error:
                result['failures'].append(f'close page: {type(error).__name__}: {error}')
        if result['consoleErrors']:
            result['failures'].append('the page reported console errors')
        result['status'] = 'passed' if not result['failures'] else 'failed'
    return result


def write_report(path, report):
    staged = path.with_suffix('.tmp')
    staged.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    staged.replace(path)


def run(argv=None):
    args = arguments(argv)
    args.game = os.environ.get('ECHO_GAME_URL', GAME).rstrip('/') + '/'
    now = datetime.now(timezone.utc)
    base = OUT / 'lantern' / 'performance' if args.tag.startswith('lantern-') else PERFORMANCE
    directory = base / args.tag / now.strftime('%Y%m%dT%H%M%S.%fZ')
    directory.mkdir(parents=True)
    path = directory / 'frames.json'
    report = {
        'browser': None, 'mode': 'android-chrome-cdp' if args.android else 'desktop-chromium',
        'createdUtc': now.isoformat(), 'gameUrl': args.game, 'samples': [],
        'consoleErrors': [], 'runErrors': [], 'status': 'running',
        'requested': {
            'areas': args.areas, 'characters': args.characters, 'quality': args.quality,
            'fps': args.fps, 'seconds': args.seconds, 'repeats': args.repeats
        }
    }
    write_report(path, report)
    print(str(path), flush=True)
    try:
        from playwright.sync_api import sync_playwright

        with sync_playwright() as playwright:
            if args.android:
                browser = playwright.chromium.connect_over_cdp(args.cdp)
                context = browser.contexts[0]
            else:
                browser = playwright.chromium.launch(
                    executable_path=os.environ.get('ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe'),
                    headless=True, args=[
                        '--enable-gpu', '--use-angle=d3d11', '--disable-background-timer-throttling',
                        '--disable-renderer-backgrounding'
                    ]
                )
                context = browser.new_context(viewport={'width': 1920, 'height': 1080}, device_scale_factor=1)
            report['browser'] = browser.version
            try:
                for repeat, area, character in product(range(1, args.repeats + 1), args.areas, args.characters):
                    result = sample(context, args, area, character, repeat, directory)
                    report['samples'].append(result)
                    report['consoleErrors'].extend({
                        **error, 'repeat': repeat, 'area': area, 'character': character
                    } for error in result['consoleErrors'])
                    write_report(path, report)
                    print(
                        area, character, repeat, result['status'], result.get('fps'), result.get('p95Ms'),
                        'hits:', result.get('hitsDealt'), result.get('hitsTaken'), flush=True
                    )
            finally:
                if not args.android:
                    browser.close()
    except Exception as error:
        report['runErrors'].append(f'{type(error).__name__}: {error}')
    finally:
        expected = len(args.areas) * len(args.characters) * args.repeats
        failures = sum(sample['status'] != 'passed' for sample in report['samples'])
        report['status'] = 'passed' if not failures and not report['runErrors'] and len(report['samples']) == expected else 'failed'
        write_report(path, report)
    return int(report['status'] != 'passed')


if __name__ == '__main__':
    raise SystemExit(run())
