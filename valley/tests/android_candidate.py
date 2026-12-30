"""Package and recheck a local, unsigned Android candidate against its game tree.

python -B valley/tests/android_candidate.py verify path/to/EchoValley-4.1.0-unsigned.apk
Use --edition lantern --game-root <matching game tree> for earlier 4.0.0 evidence.
"""

import argparse
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path, PurePosixPath
import re
import struct
import subprocess
from urllib.parse import parse_qsl, urlsplit
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED


GAME = Path(__file__).resolve().parents[2] / 'game'
PACKAGE = 'game.milkwa.echovalley'
ABI = {'arm64-v8a': (2, 183), 'armeabi-v7a': (1, 40), 'x86_64': (2, 62), 'x86': (1, 3)}
LIBS = {f'lib/{abi}/libecho_gles.so': abi for abi in ABI}
PREFIX = 'assets/game/'
DRACO = ('draco_wasm_wrapper_gltf.js', 'draco_decoder_gltf.wasm', 'draco_decoder_gltf.js', 'draco.license')
TITLE = 'https://appassets.androidplatform.net/game/index.html'
ADVENTURE = 'https://appassets.androidplatform.net/game/adventure.html'
ENTRIES = {'index.html': ('title.css', 'journeyMenu.js'),
           'adventure.html': ('valley.css', 'runtime/valley.js')}
ASSET_PATH = r'(?:voice/)?[a-z0-9_-]+\.(?:glb|json|webp|jpg|png|mp3)'
ASSET_VERSION = re.compile(rf'"({ASSET_PATH})":"([a-f0-9]{{12}})"')
PRODUCED_PARTY = ('frog', 'mouse', 'egg', 'aban', 'ember', 'brook', 'gale', 'moss',
                  'volt', 'frost', 'dune', 'luna')
VOYAGE_PARTY = ('sunny', 'eve', 'verna', 'peach', 'aster', 'shiori', 'mio', 'milu', 'serenna')
VOYAGE_VOICE_COUNT = 2440
VOYAGE_ART = {f'voyage-{part:02}.webp' for part in range(1, 13)} | {
    'voyage-family.webp', 'night-title.webp', 'rain-palace.webp',
    'rain-ferry-sky.webp', 'rain-ferry-town.webp',
    *(f'rain-back-{actor}.webp' for actor in VOYAGE_PARTY),
}
# These retained media are outside the build's content-version table.
UNVERSIONED_ASSETS = {'canopies.png', 'lantern-title.webp', 'milkwa-4.glb', 'milkwa-8.glb',
                      'portrait.webp', 'rain-title.webp', 'supper-friends.glb', 'supper-guardians.glb',
                      'title-valley-wide.webp', 'title-valley.webp'}
VOYAGE_LINKS = {'begin': 'adventure.html', 'voyageBegin': 'adventure.html?event=voyage',
                'rainBegin': 'adventure.html?event=rain', 'breezeBegin': 'adventure.html?event=breeze'}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def file_digest(path):
    with path.open('rb') as stream:
        h = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
        return h.hexdigest()


def describe_difference(items):
    names = sorted(items)
    excerpt = ', '.join(names[:8])
    return excerpt if len(names) <= 8 else f'{excerpt}, … ({len(names)} total)'


def resources(game=GAME):
    # Match the single-bundle build.mjs output, never the historical APK or old split modules.
    paths = ['index.html', 'adventure.html', 'title.css', 'valley.css', 'journeyMenu.js',
             'app-icon.png', 'runtime/valley.js', 'runtime/Babylon-LICENSE.md']
    paths += ['runtime/draco/' + name for name in DRACO]
    for file in (game / 'assets').rglob('*'):
        if file.is_file():
            name = file.relative_to(game).as_posix()
            require(re.fullmatch(rf'assets/{ASSET_PATH}', name), f'Unexpected asset path: {name}')
            require((file.suffix == '.mp3') == name.startswith('assets/voice/'), f'Unexpected audio path: {name}')
            paths.append(name)
    for name in sorted(paths):
        file = game / name
        require(file.is_file() and file.resolve().is_relative_to(game), f'Invalid resource: {name}')
        yield name, file


def pack(work, game=GAME):
    with ZipFile(work / 'base.apk') as base, ZipFile(work / 'bundle.apk', 'x') as apk:
        for entry in base.infolist():
            apk.writestr(entry, base.read(entry))
        apk.write(work / 'dex/classes.dex', 'classes.dex', ZIP_DEFLATED)
        for name in LIBS:
            apk.write(work / name, name, ZIP_STORED)
        for name, file in resources(game):
            compression = ZIP_STORED if file.suffix in ('.glb', '.wasm') else ZIP_DEFLATED
            apk.write(file, PREFIX + name, compression)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def mp3_frame_length(data, offset):
    if offset + 4 > len(data):
        return 0
    frame, = struct.unpack_from('>I', data, offset)
    version, layer = (frame >> 19) & 3, (frame >> 17) & 3
    bitrate, rate = (frame >> 12) & 15, (frame >> 10) & 3
    if frame >> 21 != 0x7FF or layer != 1 or version == 1 or bitrate in (0, 15) or rate == 3:
        return 0
    sample_rate = (44100, 48000, 32000)[rate] // {0: 4, 2: 2, 3: 1}[version]
    if version == 3:
        bits = (0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320)[bitrate]
        return 144000 * bits // sample_rate + ((frame >> 9) & 1)
    bits = (0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160)[bitrate]
    return 72000 * bits // sample_rate + ((frame >> 9) & 1)


def check_mp3(name, data):
    offset = 0
    if data.startswith(b'ID3'):
        require(len(data) >= 10 and data[3] in (2, 3, 4) and max(data[6:10]) < 128,
                f'Invalid MP3 tag: {name}')
        offset = 10 + sum(byte << (7 * (3 - i)) for i, byte in enumerate(data[6:10]))
        if data[3] == 4 and data[5] & 0x10:
            offset += 10
    first = mp3_frame_length(data, offset)
    second = mp3_frame_length(data, offset + first)
    require(first and second and offset + first + second <= len(data), f'Invalid MP3 frames: {name}')


def check_format(name, data):
    ext = PurePosixPath(name).suffix
    if ext == '.glb':
        require(len(data) >= 20, f'Invalid GLB header: {name}')
        magic, version, length, size, kind = struct.unpack_from('<4sIII4s', data)
        require((magic, version, length, kind) == (b'glTF', 2, len(data), b'JSON')
                and size % 4 == 0 and 20 + size <= length, f'Invalid GLB header: {name}')
        scene = json.loads(data[20:20 + size])
        pos = 20 + size
        while pos < length:
            require(pos + 8 <= length, f'Truncated GLB chunk header: {name}')
            chunk_size, = struct.unpack_from('<I', data, pos)
            pos += 8 + chunk_size
            require(chunk_size % 4 == 0 and pos <= length, f'Truncated GLB chunk: {name}')
        for item in scene.get('images', []) + scene.get('buffers', []):
            uri = item.get('uri', 'data:')
            require(isinstance(uri, str) and uri.startswith('data:'), f'External GLB reference: {name}')
    elif ext == '.mp3':
        check_mp3(name, data)
    elif ext == '.json':
        json.loads(data)
    elif ext == '.webp':
        require(len(data) >= 20 and data[:4] == b'RIFF' and data[8:12] == b'WEBP'
                and struct.unpack_from('<I', data, 4)[0] + 8 == len(data), f'Invalid WebP: {name}')
    elif ext in ('.png', '.jpg', '.wasm'):
        header = {'.png': b'\x89PNG\r\n\x1a\n', '.jpg': b'\xff\xd8\xff', '.wasm': b'\0asm'}[ext]
        require(data.startswith(header), name)
    else:
        require(ext in ('.js', '.html', '.css', '.md', '.license') and data.decode('utf8').strip(), name)


class PlayerHtml(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.links = []
        self.ids = {}
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        require(len(attrs) == len(attributes), f'Duplicate HTML attributes: {tag}')
        if 'id' in attrs:
            require(attrs['id'] not in self.ids, f'Duplicate HTML id: {attrs["id"]}')
            self.ids[attrs['id']] = (tag, attrs)
        require(tag != 'base' and 'srcset' not in attrs, f'Unexpected HTML resource syntax: {tag}')
        self.links.extend((tag, attrs, attrs[attr]) for attr in ('href', 'src') if attrs.get(attr))


def check_local_link(name, value, hashes):
    url = urlsplit(value)
    require(not url.scheme and not url.netloc and url.path in hashes and '%' not in url.path,
            f'Unbundled player link in {name}: {value}')
    if url.query and url.path == 'adventure.html':
        query = parse_qsl(url.query, keep_blank_values=True, strict_parsing=True)
        allowed = {'event': ('voyage', 'rain'), 'journey': ('1', '2', '3'), 'view': ('nature',)}
        require(len(query) == len(dict(query)) and all(value in allowed.get(key, ()) for key, value in query),
                f'Non-player navigation in {name}: {value}')
    elif url.query:
        require(url.query == 'v=' + hashes[url.path][:12], f'Stale or unsupported resource URL: {value}')
    return url.path


def check_entries(apk, hashes, edition):
    links, pages = [], {}
    for name in (*ENTRIES, 'title.css', 'valley.css', 'journeyMenu.js'):
        source = apk.read(PREFIX + name).decode('utf8')
        require(not re.search(r'(?:https?|wss?)://|[?&]trial=', source, re.I), f'Non-player link in {name}')
        if name in ENTRIES:
            page = pages[name] = PlayerHtml(source)
            for tag, attrs, value in page.links:
                check_local_link(name, value, hashes)
                links.append(value)
            if edition == 'voyage':
                for path in ENTRIES[name]:
                    target = path + '?v=' + hashes[path][:12]
                    if path.endswith('.css'):
                        present = any(tag == 'link' and attrs.get('rel') == 'stylesheet' and value == target
                                      for tag, attrs, value in page.links)
                    else:
                        present = any(tag == 'script' and value == target and
                                      (path != 'runtime/valley.js' or attrs.get('type') == 'module')
                                      for tag, attrs, value in page.links)
                    require(present, f'Missing versioned HTML entry in {name}: {target}')
        elif name.endswith('.css'):
            for value in re.findall(r'''(?:url\(|@import\s+)\s*['"]?([^"'\s)>;]+)''', source, re.I):
                check_local_link(name, value, hashes)
                links.append(value)
    if edition == 'voyage':
        for button, href in VOYAGE_LINKS.items():
            tag, attrs = pages['index.html'].ids.get(button, ('', {}))
            require(tag == 'a' and attrs.get('href') == href, f'Wrong player entry: {button} → {href}')
        require(pages['adventure.html'].ids.get('voyageBtn', ('', {}))[0] == 'button',
                'Missing night ferry control in adventure.html')
    return links


def check_voyage_assets(versions, hashes):
    actors = PRODUCED_PARTY + VOYAGE_PARTY
    required = VOYAGE_ART | {name for actor in actors for name in (
        f'party-{actor}.glb', f'portrait-{actor}.webp', f'walk-{actor}.webp')}
    missing = required - versions.keys()
    require(not missing, f'Missing party or voyage asset versions: {describe_difference(missing)}')
    packaged = {name[len('assets/'):] for name in hashes if name.startswith('assets/')}
    audio = {name for name in packaged if name.startswith('voice/')}
    referenced = {name for name in versions if name.startswith('voice/')}
    require(audio == referenced, f'Voice catalogue and APK differ: {describe_difference(audio ^ referenced)}')
    require(len(audio) == VOYAGE_VOICE_COUNT, f'Expected {VOYAGE_VOICE_COUNT} voice cues, found {len(audio)}')
    speakers = {name.split('/')[1].split('-')[0] for name in audio}
    missing_speakers = set(actors) - speakers
    require(not missing_speakers, f'Party voice cues missing: {describe_difference(missing_speakers)}')
    unversioned = packaged - versions.keys() - UNVERSIONED_ASSETS
    require(not unversioned, f'Unexpected unversioned assets: {describe_difference(unversioned)}')
    return {'partyMembers': list(actors), 'newMembers': list(VOYAGE_PARTY),
            'voiceCues': len(audio), 'voiceSpeakers': len(speakers), 'voyageArtwork': sorted(VOYAGE_ART)}


def check_links(apk, hashes, edition):
    links = check_entries(apk, hashes, edition)
    script = apk.read(PREFIX + 'runtime/valley.js').decode()
    require('./parts/' not in script and 'runtime/draco/' in script, 'Unexpected JS bundle layout')
    for name in DRACO[:-1]:
        require(name in script, f'Draco configuration missing: {name}')
    versions = dict(ASSET_VERSION.findall(script))
    versions.update(re.findall(rf'"assets/({ASSET_PATH})\?v=([a-f0-9]{{12}})"', script))
    require({'valley.json', 'valley-kit.glb', 'lantern-keepsake.glb'} <= versions.keys(), 'Missing game asset map')
    if edition == 'voyage':
        require('valley-roam-kit.glb' in versions, 'Missing active scenery library')
    for name, prefix in versions.items():
        require(hashes.get('assets/' + name, '')[:12] == prefix, f'Missing or stale game asset: {name}')
    voyage = check_voyage_assets(versions, hashes) if edition == 'voyage' else None
    if voyage is not None:
        for token in ('decodeAudioData', 'saveVoyagePhoto'):
            require(token in script, f'Missing player media integration in the web bundle: {token}')
    # esbuild can escape all Chinese characters even when the source is UTF-8.
    readable = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m[1], 16)), script)
    labels = [s for s in ('测试当前帧率', '原生显示测试', '绘制诊断', '试验档', '实测（20 秒）') if s in readable]
    hooks = [s for s in ('measureValley', 'playState', 'frameResult', 'ECHO_FRAME_REPORT',
                         'probeEgl', 'probeSurface') if s in script]
    hosts = sorted(set(re.findall(r'https?://([\w.-]+)', script)))
    result = {'entryLinks': links, 'versionedAssets': len(versions), 'runtimeUrlConstants': hosts,
              'runtimeDiagnosticStrings': labels, 'webBackHook': 'valleyBack' in script,
              'sharedRuntimeTestTokens': hooks,
              'scope': 'Static packaged links and resources. No playback, navigation or file-picker test. '
                       'Engine URL constants and shared browser test tokens are reported as strings.'}
    if voyage is not None:
        result['voyage'] = voyage
    return result


def check_library(abi, data):
    bits, machine = ABI[abi]
    require(data[:6] == b'\x7fELF' + bytes([bits, 1]) and
            struct.unpack_from('<HH', data, 16) == (3, machine), f'Wrong ELF architecture: {abi}')
    if bits == 2:
        offset, = struct.unpack_from('<Q', data, 32)
        stride, count = struct.unpack_from('<HH', data, 54)
        layout = '<IIQQQQQQ'
    else:
        offset, = struct.unpack_from('<I', data, 28)
        stride, count = struct.unpack_from('<HH', data, 42)
        layout = '<IIIIIIII'
    alignments = []
    for i in range(count):
        header = struct.unpack_from(layout, data, offset + i * stride)
        if header[0] == 1:  # PT_LOAD
            position, virtual = header[bits:bits+2]
            require(header[-1] >= 16384 and (virtual - position) % 16384 == 0, f'ELF alignment: {abi}')
            alignments.append(header[-1])
    require(alignments and b'Java_game_milkwa_echovalley_EglProbe_measure' in data, f'Missing JNI: {abi}')
    return {'sha256': digest(data), 'machine': machine, 'loadAlignments': alignments}


def check_dex(dex, edition):
    require(dex.startswith(b'dex\n') and b'game/milkwa/echovalley/ValleyActivity;' in dex, 'Unexpected DEX')
    for token in (b'benchmark', b'?trial=', b'\x05trial\x00', b'probeEgl', b'probeSurface',
                  b'ECHO_FRAME_REPORT', b'getStringExtra', b'setWebContentsDebuggingEnabled'):
        require(token not in dex, f'Diagnostic route in DEX: {token}')
    require(TITLE.encode() in dex, 'Missing local title URL')
    require(b'window.valleyBack()' in dex, 'Missing Android back hook')
    if edition == 'voyage':
        required = {'adventure URL': ADVENTURE.encode(), 'event parameter': b'\x05event\x00',
                    'voyage event': b'\x06voyage\x00', 'rain event': b'\x04rain\x00',
                    'MP3 MIME': b'audio/mpeg', 'GLB MIME': b'model/gltf-binary',
                    'photo bridge': b'saveVoyagePhoto', 'photo MIME': b'image/webp',
                    'bundled photo': b'game/assets/voyage-family.webp',
                    'document picker': b'android.intent.action.CREATE_DOCUMENT'}
        for label, token in required.items():
            require(token in dex, f'Missing Android player or media marker: {label}')


def verify(path, game=GAME, edition='voyage'):
    sdk_dir = os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT')
    require(sdk_dir, 'Set ANDROID_HOME to the existing Android SDK')
    sdk = Path(sdk_dir)
    tools = sdk / 'build-tools/36.0.0'
    subprocess.run([tools / 'zipalign.exe', '-c', '-P', '16', '4', path], check=True)
    badging = subprocess.check_output([tools / 'aapt.exe', 'dump', 'badging', path]).decode()
    code, version = {'lantern': (17, '4.0.0'), 'voyage': (18, '4.1.0')}[edition]
    for flag in (f"package: name='{PACKAGE}' versionCode='{code}' versionName='{version}'",
                 "sdkVersion:'26'", "targetSdkVersion:'35'", "uses-gl-es: '0x30000'",
                 "application-label:'奶家物语：回响谷'", f"launchable-activity: name='{PACKAGE}.ValleyActivity'"):
        require(flag in badging, 'Unexpected Android manifest, expected ' + flag)
    require('uses-permission' not in badging and 'application-debuggable' not in badging, 'Permission or debug flag')
    tree = subprocess.check_output([tools / 'aapt.exe', 'dump', 'xmltree', path, 'AndroidManifest.xml']).decode()
    require('android:testOnly' not in tree and 'E: instrumentation' not in tree, 'Test application')
    with ZipFile(path) as apk, path.open('rb') as stream:
        names = set(apk.namelist())
        require(len(names) == len(apk.infolist()), 'Duplicate APK entries')
        require(all(entry.orig_filename == entry.filename for entry in apk.infolist()), 'Noncanonical APK entry path')
        stream.seek(apk.start_dir - 16)
        require(stream.read(16) != b'APK Sig Block 42', 'Unexpected APK signing block')
        expected = {'AndroidManifest.xml', 'resources.arsc', 'classes.dex', 'res/drawable-nodpi-v4/launcher.png'}
        expected.update(LIBS)
        files = dict(resources(game))
        expected.update(PREFIX + name for name in files)
        require(names == expected, f'Unexpected or missing APK entries: {describe_difference(names ^ expected)}')
        check_dex(apk.read('classes.dex'), edition)
        libs = {}
        for name, abi in LIBS.items():
            require(apk.getinfo(name).compress_type == ZIP_STORED, f'Compressed native library: {name}')
            libs[abi] = check_library(abi, apk.read(name))
        hashes = {}
        for name, file in files.items():
            if file.suffix in ('.glb', '.wasm'):
                require(apk.getinfo(PREFIX + name).compress_type == ZIP_STORED, f'Compressed game resource: {name}')
            data = apk.read(PREFIX + name)
            check_format(name, data)
            hashes[name] = digest(data)
            require(hashes[name] == file_digest(file), f'Web resource mismatch: {name}')
        require(digest(apk.read('res/drawable-nodpi-v4/launcher.png')) == hashes['app-icon.png'], 'Icon mismatch')
        links = check_links(apk, hashes, edition)
    return {'file': path.name, 'bytes': path.stat().st_size, 'sha256': file_digest(path),
            'unsigned': True, 'package': PACKAGE, 'versionName': version, 'versionCode': code,
            'minSdk': 26, 'targetSdk': 35, 'permissions': [], 'zipalign': '-c -P 16 4',
            'edition': edition, 'native': libs, 'links': links, 'webFileCount': len(hashes), 'webSha256': hashes}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['pack', 'verify'])
    parser.add_argument('path', type=Path)
    parser.add_argument('--report', type=Path)
    parser.add_argument('--edition', choices=['voyage', 'lantern'], default='voyage')
    parser.add_argument('--game-root', type=Path, default=GAME)
    args = parser.parse_args()
    if args.mode == 'pack':
        pack(args.path, args.game_root.resolve())
    else:
        result = verify(args.path, args.game_root.resolve(), args.edition)
        if args.report:
            with args.report.open('x', encoding='utf8') as report:
                json.dump(result, report, ensure_ascii=False, indent=2)
        print(json.dumps({k: v for k, v in result.items() if k != 'webSha256'}, indent=2))
