"""Exercise Wind via its real JourneyRun, deterministic steering and a real slot input."""
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/'node_modules'/'.starfall'/'airmail'/datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')
out.mkdir(parents=True)
script=out/'app.js'
subprocess.run(['node','-e',"""require('esbuild').buildSync({entryPoints:['tests/voyage/airmail.browser.ts'],bundle:true,format:'iife',target:'es2022',outfile:process.argv[1]})""",str(script)],cwd=root,check=True)
html="""<!doctype html><meta charset="utf-8"><meta name=viewport content="width=device-width,initial-scale=1">
<style>html,body{height:100%;margin:0;font:16px/1.5 system-ui,"Microsoft YaHei",sans-serif}
#voyage,.vd-screen{position:absolute;inset:0;overflow:hidden}
.vd button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0}.vd svg{display:block;width:1.25em;height:1.25em;flex:none}.vd [hidden]{display:none!important}</style>
<link rel=stylesheet href="course.css"><div class="vd" id="voyage"><div class="vd-screen"></div></div><script defer src="app.js"></script>"""
def serve(r):
    path=r.request.url.split('/game/')[-1].split('?')[0]
    if path=='course.css':return r.fulfill(path=root/'src/voyage/course.css')
    if path=='app.js':return r.fulfill(path=script)
    if path=='shell.html':return r.fulfill(body=html,content_type='text/html;charset=utf-8')
    if path.startswith('assets/'):return r.continue_()
    return r.abort()

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
    errors=[]
    frames={}
    print(out,flush=True)
    for w,h,touch in [(568,320,True),(866,308,True),(1280,720,False)]:
        page=b.new_page(viewport=dict(width=w,height=h),has_touch=touch,is_mobile=touch)
        page.route('**/*',serve)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.on('console',lambda m:print(m.text[:512],flush=True) if '夜渡场景' in m.text or m.type=='error' else None)
        page.goto('http://127.0.0.1:8765/game/shell.html')
        def photo(goal,row):
            ident=f'{w}-{goal}'
            frames[ident]=row
            page.screenshot(path=out/f'{ident}.png')
            (out/'frames.json').write_text(json.dumps(dict(frames=frames,errors=errors),ensure_ascii=False,indent=2),encoding='utf-8')
            assert max(row['overflow'])<=1, (ident,row['overflow'])
            assert not errors,errors
        row=page.evaluate('t=>depart(t)',touch)
        photo('intro',row)
        assert row['cat']==1 and row['papers']==0
        for goal in ['catch','swap','fold','letters','cover','finish']:
            if goal=='swap':
                if touch:page.locator('[data-key="slot1"]').tap()
                else:page.keyboard.press('2')
            row=page.evaluate('g=>playUntil(g)',goal)
            photo(goal,row)
            if goal=='catch':assert row['cat']==row['deputy']==1 and not row['fold']
            if goal=='swap':assert row['slot']=='gale',row
            if goal=='fold':assert row['fold'] and not row['letters']
            if goal=='letters':assert row['mail']==row['papers']==2 and row['cat']==0
            if goal=='cover':assert row['mail']==row['saves']==1 and row['crashes']==0 and row['papers']==2
            if goal=='finish':assert row['status']=='clear' and row['stars']>=2
        page.evaluate('finish()')
        page.close()
        print(w,h,'PASS',flush=True)
    b.close()
