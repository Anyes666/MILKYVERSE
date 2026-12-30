"""Rebuild the twelve Night Ferry scenic plates from valley.

python art/starfall/landscape.py --proof [--chapters 1 11 12]
Omit --proof to update the named game WebPs. The four second-cast interiors
also use their own actor-free night_cards.py paintings as background layers.
"""
import argparse
import base64
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

VALLEY = Path(__file__).resolve().parents[2]
OUT = VALLEY / 'node_modules/.starfall/landscape'
ASSETS = VALLEY.parent / 'game/assets'
INTERIORS = {7:'shiori', 8:'mio', 9:'milu', 10:'serenna'}


def paint(chapters, proof):
    OUT.mkdir(exist_ok=True, parents=True)
    subprocess.run(['node', '-e', """require('esbuild').buildSync({
        entryPoints:['art/starfall/landscape.ts'], format:'iife', target:'es2022',
        bundle:true, outfile:'node_modules/.starfall/landscape/landscape.js'})"""],
        cwd=VALLEY, check=True)
    with sync_playwright() as client:
        browser = client.chromium.launch(channel='chrome', headless=True,
            args=['--enable-webgl', '--disable-accelerated-2d-canvas'])
        try:
            page = browser.new_page()
            page.on('pageerror', lambda err: print('ERROR',err))
            page.add_script_tag(path=OUT/'landscape.js')
            for n in chapters:
                plate = ''
                if n in INTERIORS:
                    previous = ASSETS/f'rain-back-{INTERIORS[n]}.webp'
                    plate = 'data:image/webp;base64,'+base64.b64encode(previous.read_bytes()).decode()
                files = page.evaluate('params=>window.voyageArt(...params)', [n,plate])
                for name,url in files.items():
                    result = (OUT if proof or name.endswith('.png') else ASSETS)/name
                    result.write_bytes(base64.b64decode(url.split(',')[1]))
                    print(result,result.stat().st_size,flush=True)
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--proof',action='store_true')
    parser.add_argument('--chapters',type=int,nargs='+',choices=range(1,13),default=range(1,13))
    args = parser.parse_args()
    paint(args.chapters,args.proof)
