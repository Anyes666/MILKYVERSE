"""Optional studio cache for syllable timing. No inference requests, audio or text leave the machine."""
import concurrent.futures
import hashlib
import json
from pathlib import Path
import zipfile
import voice_sources as source

MODEL='Qwen/Qwen3-ForcedAligner-0.6B'
REV='c7cbfc2048c462b0d63a45797104fc9db3ad62b7'
ROOT=source.WORK/'timing'
BASE=ROOT/'aligner'
PKG='qwen_asr-0.0.6-py3-none-any.whl'
DIGEST='b9c55a38413298f3a990a4475467399daec6e8f4172363053fc42e2166c2dfd3'

def package():
    wheel=ROOT/PKG
    if not wheel.exists():
        listing=json.load(source.fetch('https://pypi.org/pypi/qwen-asr/0.0.6/json'))
        item=next(row for row in listing['urls'] if row['filename']==PKG)
        assert item['digests']['sha256']==DIGEST and item['url'].startswith('https://files.pythonhosted.org/')
        data=source.fetch(item['url']).read()
        assert hashlib.sha256(data).hexdigest()==DIGEST
        wheel.write_bytes(data)
    assert hashlib.sha256(wheel.read_bytes()).hexdigest()==DIGEST
    # Store the session-local Python source under the work cache, leaving all
    # three installed Python environments untouched. No .pth or entry points.
    with zipfile.ZipFile(wheel) as z:
        for key in z.namelist():
            if key.startswith('qwen_asr/') and not key.endswith('/'):
                assert '..' not in key and '\\' not in key and ':' not in key
                path=Path(z.extract(key,ROOT/'deps'))
                if key=='qwen_asr/inference/qwen3_forced_aligner.py':
                    # Local copy of qwen-asr 0.0.6, Apache-2.0. Defer the
                    # Japanese tokenizer until Japanese is requested.
                    data=path.read_text(encoding='utf8')
                    assert data.count('import nagisa')==1 and '        words = nagisa.tagging' in data
                    data=data.replace('import nagisa','').replace('        words = nagisa.tagging',
                        '        # Local change. Lazy Japanese-only import.\n        import nagisa\n        words = nagisa.tagging')
                    path.write_text(data,encoding='utf8')

def main():
    BASE.mkdir(parents=True,exist_ok=True)
    package()
    manifest=ROOT/'aligner-manifest.json'
    if not manifest.exists():
        data=json.load(source.fetch('https://modelscope.cn/api/v1/models/'+MODEL+'/repo/files?Recursive=true&Revision=master'))
        rows=[i for i in data['Data']['Files'] if i['Size'] and not i['Path'].startswith('.')]
        assert all(i['Path'].endswith(('.md','.txt','.json','.safetensors')) for i in rows)
        assert sum(i['Size'] for i in rows)<1.9e9
        manifest.write_text(json.dumps(rows,indent=1),encoding='utf8')
    rows=json.loads(manifest.read_text(encoding='utf8'))
    source.MODEL=MODEL
    source.BASE=BASE
    source.VERSION=REV
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(pool.map(source.write,sorted(rows,key=lambda k:k['Size'],reverse=True)))
    print('Ready for offline alignment',len(rows))

if __name__=='__main__':main()
