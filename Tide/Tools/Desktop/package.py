"""Assemble and verify the local Unity player delivery from an explicit file list."""

import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

from install import HERE, ICON_SOURCE, ROOT, TIDE, digest, require_main_world
from launch import APP_ICON, FILES, RELEASE_VERSION, release_files

sys.path.insert(0, str(ROOT / "valley/android"))
from tideUnity import PRODUCT_CODE, PRODUCT_PACKAGE, verify_apk


GAME = ROOT / "game"
STEM = f"风起千屿-寄往明天{RELEASE_VERSION}"
LOCAL = ROOT / "交付"
PROOF = ROOT / "verification/valley/wind-thousand-isles-132/build"
STORED = {".jpg", ".png", ".webp", ".ogg", ".m4a", ".mp3", ".webm"}


def payload(game):
    base = game / "tide"
    manifest, members, _ = release_files(base)
    if digest(base / APP_ICON) != digest(ICON_SOURCE):
        raise ValueError("电脑图标与星柚原图不一致，请重新装配。")
    revision = manifest["revision"]
    files = {
        "启动风起千屿.bat": ROOT / "启动风起千屿.bat",
        "试玩说明.txt": HERE / "渠道试玩.txt",
        "Tide/Tools/Desktop/launch.py": HERE / "launch.py",
        **{"game/tide/" + name: base / name for name in members},
    }
    if (base / "index.html").read_bytes() != (HERE / "index.html").read_bytes() or (
        (base / "launch/launch.js").read_bytes() != (HERE / "launch.js").read_bytes()
    ):
        raise ValueError("电脑启动页与当前发行模板不一致，请重新装配。")
    parts = {key: manifest[key] for key in (*FILES, "symbols") if key in manifest}
    assets = {key: base / "Build" / revision / name for key, name in parts.items()}
    require_main_world(assets)
    hashes = {key: digest(path) for key, path in assets.items()}
    if sha256(json.dumps([parts, hashes], sort_keys=True).encode()).hexdigest()[:16] != revision:
        raise ValueError("Unity WebGL 文件与装配清单不一致。")
    return files, revision


def pack(target, files):
    with ZipFile(target, "w", compression=ZIP_DEFLATED, compresslevel=5) as package:
        for name, path in sorted(files.items()):
            method = ZIP_STORED if path.suffix.lower() in STORED else ZIP_DEFLATED
            package.write(path, STEM + "/" + name, compress_type=method)


def verify(target, files):
    with ZipFile(target) as package:
        if sorted(package.namelist()) != sorted(STEM + "/" + name for name in files):
            raise ValueError(f"电脑同步包的文件清单不符。{target}")
        for name, path in files.items():
            checksum = sha256()
            with package.open(STEM + "/" + name) as stream:
                for block in iter(lambda: stream.read(1024 * 1024), b""):
                    checksum.update(block)
            if checksum.hexdigest() != digest(path):
                raise ValueError(f"电脑同步包文件与装配源不符。{name}")


def same_content(temporary, target):
    if digest(temporary) != digest(target):
        raise FileExistsError(f"已有不同文件，请改用新的输出目录。{target}")


def publish_local(temporary, target):
    try:
        os.link(temporary, target)
    except FileExistsError:
        same_content(temporary, target)


def evidence_bytes(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def check_evidence(path, data):
    if path.exists() and json.loads(path.read_text(encoding="utf-8-sig")) != data:
        raise FileExistsError(f"已有不同证据，请改用新的证据目录。{path}")


def record_evidence(path, data):
    check_evidence(path, data)
    if path.exists():
        return
    path.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as directory:
        temporary = Path(directory) / path.name
        temporary.write_bytes(evidence_bytes(data))
        publish_local(temporary, path)


def distribution_info(apk, web, files, revision):
    return {
        "revision": revision, "webEntries": len(files),
        "artifacts": [
            dict(file=path.name, bytes=path.stat().st_size, sha256=digest(path))
            for path in (apk, web)
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", default=GAME, type=Path, help="包含已装配 tide/ 的目录")
    parser.add_argument("--out", default=LOCAL, type=Path, help="本机交付目录")
    parser.add_argument("--proof", default=PROOF, type=Path, help="本版的独立证据目录")
    parser.add_argument("--apk", type=Path, help="实际 Unity APK，亦可通过 TIDE_APK 指定")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--refresh-proof", action="store_true", help="验证 APK 并写入其校验记录")
    options = parser.parse_args()
    destination = options.out.resolve()
    apk = destination / (STEM + "-安卓测试版.apk")
    web = destination / (STEM + "-电脑同步版.zip")
    proof_path = options.proof.resolve() / "current-apk.json"
    delivery_path = proof_path.with_name("delivery.json")
    native = options.apk or Path(os.environ.get("TIDE_APK", apk if options.check else TIDE / "Builds/Tide.apk"))

    if options.refresh_proof:
        proof = verify_apk(native)
        check_evidence(proof_path, proof)
    else:
        proof = json.loads(proof_path.read_text(encoding="utf-8-sig"))
    if (proof.get("package"), proof.get("version"), proof.get("code")) != (
        PRODUCT_PACKAGE, RELEASE_VERSION, PRODUCT_CODE
    ) or proof.get("legacyWebEntries") != 0 or proof.get("legacyDexBridge") is not False or not proof.get("signatureVerified"):
        raise ValueError("记录不是主世界 APK 校验结果。")
    if digest(native) != proof["apkSha256"]:
        raise ValueError("APK 与本版的校验记录不一致。")
    files, revision = payload(options.game.resolve())
    if options.check:
        verify(web, files)
        info = distribution_info(apk, web, files, revision)
        if info != json.loads(delivery_path.read_text(encoding="utf-8-sig")):
            raise ValueError("交付文件与本版的校验记录不一致。")
    else:
        destination.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=destination) as directory:
            staged_apk = Path(directory) / apk.name
            staged_web = Path(directory) / web.name
            if apk.exists():
                same_content(native, apk)
                staged_apk = apk
            else:
                shutil.copyfile(native, staged_apk)
                if digest(staged_apk) != proof["apkSha256"]:
                    raise ValueError("APK 在复制期间发生变化。")
            if web.exists():
                staged_web = web
            else:
                pack(staged_web, files)
            verify(staged_web, files)
            info = distribution_info(staged_apk, staged_web, files, revision)
            check_evidence(delivery_path, info)
            if staged_apk != apk:
                publish_local(staged_apk, apk)
            if staged_web != web:
                publish_local(staged_web, web)
        if options.refresh_proof:
            record_evidence(proof_path, proof)
        record_evidence(delivery_path, info)
    print(json.dumps(info, ensure_ascii=False))


if __name__ == "__main__":
    main()
