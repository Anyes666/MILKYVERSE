"""The Android WebView exposes a CDP page target, not a Chrome browser context."""
from concurrent.futures import ThreadPoolExecutor
import io
import json
import time
from urllib.parse import urlsplit

from PIL import Image, ImageStat
from websockets.sync.client import connect

ORIGIN = 'https://appassets.androidplatform.net/game/'


class WebView:
    def __init__(self, endpoint, adb):
        self.ws = connect(endpoint, proxy=None, max_size=16_000_000, open_timeout=10, close_timeout=2)
        self.adb = adb
        self.responses, self.errors = {}, []
        self.seq = 0
        self.captures = ThreadPoolExecutor(max_workers=2)
        self.photos = []
        for domain in ('Page', 'Runtime', 'Network'):
            self.send(domain + '.enable')
        self.send('Network.setCacheDisabled', {'cacheDisabled': True})

    def send(self, method, params=None):
        self.seq += 1
        self.ws.send(json.dumps(dict(id=self.seq, method=method, params=params or {})))
        while True:
            msg = json.loads(self.ws.recv(timeout=20))
            if msg.get('id') == self.seq:
                if 'error' in msg:
                    raise RuntimeError(f"{method}: {msg['error']}")
                return msg['result']
            event = msg.get('method')
            data = msg.get('params', {})
            if event == 'Network.responseReceived':
                response = data['response']
                if response['status'] >= 400:
                    self.errors.append(f"{response['status']} {response['url']}")
                if response['url'].startswith(ORIGIN):
                    name = urlsplit(response['url']).path.split('/')[-1]
                    self.responses[name] = response
            elif event == 'Runtime.exceptionThrown':
                error = data['exceptionDetails']
                self.errors.append(error.get('exception', {}).get('description', error['text']))
            elif event == 'Runtime.consoleAPICalled' and data['type'] == 'error':
                self.errors.append(str(data['args'])[:500])

    def evaluate(self, expr, arg=None):
        if '=>' in expr:
            expr = f'({expr})({json.dumps(arg)})'
        reply = self.send('Runtime.evaluate', dict(expression=expr, awaitPromise=True, returnByValue=True))
        if 'exceptionDetails' in reply:
            raise RuntimeError(reply['exceptionDetails'])
        return reply['result'].get('value')

    @property
    def url(self):
        return self.evaluate('location.href')

    def goto(self, url, timeout):
        if not url.startswith(ORIGIN + '?trial=play&quality=low&fps=30&slot=apk-'):
            raise ValueError('Only a fresh QA slot is allowed')
        result = self.send('Page.navigate', {'url': url})
        if result.get('errorText') and result['errorText'] != 'net::ERR_ABORTED':
            raise RuntimeError(result['errorText'])

    def reload(self, timeout):
        previous = self.evaluate('performance.timeOrigin')
        self.send('Page.reload', {'ignoreCache': True})
        deadline = time.monotonic() + timeout / 1000
        while time.monotonic() < deadline:
            time.sleep(.1)
            try:
                if self.evaluate('performance.timeOrigin') != previous:
                    return
            except RuntimeError as exc:
                if 'context' not in str(exc).lower():
                    raise
        raise TimeoutError('Did not observe WebView reload')

    def wait_for_timeout(self, ms):
        time.sleep(ms / 1000)

    def locator(self, selector):
        return Element(self, selector)

    def screenshot(self, path, quality, timeout):
        # Page.captureScreenshot in WebView can omit the entire WebGL layer.
        # Read Android's composed display without blocking the virtual joystick.
        self.photos.append(self.captures.submit(self.capture_display, path, quality))

    def capture_display(self, path, quality):
        pixels = self.adb('exec-out', 'screencap', '-p', binary=True)
        with Image.open(io.BytesIO(pixels)) as image:
            width, height = image.size
            middle = image.crop((width//4, height//4, width*3//4, height*3//4)).convert('L')
            stats = ImageStat.Stat(middle)
            image.convert('RGB').save(path, quality=quality)
            if width < height or stats.mean[0] < 12:
                raise AssertionError('Incomplete game surface: ' + path.name)
            return {'file': path.name, 'size': image.size,
                    'centerMean': round(stats.mean[0], 2), 'centerStdDev': round(stats.stddev[0], 2)}

    def verify_photos(self):
        return [result.result(timeout=45) for result in self.photos]

    def close(self):
        self.captures.shutdown(wait=True)
        self.ws.close()


class Element:
    def __init__(self, page, selector):
        self.page, self.selector = page, selector

    def inner_text(self):
        return self.page.evaluate('s => document.querySelector(s).innerText', self.selector)

    def bounding_box(self):
        return self.page.evaluate('s => document.querySelector(s)?.getBoundingClientRect().toJSON()', self.selector)

    def wait_for(self, timeout):
        deadline = time.monotonic() + timeout / 1000
        while time.monotonic() < deadline:
            try:
                box = self.bounding_box()
                if box and box['width'] and box['height']:
                    return
            except RuntimeError as exc:
                if 'context' not in str(exc).lower():
                    raise
            time.sleep(.1)
        raise TimeoutError(f'{self.selector} not visible: {self.page.url}, {self.page.errors}')
