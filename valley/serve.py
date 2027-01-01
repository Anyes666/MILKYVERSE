"""Local game server. Keep one origin so existing browser journeys are visible."""
import argparse
from functools import lru_cache
from collections import OrderedDict
import gzip
from io import BytesIO
from http.client import HTTPConnection, HTTPException
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import socket
import sys
import threading
import webbrowser

HERE = Path(__file__).resolve().parent
DEFAULT = HERE.parent / 'game' if (HERE.parent / 'game' / 'index.html').exists() else HERE / 'game'
ENTRY_FILES = ('index.html', 'adventure.html', 'journeyMenu.js', 'title.css', 'valley.css', 'runtime/valley.js')


class ValleyServer(ThreadingHTTPServer):
    # Browsers open several sockets at once for art and decoding.
    request_queue_size = 96
    allow_reuse_address = sys.platform != 'win32'
    allow_reuse_port = False

    def server_bind(self):
        # SO_REUSEADDR can split requests between two unrelated Windows builds.
        if sys.platform == 'win32':
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


def accepts_gzip(offer):
    """Prefer the explicit weight of gzip over a wildcard."""
    accept_all = False
    for token in offer.lower().split(','):
        coding, _, opts = token.strip().partition(';')
        try:
            weight = float(opts.split('=', 1)[1]) if opts.strip().startswith('q=') else 1.
        except ValueError:
            weight = 0
        if coding.strip() == 'gzip':
            return weight > 0
        if coding.strip() == '*':
            accept_all = weight > 0
    return accept_all


class ModelStreams:
    """Re-use the last scene across retries, with a byte budget and no files on disk."""
    def __init__(self, budget=104 * 1024 * 1024):
        self.budget = budget
        self.lock = threading.Lock()
        self.data = OrderedDict()
        self.size = 0

    def get(self, path, mtime, size):
        key = path, mtime, size
        with self.lock:
            if key in self.data:
                self.data.move_to_end(key)
                return self.data[key]
        # Deflate outside the lock. A new scenery request must not wait for
        # unrelated characters to finish. The response still carries the GLB MIME.
        compressed = gzip.compress(path.read_bytes(), compresslevel=1, mtime=0)
        if len(compressed) <= self.budget:
            with self.lock:
                if key not in self.data:
                    while self.size + len(compressed) > self.budget:
                        self.size -= len(self.data.popitem(last=False)[1])
                    self.data[key] = compressed
                    self.size += len(compressed)
        return compressed


models = ModelStreams()


@lru_cache(maxsize=8)
def encoded(path, mtime, size):
    # Include nanosecond timestamps in the key so a local rebuild replaces the stream.
    return gzip.compress(path.read_bytes(), compresslevel=4, mtime=0)


class GameFiles(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map, '.glb': 'model/gltf-binary',
        '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm',
        '.data': 'application/octet-stream',
        '.js': 'text/javascript', '.json': 'application/json'
    }

    def send_head(self):
        path, sep, query = self.path.partition('?')
        if path in ('/', '/game'):
            self.send_response(302)
            self.send_header('Location', '/game/' + sep + query)
            self.send_header('Content-Length', '0')
            self.end_headers()
            return None
        # Two local builds may have the same second-resolution file date.
        if path.endswith(('/', '.html')) and 'If-Modified-Since' in self.headers:
            del self.headers['If-Modified-Since']
        if self.packable(path) and accepts_gzip(self.headers.get('Accept-Encoding', '')) and 'Range' not in self.headers:
            file = Path(self.translate_path(self.path))
            try:
                st = file.stat()
                if file.is_file() and 2048 <= st.st_size <= 16 * 1024 * 1024:
                    encoder = models.get if path.endswith('.glb') else encoded
                    body = encoder(file, st.st_mtime_ns, st.st_size)
                    self.send_response(200)
                    self.send_header('Content-Type', self.guess_type(str(file)))
                    self.send_header('Content-Encoding', 'gzip')
                    self.send_header('Content-Length', str(len(body)))
                    self.send_header('Last-Modified', self.date_time_string(st.st_mtime))
                    self.end_headers()
                    return BytesIO(body)
            except OSError:
                pass  # Preserve SimpleHTTPRequestHandler's normal errors.
        return super().send_head()

    @staticmethod
    def packable(path):
        return path.endswith(('.css', '.js', '.json', '.wasm', '.glb'))

    def end_headers(self):
        path = getattr(self, 'path', '').split('?', 1)[0]
        if self.packable(path):
            self.send_header('Vary', 'Accept-Encoding')
        if path.endswith(('/', '.html')) or path == '/game':
            self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def translate_path(self, path):
        if path.startswith('/game/'):
            path = path[5:]
        return super().translate_path(path)

    def list_directory(self, path):
        self.send_error(403)
        return None

    def log_message(self, fmt, *args):
        pass


def same_build(port, directory):
    """A matching title alone does not establish which adventure is running."""
    client = HTTPConnection('127.0.0.1', port, timeout=2)
    try:
        for name in ENTRY_FILES:
            local = directory / name
            client.request('GET', '/game/' + name, headers={'Cache-Control': 'no-cache'})
            response = client.getresponse()
            if response.status != 200 or response.length != local.stat().st_size:
                return False
            # valley.js includes the content hashes of the entire asset bank.
            with local.open('rb') as source:
                for block in iter(lambda: source.read(128 * 1024), b''):
                    if response.read(len(block)) != block:
                        return False
            if response.read(1):
                return False
        return True
    except (OSError, HTTPException):
        return False
    finally:
        client.close()


def run():
    p = argparse.ArgumentParser()
    p.add_argument('--port', type=int)
    p.add_argument('--host', default='127.0.0.1')
    p.add_argument('--open', action='store_true')
    a = p.parse_args()
    launcher = HERE.parent / 'Tide/Tools/Desktop/launch.py'
    if launcher.is_file():
        if a.host not in ('127.0.0.1', 'localhost'):
            p.error('主世界只在本机地址提供服务。')
        sys.path.insert(0, str(launcher.parent))
        from launch import run_player
        return run_player(launcher.parents[3] / 'game', 8765 if a.port is None else a.port, a.open)
    if a.port is None:
        a.port = 8765
    url = 'http://127.0.0.1:' + str(a.port) + '/game/'
    if not (DEFAULT / 'index.html').exists():
        raise SystemExit('请先完整解压游戏，再运行启动脚本。')
    try:
        server = ValleyServer((a.host, a.port), lambda *args, **kw: GameFiles(*args, directory=str(DEFAULT), **kw))
    except OSError as error:
        if a.host in ('127.0.0.1', 'localhost') and same_build(a.port, DEFAULT):
            if a.open:
                webbrowser.open(url)
            print('《风起千屿》已在运行', url, flush=True)
            return
        raise SystemExit('无法在原地址启动游戏。请先保存并关闭先前的游戏启动窗口，'
                         f'确认端口 {a.port} 空闲后再试。换端口将看不到当前浏览器里的存档。') from error
    with server:
        print('《风起千屿》', url, flush=True)
        if a.open:
            threading.Timer(.2, lambda: webbrowser.open(url)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    run()
