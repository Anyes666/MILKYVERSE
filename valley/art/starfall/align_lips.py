"""Align the published audio (after voice direction, editing and encoding).

Use the project-local Qwen3 aligner. Render three offset analyses to reduce
grid bias, then fit monotone endpoints with a small minimum dwell budget.
Combine three playback speeds on the analysis copies with a monotone path.
Timings are estimates in 10 ms units, not phoneme annotations.
"""
from pathlib import Path
from collections import Counter
import argparse, hashlib, json, re, os, sys, time
from lip_assets import ROOT, BASE, REV

os.environ.update(TRANSFORMERS_OFFLINE='1',HF_HUB_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1',
                  TOKENIZERS_PARALLELISM='false',HF_HOME=str(ROOT.parent/'hf'),
                  NUMBA_CACHE_DIR=str(ROOT.parent/'numba'),TEMP=str(ROOT),TMP=str(ROOT))
sys.path[:0]=[str(ROOT/'deps'),str(ROOT.parent/'deps')]
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
from pypinyin import lazy_pinyin

REPO=Path(__file__).resolve().parents[3]
VOICE=REPO/'game/assets/voice'
EVIDENCE=REPO/'verification/valley/starfall'
ART=Path(__file__).resolve().parent
CACHE=ROOT/'measured'
PADS=(0,432,864)
# Centiseconds read against the mastered waveform. The recording identity
# prevents a new performance of the same line inheriting these directions.
# Long rests after a solitary name or a gasp otherwise move the first word
# into the next phrase. Repeated cries share a single sustained vowel.
ANCHORS={
    '821e418b83da':('栞下车前',[9,29,151,170,170,189,189,225]),
    'd5fb2f82c795':('唔往',[16,70,136,155]),
    'bba5b5c02c4c':('那那个我',[9,37,67,89,89,119,147,172]),
    'ae9696cfc82d':('呜呜呜不',[11,46,46,92,99,123,175,187]),
    '8e88d54de5d9':('晴铃',[7,23,23,50])
}
read=lambda p: json.loads(p.read_text(encoding='utf8'))
digest=lambda b: hashlib.sha256(b).hexdigest()
clean=lambda s: ''.join(re.findall(r'[\u3400-\u9fff]',s))

def samples(key):
    a,sr=sf.read(VOICE/(key+'.mp3'),dtype='float32')
    assert sr==32000 and a.ndim==1
    return resample_poly(a,1,2)

def measure(records,group,speed=100):
    import torch
    from qwen_asr import Qwen3ForcedAligner
    torch.set_num_threads(3)
    model=Qwen3ForcedAligner.from_pretrained(str(BASE),device_map='cuda:0',dtype=torch.bfloat16,
                                             attn_implementation='sdpa',local_files_only=True)
    t=time.monotonic()
    print('Start',len(records),'clips, three offsets, speed',speed,flush=True)
    for start in range(0,len(records),group):
        batch=records[start:start+group]
        inputs=[];texts=[]
        for row in batch:
            wave=samples(row['key'])
            if speed!=100:wave=resample_poly(wave,100,speed)
            for pad in PADS:
                inputs.append((np.pad(wave,(pad,0)),16000))
                texts.append(row['text'])
        try:
            output=model.align(audio=inputs,text=texts,language='Chinese')
        except torch.OutOfMemoryError:
            torch.cuda.empty_cache()
            output=[model.align(audio=a,text=t,language='Chinese')[0] for a,t in zip(inputs,texts)]
        for j,row in enumerate(batch):
            stamps=[]
            for offset,pad in enumerate(PADS):
                items=output[j*len(PADS)+offset].items
                assert ''.join(x.text for x in items)==row['text'],row['key']
                stamps.append([round((t*1000-pad/16)*speed/100) for x in items for t in (x.start_time,x.end_time)])
            row['stamps']=stamps
            (location(row['key'],speed)).write_text(json.dumps(row,ensure_ascii=False),encoding='utf8')
        if start%(group*10)==0 or start+group>=len(records):
            print(min(start+group,len(records)),round(time.monotonic()-t,2),'s, GPU peak',
                  round(torch.cuda.max_memory_allocated()/1048576),'MiB',flush=True)

def location(key,speed):
    return CACHE/((key if speed==100 else f'{key}.{speed}')+'.json')

def augmented(rows,group):
    # Lower the pitch of very high voices for a second independent measurement.
    # Work only on copies in RAM, with every timestamp brought back to real time.
    sets=[]
    for speed in (84,69):
        missing=[];batch={}
        for row in rows:
            key=row['key']
            point={k:v for k,v in row.items() if k!='stamps'}
            point['speed']=speed
            dest=location(key,speed)
            if dest.exists() and (check:=read(dest)) and all(check.get(k)==v for k,v in point.items()):
                point=check
            else:missing.append(point)
            batch[key]=point
        if missing:measure(missing,group,speed)
        sets.append(batch)
    return sets

def isotonic(times):
    # Pool adjacent violators. Subtract the minimum vowel and onset dwell
    # first so a zero-length prediction can borrow time on either side.
    blocks=[]
    for t in times:
        blocks.append([float(t),1])
        while len(blocks)>1 and blocks[-1][0]/blocks[-1][1]<blocks[-2][0]/blocks[-2][1]:
            total,count=blocks.pop()
            blocks[-1][0]+=total;blocks[-1][1]+=count
    return np.asarray([total/count for total,count in blocks for _ in range(count)])

def vote(pairs):
    median=np.median(pairs,axis=0)
    return np.mean(np.clip(pairs,median-75,median+75),axis=0)

def fuse(sets,rms):
    """Choose mutually plausible start/end pairs across speeds with a shortest path.

    Distances are centiseconds. The cost is local to a syllable or to a join.
    A vowel should meet sound, a join may cross silence, and the next vowel
    cannot start in the middle of this one. Acoustic energy is not ground truth.
    """
    n=sets[0].shape[1]//2
    voiced=np.r_[0,np.cumsum(rms>.024)]
    def speech(a,b):
        return np.maximum(0,voiced[b]-voiced[a])
    average=np.vstack([vote(p) for p in sets])
    middle=np.median(average,axis=0)
    # Each candidate keeps the pair intact. The consensus row is robust to
    # a strong outlier rendition. Allow a single-pass estimate to win where
    # repeats or fast consonants make the three-offset mean unreliable.
    grid=np.vstack([average,middle,*sets]).reshape(-1,n,2)/10
    points=np.clip(np.rint(grid),0,len(rms)).astype(int)
    start,end=points[:,:,0],points[:,:,1]
    span=end-start
    sounded=speech(start,end)
    relative=np.abs(grid-middle.reshape(1,n,2)/10)
    penalty=(np.maximum(0,11-span)*.3+np.maximum(0,span-sounded-6)*.14+
             np.maximum(0,6-sounded)*.54+np.maximum(0,span-46)*.035+
             np.minimum(relative,21).sum(axis=-1)*.054)
    penalty[4:]+=.47
    penalty[3]+=.095
    penalty[1]+=.035
    penalty[2]+=.09
    score=penalty[:,0]+np.maximum(0,speech(0,start[:,0])-4)*.68
    predecessors=[]
    for i in range(1,n):
        a=end[:,i-1,None];b=start[None,:,i]
        # Five centiseconds of coarticulation are normal at a syllable boundary.
        cost=score[:,None]+np.maximum(0,speech(a,b)-5)*.67+np.maximum(0,a-b-2)*1.21
        prev=np.argmin(cost,axis=0)
        predecessors.append(prev)
        score=penalty[:,i]+cost[prev,np.arange(len(prev))]
    tail=score+np.maximum(0,speech(end[:,-1],len(rms))-4)*.68
    path=[int(np.argmin(tail))]
    for prev in reversed(predecessors):path.append(int(prev[path[-1]]))
    return grid[path[::-1],np.arange(n)].reshape(-1)*10

def shape_line(key,record,line,slower=None,corrections=None):
    a=samples(key)
    pairs=np.array(record['stamps'],dtype=float)
    # Reject distant outliers in duplicate words without suppressing breaths.
    estimate=vote(pairs)
    n=len(record['text']);ticks=int(len(a)/160)
    rms=np.sqrt((a[:ticks*160].reshape(-1,160)**2).mean(axis=1))
    if slower and n>1:
        estimate=fuse([pairs]+[np.array(bank[key]['stamps'],dtype=float) for bank in slower],rms)
    live=np.flatnonzero(rms>.021)
    assert len(live)>0,key
    if n==1:
        estimate[:]=[live[0]*10,(live[-1]+1)*10]
    else:
        if abs(estimate[0]-live[0]*10)<185:estimate[0]=live[0]*10
        if abs(estimate[-1]-(live[-1]+1)*10)<230:estimate[-1]=(live[-1]+1)*10
    step=min(7,max(2,int((ticks-3)/n*.6)))
    advance=np.repeat(np.arange(n+1)*step,2)[1:-1]
    # Quantise before restoring the dwell. Rounding ties to even after
    # restoring a seven-tick span can otherwise shrink it to six ticks.
    points=np.rint(np.clip(isotonic(estimate/10-advance),0,ticks-n*step)).astype(int)+advance
    if record['hash'] in ANCHORS:
        leading,anchors=ANCHORS[record['hash']]
        assert record['text'].startswith(leading) and len(anchors)==len(leading)*2,key
        points[:len(anchors)]=anchors
    assert len(points)==2*n and min(np.diff(points))>=0,key
    assert np.all(points[1::2]-points[::2]>=step) and 0<=points[0]<points[-1]<=ticks,(key,points,step)
    # Get lexical context before removing punctuation. Spoken heteronyms
    # follow the actual local recordings for the few lines directed by ear.
    phrase=line.replace('反着系','反着寄').replace('划。你负责看路','华。你负责看路')
    py=lazy_pinyin(phrase,errors='ignore')
    assert len(py)==n and all(re.fullmatch('[a-z]+',q) for q in py),(key,line,py)
    for index,(old,new) in (corrections or {}).get(key,{}).items():
        i=int(index)
        assert py[i]==old and re.fullmatch('[a-z]+',new),(key,i,py[i],old,new)
        py[i]=new
    parts=[record['hash']]
    for p,x,y in zip(py,points[::2],points[1::2]):
        parts.append(f'{x}:{y}:{p}')
    voiced=rms>.034
    covered=np.zeros(len(rms),dtype=bool)
    for x,y in zip(points[::2],points[1::2]):covered[max(0,x-6):y+6]=True
    ignored=round(np.count_nonzero(voiced&~covered)/max(1,voiced.sum()),4)
    stats=dict(count=n,zero=int(sum(pairs[0,1::2]==pairs[0,::2])),small=int(sum(points[1::2]-points[::2]==step)),
               longest=int(max(points[1::2]-points[::2])),spread=int(np.ptp(pairs,axis=0).max()),uncovered=ignored)
    return ' '.join(parts),stats

def main(opts):
    CACHE.mkdir(parents=True,exist_ok=True)
    cues=read(EVIDENCE/'voice-art.json')
    rows=[];todo=[]
    for key,meta in sorted(cues.items()):
        if opts.keys and key not in opts.keys:continue
        path=VOICE/(key+'.mp3')
        h=digest(path.read_bytes())[:12]
        assert h==meta['hash'],key
        item=dict(key=key,hash=h,text=clean(meta['line']['text']),model=REV,offsets=list(PADS))
        p=CACHE/(key+'.json')
        if not opts.fresh and p.is_file() and (cached:=read(p)) and all(cached.get(k)==v for k,v in item.items()):
            item=cached
        else:todo.append(item)
        rows.append(item)
    if todo:measure(todo,opts.batch)
    if opts.augment:
        augmented(rows,opts.batch)
        print('Measurements ready',len(rows))
        return
    slower=augmented(rows,opts.batch)
    lexicon=ART/'voice_diction.json'
    corrections=read(lexicon) if lexicon.is_file() else {}
    timing={};stats={}
    for row in rows:
        key=row['key']
        timing[key],stats[key]=shape_line(key,row,cues[key]['line']['text'],slower,corrections)
    if opts.keys:
        print(json.dumps(timing,ensure_ascii=False,indent=1));return
    out=ART/'articulation.json'
    bank=json.dumps(timing,ensure_ascii=False,indent=1)+'\n'
    summary=dict(model=REV,method='Qwen3-ForcedAligner-0.6B · local · CJK · 3 offsets × 3 speeds + acoustic path + minimum dwell isotonic fit',
                 dictionSHA=digest(lexicon.read_bytes()) if corrections else None,
                 anchored=sum(row['hash'] in ANCHORS for row in rows),
                 dictionaryEntries=sum(len(a) for a in corrections.values()),
                 tracks=len(rows),characters=sum(q['count'] for q in stats.values()),zeroBefore=sum(q['zero'] for q in stats.values()),
                 shortAfter=sum(q['small'] for q in stats.values()),zeroAfter=0,voiceArtSHA=digest((EVIDENCE/'voice-art.json').read_bytes()),
                 bankSHA=digest(bank.encode('utf8')),scriptSHA=digest(Path(__file__).read_bytes()),
                 percentileUncovered=np.percentile([r['uncovered'] for r in stats.values()],[50,95,99,100]).round(4).tolist())
    suspect=sorted(stats,key=lambda k:-stats[k]['uncovered'])[:12]
    assert len(rows)==len(cues)
    out.write_text(bank,encoding='utf8',newline='\n')
    dest=EVIDENCE/'逐字口型'
    dest.mkdir(exist_ok=True)
    (dest/'timing.json').write_text(json.dumps(dict(summary=summary,review=suspect,clips=stats),indent=1,ensure_ascii=False),encoding='utf8')
    print(summary);print(suspect)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('keys',nargs='*')
    ap.add_argument('--batch',type=int,default=5)
    ap.add_argument('--fresh',action='store_true')
    ap.add_argument('--augment',action='store_true')
    main(ap.parse_args())
