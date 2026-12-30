"""Compose the six-character rain-title plate from local game assets only.

From valley: python art/starfall/rain_title.py [--proof]
"""
import argparse
import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import threading

from playwright.sync_api import sync_playwright

VALLEY = Path(__file__).resolve().parents[2]
OUT = VALLEY / 'node_modules/.starfall/title-proof'
ASSETS = VALLEY.parent / 'game/assets'
PLATES = {'rain-palace.webp', *[f'party-{actor}.glb' for actor in
            ('sunny', 'eve', 'verna', 'peach', 'aster', 'frog')]}


class Gallery(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == '/':
            data = b'<!doctype html><meta charset="utf-8"><script type="module" src="/title.js"></script>'
            mime = 'text/html'
        elif self.path == '/title.js':
            data, mime = (OUT/'title.js').read_bytes(), 'text/javascript'
        elif self.path[1:] in PLATES:
            data = (ASSETS/self.path[1:]).read_bytes()
            mime = 'model/gltf-binary' if self.path.endswith('.glb') else 'image/webp'
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def title(proof):
    OUT.mkdir(exist_ok=True, parents=True)
    subprocess.run(['node', '-e', """require('esbuild').buildSync({
        entryPoints:['art/starfall/rain_title.ts'], format:'esm', target:'es2022',
        bundle:true, outfile:'node_modules/.starfall/title-proof/title.js'})"""],
        cwd=VALLEY, check=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), Gallery) as http, sync_playwright() as client:
        threading.Thread(target=http.serve_forever, daemon=True).start()
        browser = client.chromium.launch(channel='chrome', headless=True,
            args=['--enable-webgl', '--disable-accelerated-2d-canvas'])
        try:
            page = browser.new_page()
            page.on('pageerror', lambda e: print('ERROR', e))
            page.goto(f'http://127.0.0.1:{http.server_port}/')
            page.wait_for_function('!!window.playbill')
            frames = page.evaluate('()=>window.playbill()')
            for name, url in frames.items():
                target = (OUT if proof or name.endswith('.png') else ASSETS) / name
                target.write_bytes(base64.b64decode(url.split(',')[1]))
                print(target, target.stat().st_size, flush=True)
        finally:
            browser.close()
            http.shutdown()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--proof', action='store_true')
    title(parser.parse_args().proof)
