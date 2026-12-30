"""From valley run python art/starfall/family_photo.py [--proof].

An isolated Chrome page draws the cast from the shipped GLBs in series.
The proof and bundle remain in node_modules. No game page, save or network
service is used beyond this temporary loopback server.
"""
import argparse
import base64
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import subprocess
import threading

from playwright.sync_api import sync_playwright

VALLEY = Path(__file__).resolve().parents[2]
OUT = VALLEY / 'node_modules/.starfall/family-photo'
ASSETS = VALLEY.parent / 'game/assets'


class Gallery(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == '/':
            data = b'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><script type="module" src="/family.js"></script>'
            mime = 'text/html'
        elif self.path == '/family.js':
            data, mime = (OUT/'family.js').read_bytes(), 'text/javascript'
        elif self.path.startswith('/assets/party-') and self.path.endswith('.glb') and self.path[14:-4].isalpha():
            data, mime = (ASSETS/self.path[8:]).read_bytes(), 'model/gltf-binary'
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def shoot(proof):
    OUT.mkdir(exist_ok=True, parents=True)
    subprocess.run(['node', '-e', """require('esbuild').buildSync({
        entryPoints:['art/starfall/family_photo.ts'], format:'esm', target:'es2022',
        bundle:true, outfile:'node_modules/.starfall/family-photo/family.js'})"""],
        cwd=VALLEY, check=True)
    with HTTPServer(('127.0.0.1', 0), Gallery) as http, sync_playwright() as client:
        threading.Thread(target=http.serve_forever, daemon=True).start()
        browser = client.chromium.launch(channel='chrome', headless=True,
            args=['--enable-webgl', '--disable-accelerated-2d-canvas'])
        try:
            page = browser.new_page()
            page.on('pageerror', lambda e: print('ERROR', e))
            page.on('console', lambda e: print(e.text, flush=True) if e.type in ('error', 'log') else None)
            page.goto(f'http://127.0.0.1:{http.server_port}/')
            page.wait_for_function('!!window.familyPhoto')
            frames = page.evaluate('()=>window.familyPhoto()')
            for name in ('proof.png', 'voyage-family.webp'):
                target = (OUT if proof or name == 'proof.png' else ASSETS) / name
                target.write_bytes(base64.b64decode(frames[name].split(',')[1]))
                print(target, target.stat().st_size, flush=True)
        finally:
            browser.close()
            http.shutdown()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--proof', action='store_true')
    shoot(parser.parse_args().proof)
