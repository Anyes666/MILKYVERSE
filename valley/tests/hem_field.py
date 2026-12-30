"""Measure real 3D hair and cloth travel, not just rig angles.

From valley run python -B tests/hem_field.py [actor ...]. Requires numpy/scipy.
No browser, player slot, model export or changes to the source assets.
"""
from pathlib import Path
import base64, json, hashlib, subprocess, sys
import numpy as np
from scipy.spatial import cKDTree

BASE=Path(__file__).resolve().parents[1]
work=BASE/'node_modules/.starfall/return-stroke'
work.mkdir(parents=True,exist_ok=True)
def decode(block):
    return {k:np.frombuffer(base64.b64decode(v),'<f4').reshape(-1,3) for k,v in block.items()}

def proximity(base,current,skin):
    if not len(skin):return 0
    # Proximity can signal an unwanted crossing but does not prove it.
    # Test the same near vertices against the same reference surface.
    tree=cKDTree(skin)
    d=tree.query(current,distance_upper_bound=3)[0]
    close=d<3
    if not close.any():return 0
    return int((tree.query(base[close],distance_upper_bound=9)[0]>=9).sum())

def main():
    sources=['tests/hem_field.mjs','tests/hem_field.py','src/hemInertia.ts','src/hairInertia.ts',
             'src/stride.ts','src/walkTransition.ts','src/closingStep.ts','src/trainClearance.ts','src/footing.ts']
    digest=lambda file:hashlib.sha256((BASE/file).read_bytes()).hexdigest()
    start={f:digest(f) for f in sources}
    tag=hashlib.sha256(json.dumps(start).encode()).hexdigest()[:12]
    records={}
    p=subprocess.Popen(['node','tests/hem_field.mjs',*sys.argv[1:]],cwd=BASE,stdout=subprocess.PIPE)
    for raw in p.stdout:
        if not raw.startswith(b'{'):continue
        frame=json.loads(raw)
        actor=frame['id'];act=frame['action']
        a,b=decode(frame['before']),decode(frame['after'])
        row={'tick':frame['t']}
        for part,regions in [('hem',['leg','hand','prop']),('hair',['hand','chest','prop','hem'])]:
            x,y=a[part],b[part]
            dist=np.linalg.norm(x-y,axis=1)
            assert len(dist) and np.all(np.isfinite(dist))
            contacts={k:proximity(x,y,a[k]) for k in regions}
            row[part]=dict(vertices=len(x),travel=round(float(dist.max()),3),p95=round(float(np.percentile(dist,95)),3),
                           low=round(float(x[:,1].min()),2),after=round(float(y[:,1].min()),2),newNear=contacts)
        samples=records.setdefault(actor,{}).setdefault(act,[])
        samples.append(row)
        if frame['t']==54:
            print(actor,act,'hair/hem mm',*(max(t[k]['travel'] for t in samples) for k in ('hair','hem')),
                  'heights',min(t['hem']['low'] for t in samples),min(t['hem']['after'] for t in samples),
                  'near',*(sum(sum(t[k]['newNear'].values()) for t in samples) for k in ('hair','hem')),flush=True)
    assert not p.wait() and len(records)==(len(sys.argv)-1 or 9)
    assert all(len(ticks)==14 for acts in records.values() for ticks in acts.values())
    assert start=={f:digest(f) for f in sources},'movement code changed during the comparison'
    out=work/('motion-'+tag+('-'+'-'.join(sys.argv[1:]) if sys.argv[1:] else '')+'.json')
    out.write_text(json.dumps(dict(sources=start,actors=records,models={k:digest('../game/assets/party-'+k+'.glb') for k in records}),
                   ensure_ascii=False,indent=1),encoding='utf8')
    print(out)
if __name__=='__main__':main()
