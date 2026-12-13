"""Interactive first visit. Input is limited to the ordinary keyboard and mouse.

Each line is a series of space-separated commands. A number is a pause in ms.
Use w+t:500 for a chord, 2:100 for the second slot, @x,y for a click, . for
a screenshot and ? for page text. Check the rendered screenshots for visibility.
Type quit to close the temporary profile. No existing saves are loaded.
"""
import json
import time
from datetime import datetime
from pathlib import Path
from playwright.sync_api import sync_playwright


out = Path(__file__).resolve().parents[2] / 'verification/valley/echo-3/blind'
out.mkdir(exist_ok=True, parents=True)
url = 'http://127.0.0.1:8765/game/'
start = time.monotonic()
counter = len(list(out.glob('*.jpg')))


def log(action, **info):
    record = dict(when=datetime.now().isoformat(timespec='milliseconds'),
                  elapsed=round(time.monotonic()-start, 3), action=action, **info)
    with (out/'input.jsonl').open('a',encoding='utf-8') as trace:
        print(json.dumps(record, ensure_ascii=False),file=trace)


def capture():
    global counter
    counter += 1
    file = f'{counter:03}.jpg'
    tick = time.monotonic()
    page.screenshot(path=out/file, type='jpeg', quality=72, timeout=10000)
    log('image', file=file, cost=round(time.monotonic()-tick,3))
    print(file, flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',headless=True)
    page = browser.new_page(viewport=dict(width=1152,height=648), locale='zh-CN')
    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(
        'http://127.0.0.1:8765/') else route.abort())
    log('open', url=url)
    page.goto(url)
    time.sleep(2)
    capture()
    while True:
        line = input('> ').strip()
        if line == 'quit':
            break
        log('command', keys=line)
        try:
            for step in line.split():
                tick = time.monotonic()
                if step == '?':
                    print(page.locator('body').inner_text(), flush=True)
                    continue
                if step == '.':
                    capture()
                    continue
                if step.startswith('@'):
                    page.mouse.click(*map(int,step[1:].split(',')))
                elif step.startswith('size='):
                    w,h = map(int, step[5:].split('x'))
                    page.set_viewport_size(dict(width=w,height=h))
                elif step.isdigit():
                    time.sleep(int(step)/1000)
                else:
                    names,_,delay = step.partition(':')
                    for key in names.split('+'):
                        page.keyboard.down(key)
                    time.sleep(int(delay or 80)/1000)
                    for key in reversed(names.split('+')):
                        page.keyboard.up(key)
                log('step', key=step, cost=round(time.monotonic()-tick,3))
            if not line.endswith(('.', '?')):
                time.sleep(.2)
                capture()
        except Exception as error:
            print(error,flush=True)
    log('quit')
    browser.close()
