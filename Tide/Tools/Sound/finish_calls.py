"""Select local synthetic performances, remove preroll, control dynamics and bake Unity mono PCM."""
import numpy as np
from scipy.signal import butter,sosfiltfilt
from scipy.ndimage import gaussian_filter1d
import soundfile as sf
from bake import stable_guid
from callouts import CAST, ROOT,DEST
import re, json
SRC=DEST/'raw'
OUT=ROOT/'Tide/Assets/Resources/Calls'
# Only the first exertion in a directed take may pass through, before any following words.
end_ms={'aban_d':290,'aster_d':275,'dune_d':495,'ember_d':425,'eve_d':310,'frog_d':250,
        'luna_d':570,'mio_d':295,'peach_d':450,'serenna_d':745,'shiori_d':415,
        'tide_hammer_d':485,'verna_d':450,'volt_d':369}
SELECTION={'aban':'dc','aster':'ab','dune':'dc','ember':'ac','eve':'db','frog':'dc',
 'luna':'ab','mio':'ac','peach':'dc','serenna':'da','shiori':'dc','tide_hammer':'db',
 'tide_petal':'bc','verna':'dc','volt':'db'}
def edit(name,skill):
    x,s=sf.read(SRC/(name+'.wav'))
    assert s==32000
    if name.endswith('_d'):x=x[:end_ms[name]*32]
    x=sosfiltfilt(butter(3,[92,10200],fs=s,btype='bandpass',output='sos'),x)
    env=np.sqrt(np.maximum(0,gaussian_filter1d(x*x,96)))
    ix=np.flatnonzero(env>env.max()*(.044 if skill else .074))
    a=max(0,ix[0]-950)
    b=min(len(x),ix[-1]+1536)
    if name=='tide_reel_b':a=max(a,b-14000)
    x=x[a:b].copy()
    # Leave intentional articulations alone. Only shorten long waits within a skill.
    if skill:
        loud=np.flatnonzero(env[a:b]>env.max()*.055)
        for i in np.flatnonzero(np.diff(loud)>7500)[::-1]:
            lo,hi=loud[i]+2610,loud[i+1]-2950
            x=np.r_[x[:lo],x[hi:]]
    elif len(x)>s*.46:
        x=x[:int(s*.46)]
    x[:128]*=np.linspace(0,1,128)
    fade=min(len(x)//3,1150 if skill else 1700)
    x[-fade:]*=np.linspace(1,0,fade)**2
    x*=.17/max(.001,np.std(x))
    x=np.tanh(x*1.05)*.83
    assert .1<len(x)/s<2.15 and np.std(x)>.04
    return x,s

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    meta=OUT.with_suffix('.meta')
    if not meta.exists():
        meta.write_text('fileFormatVersion: 2\nguid: '+stable_guid('Calls')+'\nfolderAsset: yes\nDefaultImporter:\n  externalObjects: {}\n')
    template=(OUT.parent/'Sound/sw_metal.wav.meta').read_text()
    stats=[]
    for actor,lines in CAST.items():
        for suffix,tag in zip(['a','b','skill'],SELECTION.get(actor,'ab')+'1'):
            name=actor+'_'+tag
            x,s=edit(name,tag=='1')
            target=OUT/(actor+'_'+suffix+'.wav')
            sf.write(target,x,s,subtype='PCM_16')
            m=target.with_suffix('.wav.meta')
            if not m.exists():
                m.write_text(re.sub(r'guid: \w+','guid: '+stable_guid('Calls/'+target.name),template))
            stats.append(dict(actor=actor,clip=suffix,source=name,seconds=round(len(x)/s,3),
                              line=lines[1] if tag=='1' else None))
    (DEST/'voices.json').write_text(json.dumps(stats,ensure_ascii=False,indent=1),encoding='utf8')
    print(len(stats),'calls')
if __name__=='__main__': main()
