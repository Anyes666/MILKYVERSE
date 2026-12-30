"""Local WebGL proofing. No game startup, storage, or existing evidence touched."""
import argparse
import base64
import contextlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import subprocess
import threading

from sources import HERE, WORK, OUT, SOURCES, prepare
from playwright.sync_api import sync_playwright

CACHE = WORK / 'tide-proof'


class Server(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def do_GET(self):
        if self.path == '/':
            data = b'<!doctype html><meta charset="utf-8"><script type="module" src="/screen.js"></script>'
            mime = 'text/html'
        elif self.path == '/screen.js':
            data, mime = (CACHE/'screen.js').read_bytes(), 'text/javascript'
        else:
            files = {f'/{route}/party-{key}.glb': root/f'party-{key}.glb'
                     for route,root in [('game',prepare.ASSETS),('input',WORK),('draft',CACHE)]
                     for key in SOURCES}
            if self.path not in files or not files[self.path].exists():
                return self.send_error(404)
            data, mime = files[self.path].read_bytes(), 'model/gltf-binary'
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


@contextlib.contextmanager
def studio(entry='screen'):
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(exist_ok=True,parents=True)
    subprocess.run(['node','-e',"""require('esbuild').buildSync({
      entryPoints:['art/tide/'+process.argv[1]+'.ts'],format:'esm',target:'es2022',bundle:true,
      outfile:'node_modules/.starfall/tide-proof/screen.js'})""",entry],
        cwd=HERE.parents[1],check=True)
    with ThreadingHTTPServer(('127.0.0.1',0),Server) as http, sync_playwright() as client:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        browser=client.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--enable-unsafe-swiftshader'])
        try:
            page=browser.new_page()
            page.on('pageerror',lambda e: print('ERROR:',e))
            page.goto('http://127.0.0.1:%d/'%http.server_port)
            page.wait_for_function('!!window.loaded',timeout=30000)
            yield page
        finally:
            browser.close()
            http.shutdown()


def write(path,url):
    path.write_bytes(base64.b64decode(url.split(',')[1]))
    print(path.name, path.stat().st_size, flush=True)


def grid(page,keys,output,route='game',clips=(None,),angles=(0,45,90,180),phases=(0.,),cols=None,**opts):
    shots=[dict(base=f'/{route}/',id=k,clip=c,yaw=a,t=t,**opts)
           for k in keys for c in clips for a in angles for t in phases]
    result=page.evaluate('options=>window.grid(options)',
                         dict(cols=cols or len(angles)*len(phases),shots=shots))
    write(output,result)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('keys',nargs='*')
    parser.add_argument('--route',choices=['game','input','draft'],default='game')
    parser.add_argument('--clips',nargs='+',default=[None])
    parser.add_argument('--angles',nargs='+',type=float,default=[0,45,90,180])
    parser.add_argument('--phases',nargs='+',type=float,default=[0.])
    parser.add_argument('--cols',type=int)
    parser.add_argument('--width',type=int,default=290)
    parser.add_argument('--height',type=int,default=415)
    parser.add_argument('--level',type=float,default=.57)
    parser.add_argument('--span',type=float,default=1.26)
    parser.add_argument('--output',default='grid.png')
    args=vars(parser.parse_args())
    if not args['keys']:args['keys']=list(SOURCES)
    args['output']=CACHE/args['output']
    with studio() as page:
        grid(page,**args)
