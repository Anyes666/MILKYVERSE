"""Round-trip the nine source rigs. Compare skinned positions of retained vertices."""
import json
import numpy as np
from scipy.spatial import cKDTree
from sources import FILES,OUT,REPORT
from compact import load
from poses import pose,apply

def skin(doc,arr):
    return tuple(np.concatenate([arr(p['attributes'][attr]) for mesh in doc['meshes'] for p in mesh['primitives']])
                 for attr in ('POSITION','JOINTS_0','WEIGHTS_0'))

def compare(key):
    before,_,a=load(FILES[key])
    after,_,b=load(OUT/f'{key}.glb')
    stage=next(node for node in after['nodes'] if node['name']=='Stage')
    scale=stage['scale'][0]
    translation=np.array(stage['translation'])
    p0,j0,w0=skin(before,a)
    p1,j1,w1=skin(after,b)
    if key==2005:
        # The goose is the sole reduced resident mesh. Match retained points by
        # position and weighted bone indices to avoid a tie on a material boundary.
        old=np.column_stack([p0*scale+translation,j0*.001,w0*.001])
        new=np.column_stack([p1,j1*.001,w1*.001])
        dist,take=cKDTree(old).query(new,workers=1)
        assert dist.max()<1.e-5
        p0,j0,w0=[x[take] for x in (p0,j0,w0)]
    assert len(p0)==len(p1)
    assert (j0==j1).all() and np.max(np.abs(w0-w1))<1.e-5
    raw={}
    for clip in before['animations']:
        name=clip['name']
        duration=float(max(a(s['input']).max() for s in clip['samplers']))
        errors=[]
        for frac in (0.,.25,.47,.75,1.):
            t=duration*frac
            first=apply(pose(before,a,name,t)[0],p0,j0,w0)*scale+translation
            last=apply(pose(after,b,name,t)[0],p1,j1,w1)
            errors.append(float(np.linalg.norm(first-last,axis=1).max()))
        raw[name]=max(errors)
    assert max(raw.values())<.0001
    return dict(retainedVertices=len(p1),maxErrorMetres=raw)

if __name__=='__main__':
    results={key:compare(key) for key in range(2001,2010)}
    (REPORT/'resident-motion.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
    print(max(max(row['maxErrorMetres'].values()) for row in results.values()))
