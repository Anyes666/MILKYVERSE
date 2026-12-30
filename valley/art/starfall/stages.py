"""Paint only the six full-screen plates. Run python art/starfall/stages.py in valley."""
import argparse
import base64
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright

VALLEY = Path(__file__).resolve().parents[2]
OUT = VALLEY / 'node_modules/.starfall/postcards'
ASSETS = VALLEY.parent / 'game/assets'
ROSTER = ('palace', 'sunny', 'eve', 'verna', 'peach', 'aster')


def paint(keys, proof):
    OUT.mkdir(exist_ok=True, parents=True)
    subprocess.run(['node', '-e', """require('esbuild').buildSync({
        entryPoints:['art/starfall/stages.ts'], format:'iife', target:'es2022',
        bundle:true, outfile:'node_modules/.starfall/postcards/stages.js'})"""],
        cwd=VALLEY, check=True)
    with sync_playwright() as client:
        browser = client.chromium.launch(channel='chrome', headless=True,
            args=['--enable-webgl', '--disable-accelerated-2d-canvas'])
        try:
            page = browser.new_page()
            page.on('pageerror', lambda err: print('ERROR', err))
            page.add_script_tag(path=OUT/'stages.js')
            for key in keys:
                frames = page.evaluate('id=>window.backdrop(id)', key)
                for name, url in frames.items():
                    target = (OUT if proof or name.endswith('.png') else ASSETS) / name
                    target.write_bytes(base64.b64decode(url.split(',')[1]))
                    print(target, target.stat().st_size, flush=True)
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--proof', action='store_true', help='keep WebPs alongside proofs in node_modules')
    parser.add_argument('--keys', choices=ROSTER, nargs='+', default=ROSTER)
    args = parser.parse_args()
    paint(args.keys, args.proof)
