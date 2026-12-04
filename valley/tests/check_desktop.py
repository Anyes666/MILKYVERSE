from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_frames import OUT
import os
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('ECHO_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe'),headless=True,args=['--enable-gpu','--use-angle=d3d11'])
    page=b.new_page(viewport={'width':1280,'height':720})
    page.on('console',lambda m: print(m.type,m.text[:650],flush=True) if m.type in ('error','warning','log') else None)
    page.on('pageerror',lambda e:print('ERROR',e,flush=True))
    page.on('requestfailed',lambda r:print('FAILED',r.url,r.failure,flush=True))
    page.goto('http://127.0.0.1:8765/game/?trial=frames&seconds=3&weights=4')
    try:page.locator('#frameResult[data-ready=true]').wait_for(state='attached',timeout=18000)
    except Exception as exc:print(str(exc)[:110],flush=True)
    print('BODY',page.locator('body').inner_text()[:700],flush=True)
    print('REPORT',page.locator('#frameResult').all_text_contents(),flush=True)
    page.screenshot(path=OUT/'desktop-smoke.jpg',type='jpeg');b.close()
