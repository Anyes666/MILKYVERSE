"""From valley: python -B art/tide/motion/attack/plates.py [actor ...] [--published]."""
import argparse
import base64
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import subprocess
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[4]
OUT = ROOT/'node_modules/.tide/strike'
BEFORE = OUT.parent/'before/game/assets'
PROOF = ROOT.parent/'verification/valley/tide/strike'


class Gallery(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == '/review':
            data, mime = Path(__file__).with_name('review.html').read_bytes(), 'text/html; charset=utf-8'
        elif self.path == '/':
            data = b'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><script type="module" src="/plates.js"></script>'
            mime = 'text/html'
        elif self.path == '/plates.js':
            data, mime = (OUT/'plates.js').read_bytes(), 'text/javascript'
        elif self.path in self.server.models:
            data, mime = self.server.models[self.path].read_bytes(), 'model/gltf-binary'
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def shoot(names, published, review=False):
    OUT.mkdir(exist_ok=True, parents=True)
    target = PROOF if published else OUT
    target.mkdir(exist_ok=True, parents=True)
    after = ROOT.parent/'game/assets' if published else OUT
    subprocess.run(['node', '-e', """require('esbuild').buildSync({
        entryPoints:['art/tide/motion/attack/plates.ts'], format:'esm', target:'es2022',
        bundle:true, outfile:'node_modules/.tide/strike/plates.js'})"""], cwd=ROOT, check=True)
    with HTTPServer(('127.0.0.1', 0), Gallery) as http, sync_playwright() as client:
        http.models = {'/'+label+'/'+file.name: dest/file.name for file in BEFORE.glob('party-*.glb')
                       for label, dest in [('before', BEFORE), ('after', after)]}
        if review:
            print(f'http://127.0.0.1:{http.server_port}/review', flush=True)
            try:
                http.serve_forever()
            except KeyboardInterrupt:
                pass
            return
        threading.Thread(target=http.serve_forever, daemon=True).start()
        browser = client.chromium.launch(channel='chrome', headless=True,
            args=['--enable-webgl', '--disable-accelerated-2d-canvas'])
        try:
            page = browser.new_page()
            page.on('pageerror', lambda e: print('ERROR', e, flush=True))
            page.on('console', lambda e: print(e.text, flush=True) if e.type == 'error' else None)
            page.goto(f'http://127.0.0.1:{http.server_port}/')
            page.wait_for_function('!!window.expose')
            for actor in names or sorted(f.stem[6:] for f in BEFORE.glob('party-*.glb')):
                assert actor.isalpha()
                frame = page.evaluate('id=>window.expose(id)', actor)
                (target/(actor+'.webp')).write_bytes(base64.b64decode(frame.split(',')[1]))
                print(actor, flush=True)
        finally:
            browser.close()
            http.shutdown()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('actors', nargs='*')
    parser.add_argument('--review', action='store_true', help='Serve a local original / integrated comparison until Ctrl+C')
    parser.add_argument('--published', action='store_true', help='Inspect locally integrated game/assets instead of the staging build')
    args = parser.parse_args()
    shoot(args.actors, args.published, args.review)
