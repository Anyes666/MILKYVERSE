"""The four Night Ferry paintings. Use --draft to test the unfinished rigs.
--proof writes only in the night-proof folder. --sets skips all GLB work.
"""
import argparse
import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import threading
from playwright.sync_api import sync_playwright

VALLEY = Path(__file__).resolve().parents[2]
WORK = VALLEY / 'node_modules/.starfall'
OUT = WORK / 'night-proof'
ASSETS = VALLEY.parent / 'game/assets'
IDS = ('shiori', 'mio', 'milu', 'serenna')


class Gallery(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == '/':
            data = b'<!doctype html><meta charset="utf-8"><script type="module" src="/night.js"></script>'
            mime = 'text/html'
        elif self.path == '/night.js':
            data, mime = (OUT/'night.js').read_bytes(), 'text/javascript'
        elif self.path in [f'/party-{key}.glb' for key in self.server.actors]:
            root = WORK if self.server.draft and self.path[7:-4] in IDS else ASSETS
            data, mime = (root/self.path[1:]).read_bytes(), 'model/gltf-binary'
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def gallery(entry, actors, keys, draft, proof, sets=False, fitting=False):
    OUT.mkdir(exist_ok=True, parents=True)
    subprocess.run(['node', '-e', """require('esbuild').buildSync({
        entryPoints:['art/starfall/'+process.argv[1]+'.ts'], format:'esm', target:'es2022',
        bundle:true, outfile:'node_modules/.starfall/night-proof/night.js'})""", entry],
        cwd=VALLEY, check=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), Gallery) as http, sync_playwright() as client:
        http.actors = actors
        http.draft = draft or fitting
        threading.Thread(target=http.serve_forever, daemon=True).start()
        browser = client.chromium.launch(channel='chrome', headless=True,
            args=['--enable-webgl', '--disable-accelerated-2d-canvas'])
        try:
            page = browser.new_page()
            page.on('pageerror', lambda e: print('ERROR', e))
            page.goto(f'http://127.0.0.1:{http.server_port}/')
            page.wait_for_function('!!window.night')
            for key in keys:
                files = page.evaluate('params=>window.night(...params)', [key, draft, sets])
                for name, url in files.items():
                    target = (OUT if proof or fitting or name.endswith('.png') else ASSETS) / name
                    target.write_bytes(base64.b64decode(url.split(',')[1]))
                    print(target, target.stat().st_size, flush=True)
        finally:
            browser.close()
            http.shutdown()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--proof', action='store_true')
    parser.add_argument('--draft', action='store_true')
    parser.add_argument('--sets', action='store_true')
    parser.add_argument('--fitting', action='store_true', help='test rigged work files in the proof folder')
    parser.add_argument('--keys', choices=IDS, nargs='+', default=IDS)
    args = parser.parse_args()
    gallery('night_cards', IDS, args.keys, args.draft, args.proof, args.sets, args.fitting)
