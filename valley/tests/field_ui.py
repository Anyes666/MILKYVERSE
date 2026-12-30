"""CSS and component stress test. Synthetic results, never writes save data."""
from datetime import datetime, timezone
from pathlib import Path
import json
import subprocess
import sys
from playwright.sync_api import sync_playwright
here=Path(__file__).resolve().parents[1]
out=here/'node_modules'/'.starfall'/'field-ui'/datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')
out.mkdir(parents=True)
print(out,flush=True)
subprocess.run(['node','-e',"""require('esbuild').buildSync({entryPoints:['tests/voyage/field_ui.browser.ts'],bundle:true,target:'es2022',format:'iife',outfile:process.argv[1]})""",str(out/'ui.js')],cwd=here,check=True)
game=here/'node_modules/.starfall/incoming/game' if '--preview' in sys.argv else here.parent/'game'
style=(game/'valley.css').read_text(encoding='utf8')
shell="""<!doctype html><html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<link rel=stylesheet href="valley.css"><body><div class="vd" id="voyage"><div class="vd-screen"></div></div><script src="ui.js"></script>"""
def route(r):
    key=r.request.url.split('/')[-1]
    if key=='shell.html':r.fulfill(body=shell,content_type='text/html;charset=utf-8')
    elif key=='ui.js':r.fulfill(path=out/'ui.js')
    elif key=='valley.css':r.fulfill(body=style,content_type='text/css;charset=utf-8')
    elif r.request.url.startswith('http://127.0.0.1:8765/game/assets/'):r.continue_()
    else:r.abort()
summary={}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
    for w,h,t in [(568,320,True),(866,308,True),(740,360,True),(896,414,True),(1280,720,False)]:
        p=b.new_page(viewport={'width':w,'height':h},has_touch=t,is_mobile=t)
        p.route('**/*',route)
        p.goto('http://127.0.0.1:8765/game/shell.html')
        p.add_style_tag(content='*{animation:none!important;transition:none!important;}')
        v=summary[str(w)]={}
        label=lambda key: p.screenshot(path=out/(str(w)+'-'+key+'.png'))
        v['banter']=p.evaluate('touch=>lines(touch)',t)
        label('banter')
        v['scores']=p.evaluate('results()')
        for key in ['wind','loom','toll']:
            p.evaluate('k=>show(47,k)',key)
            label(key)
        if v['scores'].get('worst'):
            p.evaluate('r=>show(r.station,r.route,r.review)',v['scores']['worst'])
            label('tallest')
        if v['scores']['fails']:
            p.evaluate('r=>show(r.station,r.route,r.review)',v['scores']['fails'][0])
            label('clipping')
        p.close()
        (out/'report.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
        print(w,'banter errors',len(v['banter']['fails']),'scores',len(v['scores']['fails']),'scrolled',v['scores']['scroll'],flush=True)
    b.close()
assert all(not row['fails'] for d in summary.values() for row in d.values())
