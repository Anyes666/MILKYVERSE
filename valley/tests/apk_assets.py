"""Check the offline game resources before packaging and optionally compare an APK."""
import argparse
import hashlib
import re
from pathlib import Path
from zipfile import ZipFile

from android_candidate import ASSET_PATH, ASSET_VERSION, UNVERSIONED_ASSETS, resources

ROOT = Path(__file__).resolve().parents[2]


def check(game: Path, apk: Path | None):
    names = {
        "index.html", "adventure.html", "title.css", "journeyMenu.js", "valley.css",
        "runtime/valley.js", "runtime/Babylon-LICENSE.md", "runtime/draco/draco.license",
        "runtime/draco/draco_decoder_gltf.wasm", "runtime/draco/draco_decoder_gltf.js",
        "runtime/draco/draco_wasm_wrapper_gltf.js",
        "assets/title-valley.webp", "assets/title-valley-wide.webp", "assets/canopies.png",
        "assets/valley.json", "assets/valley-kit.glb", "assets/valley-roam-kit.glb", "assets/valley-ground.jpg", "assets/supper-song.glb",
    }
    names.update(name for name, _ in resources(game))
    for entry, links in [("index.html", ("journeyMenu.js", "title.css")),
                             ("adventure.html", ("runtime/valley.js", "valley.css"))]:
        html = (game / entry).read_text(encoding="utf-8")
        for resource in links:
            digest = hashlib.sha256((game / resource).read_bytes()).hexdigest()[:12]
            if f'"{resource}?v={digest}"' not in html:
                raise ValueError(f"{entry} references a missing or stale {resource}")
    bundle = (game / "runtime/valley.js").read_text(encoding="utf-8")
    versions = dict(ASSET_VERSION.findall(bundle))
    versions.update(re.findall(rf'"assets/({ASSET_PATH})\?v=([a-f0-9]{{12}})"', bundle))
    names.update("assets/" + name for name in versions)
    for name in names:
        if not (game / name).stat().st_size or not re.fullmatch(r"[\w./-]+", name, re.ASCII):
            raise ValueError(f"Empty or unsupported asset path: {name}")
        if name.startswith("assets/"):
            key = name.removeprefix("assets/")
            if key in UNVERSIONED_ASSETS and key not in versions:
                continue
            digest = hashlib.sha256((game / name).read_bytes()).hexdigest()[:12]
            if versions.get(key) != digest:
                raise ValueError(f"Rebuild the game after updating {name}")
    print(f"Web resources OK ({len(names)} files)")
    if apk is None:
        return
    prefix = "assets/game/"
    with ZipFile(apk) as package:
        actual = [p[len(prefix):] for p in package.namelist() if p.startswith(prefix) and not p.endswith("/")]
        if sorted(actual) != sorted(names):
            raise ValueError(f"APK missing, unexpected or duplicate assets: {names ^ set(actual)}")
        for name in names:
            if package.read(prefix + name) != (game / name).read_bytes():
                raise ValueError(f"APK contains a different {name}")
    print(f"APK content matches ({len(names)} files)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk", nargs="?", type=Path)
    parser.add_argument("--game", type=Path, default=ROOT / "game")
    args = parser.parse_args()
    check(args.game, args.apk)
