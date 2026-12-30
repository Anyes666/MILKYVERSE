"""Build an offline Windows kit and compare every game file against the inspected Android candidate."""
import argparse
import json
from pathlib import Path
from datetime import datetime, timezone
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED
from android_candidate import resources, require, file_digest, digest, PREFIX
from departure_browser import verify as exercise

ROOT=Path(__file__).resolve().parents[2]
GAME=ROOT/'game'
SCRATCH=ROOT/'valley/node_modules/.starfall'
NAME='奶家物语-回响谷-夜渡-4.1.0-电脑试玩.zip'
ADD={'启动回响谷.bat':ROOT/'启动回响谷.bat',
     '夜渡试玩指南.md':ROOT/'valley/夜渡试玩指南.md',
     'valley/serve.py':ROOT/'valley/serve.py'}


def write_json(path,info):
    with path.open('x',encoding='utf8') as f:
        json.dump(info,f,ensure_ascii=False,indent=1)
        f.write('\n')


def check_pair(source,files):
    report=json.loads((source/'inspection.json').read_bytes())
    require(report['edition']=='voyage' and report['unsigned'] is True and
            report['versionName']=='4.1.0' and report['versionCode']==18,'Expected unsigned voyage candidate')
    apk=source/report['file']
    require(apk.resolve().parent==source and file_digest(apk)==report['sha256'],'Android candidate has changed')
    bank=report['webSha256']
    require(set(files)==set(bank),'APK and web file lists differ')
    with ZipFile(apk) as a:
        for name,file in files.items():
            require(digest(a.read(PREFIX+name))==bank[name]==file_digest(file),'Candidate differs at '+name)
    return report


def build(source,folder):
    files=dict(resources(GAME))
    report=check_pair(source,files)
    hashes={**{'game/'+f:h for f,h in report['webSha256'].items()},
            **{name:file_digest(path) for name,path in ADD.items()}}
    source_files={**ADD,**{'game/'+f:p for f,p in files.items()}}
    folder.mkdir(parents=True,exist_ok=False)
    zip_path=folder/NAME
    print('Packaging',len(files),'game files',flush=True)
    with ZipFile(zip_path,'x') as web:
        for name,file in sorted(source_files.items()):
            body=file.read_bytes()
            require(hashes[name]==digest(body),'Changed while building '+name)
            entry=ZipInfo(name,(2026,12,27,0,0,0))
            entry.external_attr=0o100644<<16
            compressed=file.suffix not in ('.jpg','.webp','.png','.mp3')
            web.writestr(entry,body,compress_type=ZIP_DEFLATED if compressed else ZIP_STORED,
                         compresslevel=6 if compressed else None)
    with TemporaryDirectory(prefix='voyage-unpack-',dir=SCRATCH) as tmp:
        target=Path(tmp).resolve()
        with ZipFile(zip_path) as web:
            names=web.namelist()
            require(len(names)==len(set(n.casefold() for n in names)) and set(names)==set(hashes),'Invalid archive inventory')
            for n in names:
                require((target/n).resolve().is_relative_to(target) and '\\' not in n,'Unexpected path')
            web.extractall(target)
        for name,h in hashes.items():
            require(file_digest(target/name)==h,'Corrupt archive entry '+name)
        require((target/'启动回响谷.bat').read_bytes().find(b'valley\\serve.py')>=0,'Launcher path')
        print('Verified fresh extraction. Playing four routes from this folder.',flush=True)
        exercise(target,folder/'解压试玩')
    web_proof=next((folder/'解压试玩').glob('*/report.json'))
    metrics=json.loads(web_proof.read_bytes())
    require(metrics['passed'] and report['webSha256']['runtime/valley.js']==metrics['script'],'Mismatched browser report')
    counts={'mp3':sum(n.startswith('assets/voice/') and n.endswith('.mp3') for n in files),
            'actors':sum(n.startswith('assets/party-') and n.endswith('.glb') for n in files)}
    index=dict(passed=True,checkedAt=datetime.now(timezone.utc).isoformat(),edition='4.1.0',name=NAME,
               archiveBytes=zip_path.stat().st_size,archiveSha256=file_digest(zip_path),
               apkUnsigned=True,apkSha256=report['sha256'],apkBytes=report['bytes'],
               webFilesCompared=len(files),files=len(hashes),unpackedBytes=sum(f.stat().st_size for f in source_files.values()),
               stage=web_proof.relative_to(folder).as_posix(),**counts)
    write_json(folder/'package.json',{**index,'sha256':hashes})
    print(json.dumps(index,ensure_ascii=False),flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk_dir',type=Path)
    parser.add_argument('folder',type=Path)
    opt=parser.parse_args()
    build(opt.apk_dir.resolve(),opt.folder.resolve())
