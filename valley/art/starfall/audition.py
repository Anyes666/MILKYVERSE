"""Local recognition for cue review. A phonetic warning is a listening cue, not an automatic rejection."""
import argparse,json,re,sys,os
from pathlib import Path
from difflib import SequenceMatcher
from voice_sources import WORK
import numpy as np
import soundfile as sf
import torch
from faster_whisper import WhisperModel
from pypinyin import lazy_pinyin
from scipy.signal import resample_poly

ROOT=Path(os.environ.get('VOICE_STUDIO',r'E:\VoiceStudio'))
RAW=WORK/'raw'

def words(s):
    clean=re.sub(r'[^\u4e00-\u9fff0-9]+','',s)
    return lazy_pinyin(clean)


def listen(model,cue):
    f=RAW/(cue+'.wav')
    meta=json.loads(f.with_suffix('.json').read_text(encoding='utf8'))
    text=meta['line']['text']
    y,sr=sf.read(f)
    live=np.flatnonzero(abs(y)>.012)
    gaps=np.diff(live)/sr
    tail=len(y)/sr-live[-1]/sr
    x=resample_poly(y,16000,sr).astype(np.float32)
    segments,info=model.transcribe(x,language='zh',beam_size=4,vad_filter=False,condition_on_previous_text=False,
        initial_prompt='普通话游戏配音。晴铃，薇尔娜，桃绒，星柚，伊芙琳，小满，奶蛙。',temperature=0.)
    heard=''.join(s.text for s in segments).strip()
    ratio=round(SequenceMatcher(None,words(heard),words(text)).ratio(),3)
    return dict(heard=heard,text=text,match=ratio,tail=round(tail,3),gap=round(max(gaps),3),
        rate=round(len(words(text))/(len(y)/sr),2),seconds=round(len(y)/sr,2))


def main(a):
    path=WORK/'asr.json'
    results=json.loads(path.read_text(encoding='utf8')) if path.is_file() else {}
    files=sorted(p.stem for p in RAW.glob('*.wav') if (not a.keys or p.stem in a.keys) and (a.force or p.stem not in results))
    if not files:return
    print('Listening to',len(files),'cues',flush=True)
    model=WhisperModel(str(ROOT/'engines/whisper-large-v3'),device=a.device,
        compute_type='int8_float16' if a.device=='cuda' else 'int8',cpu_threads=5,local_files_only=True)
    for i,key in enumerate(files):
        r=results[key]=listen(model,key)
        path.write_text(json.dumps(results,ensure_ascii=False,indent=1),encoding='utf8')
        if r['match']<.91 or r['tail']>1 or r['gap']>2:print(key,r,flush=True)
        if i%15==14:print(i+1,'checked',flush=True)
    print('Done',len(results))


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('keys',nargs='*')
    ap.add_argument('--force',action='store_true')
    ap.add_argument('--device',default='cuda')
    main(ap.parse_args())
