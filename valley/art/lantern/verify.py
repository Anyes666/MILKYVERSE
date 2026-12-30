"""Audit serialized assets, including pose samples from the actual glTF channels."""
from travellers import *
from hashlib import sha256
from PIL import Image
from io import BytesIO
import os

BASE=HERE.parent/'refined'/'base'/'party-frog.glb'
HERE=Path(os.environ.get('LANTERN_STAGE',HERE))
OUT=Path(os.environ.get('LANTERN_STAGE',OUT))

def digest(p):
    return sha256(p.read_bytes()).hexdigest()
def duration(a,clip):
    return max(float(a.read(s['input'])[-1,0]) for s in clip['samplers'])
def clips(a):
    return {anim['name']:duration(a,anim) for anim in a.g['animations']}


def paw_samples(a):
    prim=a.g['meshes'][0]['primitives'][0]
    p,j,w=[a.read(prim['attributes'][n]) for n in ('POSITION','JOINTS_0','WEIGHTS_0')]
    blocks=[]
    for side in ('L','R'):
        hand=a.joints.index(a.names['Hand.'+side])
        selected=((j==hand)*w).sum(1)>.7
        assert np.count_nonzero(selected)>20
        xyz=np.column_stack((p[selected],np.ones(selected.sum())))
        blocks.append((xyz,j[selected],w[selected]))
    return blocks


def separation(a,t,q,s,paws):
    # Bind-space spine X axis. Positive means a separating plane exists.
    motion=a.world(t,q,s)[a.joints]@a.inverse
    xrow=(np.linalg.inv(motion[a.joints.index(a.names['Spine'])])@motion)[:,0]
    left,right=[np.einsum('vji,vi,vj->v',xrow[j],p,w) for p,j,w in paws]
    return float(left.min()-right.max())


def check(k):
    path=OUT/f'party-{k}.glb'
    a=Asset(path)
    assert len(a.g['materials'])==len(a.g['meshes'][0]['primitives'])==4
    assert len(a.g['images'])==len(a.g['textures'])==1
    image=a.g['bufferViews'][a.g['images'][0]['bufferView']]
    start=image['byteOffset']
    with Image.open(BytesIO(a.binary[start:start+image['byteLength']])) as tile:
        assert tile.size==(64,64) and tile.mode=='RGB'
        tile.verify()
    assert clips(a)==clips(SOURCE) and len(clips(a))==19
    assert all(n in a.names for n in ('Chest','Hand.L','Hand.R','Head','Ear.L','Ear.R'))
    rest=a.world(a.t,a.q,a.s)
    assert np.max(abs(rest[a.joints]@a.inverse-np.eye(4)))<1e-5
    vcount=tcount=0
    lo=[];hi=[]
    for prim in a.g['meshes'][0]['primitives']:
        if prim['material']==0:
            uv=a.read(prim['attributes']['TEXCOORD_0'])
            assert uv.min()>=0 and uv.max()<=1 and np.ptp(uv,axis=0).min()>.3
        v,n,j,w,col=[a.read(prim['attributes'][key]) for key in ('POSITION','NORMAL','JOINTS_0','WEIGHTS_0','COLOR_0')]
        assert np.isfinite(v).all() and np.min(col)>=0 and np.max(col)<=1
        assert np.max(abs(np.linalg.norm(n,axis=1)-1))<1e-5
        assert j.max()<len(a.joints) and np.min(w)>=0 and np.max(abs(w.sum(axis=1)-1))<1e-5
        tri=a.read(prim['indices']).reshape(-1,3)
        assert tri.max()<len(v)
        x,y,z=v[tri.T]
        area=np.linalg.norm(np.cross(y-x,z-x),axis=1)
        assert area.min()>1e-12,(k,prim['material'],float(area.min()),np.flatnonzero(area<=1e-12))
        lo.append(v.min(0));hi.append(v.max(0));vcount+=len(v);tcount+=len(tri)
    sole={};gaps={};paws=paw_samples(a)
    for anim in a.g['animations']:
        name=anim['name'];track=[]
        for c in anim['channels']:
            s=anim['samplers'][c['sampler']]
            t=a.read(s['input']).ravel();v=a.read(s['output'])
            assert t[0]==0 and np.all(np.diff(t)>0) and np.isfinite(v).all() and len(t)==len(v)
            assert np.max(abs(t-np.linspace(0,t[-1],len(t))))<1e-5
            if len(v)==2:assert np.max(abs(v[0]-v[1]))<1e-5
            if c['target']['path']=='rotation':
                assert np.max(abs(np.linalg.norm(v,axis=1)-1))<1e-5
            track.append((c['target']['node'],c['target']['path'],v))
        count=max(len(v) for i,p,v in track)
        heights=[];gap=[]
        for f in range(count):
            t,q,s=a.t.copy(),a.q.copy(),a.s.copy()
            for i,p,v in track:
                assert len(v) in (2,count)
                {'translation':t,'rotation':q,'scale':s}[p][i]=v[f if len(v)==count else int(f==count-1)]
            heights.append(a.sole(t,q,s))
            if name in ('BellyLeft','BellyRight','BellyDrum'):
                gap.append(separation(a,t,q,s,paws))
        if gap:
            assert min(gap)>0,(name,k,min(gap))
            gaps[name]=round(min(gap),5)
        sole[name]=[round(float(x),5) for x in (min(heights),max(heights))]
    portrait=OUT/f'portrait-{k}.webp'
    with Image.open(portrait) as im:
        assert im.size==(384,384) and im.mode=='RGBA' and im.getbbox()[1]>0,(k,im.getbbox())
    return dict(glb=digest(path),portrait=digest(portrait),blend=digest(HERE/(k+'.blend')),bytes=path.stat().st_size,bones=len(a.joints),
                materials=len(a.g['materials']),tileBytes=image['byteLength'],
                triangles=tcount,vertices=vcount,restMin=np.min(lo,0).astype(float).round(4).tolist(),
                restMax=np.max(hi,0).astype(float).round(4).tolist(),lowestY=sole,palmGapX=gaps)
if __name__=='__main__':
    report=dict(source=digest(BASE),seconds=clips(SOURCE),results={})
    for k in ALL:
        r=check(k)
        print(k,r['vertices'],r['triangles'],r['lowestY'] if k=='ember' else r['lowestY']['Walk'],flush=True)
        report['results'][k]=r
    (HERE/'audit.json').write_text(json.dumps(report,indent=2),'utf8')
