"""Keep 奶蛋's clear 盖 from take pg and the second phrase of the first take."""
from pathlib import Path
from hashlib import sha256
import json
import numpy as np
import soundfile as sf

def assemble():
    root=Path(__file__).resolve().parents[2]/'node_modules/.starfall/voice/raw'
    cue='egg-v3xwomy'
    takes=[(cue+'-pg',0,2.32),(cue,2.48,None)]
    parts=[]
    sources=[]
    for stem,start,end in takes:
        path=root/(stem+'.wav')
        meta=json.loads(path.with_suffix('.json').read_text(encoding='utf8'))
        assert meta['cue']==cue and meta['role']=='egg'
        x,rate=sf.read(path,dtype='float64')
        assert rate==32000 and x.ndim==1
        part=x[round(start*rate):round(end*rate) if end else None].copy()
        quiet=part[-640:] if end else part[:640]
        assert (quiet@quiet)/640 <.00003
        quiet*=np.linspace(1,0,640) if end else np.linspace(0,1,640)
        parts.append(part)
        sources.append(dict(stem=stem,start=start,end=end,sha256=sha256(path.read_bytes()).hexdigest()))
    # Equalise voiced levels, preserving the breath and silence between phrases.
    def level(x):
        g=np.sqrt(np.mean(x[:len(x)//320*320].reshape(-1,320)**2,axis=1))
        return np.percentile(g[g>.012],72)
    parts[1]*=level(parts[0])/level(parts[1])
    audio=np.concatenate(parts)
    audio*=.92/np.max(np.abs(audio))
    out=root/(cue+'-mix.wav')
    sf.write(out,audio,32000,subtype='PCM_16')
    meta.update(joined=sources,seconds=len(audio)/rate)
    out.with_suffix('.json').write_text(json.dumps(meta,ensure_ascii=False,indent=1),encoding='utf8')
if __name__=='__main__':assemble()
