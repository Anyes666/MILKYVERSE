"""Serve only the built game. /game/ is kept stable across desktop and LAN devices."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import argparse,socket,webbrowser,threading
HERE=Path(__file__).resolve().parent
DEFAULT=HERE.parent/'game' if (HERE.parent/'game'/'index.html').exists() else HERE/'game'
class GameFiles(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] in ('/','/game'):
            self.send_response(302);self.send_header('Location','/game/');self.end_headers();return
        super().do_GET()
    def translate_path(self,path):
        if path.startswith('/game/'):path=path[5:]
        return super().translate_path(path)
    def list_directory(self,path):
        self.send_error(403);return None
    def log_message(self,fmt,*args):pass
def run():
    p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=8765);p.add_argument('--host',default='0.0.0.0');p.add_argument('--open',action='store_true');a=p.parse_args()
    url='http://127.0.0.1:'+str(a.port)+'/game/'
    if not (DEFAULT/'index.html').exists():raise SystemExit('Build the game first.')
    try:server=ThreadingHTTPServer((a.host,a.port),lambda *args,**kwargs:GameFiles(*args,directory=str(DEFAULT),**kwargs))
    except OSError:
        from urllib.request import urlopen
        try:
            if b'milkwa' in urlopen(url+'runtime/valley.js',timeout=2).read():
                if a.open:webbrowser.open(url)
                return
        except OSError:pass
        raise
    print('Echo Valley',url,flush=True)
    if a.open:threading.Timer(.2,lambda:webbrowser.open(url)).start()
    server.serve_forever()
if __name__=='__main__':run()
