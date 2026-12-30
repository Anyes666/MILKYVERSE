"""Keep the approved clean performances out of the volatile project cache.

Archive names include the script version and exact selected recordings. A restore
only populates missing scratch files and never replaces an actor or a take.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import zipfile
from voice_sources import WORK

HERE=Path(__file__).resolve().parent
REPO=HERE.parents[2]
BOOK=REPO/'角色制作/借一场晴/原创声线'
PROOF=REPO/'verification/valley/starfall'
hash_bytes=lambda data:hashlib.sha256(data).hexdigest()
def read(path):
    return json.loads(path.read_text(encoding='utf8'))

def exclusive(path,data):
    if path.exists():
        if hash_bytes(path.read_bytes())!=hash_bytes(data):raise FileExistsError(path)
        return
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open('xb') as stream:
        stream.write(data)

def freeze():
    credits=read(PROOF/'voice-art.json')
    check=read(PROOF/'voice-check.json')
    choices=read(HERE/'voice_picks.json')
    lines=read(WORK/'lines.json')
    if set(credits)!=set(lines) or set(credits)!=set(check['clips']) or check['warnings']:
        raise ValueError('Check the packaged voice files first.')
    files={'lines.json'}
    for key,record in credits.items():
        if not re.fullmatch(r'[a-z]+-[a-z0-9]+',key):raise ValueError(key)
        suffix=choices.get(key,'')
        if suffix and not re.fullmatch(r'-[a-z0-9]+',suffix):raise ValueError(key)
        raw='raw/'+key+suffix
        if hash_bytes((WORK/(raw+'.wav')).read_bytes())[:16]!=record['source']:raise ValueError(key)
        if record['line']!=lines[key] or check['clips'][key]['sha256'][:12]!=record['hash']:raise ValueError(key)
        actor=record['role']
        ref=('frog' if actor=='wan' else actor)+'-'+str(record['version'])
        files.update({raw+'.wav',raw+'.json','takes/'+ref+'.wav','takes/'+ref+'.json'})
        for part in record.get('joined',[]):
            stem=part['stem']
            if not re.fullmatch(re.escape(key)+r'(?:-[a-z0-9]+)?',stem):raise ValueError(key)
            if hash_bytes((WORK/('raw/'+stem+'.wav')).read_bytes())!=part['sha256']:raise ValueError(stem)
            files.update({'raw/'+stem+'.wav','raw/'+stem+'.json'})
    assets={path:hash_bytes((WORK/path).read_bytes()) for path in sorted(files)}
    fingerprint=hash_bytes(json.dumps(assets,sort_keys=True).encode())[:12]
    BOOK.mkdir(parents=True,exist_ok=True)
    archive=BOOK/('入选原声-'+fingerprint+'.zip')
    # Keep the small references separate for the next original character line.
    for key in assets:
        if key.startswith('takes/'):
            exclusive(BOOK/'声线样本'/Path(key).name,(WORK/key).read_bytes())
    if not archive.exists():
        with zipfile.ZipFile(archive,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=2) as z:
            z.writestr('index.json',json.dumps(dict(version=1,files=assets),ensure_ascii=False,indent=1))
            for key in assets:
                z.write(WORK/key,key)
            for key,path in [('voice_picks.json',HERE),('voice_retakes.json',HERE),
                             ('voice-art.json',PROOF),('voice-check.json',PROOF),
                             ('mix_voices.py',HERE),('dubbing.py',HERE)]:
                z.write(path/key,'record/'+key)
    inspect(archive,False,assets)
    print(len(lines),'lines',sum(k.startswith('takes/') and k.endswith('.wav') for k in assets),'references',archive)

def inspect(archive,restore=False,expected=None):
    with zipfile.ZipFile(archive) as z:
        files=json.loads(z.read('index.json'))['files']
        if expected is not None and files!=expected:raise ValueError('Wrong recording list')
        for key,digest in files.items():
            if key!='lines.json' and not re.fullmatch(r'(?:raw|takes)/[a-z]+-[a-z0-9]+(?:-[a-z0-9]+)?\.(?:wav|json)',key):
                raise ValueError(key)
            if hash_bytes(z.read(key))!=digest:raise ValueError(key)
            if restore and (WORK/key).exists() and hash_bytes((WORK/key).read_bytes())!=digest:
                raise FileExistsError(WORK/key)
        if restore:
            for key in files:
                exclusive(WORK/key,z.read(key))
        print('WAV files verified',sum(k.endswith('.wav') for k in files))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    options=p.add_mutually_exclusive_group()
    options.add_argument('--check',type=Path)
    options.add_argument('--restore',type=Path)
    a=p.parse_args()
    if a.check or a.restore:inspect(a.check or a.restore,bool(a.restore))
    else:freeze()
