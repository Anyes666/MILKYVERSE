"""Serve only the built game. /game/ is kept stable across desktop and LAN devices."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import argparse,webbrowser,threading
HERE=Path(__file__).resolve().parent
DEFAULT=HERE.parent/'game' if (HERE.parent/'game'/'index.html').exists() else HERE/'game'
class ValleyServer(ThreadingHTTPServer):
    # Chrome opens several simultaneous sockets for art and decoder assets.
    # Reserve enough pending requests for multiple local test sessions.
    request_queue_size=96

class GameFiles(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def do_GET(self):
        if self.path.split('?')[0] in ('/','/game'):
            self.send_response(302);self.send_header('Location','/game/');self.send_header('Content-Length','0');self.end_headers();return
        super().do_GET()
    def translate_path(self,path):
        if path.startswith('/game/'):path=path[5:]
        return super().translate_path(path)
    def list_directory(self,path):
        self.send_error(403);return None
    def log_message(self,fmt,*args):pass
def run():
    p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=8765);p.add_argument('--host',default='127.0.0.1');p.add_argument('--open',action='store_true');a=p.parse_args()
    url='http://127.0.0.1:'+str(a.port)+'/game/'
    if not (DEFAULT/'index.html').exists():raise SystemExit('Build the game first.')
    try:server=ValleyServer((a.host,a.port),lambda *args,**kwargs:GameFiles(*args,directory=str(DEFAULT),**kwargs))
    except OSError:
        from urllib.request import urlopen
        try:
            with urlopen(url+'index.html',timeout=2) as landing:
                if landing.read() == (DEFAULT/'index.html').read_bytes():
                    if a.open:webbrowser.open(url)
                    print('Echo Valley is already running at',url,flush=True)
                    return
        except OSError:pass
        raise
    print('Echo Valley',url,flush=True)
    if a.open:threading.Timer(.2,lambda:webbrowser.open(url)).start()
    server.serve_forever()
if __name__=='__main__':run()
