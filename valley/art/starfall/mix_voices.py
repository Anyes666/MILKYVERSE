"""Master speech for Web Audio. Retain natural breaths and compact exceptional empty gaps."""
import argparse,hashlib,json
from pathlib import Path
from subprocess import run,PIPE
import imageio_ffmpeg
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
from voice_sources import WORK
from prepare import REPO,ASSETS

FF=imageio_ffmpeg.get_ffmpeg_exe()
OUT=ASSETS/'voice'
RAW=WORK/'raw'
PROOF=REPO/'verification/valley/starfall'
SELECTION=Path(__file__).with_name('voice_picks.json')

# Kept intervals in seconds, only for these exact raw recordings. A re-take
# with the same role or filename does not inherit a cut from a previous take.
EDIT={
    # Keep the audible breath before the confession and before the flustered
    # question. Only shorten the silent middle of those two pauses.
    'e82575234acdddd0':[[0,.52],[.86,None]],
    '1983328a3bd7dcdb':[[0,.65],[1.085,None]],
    # She picked up the end of the rope twice to get a clear initial l.
    'd240293433da8c0a':[[1.103,None]],
    # The narrator performed five taps. Keep the middle three and the sentence.
    '4b85a94c3f13139e':[[1.19,3.95],[4.83,None]],
    # The two-syllable answer is the isolated last word of a longer line.
    '92e3b9c3a130c5e1':[[1.14,None]],
    # These two starts contain a separate false start before the first word.
    '4aefc13cba5fb287':[[1.50,None]],
    'b11e9ba937e93631':[[.395,None]],
    # Action calls must start on a button press. Skip the courier's false
    # starts, while retaining the breath right on the initial consonant.
    'cf1e3ce06d15cabf':[[1.58,None]],
    'db0dc2273053a3a1':[[.83,None]],
    '6f4d644d5e945cf4':[[1.21,None]],
    '616aa4f48128bce8':[[.77,None]],
    'a28770806a91314e':[[.89,None]],
    # Shorten the pause before "flower" on both of Evelyn's calls.
    '1c7a23f6ba4f947c':[[.78,None]],
    '32036a12eb0ec7fe':[[.74,None]],
    '5e18ff0e428db383':[[.96,None]],
    # The second half of each take was a pronunciation cue. The first
    # sentence must end on "开" and "一根" respectively.
    'd3b5506de0c85333':[[0,1.83]],
    '351177e4f5d3fa38':[[0,1.91]],
    # Narration starts with the name, after a loose sigh.
    '3ef86c0e998d9a02':[[.95,None]],
    # A false breath followed by a long silence before the first word.
    'd78f31768edef09f':[[6.65,None]],
}


def direction_gain(filename):
    # Preserve a little distance between Milu's bedtime voice and field calls.
    # These are exact *takes*, not a different master level for the character.
    if filename.stem.startswith('milu-'):
        if filename.stem=='milu-vvn83hk-gust8':return -1.55
        if filename.stem=='milu-v5nhs7p-gust10':return -.65
        if '-sleep' in filename.stem:return -2.8
        if '-soft' in filename.stem:return -1.45
        if filename.stem in ('milu-v5ixlq5','milu-v95ax14-cat1','milu-v1jxaswi'):
            return -1.6
    return 0


def process(filename,events=None):
    x,rate=sf.read(filename)
    assert rate==32000 and x.ndim==1 and np.isfinite(x).all()
    if filename.stem in {'radio-vir8kpo-m','gale-v1vo7wll-n','peach-v1x0ornc-rq','mouse-v1l1lk8x-rr',
                         'mouse-v9pirdw-k','mouse-vzsyu1g','mouse-vjrnu36-k','radio-v1m72hp3-l',
                         'dune-v1vs0xby-l','dune-v1dcz3fd-l','eve-03-f','eve-04','aban-vn9ut0x-cross',
                         'dune-v1vs0xby-last','wan-v166cy8m-last','moss-vzbkcip-tonec','peach-vd5546x-rope9',
                         'peach-v166bhkd-gust1','shiori-v1fph9zx-shore3'}:
        cuts=EDIT.get(hashlib.sha256(filename.read_bytes()).hexdigest()[:16])
        if cuts:
            pieces=[]
            for a,b in cuts:
                part=x[round(a*rate):round(b*rate) if b else None].copy()
                part[:160]*=np.linspace(0,1,160);part[-160:]*=np.linspace(1,0,160)
                pieces.append(part)
            x=np.concatenate(pieces)
            if events is not None:events.append({'kept':cuts})
    # Leave initial consonants and the end of a breath intact. Short fades
    # avoid pops both in the preview reel and on speakers without a limiter.
    live=np.flatnonzero(np.abs(x)>.009)
    if not len(live):raise ValueError(filename)
    start=max(0,live[0]-round(.095*rate))
    end=min(len(x),live[-1]+round(.245*rate))
    # Some synthetic takes contain seconds of digital silence after a
    # sentence. Keep both boundaries intact, never cut through a word.
    x=x[start:end]
    live=np.flatnonzero(np.abs(x)>.004)
    for i in np.flatnonzero(np.diff(live)>rate*1.72)[::-1]:
        a,b=live[i]+int(.36*rate),live[i+1]-int(.31*rate)
        if events is not None:events.append({'at':round(live[i]/rate,3),'removed':round((b-a)/rate,3)})
        x[a-160:a]*=np.linspace(1,0,160)
        x[b:b+160]*=np.linspace(0,1,160)
        x=np.concatenate((x[:a],x[b:]))
    assert len(x)>.25*rate
    x[:160]*=np.linspace(0,1,160);x[-880:]*=np.linspace(1,0,880)
    # Keep consonants distinct without forcing quiet syllables to full level.
    levels=np.sqrt((x[:len(x)//800*800].reshape(-1,800)**2).mean(1))
    active=levels[levels>.009]
    assert len(active)>0
    gain=.166/max(.018,np.sqrt((active**2).mean()))
    x=np.tanh(gain*x*.98)*.89
    db=direction_gain(filename)
    if db:x*=10**(db/20)
    return np.r_[x,np.zeros(int(rate*.08))].astype('<f4')


def encode(x,dest):
    run([FF,'-loglevel','error','-f','f32le','-ar','32000','-ac','1','-i','pipe:0',
        '-c:a','libmp3lame','-b:a','96k','-map_metadata','-1','-ar','32000','-ac','1','-y',str(dest)],input=x.tobytes(),check=True)


def main(a):
    OUT.mkdir(parents=True,exist_ok=True)
    all_lines=json.loads((WORK/'lines.json').read_text(encoding='utf8'))
    picks=json.loads(SELECTION.read_text(encoding='utf8')) if SELECTION.is_file() else {}
    def name(cue):return RAW/(cue+picks.get(cue,'')+'.wav')
    def reel(cues,filename):
        segments=[]
        marks=[]
        for cue in cues:
            x=process(name(cue))
            marks.append((cue,round(sum(len(seg) for seg in segments)/32000,3),round(len(x)/32000,3)))
            segments.extend([x,np.zeros(8200,np.float32)])
        out=PROOF/filename
        encode(np.concatenate(segments),out)
        print(out,marks)
        return marks
    if a.preview:
        reel(['sunny-01','eve-01','verna-01','peach-01','aster-06'],'五人试音.mp3')
        return
    records={}
    cache=PROOF/'voice-art.json'
    previous=json.loads(cache.read_text(encoding='utf8')) if a.incremental and cache.is_file() else {}
    for cue,line in all_lines.items():
        filename=name(cue)
        meta=json.loads(filename.with_suffix('.json').read_text(encoding='utf8'))
        assert meta['line']==line
        dest=OUT/(cue+'.mp3')
        src=hashlib.sha256(filename.read_bytes()).hexdigest()[:16]
        old=previous.get(cue,{})
        if 'rests' in old and old.get('directionDb',0)==direction_gain(filename) and old.get('edit')==EDIT.get(src) and old.get('source')==src and old.get('line')==line and dest.is_file() and old.get('hash')==hashlib.sha256(dest.read_bytes()).hexdigest()[:12]:
            records[cue]=old
            continue
        rests=[]
        x=process(filename,rests)
        # The original mix already contains the same non-silent samples.
        retain=direction_gain(filename)==0 and not rests and 'rests' not in old and old.get('source')==src and old.get('line')==line and dest.is_file() and old.get('hash')==hashlib.sha256(dest.read_bytes()).hexdigest()[:12]
        if not retain:encode(x,dest)
        records[cue]={**meta,'rests':rests,'source':src,'edit':EDIT.get(src),'length':round(len(x)/32000,3),'hash':hashlib.sha256(dest.read_bytes()).hexdigest()[:12]}
        if direction_gain(filename):records[cue]['directionDb']=direction_gain(filename)
    (PROOF/'voice-art.json').write_text(json.dumps(records,ensure_ascii=False,indent=1),encoding='utf8')
    print(len(records),'clips',sum(s['length'] for s in records.values()),'seconds')
    reel(['sunny-01','eve-01','verna-01','peach-01','aster-06'],'五人试音.mp3')
    reel(['sunny-06','frog-01','sunny-07','eve-03','verna-04','peach-04','aster-04'],'相遇与战斗.mp3')
    reel(['shiori-01','mio-01','milu-01','serenna-01'],'夜渡四人实装.mp3')
    story=['sunny-06','eve-08','verna-06','peach-06','aster-06','shiori-01','mio-13','milu-07','serenna-01']
    marks=reel(story,'九人故事试听.mp3')
    (PROOF/'九人故事试听.json').write_text(json.dumps([dict(start=t,length=s,**all_lines[key]) for key,t,s in marks],ensure_ascii=False,indent=1),encoding='utf8')
    reel(['serenna-vejk6al','milu-vflrgv8','serenna-v1yqfni2','radio-v6d1jdq'],'王庭的靴印.mp3')
    tracks=['sunny-04','eve-04','verna-04','peach-04','aster-04',
            'shiori-04','mio-04','milu-04','serenna-04','frog-vj0xe6e','egg-vkhfy4k',
            'aban-ve83oq0','mouse-vzsyu1g','ember-vqjh7gq','brook-v2gnld1','gale-v2x8uhs',
            'moss-v13rktlg','volt-v3bytcg','frost-v3adjjc','dune-v1vs0xby','luna-v17s39jn']
    marks=reel(tracks,'二十一人出招.mp3')
    (PROOF/'二十一人出招.json').write_text(json.dumps([dict(start=t,length=s,**all_lines[key]) for key,t,s in marks],ensure_ascii=False,indent=1),encoding='utf8')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--preview',action='store_true')
    parser.add_argument('--incremental',action='store_true')
    main(parser.parse_args())
