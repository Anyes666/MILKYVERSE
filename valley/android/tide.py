"""Build a locally debug-signed, isolated Tide APK from the current web build."""
import argparse
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
from zipfile import ZipFile

sys.dont_write_bytecode = True
VALLEY = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(VALLEY / 'tests'))
import android_candidate as web

ROOT = VALLEY / 'node_modules/.tide'
WORK = ROOT / 'android'
SRC = VALLEY / 'android/app/src/main'
SDK = Path(os.environ.get('ANDROID_HOME') or os.environ['ANDROID_SDK_ROOT'])
TOOLS = SDK / 'build-tools/36.0.0'
JAR = SDK / 'platforms/android-36/android.jar'
CLANG = SDK / 'ndk/27.1.12297006/toolchains/llvm/prebuilt/windows-x86_64/bin/clang++.exe'
PKG = web.PACKAGE + '.tide'
ACTIVITY = web.PACKAGE + '.ValleyActivity'
LABEL = '风起千屿'
VERSION = 'tide-dev'
ANDROID = 'http://schemas.android.com/apk/res/android'
TARGETS = {'arm64-v8a': 'aarch64-linux-android', 'armeabi-v7a': 'armv7a-linux-androideabi',
           'x86_64': 'x86_64-linux-android', 'x86': 'i686-linux-android'}


def run(*args):
    subprocess.run(args, check=True)


def compile_shell(work):
    # Preserve the original Java namespace and JNI symbols. Only the application
    # id, resource label and debug flag change, entirely in the staging area.
    ET.register_namespace('android', ANDROID)
    manifest = ET.parse(SRC / 'AndroidManifest.xml')
    manifest.getroot().set('package', PKG)
    manifest.find('application/activity').set('{%s}name' % ANDROID, ACTIVITY)
    manifest.find('application').set('{%s}debuggable' % ANDROID, 'true')
    manifest.write(work / 'AndroidManifest.xml', encoding='utf-8')
    shutil.copytree(SRC / 'res', work / 'res')
    strings = ET.parse(work / 'res/values/strings.xml')
    strings.find("string[@name='app_name']").text = LABEL
    strings.write(work / 'res/values/strings.xml', encoding='utf-8')
    run(TOOLS / 'aapt2.exe', 'compile', '--no-crunch', '--dir', work / 'res', '-o', work / 'res.zip')
    run(TOOLS / 'aapt2.exe', 'link', '-o', work / 'base.apk', '-I', JAR, '--manifest', work / 'AndroidManifest.xml',
        '--min-sdk-version', '26', '--target-sdk-version', '35', '--version-code', '1', '--version-name', VERSION,
        work / 'res.zip')
    (work / 'classes').mkdir()
    (work / 'dex').mkdir()
    run('javac', '--release', '8', '-encoding', 'UTF-8', '-classpath', JAR, '-d', work / 'classes',
        SRC / 'java/game/milkwa/echovalley/ValleyActivity.java')
    run('jar', 'cf', work / 'classes.jar', '-C', work / 'classes', '.')
    run('java', '-cp', TOOLS / 'lib/d8.jar', 'com.android.tools.r8.D8', '--release', '--min-api', '26',
        '--lib', JAR, '--output', work / 'dex', work / 'classes.jar')
    for abi, target in TARGETS.items():
        dest = work / 'lib' / abi
        dest.mkdir(parents=True)
        run(CLANG, '--target=' + target + '26', '-std=c++17', '-O2', '-fPIC', '-shared', '-static-libstdc++',
            '-Wl,-s,-z,max-page-size=16384,-soname,libecho_gles.so', SRC / 'cpp/echo_gles.cpp',
            '-o', dest / 'libecho_gles.so', '-landroid', '-lEGL', '-lGLESv2', '-ldl')


def sign(work):
    key = WORK / 'tide-debug.p12'
    password = WORK / 'tide-debug.pass'
    if not key.exists():
        if not password.exists():
            with password.open('x', encoding='ascii') as stream:
                stream.write(secrets.token_hex(24))
        run('keytool', '-genkeypair', '-alias', 'tide-debug', '-dname', 'CN=Local Tide Debug',
            '-keyalg', 'RSA', '-keysize', '2048', '-validity', '3650', '-keystore', key,
            '-storetype', 'PKCS12', '-storepass:file', password, '-noprompt')
    signer = ['java', '-jar', TOOLS / 'lib/apksigner.jar']
    apk = work / 'Tide-debug.apk'
    run(*signer, 'sign', '--ks', key, '--ks-key-alias', 'tide-debug', '--ks-pass', 'file:' + str(password),
        '--v4-signing-enabled', 'false', '--out', apk, work / 'aligned.apk')
    run(*signer, 'verify', apk)
    return apk


def inspect(apk, game):
    run(TOOLS / 'zipalign.exe', '-c', '-P', '16', '4', apk)
    badging = subprocess.check_output([TOOLS / 'aapt.exe', 'dump', 'badging', apk]).decode()
    for flag in (f"package: name='{PKG}' versionCode='1' versionName='{VERSION}'",
                 f"application-label:'{LABEL}'", f"launchable-activity: name='{ACTIVITY}'",
                 "sdkVersion:'26'", "targetSdkVersion:'35'", "uses-gl-es: '0x30000'", 'application-debuggable'):
        web.require(flag in badging, 'Missing manifest entry ' + flag)
    web.require('uses-permission' not in badging, 'Unexpected permission')
    files = dict(web.resources(game))
    with ZipFile(apk) as package:
        names = set(package.namelist())
        web.require(len(names) == len(package.infolist()), 'Duplicate APK entry')
        web.require({p for p in names if p.startswith('assets/')} == {web.PREFIX + n for n in files},
                    'Unexpected APK assets')
        web.check_dex(package.read('classes.dex'), 'voyage')
        for path, abi in web.LIBS.items():
            web.check_library(abi, package.read(path))
        hashes = {}
        for name, file in files.items():
            data = package.read(web.PREFIX + name)
            web.check_format(name, data)
            hashes[name] = web.digest(data)
            web.require(hashes[name] == web.file_digest(file), 'Web asset mismatch ' + name)
        web.require(web.digest(package.read('res/drawable-nodpi-v4/launcher.png')) == hashes['app-icon.png'],
                    'App icon mismatch')
        links = web.check_links(package, hashes, 'tide')
    return dict(package=PKG, label=LABEL, version=VERSION, debug=True, permissions=[], abi=list(TARGETS),
                bytes=apk.stat().st_size, sha256=web.file_digest(apk), webFiles=len(hashes),
                versionedAssets=links['versionedAssets'], webSha256=hashes)


def build(game, output):
    output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=WORK, prefix='build-') as stage:
        work = Path(stage)
        compile_shell(work)
        web.pack(work, game)
        run(TOOLS / 'zipalign.exe', '-P', '16', '4', work / 'bundle.apk', work / 'aligned.apk')
        apk = sign(work)
        report = inspect(apk, game)
        apk.replace(output / apk.name)
        (output / 'inspection.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')
    print(json.dumps({k: v for k, v in report.items() if k != 'webSha256'}, ensure_ascii=False))
    print(output / apk.name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--before', action='store_true', help='Package the archived pre-change game separately')
    parser.add_argument('--game-root', type=Path, help='Override the input for a preview build')
    args = parser.parse_args()
    if args.before and args.game_root:
        parser.error('--before and --game-root are exclusive')
    game = args.game_root or (ROOT / 'before/game' if args.before else VALLEY.parent / 'game')
    build(game.resolve(), WORK / ('before' if args.before else 'current'))
