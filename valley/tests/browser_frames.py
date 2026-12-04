"""Reproducible benchmarks on a dedicated Chromium process or an ADB-forwarded Android Chrome."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,json,os,statistics
from itertools import product
from urllib.parse import urlencode
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'verification'/'valley'
def run():
    p=argparse.ArgumentParser();p.add_argument('--android',action='store_true');p.add_argument('--quality',choices=['low','medium','high']);p.add_argument('--seconds',type=int,default=60);p.add_argument('--repeats',type=int,default=3);p.add_argument('--tag',default='desktop');p.add_argument('--areas',default='camp,forest,boss');p.add_argument('--ab',action='store_true')
    p.add_argument('--party',action='store_true');p.add_argument('--cdp',default='http://127.0.0.1:9227');a=p.parse_args()
    results=[];issues=[];file=OUT/(a.tag+'-frames.json')
    with sync_playwright() as pw:
        if a.android:
            browser=pw.chromium.connect_over_cdp(a.cdp);context=browser.contexts[0]
        else:
            browser=pw.chromium.launch(executable_path=os.getenv('ECHO_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe'),headless=True,args=['--enable-gpu','--use-angle=d3d11','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
            context=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1)
        page=context.new_page();page.on('pageerror',lambda err:issues.append(str(err)));page.on('console',lambda m:issues.append(m.text[:450]) if m.type=='error' else None)
        browser_version=browser.version
        try:
            for repeat in range(a.repeats):
                influences=[4,8] if a.ab and repeat%2==0 else [8,4] if a.ab else [8]
                party=['milkwa','frog','mouse','egg'] if a.party else ['milkwa']
                for area,actor,weights in product(a.areas.split(','),party,influences):
                    options=dict(trial='frames',area=area,character=actor,seconds=a.seconds,weights=weights,quality=a.quality or ('medium' if a.android else 'high'))
                    page.goto('http://127.0.0.1:8765/game/?'+urlencode(options),timeout=60000)
                    if a.android:page.bring_to_front()
                    page.wait_for_selector('#frameResult[data-ready="true"]',state='attached',timeout=(a.seconds+70)*1000)
                    row=json.loads(page.locator('#frameResult').text_content());assert row['character']==actor
                    row['repeat']=repeat+1;results.append(row)
                    if repeat==0 and weights==8 and not a.party:page.screenshot(path=OUT/(a.tag+'-'+area+'.jpg'),type='jpeg',quality=88)
                    file.write_text(json.dumps(dict(browser=browser_version,samples=results,consoleErrors=issues),ensure_ascii=False,indent=2),'utf-8')
                    print(a.tag,area,actor,weights,repeat+1,row['render'],row['fps'],row['p95Ms'],flush=True)
        finally:
            page.close()
            if not a.android:browser.close()
if __name__=='__main__':run()
