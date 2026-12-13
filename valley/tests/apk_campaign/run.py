"""Known-route touch check of the matching installed APK on EchoValleyQA only."""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import uuid
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from urllib.request import ProxyHandler, build_opener
from zipfile import ZipFile

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from touch_campaign import TouchCampaign, require
from webview import ORIGIN, WebView

WORK = HERE.parents[1] / 'node_modules/.echo-apk-qa'
SERIAL = 'emulator-5574'
TARGET = 'game.milkwa.echovalley'
TEST = TARGET + '.campaign'
ADB = [str(Path(os.environ['ANDROID_HOME']) / 'platform-tools/adb.exe'), '-s', SERIAL]


def adb(*args, binary=False):
    result = subprocess.check_output([*ADB, *args], timeout=45)
    return result if binary else result.decode('utf8').strip()


def check_device(apk):
    name = adb('emu', 'avd', 'name').splitlines()[0]
    require(name == 'EchoValleyQA', 'Wrong AVD')
    require(adb('shell', 'settings', 'get', 'global', 'airplane_mode_on') == '1', 'Use airplane mode')
    version = adb('shell', 'dumpsys', 'package', TARGET)
    require(re.search(r'\bversionName=3\.0\s', version) and 'versionCode=16 ' in version, 'Expected 3.0 (16)')
    installed = adb('shell', 'pm', 'path', TARGET)
    require(re.fullmatch(r'package:/data/app/[\w./=+~-]+/base\.apk', installed), 'Unexpected package path')
    digest = hashlib.sha256(apk.read_bytes()).hexdigest()
    require(adb('shell', 'sha256sum', installed[8:]).split()[0] == digest, 'Installed APK does not match')
    return dict(serial=SERIAL, avd=name, apkSha256=digest, version='3.0', versionCode=16, airplane=True,
                api=adb('shell', 'getprop', 'ro.build.version.sdk'), resolution=adb('shell', 'wm', 'size'))


def find_endpoint(port):
    base = f'127.0.0.1:{port}'
    http = build_opener(ProxyHandler({}))
    deadline = time.monotonic() + 25
    while time.monotonic() < deadline:
        try:
            with http.open('http://' + base + '/json/list', timeout=2) as response:
                for target in json.load(response):
                    if target.get('type') != 'page' or target.get('url') != ORIGIN + 'index.html':
                        continue
                    path = urlsplit(target['webSocketDebuggerUrl']).path
                    require(re.fullmatch(r'/devtools/page/[\w.-]+', path), 'Unexpected WebView target')
                    return 'ws://' + base + path
        except (OSError, ValueError):
            pass
        time.sleep(.25)
    raise TimeoutError('Missing Echo Valley WebView endpoint')


@contextmanager
def instrument():
    package = WORK / 'campaign.apk'
    require('Success' in adb('install', '-r', '-t', str(package)), 'Test install failed')
    pid = port = None
    try:
        with (WORK / 'instrumentation.txt').open('wb') as log:
            proc = subprocess.Popen([*ADB, 'shell', 'am', 'instrument', '-w', '-r', '-e', 'avd',
                                     'EchoValleyQA', TEST + '/.CampaignRunner'], stdout=log, stderr=log)
            try:
                deadline = time.monotonic() + 40
                while time.monotonic() < deadline and proc.poll() is None:
                    match = re.search(rb'campaign_pid=(\d+)', (WORK / 'instrumentation.txt').read_bytes())
                    if match:
                        pid = match[1].decode('ascii')
                        break
                    time.sleep(.25)
                require(pid and pid == adb('shell', 'pidof', TARGET), 'Check instrumentation.txt for startup errors')
                port = int(adb('forward', 'tcp:0', 'localabstract:webview_devtools_remote_' + pid))
                page = WebView(find_endpoint(port), adb)
                try:
                    yield page
                finally:
                    page.close()
            finally:
                if port:
                    adb('forward', '--remove', f'tcp:{port}')
                if proc.poll() is None:
                    if pid and pid == adb('shell', 'pidof', TARGET):
                        adb('shell', 'am', 'force-stop', TARGET)
                    try:
                        proc.wait(timeout=8)
                    except subprocess.TimeoutExpired:
                        proc.terminate()
        print('Instrumentation ended', flush=True)
    finally:
        adb('uninstall', TEST)


class ApkCampaign(TouchCampaign):
    def __init__(self, page, device, apk):
        self.started = time.monotonic()
        self.page = self.cdp = page
        self.responses, self.errors = page.responses, page.errors
        self.slot = 'apk-' + uuid.uuid4().hex[:12]
        self.directory = WORK / self.slot
        self.directory.mkdir()
        self.inputs = (self.directory / 'inputs.jsonl').open('w', encoding='utf8')
        self.router = self.stick = None
        self.s, self.events = {}, []
        self.effect_time, self.running = -1, False
        self.apk = apk
        drivers = [HERE / 'run.py', HERE / 'webview.py', HERE / 'CampaignRunner.java']
        drivers.extend(HERE.parent / name for name in ('touch_campaign.py', 'adventure_browser.py', 'browser_route.ts'))
        self.report = dict(started=datetime.now().astimezone().isoformat(), platform='apk', device=device,
                           url=ORIGIN + '?trial=play&quality=low&fps=30&slot=' + self.slot,
                           events=self.events, errors=self.errors, loads=[], passed=False,
                           driverSha256={f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in drivers},
                           method='WebView CDP Input.dispatchTouchEvent，独立试验档，读取 #playState，地图寻路 findTrail')

    def center(self, selector):
        try:
            return super().center(selector)
        except AssertionError:
            # A shot may have already opened the victory sheet since the last QA sample.
            if self.s.get('battle') and self.page.evaluate(
                    "document.querySelector('#panel[data-which=victory]:not([hidden])') !== null"):
                return None
            raise

    def verify_reload(self, old):
        self.report['displayCaptures'] = self.page.verify_photos()
        super().verify_reload(old)

    def record_load(self, reload):
        require(self.page.url == self.report['url'].replace('/game/?', '/game/adventure.html?'), 'Wrong QA URL')
        urls, hashes, bodies = {}, {}, {}
        with ZipFile(self.apk) as package:
            for name in ('valley.js', 'valley.json', 'valley.css'):
                response = self.responses[name]
                url = urls[name] = response['url']
                require(response['status'] == 200 and url.startswith(ORIGIN), 'Unexpected response ' + name)
                path = urlsplit(url)
                bodies[name] = package.read('assets' + path.path)
                digest = hashlib.sha256(bodies[name]).hexdigest()
                require(parse_qs(path.query).get('v') == [digest[:12]], 'Stale URL ' + name)
                hashes[name] = self.page.evaluate("""async u => {
                    const data = await (await fetch(u)).arrayBuffer()
                    const sha = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
                    return Array.from(sha, x => x.toString(16).padStart(2,'0')).join('')
                }""", url)
                require(hashes[name] == digest, 'WebView resource differs from APK: ' + name)
        self.report['loads'].append(dict(url=self.page.url, wall=self.elapsed(), sha256=hashes, resources=urls,
                                         source='WebView fetch compared to installed APK'))
        self.mark('reload' if reload else 'start', photo=True, hashes=hashes)
        return bodies


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', type=Path, help='Exact APK already installed on EchoValleyQA')
    args = parser.parse_args()
    device = check_device(args.apk)
    with instrument() as page:
        campaign = ApkCampaign(page, device, args.apk)
        try:
            campaign.play()
        finally:
            campaign.close()
