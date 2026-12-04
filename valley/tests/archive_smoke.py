"""Open the unpacked delivery in a fresh browser, with only its own loopback host available."""
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlparse
from zipfile import ZipFile
from playwright.sync_api import sync_playwright


def verify():
    root = Path(__file__).resolve().parents[2]
    archive = root / '交付' / '奶娃·回响谷-游戏与建模工程.zip'
    with TemporaryDirectory(prefix='echo-archive-') as folder:
        dist = Path(folder)
        with ZipFile(archive) as zipped:
            assert zipped.testzip() is None
            for name in zipped.namelist():
                zipped.extract(name, dist)
        with socket.socket() as port_check:
            port_check.bind(('127.0.0.1', 0))
            port = port_check.getsockname()[1]
        address = f'127.0.0.1:{port}'
        server = subprocess.Popen(
            [sys.executable, '-u', str(dist / 'valley/serve.py'), '--host', '127.0.0.1', '--port', str(port)],
            cwd=dist, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
        )
        try:
            assert address in server.stdout.readline()
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.environ.get(
                    'ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe'),
                    args=['--enable-gpu', '--use-angle=d3d11'], headless=True)
                context = browser.new_context(viewport={'width': 1280, 'height': 720})
                errors, blocked, resources = [], [], set()
                def local(route):
                    url = urlparse(route.request.url)
                    if url.scheme in ('http', 'https') and url.netloc != address:
                        blocked.append(url.netloc)
                        route.abort()
                    else:
                        route.continue_()
                context.route('**/*', local)
                page = context.new_page()
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.on('requestfailed', lambda request: errors.append(request.url) if 'ERR_ABORTED' not in (request.failure or '') else None)
                page.on('response', lambda response: resources.add(urlparse(response.url).path.rsplit('/', 1)[-1]) if response.ok else None)
                page.goto(f'http://{address}/game/')
                start = page.get_by_role('link', name='开始游戏', exact=True)
                if start.count():
                    start.click()
                page.locator('#hud').wait_for(timeout=60000)
                assert page.locator('#area').inner_text() == '溪边营地'
                page.keyboard.press('m')
                page.get_by_role('heading', name='山谷地图').wait_for()
                page.get_by_role('button', name='关闭面板').click()
                party={}
                for key,id,name,skill in [('2','frog','奶蛙','鼓腹潮鸣'),('3','mouse','奶鼠','听风疾行'),('4','egg','奶蛋','弹壳震落')]:
                    page.keyboard.press(key)
                    page.wait_for_function("name=>document.querySelector('#playerName').textContent===name",arg=name)
                    assert page.locator('[data-act=wave]').get_attribute('aria-label')==skill
                    page.keyboard.press('e')
                    page.wait_for_function("()=>Number(document.querySelector('#cool').textContent)>0")
                    party[id]=skill
                    page.wait_for_timeout(1800)
                page.reload();page.locator('#hud').wait_for(timeout=60000)
                assert page.locator('#playerName').inner_text()=='奶蛋'
                page.goto(f'http://{address}/game/?view=nature')
                page.locator('#guide').wait_for(timeout=60000)
                for category, name in [('树木','雾杉'),('山石','暖砂石'),('花草','紫铃花')]:
                    page.get_by_role('button', name=category, exact=True).click()
                    page.get_by_role('button', name=name, exact=True).click()
                    page.get_by_role('heading', name=name, exact=True).wait_for()
                page.locator('#loading').wait_for(state='hidden')
                page.mouse.move(640, 340)
                page.mouse.down()
                page.mouse.move(745, 352, steps=8)
                page.mouse.up()
                page.mouse.wheel(0, -100)
                assert {'valley-kit.glb','milkwa-8.glb','party-frog.glb','party-mouse.glb','party-egg.glb','valley.js','draco_decoder_gltf.wasm'}.issubset(resources), resources
                page.goto((dist/'index.html').as_uri())
                page.get_by_role('button', name='踏步舞').click()
                page.get_by_role('button', name='显示骨骼').click()
                page.locator('#skeleton-overlay').wait_for()
                assert page.locator('[data-clip=Groove]').get_attribute('aria-pressed') == 'true'
                assert float(page.locator('#clip-time').get_attribute('max')) > 1
                assert not errors and not blocked, (errors, blocked)
                result = {'sha256': hashlib.sha256(archive.read_bytes()).hexdigest(), 'bytes': archive.stat().st_size,
                          'browser': browser.version, 'start': '溪边营地', 'map': True,'party':party,'afterReload':'奶蛋','fieldguide': ['雾杉','暖砂石','紫铃花'],
                          'decoder': '本地 WASM', 'standaloneCharacter': '踏步舞和骨骼叠加', 'externalRequests': blocked, 'runtimeErrors': errors}
                browser.close()
        finally:
            server.terminate()
            server.wait(timeout=8)
    (root / 'verification/valley/zip-smoke.json').write_text(json.dumps(result,ensure_ascii=False,indent=2), 'utf-8')
    print(json.dumps(result,ensure_ascii=False))


if __name__ == '__main__':
    verify()
