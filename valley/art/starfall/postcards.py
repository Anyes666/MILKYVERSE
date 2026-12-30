"""Bake the walk plates and transparent busts using local GLBs and Chrome.
Run python art/starfall/postcards.py from valley. --proof keeps only a contact
sheet under node_modules/.starfall/postcards and leaves game assets untouched.
"""
import argparse
import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import threading

from playwright.sync_api import sync_playwright

VALLEY = Path(__file__).resolve().parents[2]
OUT = VALLEY / 'node_modules/.starfall/postcards'
ASSETS = VALLEY.parent / 'game/assets'
ROSTER = ('sunny', 'eve', 'verna', 'peach', 'aster')


class Gallery(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == '/':
            data = b'<!doctype html><meta charset="utf-8"><script type="module" src="/postcards.js"></script>'
            mime = 'text/html'
        elif self.path == '/postcards.js':
            data, mime = (OUT/'postcards.js').read_bytes(), 'text/javascript'
        elif self.path in [f'/party-{key}.glb' for key in ROSTER]:
            data, mime = (ASSETS/self.path[1:]).read_bytes(), 'model/gltf-binary'
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def render(keys, proof):
    OUT.mkdir(exist_ok=True, parents=True)
    subprocess.run(['node', '-e', """require('esbuild').buildSync({
        entryPoints:['art/starfall/postcards.ts'], format:'esm', target:'es2022',
        bundle:true, outfile:'node_modules/.starfall/postcards/postcards.js'})"""],
        cwd=VALLEY, check=True)
    destination = OUT if proof else ASSETS
    with ThreadingHTTPServer(('127.0.0.1', 0), Gallery) as http, sync_playwright() as client:
        threading.Thread(target=http.serve_forever, daemon=True).start()
        # Keep the blur and supersample passes on one raster backend.
        browser = client.chromium.launch(channel='chrome', headless=True,
            args=['--enable-webgl', '--disable-accelerated-2d-canvas'])
        try:
            page = browser.new_page()
            page.on('pageerror', lambda e: print('ERROR', e))
            page.goto(f'http://127.0.0.1:{http.server_port}/')
            page.wait_for_function('!!window.bakeCards')
            images = page.evaluate('ids=>window.bakeCards(ids)', keys)
            for name, url in images.items():
                target = (OUT if name.endswith('.png') else destination) / name
                target.write_bytes(base64.b64decode(url.split(',')[1]))
                print(target, target.stat().st_size)
        finally:
            browser.close()
            http.shutdown()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--proof', action='store_true')
    parser.add_argument('--keys', choices=ROSTER, nargs='+', default=ROSTER)
    args = parser.parse_args()
    render(args.keys, args.proof)
