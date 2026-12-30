"""Package the local web build and check a fresh extraction in an isolated browser."""
from contextlib import contextmanager
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import os
import socket
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
DELIVERY = ROOT/'交付/星灯会试玩版'
OUTPUT = ROOT/'verification/valley/lantern'
START = '启动回响谷.bat'
HELP = '星灯会试玩指南.md'
ZIP = DELIVERY/'奶家物语-回响谷-星灯会.zip'

def sources():
    yield START, ROOT / START
    yield HELP, ROOT/'valley'/HELP
    yield 'valley/serve.py',ROOT/'valley/serve.py'
    for p in sorted((ROOT/'game').rglob('*')):
        name = p.relative_to(ROOT).as_posix()
        if not p.is_file() or name.startswith('game/download/'):
            continue
        if p.is_symlink() or ROOT.resolve() not in p.resolve().parents:
            raise RuntimeError('unexpected link '+name)
        if p.suffix.lower() not in {'.html','.css','.js','.md','.license','.json','.wasm','.png','.webp','.jpg','.glb'}:
            raise RuntimeError('review unexpected file '+name)
        yield name, p

@contextmanager
def local_server(folder):
    with socket.socket() as s:
        s.bind(('127.0.0.1',0))
        port=s.getsockname()[1]
    # Keep the probe separate from the standard origin and the user's saves.
    url='http://127.0.0.1:'+str(port)+'/game/'
    proc=subprocess.Popen([sys.executable,'-B','valley/serve.py','--host','127.0.0.1','--port',str(port)],
                          cwd=folder,stdout=subprocess.PIPE,encoding='utf-8',
                          env={**os.environ,'PYTHONIOENCODING':'utf-8'},
                          creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    try:
        if proc.stdout.readline().strip()!='《风起千屿》 '+url:
            raise RuntimeError('cannot start smoke-test origin')
        yield url
    finally:
        if proc.poll() is None:
            proc.terminate()
        proc.wait(timeout=10)
        proc.stdout.close()

def play(url):
    from playwright.sync_api import sync_playwright
    faults, outside = [], []
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        page=browser.new_page(viewport={'width':1440,'height':900})
        page.on('pageerror',lambda e:faults.append(str(e)))
        page.on('response',lambda r:faults.append((r.url,r.status)) if r.status>=400 else None)
        def offline(route):
            u=urlsplit(route.request.url)
            if u.scheme in ('http','https') and u.netloc!=urlsplit(url).netloc:
                outside.append(u.netloc)
                route.abort()
            else:
                route.continue_()
        page.route('**/*',offline)
        page.goto(url)
        assert '一家人的夜路' in page.title()
        page.locator('#begin').click()
        page.locator('#hud').wait_for(timeout=60000)
        page.keyboard.press('l')
        page.locator('[data-chapter=ember]').click()
        assert page.locator('#lanternMenu h2').inner_text()=='一盏歪灯'
        page.locator('[data-page=team]').click()
        page.locator('.lm-roster [data-member=ember]').click()
        page.locator('.lm-model[data-model=ember] canvas').wait_for(timeout=20000)
        page.keyboard.press('Escape')
        page.locator('#lanternMenu').wait_for(state='hidden')
        page.wait_for_timeout(500)
        version=browser.version
        browser.close()
        assert not faults and not outside,(faults,outside)
        return version

def main():
    files=dict(sources())
    for key in ('game/runtime/Babylon-LICENSE.md','game/runtime/draco/draco.license','game/index.html',
                'game/runtime/valley.js','game/assets/lantern-keepsake.glb'):
        assert key in files,key
    assert sum(name.startswith('game/assets/party-') and name.endswith('.glb') for name in files)==12
    DELIVERY.mkdir(parents=True,exist_ok=True)
    OUTPUT.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=ROOT/'valley/node_modules',prefix='lantern-smoke-') as tmp:
        work=Path(tmp)
        archive=work/ZIP.name
        with ZipFile(archive,'w') as z:
            for name,path in files.items():
                info=ZipInfo(name,(2026,12,26,0,0,0))
                info.create_system=0
                info.external_attr=32
                z.writestr(info,path.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=6)
        with ZipFile(archive) as z:
            assert list(files)==z.namelist() and z.testzip() is None
            z.extractall(work)
        hashes={}
        for name,path in files.items():
            content=(work/name).read_bytes()
            assert content==path.read_bytes(),name
            hashes[name]=sha256(content).hexdigest()
        with local_server(work) as url:
            version=play(url)
        # Do not pass an archive if the build has changed during the check.
        assert files==dict(sources()) and all(sha256(path.read_bytes()).hexdigest()==hashes[n] for n,path in files.items())
        record=dict(archive=ZIP.name,bytes=archive.stat().st_size,sha256=sha256(archive.read_bytes()).hexdigest(),
                    uncompressed=sum(p.stat().st_size for p in files.values()),files=len(files),chrome=version,
                    verified=['zip CRC','all extracted bytes','local-only requests','title','begin','HUD',
                              'first chapter','preview Ember GLB','close preview'],entries=hashes)
        os.replace(archive,ZIP)
        assert sha256(ZIP.read_bytes()).hexdigest()==record['sha256']
        (OUTPUT/'package.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        print({k:v for k,v in record.items() if k!='entries'})

if __name__=='__main__':
    main()
