"""Measure pitch, speaking range and silence from a few public Mandarin dry takes.

No voiceprints or performer embeddings are saved. The game uses designed actors.
"""
from voice_sources import WORK,fetch
from concurrent.futures import ThreadPoolExecutor
import json,io,wave
from pathlib import Path
import numpy as np
from scipy.signal import fftconvolve, butter,sosfilt
from scipy.io.wavfile import read as wavread,write as wavwrite

ROOT='https://raw.githubusercontent.com/iamyb/voice-zero-zh/main/'
BANK=WORK/'auditions'


def profile(audio,sr):
    lo,hi=round(sr/520),round(sr/119)
    y=sosfilt(butter(2,[91,1600],fs=sr,output='sos',btype='bandpass'),audio.astype(float))
    y=y/(max(1e-6,np.max(np.abs(y))))
    width=round(sr*.047)
    pitches=[];ts=[]
    for i in range(0,len(y)-width,round(sr*.010)):
        x=y[i:i+width]
        if np.mean(x*x)<.0008:continue
        x=x*np.hanning(width)
        ac=fftconvolve(x,x[::-1])[width-1:]
        if ac[0]<=0:continue
        ac/=ac[0]
        top=np.flatnonzero((ac[1:-1]>ac[2:])&(ac[1:-1]>=ac[:-2]))+1
        top=top[(top>=lo)&(top<hi)]
        if len(top)==0:continue
        m=ac[top].max()
        if m<.48:continue
        peak=top[ac[top]>.89*m][0]
        pitches.append(sr/peak);ts.append(i/sr)
    if not pitches:return {}
    return dict(seconds=round(len(y)/sr,2),active=round(len(ts)*.01,2),pitch=np.rint(np.percentile(pitches,[15,50,85])).astype(int).tolist())


def take(item):
    assert item['license']=='Apache-2.0' and item['source']=='aishell1' and item['file']=='voices/aishell1/'+item['id']+'.wav'
    f=BANK/(item['id']+'.wav')
    for k in range(2):
        try:
            if not f.is_file():
                with fetch(ROOT+item['file'],timeout=18) as src:
                    data=src.read(330000)
                if data[:4]!=b'RIFF':raise ValueError('invalid audio')
                f.write_bytes(data)
            sr,s=wavread(f);s=s[:int(sr*6.5)]
            return {**item,**profile(s,sr)}
        except Exception as e:
            if k:print(f.name,type(e).__name__,flush=True)
    return {}


if __name__=='__main__':
    BANK.mkdir(exist_ok=True,parents=True)
    meta=json.load(fetch(ROOT+'metadata/index.json'))
    voices=[item for item in meta['voices'] if item['gender']=='F' and item['source']=='aishell1' and item['license']=='Apache-2.0']
    with ThreadPoolExecutor(3) as pool:
        chosen=[v for v in pool.map(take,voices[::13][:14]) if v.get('pitch')]
    (BANK/'metrics.json').write_text(json.dumps(chosen,indent=1,ensure_ascii=False),encoding='utf8')
    for v in chosen:print(v['id'],v['pitch'],v['active'])
