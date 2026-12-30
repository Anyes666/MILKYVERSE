"""Audition comparisons for the offline cast. Review the chosen files by ear as well."""
from pathlib import Path
from difflib import SequenceMatcher
import json,re,sys,math,argparse
from voice_sources import WORK
from pypinyin import lazy_pinyin

ROOT=Path(__file__).parent
RAW=WORK/'raw'
selection=ROOT/'voice_picks.json'
retakes=ROOT/'voice_retakes.json'
def load(path):return json.loads(path.read_text(encoding='utf8'))
def write(path,data):path.write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n',encoding='utf8')
def chinese(m):
    t='零一二三四五六七八九'
    digits=m[0]
    a=int(digits)
    if a<10:return t[a]
    if a<100:return (t[a//10] if a>=20 else '')+'十'+(t[a%10] if a%10 else '')
    return ''.join(t[int(v)] for v in digits)

def words(s):
    clean=re.sub(r'[^\u4e00-\u9fff0-9]+','',s)
    return lazy_pinyin(re.sub(r'\d+',chinese,clean))

def review(x):
    target=words(x['text'])
    result=words(x['heard'])
    if len(result)>len(target)*1.8 and x['rate']>2.4 and len(target)>4:
        if result[:len(target)]==target: result=target
    ratio=SequenceMatcher(None,target,result,autojunk=False).ratio()
    # Long natural breath pauses are allowed. Never reward apparent missing
    # syllables or a truncated sentence with the correct opening.
    wps=len(target)/max(.3,x['seconds']-x['tail']+.12)
    lead=min(len(target),len(result),3)
    ends=0 if not lead else SequenceMatcher(None,target[-lead:],result[-lead:]).ratio()
    cost=max(0,x['tail']-1)*.1+max(0,x['gap']-1.38)*.08+max(0,wps-5.95)*.085
    cost+=max(0,1.85-wps)*.07 if len(target)>=6 else 0
    return dict(quality=round(ratio*.885+ends*.115-cost,4),ratio=round(ratio,3),wps=round(wps,2))

def choose(a):
    picks=load(selection)
    tweaks=load(retakes)
    lines=load(WORK/'lines.json')
    asr=load(WORK/'asr.json')
    unresolved=[]
    keep={}
    report={}
    for key,line in lines.items():
        cur=key+picks.get(key,'')
        if cur not in asr:continue
        current=asr[cur]
        def score(n):return review(asr[n])['quality']
        selected=cur
        protected=bool(re.fullmatch(r'(sunny|eve|verna|peach|aster)-\d\d',key)) or key in {'frog-%02d'%i for i in range(1,9)}
        if a.compare and not protected:
            for suffix in a.compare:
                other=key+'-'+suffix
                if other in asr and score(other)>score(selected)+.012:
                    selected=other
            if selected!=cur:
                keep[key]=selected[len(key):]
        s=asr[selected]
        r=review(s)
        if line['actor']!='cat' and not protected and (r['quality']<a.minimum or s['tail']>2 or s['gap']>2):
            unresolved.append(key)
            if a.verbose:print(key,round(r['quality'],3),s['text'],'/',s['heard'][:52])
        report[key]=dict(take=selected,selected=selected in asr,**s,**r)
    print('Reviewed',len(report),'of',len(lines),'retake',len(unresolved),'better',len(keep))
    if a.batch:
        (WORK/(a.batch+'.txt')).write_text('\n'.join(unresolved),encoding='ascii')
    if a.choose:
        picks.update(keep)
        write(selection,dict(sorted(picks.items())))
        for k,suffix in picks.items():
            m=load(RAW/(k+suffix+'.json'))
            if m['role']=='cat':continue
            tweaks[k]=dict(ref=m['version'],speed=m['speed'],seed=m['seed'],text=m['performance'])
            if m.get('engine','v2Pro')!='v2Pro':tweaks[k]['engine']=m['engine']
        write(retakes,tweaks)
    write(WORK/'review.json',report)
    return unresolved

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--minimum',type=float,default=.9)
    p.add_argument('--batch')
    p.add_argument('--compare',nargs='*')
    p.add_argument('--choose',action='store_true')
    p.add_argument('--verbose',action='store_true')
    choose(p.parse_args())
