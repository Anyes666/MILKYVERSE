"""Open the local Unity game using the existing Echo Valley HTTP server."""

import argparse
from http.client import HTTPConnection, HTTPException
from pathlib import Path
import sys
import threading
import webbrowser


ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "valley"))
from serve import GameFiles, ValleyServer, same_build


HOST = "127.0.0.1"
ENTRY_PATH = "/game/tide/"


def same_launch(port, game):
    client = HTTPConnection(HOST, port, timeout=2)
    try:
        for filename in ("index.html", "launch/launch.js", "Build/manifest.json"):
            file = game / "tide" / filename
            path = ENTRY_PATH + filename
            client.request("GET", path, headers={"Cache-Control": "no-cache"})
            response = client.getresponse()
            if filename == "Build/manifest.json" and not file.is_file():
                return response.status == 404
            contents = file.read_bytes()
            if response.status != 200 or response.length != len(contents) or response.read() != contents:
                return False
        return True
    except (OSError, HTTPException):
        return False
    finally:
        client.close()


def main():
    parser = argparse.ArgumentParser(description="在本机打开风起千屿。")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--directory", type=Path, default=ROOT / "game", help="本机服务器的游戏目录")
    parser.add_argument("--no-open", action="store_true", help="只启动本机服务")
    options = parser.parse_args()
    game = options.directory.resolve()
    if not (game / "tide/index.html").is_file():
        raise SystemExit("游戏加载页尚未装配。请完整解压游戏文件，或先运行 Tide/Tools/Desktop/install.py。")

    try:
        server = ValleyServer((HOST, options.port), lambda *args, **kw: GameFiles(*args, directory=game, **kw))
    except OSError:
        if not same_launch(options.port, game) or not same_build(options.port, game):
            raise SystemExit(f"端口 {options.port} 正由其他程序使用。请关闭占用该端口的程序后再启动。") from None
        url = f"http://{HOST}:{options.port}{ENTRY_PATH}"
        print(f"风起千屿已在运行 · {url}", flush=True)
        if not options.no_open:
            webbrowser.open(url)
        return

    with server:
        url = f"http://{HOST}:{server.server_port}{ENTRY_PATH}"
        print(f"风起千屿 · {url}", flush=True)
        if not options.no_open:
            threading.Timer(.2, webbrowser.open, args=(url,)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
