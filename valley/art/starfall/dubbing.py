"""Bake the original dialogue with the player's existing local GPT-SoVITS v2Pro.
The reference performances are synthetic. No external service or personal voice.
"""
import argparse
from contextlib import redirect_stdout,redirect_stderr,contextmanager
import json,os,re
from pathlib import Path
import shutil,sys,time
from voice_sources import WORK

import numpy as np
import soundfile as sf
from reference_meter import profile

ROOT=Path(os.environ.get('VOICE_STUDIO',r'E:\VoiceStudio'))
GSV=ROOT/'engines/GPT-SoVITS'
CONFIG=WORK/'gsv.yaml'
CACHE=WORK/'raw'
CAST={'sunny':(2,1.005),'eve':(2,1.045),'verna':(2,.97),'peach':(2,1.045),'aster':(1,1.015),'frog':(1,1.02),
    'wan':(1,1.075),'shiori':(1,1.02),'mio':(1,1.045),'milu':(2,1.01),'serenna':(2,1.045),
    'drum':(1,1.035),'luna':(1,1.04),'gale':(1,.99),'egg':(2,1.01),'moo':(2,1.03)}
def source(actor):return 'frog' if actor=='wan' else actor


def engine(model):
    config=GSV/(model.lower()+'.yaml')
    shutil.copyfile(config,CONFIG)
    os.chdir(GSV)
    os.environ.update(TRANSFORMERS_OFFLINE='1',HF_HUB_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1',
                      TOKENIZERS_PARALLELISM='false',HF_HOME=str(WORK/'hf'),
                      TEMP=str(WORK),TMP=str(WORK),NUMBA_CACHE_DIR=str(WORK/'numba'))
    sys.path.extend([str(GSV),str(GSV/'GPT_SoVITS')])
    from GPT_SoVITS.TTS_infer_pack.TTS import TTS, TTS_Config
    return TTS(TTS_Config(str(CONFIG)))


@contextmanager
def directed_reading(part,assignment):
    # The engine normally predicts heteronyms without a pronunciation guide.
    # Scope the reading to this line and this process. Never patch the user's
    # installed package, model files, conditioning transcript or captions.
    if not assignment:
        yield
        return
    from text import chinese2 as ch
    original=ch.g2p
    token=ch.correct_pronunciation
    expected=set(assignment)&set(part)
    used=set()
    letters=lambda s:''.join(re.findall('[一-鿿]',s))
    def override(word,values):
        values=list(token(word,values))
        for i,c in enumerate(word):
            if c in expected:
                if not re.fullmatch('[a-zv]+[1-5]',assignment[c]):raise ValueError('Invalid directed reading')
                values[i]=assignment[c]
                used.add(c)
        return values
    def read(s):
        if letters(s)!=letters(ch.text_normalize(part)):return original(s)
        ch.correct_pronunciation=override
        try:return original(s)
        finally:ch.correct_pronunciation=token
    ch.g2p=read
    try:
        yield
        if expected!=used:raise ValueError(f'Unapplied reading {expected-used}')
    finally:
        ch.g2p=original
        ch.correct_pronunciation=token

def take(voice, cue, line, target, version, speed, seed, text, reading=None):
    actor=line['actor']
    ref=WORK/'takes'/f'{source(actor)}-{version}.wav'
    meta=json.loads(ref.with_suffix('.json').read_text(encoding='utf8'))
    dialogue=text or line['text']
    dialogue=dialogue.replace('……','，').replace('——','。').replace('“','').replace('”','').lstrip('，')
    req=dict(text=dialogue,text_lang='zh',ref_audio_path=str(ref),prompt_text=meta['text'],
             prompt_lang='zh',top_k=14,top_p=.98,temperature=.86,seed=seed,
             text_split_method='cut0',batch_size=1,speed_factor=speed,parallel_infer=True,
             repetition_penalty=1.35,streaming_mode=False,fragment_interval=.20)
    audio=[]
    # The reference is an original performance of this cat with several calls.
    # Keep a single clean call instead of feeding a lone syllable into the LM.
    if actor=='cat' and dialogue in ('喵。','喵！'):
        from scipy.signal import resample_poly
        raw,hz=sf.read(ref)
        t0,t1=(4.05,4.998) if dialogue=='喵。' else (4.995,6.31)
        sr=32000
        x=resample_poly(raw[round(t0*hz):round(t1*hz)],sr,hz)
        x[:960]*=np.linspace(0,1,960);x[-1920:]*=np.linspace(1,0,1920)
        audio.append(np.r_[x,np.zeros(6600)])
    parts=[] if audio else [dialogue]
    if len(dialogue)>36:
        parts=[]
        for phrase in re.findall(r'[^。？！；，]+[。？！；，]*',dialogue):
            if not parts or len(parts[-1])+len(phrase)>32:parts.append(phrase)
            else:parts[-1]+=phrase
    for i,part in enumerate(parts):
        req.update(text=part,seed=seed+i)
        with directed_reading(part,reading):
            for sr,x in voice.run(req):
                if x.dtype==np.int16:x=x.astype(float)/32768
                audio.append(x)
    x=np.concatenate(audio)
    if sr!=32000:
        from scipy.signal import resample_poly
        x=resample_poly(x,32000,sr);sr=32000
    assert len(x)>sr*.28 and np.isfinite(x).all() and np.max(abs(x))>.012
    stats=profile(x,sr)
    if not stats and actor!='cat':raise ValueError('No voiced samples, choose a different seed')
    sf.write(target,x,sr)
    out=dict(cue=cue,engine=voice.configs.version,line=line,performance=dialogue,role=actor,version=version,seed=seed,speed=speed,
             **(stats or {'seconds':round(len(x)/sr,2)}))
    if reading:out['reading']=reading
    target.with_suffix('.json').write_text(json.dumps(out,ensure_ascii=False,indent=1),encoding='utf8')
    return out


def main(a):
    lines=json.loads((WORK/'lines.json').read_text(encoding='utf8'))
    CACHE.mkdir(parents=True,exist_ok=True)
    fixes=Path(__file__).with_name('voice_retakes.json')
    tweaks=json.loads(fixes.read_text(encoding='utf8')) if fixes.is_file() else {}
    if a.direction:
        for cue,direction in json.loads(Path(a.direction).read_text(encoding='utf8')).items():
            tweaks[cue]={**tweaks.get(cue,{}),**direction}
    picks=Path(__file__).with_name('voice_picks.json')
    choices=json.loads(picks.read_text(encoding='utf8')) if picks.is_file() else {}
    jobs={}
    for i,(cue,line) in enumerate(lines.items()):
        actor=line['actor']
        if a.only and actor not in a.only and cue not in a.only:continue
        dst=CACHE/(cue+(a.suffix or choices.get(cue,''))+'.wav')
        if dst.is_file():
            meta=json.loads(dst.with_suffix('.json').read_text(encoding='utf8'))
            assert meta['line']==line
            if meta.get('seconds'):continue
        version,speed=CAST.get(actor,(1,1.01))
        patch=tweaks.get(cue,{})
        if not (WORK/'takes'/f'{source(actor)}-{a.take or patch.get("ref",version)}.wav').exists():continue
        model=a.engine or patch.get('engine','v2Pro')
        jobs.setdefault(model,[]).append((cue,line,dst,a.take or patch.get('ref',version),a.speed or patch.get('speed',speed),
                     a.seed or patch.get('seed',5207+i*11),patch.get('text'),patch.get('reading')))
    print('Queued',sum(map(len,jobs.values())),'lines',flush=True)
    for model,group in jobs.items():
        record(group,model)

def record(jobs,model):
    with (WORK/'gsv.log').open('a',encoding='utf8') as log:
        with redirect_stdout(log),redirect_stderr(log):voice=engine(model)
        print('GPT-SoVITS',model,'ready',flush=True)
        for job in sorted(jobs,key=lambda x:x[1]['actor']):
            begin=time.time()
            with redirect_stdout(log),redirect_stderr(log):
                try:
                    try:result=take(voice,*job)
                    except ValueError as e:
                        if not str(e).startswith('No voiced samples'):raise
                        result=take(voice,*job[:5],job[5]+323,*job[6:])
                except Exception as e:
                    print(job[0],'failed',repr(e),file=sys.__stdout__,flush=True)
                    continue
            log.flush()
            print(result['cue'],result['seconds'],result.get('pitch'),'wall',round(time.time()-begin,1),flush=True)


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('only',nargs='*')
    ap.add_argument('--suffix',default='')
    ap.add_argument('--take',type=int)
    ap.add_argument('--direction',help='Local, per-line diction and emphasis notes, applied only to new takes.')
    ap.add_argument('--seed',type=int)
    ap.add_argument('--speed',type=float)
    ap.add_argument('--engine',choices=['v2Pro','v4'])
    main(ap.parse_args())
