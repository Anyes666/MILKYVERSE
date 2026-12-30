"""Stage synthetic reference design files inside the art scratch directory only.

No edits to VoiceStudio, service configuration, or global Python installations.
No user media are sent to any of the asset hosts.
"""
from pathlib import Path
import json, os, urllib.request, time, hashlib, concurrent.futures

WORK=Path(__file__).resolve().parents[2]/'node_modules/.starfall/voice'
MODEL='Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign'
VERSION='5ecdb67327fd37bb2e042aab12ff7391903235d3'
BASE=WORK/'design'


def fetch(url,headers=None,timeout=50):
    return urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'MilkValley-VoiceLab/1.0',**(headers or {})}),timeout=timeout)


def write(task):
    p=task['Path'];size=task['Size']
    assert '..' not in p and p[0]!='/' and p.endswith(('.txt','.md','.json','.safetensors'))
    f=BASE/p
    f.parent.mkdir(parents=True,exist_ok=True)
    stage=f.with_suffix(f.suffix+'.download')
    def ok(path):
        if not path.is_file() or path.stat().st_size!=size:return False
        h=hashlib.sha256()
        with path.open('rb') as src:
            for chunk in iter(lambda:src.read(4*1024*1024),b''):h.update(chunk)
        return h.hexdigest()==task['Sha256']
    if ok(f):return
    for attempt in range(8):
        if ok(stage):
            os.replace(stage,f);print('Ready',p,size,flush=True);return
        try:
            urls=['https://modelscope.cn/models/'+MODEL+'/resolve/master/'+p,
                'https://huggingface.co/'+MODEL+'/resolve/'+VERSION+'/'+p]
            start=stage.stat().st_size if stage.is_file() and stage.stat().st_size<size else 0
            with fetch(urls[attempt%2],{'Range':f'bytes={start}-'} if start else {}) as src:
                if start and src.status!=206:start=0
                with stage.open('ab' if start else 'wb') as out:
                    for block in iter(lambda:src.read(1024*512),b''):
                        out.write(block)
                        if out.tell()>size:raise ValueError('size mismatch')
                        if out.tell()//(1<<28)>(out.tell()-len(block))//(1<<28):
                            print(p,out.tell()//(1<<20),'MiB',flush=True)
        except Exception as e:
            print('Retry',p,attempt,type(e).__name__,getattr(e,'code',''),flush=True)
            time.sleep(min(5,attempt+1))
    if ok(stage):os.replace(stage,f)
    else:raise ValueError('invalid checksum '+p)


def main():
    BASE.mkdir(parents=True,exist_ok=True)
    listing=BASE/'manifest.json'
    if not listing.exists():
        data=json.load(fetch('https://modelscope.cn/api/v1/models/'+MODEL+'/repo/files?Recursive=true&Revision=master'))
        tasks=[i for i in data['Data']['Files'] if i['Size'] and not i['Path'].startswith('.')]
        listing.write_text(json.dumps(tasks,indent=1),encoding='utf8')
    tasks=json.loads(listing.read_text(encoding='utf8'))
    assert sum(k['Size'] for k in tasks)<4.6e9
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(pool.map(write,sorted(tasks,key=lambda k:k['Size'],reverse=True)))


if __name__=='__main__':main()
