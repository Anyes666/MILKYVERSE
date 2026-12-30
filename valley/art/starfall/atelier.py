"""Inspect game GLBs with the game's WebGL importer and lights without changing a save."""
import argparse
import base64
import contextlib
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import math
from pathlib import Path
import subprocess
import threading

from playwright.sync_api import sync_playwright
from prepare import HERE, REPO, SOURCES, WORK


class StudioServer(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass
    def do_GET(self):
        if self.path=='/':
            data=b'<!doctype html><meta charset="utf-8"><script type="module" src="/valley/node_modules/.starfall/studio.js"></script>'
            self.send_response(200);self.send_header('Content-type','text/html');self.end_headers()
            self.wfile.write(data)
        elif self.path.startswith(('/game/assets/party-', '/valley/node_modules/.starfall/party-', '/valley/node_modules/.starfall/studio.js')):
            return super().do_GET()
        else:
            self.send_error(404)


@contextlib.contextmanager
def studio():
    subprocess.run(['node','-e',"""require('esbuild').buildSync({entryPoints:['art/starfall/studio.ts'],
      format:'esm',target:'es2022',bundle:true,outfile:'node_modules/.starfall/studio.js'})"""],
        cwd=REPO/'valley',check=True)
    handler=functools.partial(StudioServer,directory=str(REPO))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as http, sync_playwright() as client:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        browser=client.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--enable-unsafe-swiftshader'])
        try:
            page=browser.new_page()
            page.on('pageerror',lambda e:print('ERROR:',e))
            page.goto('http://127.0.0.1:%d/'%http.server_port)
            page.wait_for_function('!!window.loaded',timeout=20000)
            yield page
        finally:
            browser.close()
            http.shutdown()


def png(page, options, path, method='grid'):
    data=page.evaluate('options=>window.'+method+'(options)',options)
    path.write_bytes(base64.b64decode(data.split(',')[1]))
    print(path,flush=True)


def shot(key,source=False,**kwargs):
    base='/valley/node_modules/.starfall/' if source else '/game/assets/'
    return dict(id=key,base=base,**kwargs)


def grid(page, keys, output, width=300, height=510, yaw=(0,), phases=(0,), cols=None,
         source=False,clip=None,span=1.23,level=.57,tilt=.05,**extra):
    shots = [shot(k,source,clip=clip,t=t,yaw=math.radians(a),width=width,height=height,
                  span=span,level=level,tilt=tilt,**extra) for k in keys for a in yaw for t in phases]
    png(page,dict(cols=cols or len(shots),shots=shots),output)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('keys',nargs='*')
    parser.add_argument('--source',action='store_true')
    parser.add_argument('--yaw',type=float,nargs='+',default=[0])
    parser.add_argument('--phases',type=float,nargs='+',default=[0])
    parser.add_argument('--level',type=float,default=.57)
    parser.add_argument('--span',type=float,default=1.23)
    parser.add_argument('--tilt',type=float,default=.05)
    parser.add_argument('--clip',default=None)
    parser.add_argument('--cols',type=int)
    parser.add_argument('--width',type=int,default=300)
    parser.add_argument('--height',type=int,default=510)
    parser.add_argument('--output',type=Path,default=WORK/'grid.png')
    args=vars(parser.parse_args())
    if not args['keys']:args['keys']=list(SOURCES)
    with studio() as page:
        grid(page,**args)
