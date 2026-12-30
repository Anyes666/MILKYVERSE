"""Orthographic GLB contact sheets. Isolated WebGL canvas, no game/saves."""
from base64 import b64decode
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

from gltf_tracks import VALLEY,ROOT,STAGE,SOURCE,PROFILE,DISTANCES,FOUNDERS,LANTERNS
from check import EVIDENCE

groups = {
    'founders':FOUNDERS,
    'lanterns':LANTERNS,
    'rain':('sunny','eve','verna','peach','aster'),
    'night':('shiori','mio','milu','serenna'),
    'new':tuple(k for k in DISTANCES if k.startswith('tide_'))
}


def serve(route):
    path = route.request.url.removeprefix('http://localhost/')
    if not path:
        route.fulfill(content_type='text/html',body='<!doctype html><meta charset=utf-8><script type=module src="/proof.js"></script>')
    elif path=='proof.js':
        route.fulfill(content_type='text/javascript',body=(STAGE/'proof.js').read_bytes())
    elif path in {f'{area}/party-{k}.glb' for k in DISTANCES for area in ('old','current')}:
        folder = SOURCE if path.startswith('old/') else ROOT/'game/assets'
        route.fulfill(content_type='model/gltf-binary',body=(folder/Path(path).name).read_bytes())
    else:
        route.abort()


def grid(page,ids):
    shots = []
    for key in ids:
        scale = PROFILE[key]['scale'] if key in PROFILE else dict(
            tide_hammer=1.46,tide_swift=1.42,tide_petal=1.52,tide_reel=1.51)[key]
        old = PROFILE[key]['walk'] if key in PROFILE else 'Idle'
        span = (2.34 if key in LANTERNS else 2.25 if key=='mouse' else 2.14 if key in FOUNDERS else 2.49)/scale
        if key.startswith('tide_'):
            span = 2.46/scale
        for i,(clip,t,yaw) in enumerate([(old,.07,82),('Walk',.07,82),('Run',.07,82),
                ('Sprint',.07,82),('Run',.26,171),('Sprint',.46,-32),('Stop',.29,-32),('TurnL',.38,153)]):
            shots.append(dict(id=key,base='/old/' if i==0 and key in PROFILE else '/current/',clip=clip,t=t,
                              yaw=yaw,width=216,height=244,level=.431*span,span=span,ortho=True,tilt=.009))
    return page.evaluate('shots=>window.grid({cols:8,shots})',shots)


if __name__=='__main__':
    STAGE.mkdir(exist_ok=True,parents=True)
    EVIDENCE.mkdir(exist_ok=True,parents=True)
    subprocess.run(['node','-e',"""
      const fs=require('node:fs');
      const source=fs.readFileSync('art/tide/screen.ts','utf8')
          .replace('asset.addAllToScene();',"if(id==='aban')fitLens(asset);asset.addAllToScene();");
      require('esbuild').buildSync({
        stdin:{contents:"import {fitLens} from '../../src/acting.ts';"+source,
        loader:'ts',resolveDir:require('node:path').resolve('art/tide')},
        format:'esm',target:'es2022',bundle:true,outfile:'node_modules/.tide/stride/proof.js'});
    """],cwd=VALLEY,check=True)
    with sync_playwright() as api:
        browser = api.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--enable-unsafe-swiftshader'])
        try:
            page = browser.new_page()
            page.route('**/*',serve)
            page.on('pageerror',lambda error:print(error))
            page.goto('http://localhost/')
            page.wait_for_function('!!window.loaded')
            for name,ids in groups.items():
                data = grid(page,ids)
                (EVIDENCE/(name+'.png')).write_bytes(b64decode(data.split(',')[1]))
                print(name,flush=True)
        finally:
            browser.close()

