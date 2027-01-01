"""Assemble the Unity main-world desktop release."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from shutil import copyfile
import tempfile

from launch import APP_ICON, FILES, RELEASE_VERSION, SAFE_NAME


HERE = Path(__file__).resolve().parent
TIDE = HERE.parents[1]
ROOT = TIDE.parent
ICON_SOURCE = TIDE / "Assets/Brand/StarCat.png"
LOADER_SUFFIX = FILES["loader"]
LEGACY_FRAMEWORK_MARKERS = (b"../adventure.html", b"TideOpenLegacy", b"TideWest:", b"milk.tide.link.")


def require_main_world(artifacts):
    framework = artifacts["framework"].read_bytes()
    if any(marker in framework for marker in LEGACY_FRAMEWORK_MARKERS):
        raise ValueError("Unity WebGL 构建仍含旧网页入口，请重新构建主世界。")


def unity_artifacts(source):
    build = source / "Build"
    index_file = source / "index.html"
    index = index_file.read_text(encoding="utf-8-sig") if index_file.is_file() else ""
    loader_url = re.search(r'\bloaderUrl\s*=\s*buildUrl\s*\+\s*["\']/([^"\']+)["\']', index)
    if loader_url:
        selected = loader_url[1]
        if not SAFE_NAME.fullmatch(selected) or not selected.endswith(LOADER_SUFFIX):
            raise ValueError(f"Unity 加载器文件名不受支持：{selected}")
        loader = build / selected
    else:
        loaders = sorted(build.glob("*" + LOADER_SUFFIX))
        if len(loaders) != 1:
            raise ValueError(f"{build} 应包含一组完整的未压缩 Unity WebGL 文件，找到 {len(loaders)} 个加载器。")
        loader = loaders[0]
    stem = loader.name.removesuffix(LOADER_SUFFIX)
    if not SAFE_NAME.fullmatch(stem):
        raise ValueError(f"Unity 构建文件名前缀不受支持：{stem}")
    artifacts = {key: build / (stem + suffix) for key, suffix in FILES.items()}
    symbols = build / (stem + ".symbols.json")
    if symbols.is_file():
        artifacts["symbols"] = symbols
    for path in artifacts.values():
        if not path.is_file() or not path.stat().st_size:
            raise ValueError(f"Unity WebGL 文件缺失或为空：{path}")
    with artifacts["code"].open("rb") as stream:
        if stream.read(4) != b"\x00asm":
            raise ValueError(f"文件不是未压缩的 WebAssembly：{artifacts['code']}")
    version = re.search(r'\bproductVersion\s*:\s*["\']([^"\']+)["\']', index)
    if not version or version[1] != RELEASE_VERSION:
        raise ValueError(f"需要风起千屿 {RELEASE_VERSION} 主世界的 Unity WebGL 构建。")
    if (source / "StreamingAssets/game").exists():
        raise ValueError("Unity WebGL 构建仍内置旧网页资源，请重新构建主世界。")
    require_main_world(artifacts)
    return artifacts, version[1]


def digest(path):
    checksum = sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            checksum.update(block)
    return checksum.hexdigest()


def ensure_local_directory(directory):
    directory.mkdir(parents=True, exist_ok=True)
    if directory.resolve() != directory:
        raise ValueError(f"装配目录链接指向其他位置：{directory}")


def atomic_write(path, data):
    if path.is_file() and not path.is_symlink() and path.read_bytes() == data:
        return
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(data)
        temporary.replace(path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def install_shell(destination):
    assets = {
        "index.html": HERE / "index.html",
        "launch/launch.css": HERE / "launch.css",
        "launch/launch.js": HERE / "launch.js",
        "launch/pier.jpg": HERE / "pier.jpg",
        APP_ICON: ICON_SOURCE,
        "launch/crest.png": TIDE / "Assets/Resources/HudArt/crest.png",
        "launch/divider.png": TIDE / "Assets/Resources/HudArt/divider.png",
    }
    # Load source files first so a missing asset cannot leave a partial shell.
    sources = {name: source.read_bytes() for name, source in assets.items()}
    ensure_local_directory(destination / "launch")
    for name, content in reversed(sources.items()):
        atomic_write(destination / name, content)


def install_artifacts(build, artifacts, version):
    digests = {key: digest(source) for key, source in artifacts.items()}
    filenames = {key: source.name for key, source in artifacts.items()}
    revision = sha256(json.dumps([filenames, digests], sort_keys=True).encode()).hexdigest()[:16]
    release = build / revision
    ensure_local_directory(build)

    def complete(directory):
        return all(
            (directory / name).is_file() and digest(directory / name) == digests[key]
            for key, name in filenames.items()
        )

    if not release.exists():
        staging = Path(tempfile.mkdtemp(prefix=".install-", dir=build))
        try:
            for source in artifacts.values():
                copyfile(source, staging / source.name)
            if not complete(staging):
                raise ValueError("构建文件在复制期间发生变化，请在 Unity 构建结束后重试。")
            try:
                staging.rename(release)
            except OSError:
                # Another installer may have completed the same revision first.
                if not release.exists() or not complete(release):
                    raise
        finally:
            if staging.is_dir():
                for name in filenames.values():
                    (staging / name).unlink(missing_ok=True)
                staging.rmdir()
    elif release.resolve() != release or not complete(release):
        raise ValueError(f"已存在的构建目录无法通过校验，请检查：{release}")
    return dict(format=1, revision=revision, version=version, **filenames)


def install(source, destination, *, shell_only=False):
    manifest = None
    if not shell_only:
        artifacts, version = unity_artifacts(source)
        manifest = install_artifacts(destination / "Build", artifacts, version)
    install_shell(destination)
    if manifest is not None:
        payload = json.dumps(manifest, ensure_ascii=False, indent=2) + "\n"
        atomic_write(destination / "Build/manifest.json", payload.encode("utf-8"))
    return manifest


def main():
    parser = argparse.ArgumentParser(description="装配风起千屿 Unity 电脑浏览器入口。")
    parser.add_argument("--source", type=Path, default=TIDE / "Builds/Web", help="Unity WebGL 输出目录")
    parser.add_argument("--destination", type=Path, default=ROOT / "game/tide", help="电脑浏览器游戏目录")
    parser.add_argument("--shell-only", action="store_true", help="只更新加载页与美术")
    options = parser.parse_args()
    destination = options.destination.resolve()
    try:
        manifest = install(options.source.resolve(), destination, shell_only=options.shell_only)
    except (OSError, ValueError) as error:
        parser.exit(1, f"装配失败：{error}\n")
    detail = f" · Unity {manifest['revision']}" if manifest else ""
    print(f"电脑浏览器入口已装配{detail}：{destination / 'index.html'}")


if __name__ == "__main__":
    main()
