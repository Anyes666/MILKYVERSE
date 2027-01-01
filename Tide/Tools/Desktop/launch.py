"""Serve only the installed Unity desktop release on this machine."""

import argparse
from functools import partial
from http.client import HTTPConnection, HTTPException
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
from pathlib import Path
import re
import socket
import sys
import threading
from urllib.parse import parse_qs, urlsplit
import webbrowser


ROOT = Path(__file__).resolve().parents[3]
HOST = "127.0.0.1"
ENTRY_PATH = "/game/tide/"
RELEASE_VERSION = "1.3.2"
RELEASE_HEADER = "fengqi-main-world-v1"
FILES = {
    "loader": ".loader.js",
    "data": ".data",
    "framework": ".framework.js",
    "code": ".wasm",
}
SAFE_NAME = re.compile(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*\Z")
APP_ICON = "launch/star-cat.png"
SHELL_FILES = (
    "index.html", "launch/launch.css", "launch/launch.js", "launch/pier.jpg",
    APP_ICON, "launch/crest.png", "launch/divider.png", "Build/manifest.json",
)
BOOKMARKS = {
    "/", "/game", "/game/", "/index.html", "/game/index.html",
    "/adventure.html", "/game/adventure.html", "/game/return-to-pier",
    "/game/return-to-pier/", "/game/tide", "/game/tide/index.html",
}


def release_files(directory):
    manifest_path = directory / "Build/manifest.json"
    if not manifest_path.resolve().is_relative_to(directory):
        raise ValueError("构建清单位于游戏目录之外。")
    manifest_data = manifest_path.read_bytes()
    manifest = json.loads(manifest_data)
    if not isinstance(manifest, dict):
        raise ValueError("构建清单格式无效。")
    revision = manifest.get("revision")
    if (
        manifest.get("format") != 1 or manifest.get("version") != RELEASE_VERSION
        or not isinstance(revision, str) or not re.fullmatch(r"[0-9a-f]{16}", revision)
    ):
        raise ValueError(f"需要风起千屿 {RELEASE_VERSION} 主世界构建。")
    members = list(SHELL_FILES)
    for key, suffix in {**FILES, "symbols": ".symbols.json"}.items():
        name = manifest.get(key)
        if key == "symbols" and name is None:
            continue
        if not isinstance(name, str) or not SAFE_NAME.fullmatch(name) or not name.endswith(suffix):
            raise ValueError(f"构建清单中的文件名无效。{key}")
        members.append(f"Build/{revision}/{name}")
    for name in members:
        path = directory / name
        if path.resolve() != path or not path.is_file() or not path.stat().st_size:
            raise ValueError(f"游戏文件缺失或无效。{name}")
    return manifest, members, manifest_data


class PlayerServer(ThreadingHTTPServer):
    request_queue_size = 96
    allow_reuse_address = sys.platform != "win32"
    allow_reuse_port = False

    def server_bind(self):
        if sys.platform == "win32":
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


class PlayerFiles(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm",
        ".data": "application/octet-stream", ".js": "text/javascript",
        ".json": "application/json", ".css": "text/css",
    }

    def __init__(self, *args, routes, manifest_data, **kwargs):
        self.routes = routes
        self.manifest_data = manifest_data
        self.local_file = None
        super().__init__(*args, **kwargs)

    def redirect(self, location):
        self.send_response(302)
        self.send_header("Location", location)
        self.send_header("Content-Length", "0")
        self.end_headers()
        return None

    def send_head(self):
        try:
            path, query = urlsplit(self.path)[2:4]
        except ValueError:
            self.send_error(404)
            return None
        if path in BOOKMARKS or path == ENTRY_PATH:
            slots = parse_qs(query, keep_blank_values=True).get("journey", [])
            allowed = "journey=" + slots[0] if slots and slots[0] in {"1", "2", "3"} else ""
            if path != ENTRY_PATH or query != allowed:
                return self.redirect(ENTRY_PATH + ("?" + allowed if allowed else ""))
        if path == ENTRY_PATH + "Build/manifest.json":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(self.manifest_data)))
            self.end_headers()
            return BytesIO(self.manifest_data)
        local = self.routes.get(path)
        if local is None or local.resolve() != local or not local.is_file():
            self.send_error(404)
            return None
        self.local_file = local
        if "If-Modified-Since" in self.headers:
            del self.headers["If-Modified-Since"]
        return super().send_head()

    def translate_path(self, path):
        return str(self.local_file)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Fengqi-Player", RELEASE_HEADER)
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)
        return None

    def log_message(self, fmt, *args):
        pass


def player_server(directory, port):
    directory = directory.resolve()
    _, files, manifest = release_files(directory)
    routes = {ENTRY_PATH + name: directory / name for name in files if name not in ("index.html", "Build/manifest.json")}
    routes[ENTRY_PATH] = directory / "index.html"
    handler = partial(PlayerFiles, routes=routes, manifest_data=manifest)
    return PlayerServer((HOST, port), handler)


def same_launch(port, directory):
    client = HTTPConnection(HOST, port, timeout=2)
    try:
        for name in ("index.html", "launch/launch.js", APP_ICON, "Build/manifest.json"):
            data = (directory / name).read_bytes()
            path = ENTRY_PATH if name == "index.html" else ENTRY_PATH + name
            client.request("GET", path, headers={"Cache-Control": "no-cache"})
            response = client.getresponse()
            if (response.status != 200 or response.getheader("X-Fengqi-Player") != RELEASE_HEADER
                    or response.length != len(data) or response.read() != data):
                return False
        return True
    except (OSError, HTTPException):
        return False
    finally:
        client.close()


def run_player(directory, port, open_browser):
    directory = directory / "tide"
    try:
        server = player_server(directory, port)
    except FileNotFoundError as error:
        raise SystemExit("请完整解压风起千屿电脑同步包，或先装配本版 Unity 构建。") from error
    except ValueError as error:
        raise SystemExit(str(error)) from error
    except OSError:
        if not same_launch(port, directory):
            raise SystemExit(f"端口 {port} 已被占用。请关闭该端口上的其他程序后再启动。") from None
        url = f"http://{HOST}:{port}{ENTRY_PATH}"
        print(f"风起千屿已在运行 · {url}", flush=True)
        if open_browser:
            webbrowser.open(url)
        return

    with server:
        url = f"http://{HOST}:{server.server_port}{ENTRY_PATH}"
        print(f"风起千屿 · {url}", flush=True)
        if open_browser:
            threading.Timer(.2, webbrowser.open, args=(url,)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


def main():
    parser = argparse.ArgumentParser(description="在本机打开风起千屿。")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--directory", type=Path, default=ROOT / "game", help="包含 tide 的游戏目录")
    parser.add_argument("--no-open", action="store_true", help="只启动本机服务")
    options = parser.parse_args()
    run_player(options.directory.resolve(), options.port, not options.no_open)


if __name__ == "__main__":
    main()
