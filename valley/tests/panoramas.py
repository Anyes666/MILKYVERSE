"""Render the original Babylon sky and 3D stages with no changes to save files."""
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse, json, re, subprocess, hashlib
from urllib.parse import urlparse

root = Path(__file__).resolve().parents[1]
script = 'tests/voyage/panoramas.browser.ts'
p=argparse.ArgumentParser()
p.add_argument('label',type=str)
p.add_argument('--modes',nargs='+',default=['trail','tide','wind','trace','watch','toll'])
p.add_argument('--ids',nargs='+',type=int,default=list(range(1,49,4)))
p.add_argument('--steps',nargs='+',type=int,default=[241])
p.add_argument('--size',nargs=2,type=int,default=[960,540])
p.add_argument('--repeat',type=int,default=3)
p.add_argument('--no-actors',action='store_true')
p.add_argument('--gl1',action='store_true')
p.add_argument('--low',action='store_true')
o=p.parse_args()
assert re.fullmatch(r'[\w-]+',o.label)
out=root/'node_modules/.starfall/horizon'/o.label
out.mkdir(parents=True,exist_ok=False)
print(out,flush=True)
subprocess.run(['node','-e',"""require('esbuild').buildSync({entryPoints:[process.argv[1]],bundle:true,target:'es2022',format:'iife',outfile:process.argv[2]})""",
                script,str(out/'scene.js')],cwd=root,check=True)
origin='http://127.0.0.1:8765/game/'
shell='''<!doctype html><html><meta charset=utf-8><title>夜渡地景</title><style>
body{padding:0;margin:0;background:#172342}
canvas{position:absolute;inset:0;width:100vw;height:100vh}</style>
<canvas id="main"></canvas><canvas id="overlay"></canvas><script src="scene.js"></script></html>'''
def route(r):
    path = urlparse(r.request.url).path
    if path=='/game/panoramas.html':
        r.fulfill(body=shell,content_type='text/html;charset=utf-8')
    elif path=='/game/scene.js':
        r.fulfill(path=out/'scene.js',content_type='application/javascript')
    elif r.request.url.startswith(origin+'assets/'):r.continue_()
    else:r.abort()
errors=[]
r={'args':vars(o),'built':datetime.now(tz=timezone.utc).isoformat(),'rows':[], 'errors':errors,
   'sha256':hashlib.sha256((out/'scene.js').read_bytes()).hexdigest()}
def store():
    (out/'scene.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def err(e):
    errors.append(str(e)[:2048]);print(str(e)[:260],flush=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
    try:
        page=browser.new_page(viewport=dict(width=o.size[0],height=o.size[1]))
        page.on('pageerror',err)
        page.on('console',lambda c:err(c.text) if c.type=='error' else None)
        page.route('**/*',route)
        page.goto(origin+'panoramas.html?'+('gl1&' if o.gl1 else '')+('low' if o.low else ''))
        page.wait_for_function("typeof frame==='function'",timeout=10000)
        for k in o.modes:
            for i in o.ids:
                for at in o.steps:
                    v=page.evaluate("args=>Promise.race([frame(...args),new Promise((_,bad)=>setTimeout(()=>bad(Error('Geometry load timed out')),25000))])",[i,k,at,not o.no_actors,o.repeat])
                    assert v['gl']==(1 if o.gl1 else 2)
                    r['rows'].append(v)
                    name=f'{k}-{i:02d}-{at:05d}'
                    page.screenshot(path=out/(name+'.jpg'),type='jpeg',quality=94)
                    print(name,v['triangles'],v['draws'],round(v['skyRatio'],3),flush=True)
                    store()
                    if errors:raise RuntimeError('Browser reported visual errors')
    finally:
        browser.close()
        store()
