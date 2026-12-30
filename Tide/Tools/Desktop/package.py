"""Package only tracked runtime payloads plus the two local Python launch files."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED
import argparse, json, sys, os, shutil, tempfile
from install import ROOT, TIDE, HERE, FILES, digest

sys.path.insert(0,str(ROOT/'valley/android'))
from tideUnity import old_files, verify_apk

GAME=ROOT/'game'
STEM='风起千屿-寄往明天1.3.0'
LOCAL=ROOT/'交付'
PROOF=ROOT/'verification/valley/wind-thousand-isles-13/build'

def payload():
    legacy=old_files(GAME)
    files={('game/'+f):GAME/f for f in legacy}
    files.update({
        '启动风起千屿.bat':ROOT/'启动风起千屿.bat',
        '试玩说明.txt':HERE/'渠道试玩.txt',
        'valley/serve.py':ROOT/'valley/serve.py',
        'Tide/Tools/Desktop/launch.py':HERE/'launch.py'
    })
    base=GAME/'tide'
    manifest=json.loads((base/'Build/manifest.json').read_text(encoding='utf8'))
    rev=manifest['revision']
    assert rev==json.loads((base/'road.json').read_text())['revision']
    assert len(rev)==16 and all(c in '0123456789abcdef' for c in rev)
    members=['index.html','road.json','Build/manifest.json','launch/launch.css','launch/launch.js',
             'launch/pier.jpg','launch/crest.png','launch/divider.png']
    parts={k:manifest[k] for k in FILES}
    hashes={}
    for k,name in parts.items():
        assert Path(name).name==name and name.endswith(FILES[k])
        path='Build/'+rev+'/'+name
        members.append(path)
        hashes[k]=digest(base/path)
    assert sha256(json.dumps([parts,hashes],sort_keys=True).encode()).hexdigest()[:16]==rev
    files.update({'game/tide/'+name:base/name for name in members})
    assert all(p.resolve().is_relative_to(ROOT) and p.is_file() for p in files.values())
    return files,rev

def pack(target,files):
    # The video, raw art and signing files never enter the file whitelist.
    with ZipFile(target,'w',compression=ZIP_DEFLATED,compresslevel=5) as z:
        for name,p in sorted(files.items()):
            method=ZIP_STORED if p.suffix.lower() in ('.jpg','.png','.webp','.ogg','.m4a','.mp3','.webm') else ZIP_DEFLATED
            z.write(p,STEM+'/'+name,compress_type=method)

def verify(target,files):
    with ZipFile(target) as z:
        assert sorted(z.namelist())==sorted(STEM+'/'+n for n in files)
        for n,p in files.items():
            h=sha256()
            with z.open(STEM+'/'+n) as stream:
                for block in iter(lambda:stream.read(1024*1024),b''):h.update(block)
            assert h.hexdigest()==digest(p),n

def publish_local(src,dst):
    if dst.exists():
        if digest(src)!=digest(dst):raise FileExistsError('已有不同文件，请保留版本并指定新输出目录。 '+str(dst))
        return
    with tempfile.TemporaryDirectory(dir=dst.parent) as d:
        tmp=Path(d)/dst.name
        shutil.copyfile(src,tmp)
        assert digest(src)==digest(tmp)
        tmp.rename(dst)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',default=LOCAL,type=Path)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--refresh-proof',action='store_true',help='Verify the new Unity APK and record its actual version')
    arg=parser.parse_args()
    if arg.check and arg.refresh_proof: parser.error('Use --check without --refresh-proof')
    dest=arg.out.resolve()
    dest.mkdir(parents=True,exist_ok=True)
    apk=dest/(STEM+'-安卓测试版.apk')
    # A local delivery stays verifiable after a different scratch build.
    native=Path(os.environ.get('TIDE_APK',apk if arg.check else TIDE/'Builds/Tide.apk'))
    if arg.refresh_proof:
        proof=verify_apk(native,old_files(GAME))
        if proof['package']!='game.milkwa.echovalley.tideunity':
            raise ValueError('Only the Unity player may be packaged')
    else:
        proof=json.loads((PROOF/'current-apk.json').read_text(encoding='utf-8-sig'))
    assert digest(native)==proof['apkSha256']
    files,rev=payload()
    web=dest/(STEM+'-电脑同步版.zip')
    if arg.check:
        assert digest(apk)==proof['apkSha256']
        verify(web,files)
    else:
        publish_local(native,apk)
        if web.exists():verify(web,files)
        else:
            with tempfile.TemporaryDirectory(dir=dest) as d:
                tmp=Path(d)/web.name
                pack(tmp,files)
                verify(tmp,files)
                tmp.rename(web)
    info={'revision':rev,'webEntries':len(files),'artifacts':[
        dict(file=p.name,bytes=p.stat().st_size,sha256=digest(p)) for p in [apk,web]]}
    if arg.refresh_proof:
        PROOF.mkdir(exist_ok=True,parents=True)
        (PROOF/'current-apk.json').write_text(json.dumps(proof,indent=2)+'\n',encoding='utf8')
    if arg.check:
        if info!=json.loads((PROOF/'delivery.json').read_text(encoding='utf8')):
            raise ValueError('Local files differ from the recorded delivery')
    else:(PROOF/'delivery.json').write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(json.dumps(info,ensure_ascii=False))

if __name__=='__main__':main()
