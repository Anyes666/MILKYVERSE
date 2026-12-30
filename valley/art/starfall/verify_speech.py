"""Measure the packaged MP3s and link each one back to a credited performance."""
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import numpy as np
import soundfile as sf
from prepare import ASSETS, REPO

PROOF=REPO/'verification/valley/starfall'
MANIFEST="""
import {characters,starOrder,founders,lanternOrder} from './src/characters.ts';
import {rainScript} from './src/starWords.ts';
import {records} from './src/valleyChatter.ts';
const {seen,cues}=rainScript();
const roster=[...starOrder,...founders,...lanternOrder].map(id=>({
  id,name:characters[id].name,lines:records(id).map(r=>({
     title:r.title,key:seen.get(characters[id].name+'\\n'+r.text)
  }))
}));
const names={};
for(const [text,key] of seen){
  const actor=cues[key].actor,speaker=text.split('\\n')[0];
  const actors=names[actor]??=[];
  if(!actors.includes(speaker))actors.push(speaker);
}
console.log(JSON.stringify({roster,cues,names}));
"""

def measure(data,sr):
    assert data.ndim==1 and sr==32000 and data.size>.25*sr and np.isfinite(data).all()
    n=sr//100
    energy=np.sqrt(np.mean(data[:len(data)//n*n].reshape(-1,n)**2,axis=1))
    active=np.flatnonzero(energy>.0045)
    assert len(active)>1
    # The start of a soft inhale precedes the first voiced syllable.
    breath=np.flatnonzero(energy>.002)
    return dict(seconds=round(len(data)/sr,4),peak=round(float(np.abs(data).max()),4),
        clipping=int((np.abs(data)>=1).sum()),
        rms=round(float(np.sqrt(np.mean(energy[active]**2))),4),
        head=round(float(breath[0]*.01),2),attack=round(float(active[0]*.01),2),tail=round(float((len(energy)-1-active[-1])*.01),2),
        gap=round(float(max(0,np.max(np.diff(active))-1)*.01),2))

def check():
    root=ASSETS/'voice'
    m=json.loads(subprocess.check_output(['node','--input-type=module','-e',MANIFEST],cwd=REPO/'valley',encoding='utf8'))
    credits=json.loads((PROOF/'voice-art.json').read_text(encoding='utf8'))
    assert set(credits)==set(m['cues'])=={f.stem for f in root.glob('*.mp3')}
    speakers=defaultdict(list)
    clips={}
    seen={}
    warnings={}
    for key,expected in m['cues'].items():
        info=credits[key]
        assert info['line']==expected and expected['actor']==info['role'],key
        file=root/(key+'.mp3')
        full=sha256(file.read_bytes()).hexdigest()
        assert full[:12]==info['hash'],key
        if full in seen and seen[full]!=expected:raise ValueError((key,seen[full],expected))
        seen[full]=expected
        metrics=measure(*sf.read(file,dtype='float32'))
        row=clips[key]=dict(**metrics,actor=expected['actor'],sha256=full)
        assert abs(row['seconds']-info['length'])<.05,key
        reason=[]
        if metrics['gap']>1.72:reason.append('pause')
        if metrics['head']>.45:reason.append('head')
        if metrics['attack']>1:reason.append('late onset')
        if metrics['tail']>.66:reason.append('tail')
        if metrics['clipping']:reason.append('peak')
        if not .055<=metrics['rms']<=.29:reason.append('volume')
        if reason:warnings[key]=reason
        speakers[expected['actor']].append(key)
    cast={}
    assert len(m['roster'])==21
    for role in m['roster']:
        actor=role['id']
        assert len(role['lines'])==len({x['key'] for x in role['lines']})==9
        assert all(line['key'] in speakers[actor] for line in role['lines'])
        cast[actor]=role
    for actor,keys in speakers.items():
        person=cast.setdefault(actor,dict(name='／'.join(m['names'].get(actor,[actor])),id=actor))
        person.update(count=len(keys),seconds=round(sum(clips[key]['seconds'] for key in keys),3),
                   names=m['names'].get(actor,[actor]))
    report=dict(count=len(clips),playable=len(m['roster']),performances=len(speakers),
        engines=Counter(v.get('engine','v2Pro') for v in credits.values()),
        seconds=round(sum(r['seconds'] for r in clips.values()),3),
        bytes=sum(p.stat().st_size for p in root.glob('*.mp3')),warnings=warnings,
        limits={'gap':1.72,'head':.45,'attack':1,'tail':.66,'clip':1,'active RMS':[.055,.29]},
        measured={k:[min(x[k] for x in clips.values()),max(x[k] for x in clips.values())]
                  for k in ('gap','head','attack','tail','peak','rms','seconds')},
        cast=cast,clips=clips)
    (PROOF/'voice-check.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf8')
    print({k:v for k,v in report.items() if k not in ('warnings','cast','clips')})
    print('Warnings',len(warnings),list(warnings.items())[:15])
    if warnings:raise SystemExit(1)

if __name__=='__main__':
    check()
