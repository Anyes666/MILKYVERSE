"""Compare sampled triangle edge lengths with bind pose, separating material seams."""
from sources import OUT,FILES,REPORT,CACHE
from compact import load
from poses import pose,apply
import numpy as np
import sys,json

def probe(key):
    doc,view,array=load(OUT/f'{key}.glb')
    att=doc['meshes'][0]['primitives'][0]
    p,j,w=[array(att['attributes'][k]) for k in ('POSITION','JOINTS_0','WEIGHTS_0')]
    ix=array(att['indices']).reshape(-1,3)
    u,v=ix.ravel(),np.roll(ix,-1,axis=1).ravel()
    dist=np.linalg.norm(p[u]-p[v],axis=1)
    keep=dist>np.ptp(p,axis=0).max()*.0005
    u,v,dist=u[keep],v[keep],dist[keep]
    res={}
    for clip in doc['animations']:
        name=clip['name']
        frac={'strike':.35,'windup':1.,'stagger':.21,'swim':.25,'fly':.25}.get(name,.47)
        length=max(array(s['input']).max() for s in clip['samplers'])
        matrices,_,_=pose(doc,array,name,float(length*frac))
        q=apply(matrices,p,j,w)
        ratio=np.linalg.norm(q[u]-q[v],axis=1)/dist
        i=int(np.argmax(ratio))
        res[name]=dict(max=round(float(ratio[i]),3),p99=round(float(np.percentile(ratio,99)),3),
                       above2=int((ratio>2.).sum()),vertex=int(u[i]),floor=round(float(q[:,1].min()),4))
    return res

if __name__=='__main__':
    rows={}
    for key in (list(map(int,sys.argv[1:])) or sorted(FILES)):
        rows[key]=probe(key)
        print(key,max((v['max'],k) for k,v in rows[key].items()),max((v['above2'],k) for k,v in rows[key].items()),flush=True)
    if len(rows)==75:
        (REPORT/'deformation.json').write_text(json.dumps(rows,indent=2),encoding='utf-8')
