"""Verify the offline evidence from independent test runs, without touching the game."""
from pathlib import Path
import argparse, hashlib, json, re, shutil, struct, collections

ROOT=Path(__file__).resolve().parents[3]
PROOF=ROOT/'verification/valley/tide'
OUT=PROOF/'acceptance'
EDITOR=ROOT/'Tide/Builds/PlayCheck'
BUILD=PROOF/'build'

def read(p):
    return json.loads(p.read_text('utf-8-sig'))

def save(p,obj):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n','utf8')

def fingerprint(src):
    h=hashlib.sha256()
    with src.open('rb') as f:
        for b in iter(lambda:f.read(1<<20),b''): h.update(b)
    return h.hexdigest()

def publish(src,to):
    if to.exists():
        if fingerprint(src)!=fingerprint(to):raise FileExistsError('Archive the previous evidence first: '+str(to))
        return
    to.parent.mkdir(exist_ok=True,parents=True)
    shutil.copyfile(src,to)

def pictures(folder,group,shape=None,rules=None):
    target=OUT/group
    files=[]
    for p in sorted(folder.glob('*.png')):
        if rules and not rules.fullmatch(p.stem):continue
        assert p.name not in ['failure.png','error.png']
        with p.open('rb') as stream:
            assert stream.read(8)==b'\x89PNG\r\n\x1a\n'
            stream.seek(16)
            size=struct.unpack('>II',stream.read(8))
        if shape:assert shape==size,(p.name,size)
        files.append(p.name)
        publish(p,target/p.name)
    return files

def finished(src,group):
    rows=read(src/'events.json')
    assert rows[0]['step']=='device' and rows[-1]['step']=='checked'
    publish(src/'events.json',OUT/group/'events.json')
    return rows

def assemble(group,src):
    out=OUT/group
    roster=read(ROOT/'Tide/Assets/Resources/TideRoster.json')
    assert len(roster['cards'])==len({c['id'] for c in roster['cards']})==25
    assert len(roster['views'])==97
    names={'cast-%02d.png'%i for i in range(25)}
    if group=='unity':
        summary=(BUILD/'playmode.log').read_text('utf-8-sig')
        assert 'TIDE QA end=0' in summary and 'TIDE QA 25 actors x 6 moves' in summary
        assert len(re.findall('TIDE QA travel pixels',summary))==13
        patterns=r'cast-\d\d|face-\d\d|boss-\d+-(?:clear|tell|rush)|(?:Pier|Sea|City|Isles)-(?:enter|lens[01]|walk\d+)|ride--?\d+|0[1-5]-\w+'
        imgs=pictures(EDITOR,group,rules=re.compile(patterns))
        assert names<set(imgs) and len([s for s in imgs if s.startswith('face-')])==25
        for p in EDITOR.glob('*-geometry.csv'):publish(p,out/p.name)
        data=[{key:c[key] for key in ('id','name','display','role','skill','burst')} for c in roster['cards']]
        (OUT/'info.js').write_text('const companions='+json.dumps(data,ensure_ascii=False,indent=1)+';\n','utf8')
    elif group=='android':
        installed=read(src/'installed.json')
        assert installed['sha256']==read(BUILD/'current-apk.json')['apkSha256']==read(BUILD/'delivery.json')['artifacts'][0]['sha256']
        rows=finished(src,group)
        assert {r['step'] for r in rows}>={'Pier','City','Isles','Sea'}
        assert rows[-2]['actor']==23 and rows[-2]['z']==-21
        text=(src/'unity.log').read_text('utf8')
        route(text.splitlines(),3,False)
        for log in ('installed.json','unity.log'):publish(src/log,out/log)
        imgs=pictures(src,group,(2400,1080))
        assert names<set(imgs) and len(imgs)==len([r for r in rows if r['step']=='screenshot'])
    elif group=='desktop':
        log=read(src/'console.json')
        assert not [t for _,kind,t in log if kind=='error' or 'Exception:' in t]
        text=[s for _,_,s in log if s.startswith('TIDE ')]
        route(text,2,True)
        record=read(src/'readings.json')
        assert record[-1]['z']==-21 and record[-1]['actor']==23
        imgs=pictures(src,group,(1440,810))
        assert names<set(imgs) and '15-saved.png' in imgs
        publish(src/'readings.json',out/'readings.json')
        summary={'counts':dict(collections.Counter(k for _,k,_ in log)),
                 'errors':0, 'shores':[x for x in text if 'TIDE shore' in x],
                 'diagnostics':{k:sum(k in m for _,_,m in log) for k in
                   ['INVALID_ENUM','Trying to get length','AudioContext was not allowed','persistentDataPath']}}
        save(out/'runtime.json',summary)
    elif group=='audio':
        audio=read(src/'web-audio.json')
        assert audio['decodes']>0 and audio['rejected']==0 and not audio['errors']
        assert all(a['peak']>0 for a in audio['samples'][1:])
        publish(src/'web-audio.json',OUT/'desktop/web-audio.json')
        return
    else:
        rows=finished(src,group)
        if group=='quality':
            samples=[s for s in rows if s['step']=='sample']
            assert [s['quality'] for s in samples]==['fine','light']*2
            assert all(len(s['readings'])==7 for s in samples)
            print([(s['quality'],s['median']) for s in samples])
        if group=='whale':assert abs(rows[-2]['z']-18.5)<.3
        imgs=pictures(src,group,(2400,1080))
    print(group,len(imgs),'unaltered captures')

def route(lines,slot,extra):
    expected=[('Pier','0','-14'),('Isles','0','0'),('Pier','0','10.8'),('City','0','0'),
              ('Pier','-23','10.8'),('Sea','0','0'),('Pier','23','10.8')]
    if extra:expected.append(('Pier','0','-21'))
    actual=[r for r in lines if r.startswith('TIDE shore ')]
    desired=[f'TIDE shore {loc} x={x} z={z} slot={slot}' for loc,x,z in expected]
    assert actual[:len(desired)]==desired,(actual,desired)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('group',choices=('unity','android','desktop','audio','quality','whale','fight','approach','portrait','return'))
    parser.add_argument('source',type=Path,nargs='?',default=EDITOR)
    args=parser.parse_args()
    assemble(args.group,args.source)
