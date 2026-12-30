"""Read-only check of the browser 1.0 packages in this working tree.

Run python -B tests/check_frozen.py inside valley. Add --compare to check
that the recorded source files and current live player still match.
"""
from pathlib import Path, PurePosixPath
import argparse
import hashlib
import json
import zipfile

ROOT=Path(__file__).resolve().parents[2]
BASE=ROOT/'verification'/'valley'/'unified-1'/'frozen'


def digest(reader):
    h=hashlib.sha256()
    for chunk in iter(lambda:reader.read(1024*1024),b''):
        h.update(chunk)
    return h.hexdigest()


def hash_file(path):
    with path.open('rb') as stream:
        return digest(stream)


def require(ok,label):
    if not ok:
        raise ValueError(label)


def verify(key,live):
    info=json.loads((BASE/(key+'.json')).read_text(encoding='utf8'))
    player=key=='player'
    file=ROOT/'交付'/info['archive'] if player else BASE/(key+'.zip')
    require(file.resolve().parent==(ROOT/'交付' if player else BASE).resolve(),file.name)
    require(file.stat().st_size==info['length'] and hash_file(file)==info['sha256'],file.name)
    with zipfile.ZipFile(file) as z:
        names=info['files']
        require(sorted(z.namelist())==sorted(names),'文件清单不符 '+file.name)
        for n,h in names.items():
            path=PurePosixPath(n)
            require(not path.is_absolute() and '..' not in path.parts and ':' not in n and chr(92) not in n,n)
            with z.open(n) as data:
                require(digest(data)==h,n)
            if live and key!='before' and not (player and n=='先读我.txt'):
                require((ROOT/n).resolve().is_relative_to(ROOT) and hash_file(ROOT/n)==h,'工作区已变更 '+n)
        if player:
            require(set(k for k in names if k.endswith('.html'))=={'game/index.html','game/adventure.html'},'入口')
            require(not any(k.startswith(('game/download/','game/runtime/parts/')) for k in names),'包含旧包')
            require(sum(k.endswith('.mp3') for k in names)==2811,'语音')
            require(info['count']==len(names) and info['expanded']==sum(e.file_size for e in z.infolist()),'解压长度')
    print('PASS',key,len(info['files']),info['length'],info['sha256'])
    return info


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compare',action='store_true')
    args=parser.parse_args()
    verify('before',False)
    src=verify('release',args.compare)
    player=verify('player',args.compare)
    for path,h in player['files'].items():
        if path!='先读我.txt':
            require(src['files'].get(path)==h,'电脑包与源码归档不一致 '+path)
    print('PASS all shared files match')
