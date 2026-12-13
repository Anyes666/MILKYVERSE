"""Blind player console. New Chrome context, one page load, no game state access.

Enter space-separated keys, e.g. w+d:240 for holding a chord for 240 ms,
2:96 to press slot two, @x,y for a mouse click, a bare number to wait that
many milliseconds, . for a screenshot, or quit. Keys default to 96 ms.
The Playwright page clock runs only during actions and waits. Each line that
does not end in a dot adds a 96 ms wait and a screenshot.
"""
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import time

from playwright.sync_api import sync_playwright


out = Path(__file__).resolve().parents[2] / 'verification/valley/echo-3/late-review'
if (out / 'input.jsonl').exists():
    out = out / datetime.now().strftime('%Y%m%d-%H%M%S-%f')
out.mkdir(parents=True, exist_ok=True)
base = 'http://127.0.0.1:8766/'
start = time.monotonic()
virtual = 0
counter = 0


def log(action, **fields):
    record = dict(when=datetime.now().isoformat(timespec='milliseconds'),
                  elapsed=round(time.monotonic() - start, 3),
                  virtual_ms=virtual, action=action, **fields)
    with (out / 'input.jsonl').open('a', encoding='utf-8') as trace:
        print(json.dumps(record, ensure_ascii=False), file=trace)


def capture():
    global counter
    counter += 1
    name = f'{counter:03}.jpg'
    page.screenshot(path=out / name, type='jpeg', quality=83, timeout=15000)
    log('image', file=name)
    print(name, virtual, flush=True)


def wait(ms):
    global virtual
    page.clock.run_for(ms)
    virtual += ms


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport=dict(width=1152, height=648), locale='zh-CN')
    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(
        base) else route.abort())
    now = datetime.now(timezone.utc)
    page.clock.install(time=now)
    page.clock.pause_at(now + timedelta(seconds=5))
    log('open', url=base + 'game/', chrome=browser.version)
    page.goto(base + 'game/')
    wait(1000)
    capture()
    while True:
        line = input('> ').strip()
        if line == 'quit':
            break
        log('command', keys=line)
        try:
            for step in line.split():
                if step == '.':
                    capture()
                    continue
                if step.startswith('@'):
                    page.mouse.click(*map(int, step[1:].split(',')))
                elif step.isdigit():
                    wait(int(step))
                else:
                    chord, _, duration = step.partition(':')
                    keys = chord.split('+')
                    for key in keys:
                        page.keyboard.down(key)
                    try:
                        wait(int(duration or 96))
                    finally:
                        for key in keys[::-1]:
                            page.keyboard.up(key)
                log('step', key=step)
            if not line.endswith('.'):
                wait(96)
                capture()
        except Exception as error:
            print(error, flush=True)
    log('quit')
    browser.close()
