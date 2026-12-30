"""Cold-start and touch an offline Tide build. Only runs against EchoTideQA."""
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.parse import urlsplit
from urllib.request import ProxyHandler, build_opener
import uuid

sys.dont_write_bytecode = True
VALLEY = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(VALLEY / 'android'))
from tide import ACTIVITY, PKG, SDK, TOOLS, VERSION, WORK, web
from apk_campaign.webview import ORIGIN, WebView

SERIAL = 'emulator-5584'
DEVICE = 'EchoTideQA'
EVIDENCE = VALLEY.parent / 'verification/valley/tide/android'
ADB = [SDK / 'platform-tools/adb.exe', '-s', SERIAL]
require = web.require


def adb(*args, binary=False):
    output = subprocess.check_output([*ADB, *args], timeout=120)
    return output if binary else output.decode('utf8').strip()


def prepare(before=False, install=True):
    require(adb('emu', 'avd', 'name').splitlines()[0] == DEVICE, 'Wrong AVD')
    deadline = time.monotonic() + 150
    while time.monotonic() < deadline:
        try:
            if adb('shell', 'getprop', 'sys.boot_completed') == '1':
                break
        except subprocess.CalledProcessError:
            pass
        time.sleep(2)
    else:
        raise TimeoutError('EchoTideQA did not boot')
    adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'enable')
    adb('shell', 'svc', 'wifi', 'disable')
    # On a fresh AVD the Android "Viewing full screen" coachmark consumes Back.
    adb('shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed')
    require(adb('shell', 'settings', 'get', 'global', 'airplane_mode_on') == '1' and
            adb('shell', 'settings', 'get', 'global', 'wifi_on') == '0', 'AVD is not offline')
    root = WORK / ('before' if before else 'current')
    apk = root / 'Tide-debug.apk'
    expected = json.loads((root / 'inspection.json').read_text(encoding='utf8'))
    digest = web.file_digest(apk)
    require(expected['package'] == PKG and digest == expected['sha256'], 'Wrong local APK')
    manifest = subprocess.check_output([TOOLS / 'aapt.exe', 'dump', 'badging', apk]).decode()
    require(f"package: name='{PKG}'" in manifest and 'uses-permission' not in manifest, 'Unexpected application')
    if install:
        require('Success' in adb('install', '-r', str(apk)), 'APK installation failed')
    path = adb('shell', 'pm', 'path', PKG)
    require(re.fullmatch(r'package:/data/app/[\w./=+~-]+/base\.apk', path), 'Unexpected installed path')
    require(adb('shell', 'sha256sum', path[8:]).split()[0] == digest, 'Installed APK differs')
    return dict(serial=SERIAL, avd=DEVICE, api=adb('shell', 'getprop', 'ro.build.version.sdk'),
                airplane=True, wifi=False, package=PKG, apkSha256=digest, bytes=expected['bytes'],
                webFiles=expected['webFiles'], runtimeSha256=expected['webSha256']['runtime/valley.js'])


def endpoint(port):
    http = build_opener(ProxyHandler({}))
    base = f'127.0.0.1:{port}'
    deadline = time.monotonic() + 25
    while time.monotonic() < deadline:
        try:
            with http.open('http://' + base + '/json/list', timeout=2) as response:
                for target in json.load(response):
                    if target.get('type') == 'page' and target.get('url') == ORIGIN + 'index.html':
                        path = urlsplit(target['webSocketDebuggerUrl']).path
                        require(re.fullmatch(r'/devtools/page/[\w.-]+', path), 'Unexpected WebView target')
                        return 'ws://' + base + path
        except (OSError, ValueError):
            pass
        time.sleep(.25)
    raise TimeoutError('Tide WebView unavailable')


@contextmanager
def session(before=False, install=True, keep=False):
    device = prepare(before, install)
    port = None
    try:
        adb('shell', 'am', 'force-stop', PKG)
        adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP')
        adb('shell', 'wm', 'dismiss-keyguard')
        launch = adb('shell', 'am', 'start', '-W', '-n', PKG + '/' + ACTIVITY)
        require('Status: ok' in launch, launch)
        device['launch'] = launch
        pid = adb('shell', 'pidof', PKG)
        require(pid.isdigit(), 'Tide is not running')
        port = int(adb('forward', 'tcp:0', 'localabstract:webview_devtools_remote_' + pid))
        page = WebView(endpoint(port), adb)
        try:
            wait(page, "document.readyState === 'complete' && innerWidth > innerHeight && !!document.querySelector('#begin')")
            device['display'] = page.evaluate('JSON.parse(EchoDisplay.info())')
            require(device['display']['version'] == VERSION, 'Unexpected display bridge')
            device['browser'] = page.evaluate('navigator.userAgent')
            device['viewport'] = page.evaluate('[innerWidth, innerHeight, devicePixelRatio]')
            yield page, device
        finally:
            page.close()
    finally:
        if port:
            adb('forward', '--remove', f'tcp:{port}')
        if not keep:
            adb('shell', 'am', 'force-stop', PKG)


def wait(page, expression, timeout=20):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            result = page.evaluate(expression)
            if result:
                return result
        except RuntimeError as error:
            if 'context' not in str(error).lower():
                raise
        time.sleep(.15)
    raise TimeoutError((expression, page.url, page.errors, page.evaluate('document.body.innerText.slice(0,300)')))


def state(page):
    return page.evaluate("JSON.parse(document.querySelector('#playState')?.textContent || 'null')")


def center(page, selector):
    page.locator(selector).wait_for(timeout=12000)
    point = page.evaluate("""s => {
        const e = document.querySelector(s), r = e.getBoundingClientRect()
        const x=r.left+r.width/2, y=r.top+r.height/2
        if (!e.contains(document.elementFromPoint(x,y))) return null
        return [Math.round(x*devicePixelRatio),Math.round(y*devicePixelRatio)]
    }""", selector)
    require(point, 'Control is covered: ' + selector)
    return point


def tap(page, selector):
    point = center(page, selector)
    adb('shell', 'input', 'tap', *map(str, point))
    return dict(tap=selector, pixels=point)


def enter(page, trial=True, quality='low', fps=30):
    # Use the normal launch button. On a QA run only, select a fresh test
    # database before the bundled game's first script runs. No app code changes.
    slot = 'tide-' + uuid.uuid4().hex[:12] if trial else None
    if trial:
        query = f'?trial=play&quality={quality}&fps={fps}&slot={slot}'
        page.send('Page.addScriptToEvaluateOnNewDocument', {'source':
            "if(location.pathname==='/game/adventure.html') history.replaceState(null,''," + json.dumps(query) + ")"})
    start = time.monotonic()
    action = tap(page, '#begin')
    wait(page, "document.querySelector('#loading')?.hidden && document.querySelector('#hud')?.hidden===false", 150)
    if trial:
        wait(page, "document.querySelector('#playState')?.textContent", 20)
        require(slot in page.url and state(page)['worldReady'], 'Wrong trial or incomplete world')
    else:
        require('trial=' not in page.url and not state(page), 'Unexpected trial state')
    action.update(slot=slot, url=page.url, toHudMs=round((time.monotonic() - start) * 1000))
    return action


def smoke(page, device, directory, trial):
    actions, photos = [], []
    report = dict(device=device, trial=trial, inputs=actions, photos=photos, errors=page.errors,
                  method='ADB input and Android screencap, system WebView CDP inspection', passed=False)
    try:
        photos.append(page.capture_display(directory / 'title.jpg', 92))
        actions.append(tap(page, '#open-journeys'))
        wait(page, "document.querySelector('#journeys').open")
        adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
        actions.append(dict(key='BACK'))
        wait(page, "!document.querySelector('#journeys').open")
        actions.append(enter(page, trial))
        runtime = page.responses['valley.js']
        require(runtime['status'] == 200 and runtime['url'] == ORIGIN + 'runtime/valley.js?v=' +
                device['runtimeSha256'][:12], 'Stale runtime')
        time.sleep(1)
        photos.append(page.capture_display(directory / 'camp.jpg', 92))
        if trial:
            first = state(page)
            start = center(page, '#movePad')
            end = [start[0], start[1] - 160]
            adb('shell', 'input', 'swipe', *map(str, start + end), '950')
            actions.append(dict(swipe='#movePad', pixels=[start, end], ms=950))
            time.sleep(.45)
            last = state(page)
            keys = ('x', 'y', 'z', 'time', 'character', 'frame', 'area', 'graphics', 'actions', 'model', 'animation')
            report['samples'] = [{k: s.get(k) for k in keys} for s in (first, last)]
            report['moved'] = math.hypot(last['x'] - first['x'], last['z'] - first['z'])
            require(report['moved'] > .1 and last['frame'] > first['frame'], 'No joystick movement')
            photos.append(page.capture_display(directory / 'walk.jpg', 92))
        actions.append(tap(page, '#settingsBtn'))
        wait(page, "document.querySelector('#panel')?.hidden === false")
        adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
        actions.append(dict(key='BACK'))
        wait(page, "document.querySelector('#panel')?.hidden && !document.querySelector('#hud')?.hidden")
        require(not page.errors, page.errors)
        report['passed'] = True
    finally:
        (directory / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--before', action='store_true')
    parser.add_argument('--normal', action='store_true', help='Use the isolated AVD application default save')
    parser.add_argument('--no-install', action='store_true', help='Require that the exact APK is already installed')
    parser.add_argument('--keep', action='store_true', help='Leave the game open after testing')
    args = parser.parse_args()
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ')
    directory = EVIDENCE / ('before' if args.before else 'current') / stamp
    with session(args.before, not args.no_install, args.keep) as (page, device):
        directory.mkdir(parents=True)
        print(directory, flush=True)
        result = smoke(page, device, directory, not args.normal)
        print('Passed', result['inputs'][3], result.get('moved'))
